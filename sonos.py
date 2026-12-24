import base64
import hashlib
import json
import os
import re
import secrets
import socket
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import parse_qs, quote, unquote, urlencode, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree as ET
from xml.sax.saxutils import escape

hosts = [h.strip() for h in os.getenv("SONOS_HOSTS", "").split(",") if h.strip()]
rooms = {}
commands = threading.Lock()
autoplay = {}
account_lock = threading.Lock()
account_file = Path("/data/music.json")
accounts = json.loads(account_file.read_text()) if account_file.exists() else {}
pending = {}
artwork = {}
spotify_token = {}
spotify_pending = {}
sonos_login = "https://api.sonos.com/login/v3/oauth"
services = {"AVTransport": "MediaRenderer/", "RenderingControl": "MediaRenderer/", "Queue": "MediaRenderer/",
            "ContentDirectory": "MediaServer/"}
failures = (OSError, ValueError, ET.ParseError, KeyError, IndexError)


def discover():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        sock.settimeout(1)
        sock.sendto(b'M-SEARCH * HTTP/1.1\r\nHOST: 239.255.255.250:1900\r\nMAN: "ssdp:discover"\r\n'
                    b'MX: 1\r\nST: urn:schemas-upnp-org:device:ZonePlayer:1\r\n\r\n', ("239.255.255.250", 1900))
        until = time.monotonic() + 1
        while time.monotonic() < until:
            try:
                reply, (host, _) = sock.recvfrom(8192)
            except TimeoutError:
                break
            if b"ZonePlayer" in reply and host not in hosts:
                hosts.append(host)


def soap(host, service, action, **args):
    url = f"http://{host}:1400/{services.get(service, '')}{service}/Control"
    urn = "urn:schemas-sonos-com:service:Queue:1" if service == "Queue" else "urn:schemas-upnp-org:service:" + service + ":1"
    fields = "".join(f"<{key}>{escape(str(value))}</{key}>" for key, value in args.items())
    body = ('<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" '
            's:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">'
            f'<s:Body><u:{action} xmlns:u="{urn}">{fields}</u:{action}></s:Body></s:Envelope>')
    request = Request(url, body.encode(), {"Content-Type": 'text/xml; charset="utf-8"', "SOAPACTION": f'"{urn}#{action}"'})
    with urlopen(request, timeout=3) as response:
        result = ET.fromstring(response.read(2000000))[0][0]
    return {field.tag: field.text or "" for field in result}


def topology(host):
    try:
        state = soap(host, "ZoneGroupTopology", "GetZoneGroupState")
        for group in ET.fromstring(state["ZoneGroupState"]).iter("ZoneGroup"):
            members = [node for node in group.findall("ZoneGroupMember") if node.get("Invisible") != "1"]
            for node in members:
                if urlsplit(node.get("Location")).hostname == host:
                    return dict(id=node.attrib["UUID"], name=node.attrib["ZoneName"], group=group.attrib["Coordinator"],
                                members=sorted(m.attrib["UUID"] for m in members), host=host, online=True)
    except failures:
        pass
    if host in rooms:
        return {**rooms[host], "online": False}


def current_rooms():
    if not hosts:
        discover()
    with ThreadPoolExecutor(max_workers=4) as pool:
        current = [r for r in pool.map(topology, hosts) if r]
    rooms.update({r["host"]: r for r in current})
    return {r["id"]: r for r in current}


def transport(room, action, **args):
    return soap(room["host"], "AVTransport", action, InstanceID=0, **args)


def seconds(stamp):
    if not re.fullmatch(r"\d+:\d\d:\d\d", stamp):
        return 0
    h, m, s = map(int, stamp.split(":"))
    return h * 3600 + m * 60 + s


def cover(room, uri, slot="now"):
    if uri.startswith("/getaa?"):
        key = room["id"], slot
        if artwork.get(key, (None,))[0] != uri:
            artwork[key] = (uri, secrets.token_hex(8))
        return "/api/music/art?" + urlencode({"room": room["id"], "slot": slot, "v": artwork[key][1]})
    return uri if uri.startswith("https://") else ""


def read_room(room):
    info = {k: v for k, v in room.items() if k != "host"}
    if not room["online"]:
        return info
    try:
        for name in ("Volume", "Mute"):
            value = soap(room["host"], "RenderingControl", "Get" + name, InstanceID=0, Channel="Master")
            info[name.lower()] = int(value["Current" + name])
        if room["id"] == room["group"]:
            position = transport(room, "GetPositionInfo")
            media = transport(room, "GetMediaInfo")
            info["playing"] = transport(room, "GetTransportInfo")["CurrentTransportState"] in ("PLAYING", "TRANSITIONING")
            info["actions"] = [a.strip() for a in transport(room, "GetCurrentTransportActions")["Actions"].split(",")]
            uri = media["CurrentURI"]
            info["loaded"] = bool(uri)
            if uri.startswith("x-sonos-htastream:"):
                return dict(info, source="TV", title="TV audio", artist=room["name"], duration=0, elapsed=0)
            if uri == "x-rincon-queue:" + room["id"] + "#0":
                info["queueTrack"] = int(position["Track"] or 0)
                info["queueSize"] = media.get("NrTracks")
                info["autoplay"] = room["id"] in autoplay
            if "spotify:" in unquote(position["TrackURI"]):
                info["source"] = "Spotify"
            info["duration"] = seconds(position["TrackDuration"])
            info["elapsed"] = seconds(position["RelTime"])
            for data in (position["TrackMetaData"], media["CurrentURIMetaData"]):
                if not data.startswith("<"):
                    continue
                item = ET.fromstring(data)
                info["title"] = info.get("title") or item.findtext(".//{*}title") or ""
                info["artist"] = info.get("artist") or item.findtext(".//{*}creator") or item.findtext(".//{*}streamContent") or ""
                info["album"] = info.get("album") or item.findtext(".//{*}album") or ""
                info["art"] = info.get("art") or cover(room, item.findtext(".//{*}albumArtURI") or "")
    except failures:
        info["online"] = False
    return info


def browse(room, folder, start=0, count=200):
    return soap(room["host"], "ContentDirectory", "Browse", ObjectID=folder, BrowseFlag="BrowseDirectChildren",
                Filter="*", StartingIndex=start, RequestedCount=count, SortCriteria="")


def spotify_item(uri):
    kind, key = uri.split(":")[1:]
    prefix, code, media = {"track": ("", "00032020", "item.audioItem.musicTrack"),
                           "artist": ("x-rincon-cpcontainer:100e206c", "100c206c", "container.playlistContainer"),
                           "album": ("x-rincon-cpcontainer:1004206c", "00040000", "container.album.musicAlbum"),
                           "playlist": ("x-rincon-cpcontainer:1006206c", "1006206c", "container.playlistContainer")}[kind]
    if kind == "artist":
        kind = "artistTopTracks"
    encoded = f"spotify%3a{kind}%3a{key}"
    metadata = ('<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" '
                'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/">'
                f'<item id="{code}{encoded}" parentID="-1" restricted="true"><dc:title/>'
                f'<upnp:class>object.{media}</upnp:class><desc id="cdudn" nameSpace="urn:schemas-rinconnetworks-com:metadata-1-0/">'
                'SA_RINCON3079_X_#Svc3079-0-Token</desc></item></DIDL-Lite>')
    return prefix + encoded, metadata


def start(room, key, radio=False):
    if key.startswith("queue|"):
        _, player, version, index = key.split("|")
        number = int(index)
        if player != room["id"] or not 1 <= number <= 65535:
            raise ValueError()
        latest = browse(room, "Q:0", number - 1, 1)
        if latest["UpdateID"] != version or latest["NumberReturned"] != "1":
            raise RuntimeError("The queue changed. Refresh it and choose the song again.")
        queue = "x-rincon-queue:" + player + "#0"
        if transport(room, "GetMediaInfo")["CurrentURI"] != queue:
            transport(room, "SetAVTransportURI", CurrentURI=queue, CurrentURIMetaData="")
        transport(room, "Seek", Unit="TRACK_NR", Target=number)
        transport(room, "Play", Speed=1)
        return
    continuous = False
    if re.fullmatch(r"spotify:(track|artist|playlist|album):[a-zA-Z0-9]{22}", key):
        uri, metadata = spotify_item(key)
        continuous = "spotify" in accounts and (key.startswith(("spotify:track:", "spotify:artist:")) or
                                                (radio and key.startswith("spotify:playlist:")))
    elif key.startswith("radio:"):
        station = next((s for s in stations() if s["id"] == key), None)
        if not station:
            raise ValueError()
        with urlopen("https://api.somafm.com/" + key[6:] + ".pls", timeout=5) as response:
            playlist = response.read(16000).decode()
        stream = re.search(r"^File1=(https://[a-z0-9]+\.somafm\.com/[-a-z0-9]+)", playlist, re.M)
        if not stream:
            raise RuntimeError("This station has no available stream.")
        metadata = ('<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" '
                    'xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/">'
                    '<item id="-1" parentID="-1" restricted="true">'
                    f'<dc:title>{escape(station["title"])}</dc:title><dc:creator>SomaFM</dc:creator>'
                    f'<upnp:albumArtURI>{escape(station["art"])}</upnp:albumArtURI>'
                    '<upnp:class>object.item.audioItem.audioBroadcast</upnp:class></item></DIDL-Lite>')
        transport(room, "SetAVTransportURI", CurrentURI=stream[1], CurrentURIMetaData=metadata)
        transport(room, "Play", Speed=1)
        return
    else:
        folder, _, item_id = key.partition("|")
        if folder not in ("FV:2", "SQ:", "A:TRACKS"):
            raise ValueError()
        items = ET.fromstring(browse(room, folder)["Result"])
        item = next((item for item in items if item.get("id") == item_id), None)
        if item is None or not item.findtext("{*}res"):
            raise RuntimeError("This selection changed. Refresh the list and try again.")
        uri = item.findtext("{*}res")
        metadata = item.findtext("{*}resMD") or ""
        if uri.startswith(("x-sonosapi-stream:", "x-sonosapi-radio:", "x-rincon-mp3radio:", "http:", "https:", "x-sonosapi-hls:")):
            transport(room, "SetAVTransportURI", CurrentURI=uri, CurrentURIMetaData=metadata)
            transport(room, "Play", Speed=1)
            return
    try:
        added = transport(room, "AddURIToQueue", EnqueuedURI=uri, EnqueuedURIMetaData=metadata,
                          DesiredFirstTrackNumberEnqueued=0, EnqueueAsNext=0 if continuous else 1)
    except HTTPError:
        if continuous and key.startswith("spotify:artist:"):
            artist = spotify_get("artists/" + key.split(":")[2])
            songs = spotify_get("search", q=f'artist:"{artist["name"]}"', type="track", limit=8)
            for song in songs["tracks"]["items"]:
                if song and any(a["uri"] == key for a in song["artists"]):
                    return start(room, song["uri"])
        if key.startswith("spotify:"):
            raise RuntimeError("Sonos couldn’t add this item. Check that Spotify is linked in the Sonos app.")
        raise
    transport(room, "SetAVTransportURI", CurrentURI="x-rincon-queue:" + room["id"] + "#0", CurrentURIMetaData="")
    transport(room, "Seek", Unit="TRACK_NR", Target=added["FirstTrackNumberEnqueued"])
    transport(room, "Play", Speed=1)
    if continuous:
        try:
            added["UpdateID"] = browse(room, "Q:0", int(added["NewQueueLength"]) - 1, 1)["UpdateID"]
        except failures:
            return
        return added


def command(body):
    available = current_rooms()
    room = available.get(body.get("room"))
    action, value = body.get("action"), body.get("value")
    if not room or not room["online"]:
        raise RuntimeError("That room is offline. Check the speaker and try again.")
    if action in ("volume", "mute"):
        if type(value) is not int or not 0 <= value <= (100 if action == "volume" else 1):
            raise ValueError()
        name = action.title()
        return soap(room["host"], "RenderingControl", "Set" + name, InstanceID=0, Channel="Master",
                    **{"Desired" + name: value})
    if (room["members"] != body.get("members") or room["id"] != room["group"] or
            not all(available.get(i, {}).get("online") and available[i]["group"] == room["id"] for i in room["members"])):
        raise RuntimeError("The Sonos group changed. Check the rooms and try again.")
    if action in ("join", "separate"):
        other = available.get(value)
        if not other or not other["online"] or other == room:
            raise ValueError()
        if action == "join" and len(room["members"]) == len(other["members"]) == 1:
            autoplay.pop(room["id"], None)
            autoplay.pop(other["id"], None)
            return transport(other, "SetAVTransportURI", CurrentURI="x-rincon:" + room["id"], CurrentURIMetaData="")
        if action == "separate" and len(room["members"]) == 2 and value in room["members"]:
            autoplay.pop(room["id"], None)
            return transport(other, "BecomeCoordinatorOfStandaloneGroup")
        raise RuntimeError("The Sonos group changed. Check the rooms and try again.")
    if action == "start" and isinstance(value, str):
        added = start(room, value, body.get("radio") is True)
        autoplay.pop(room["id"], None)
        if added:
            autoplay[room["id"]] = added
            threading.Thread(target=continue_radio, args=(room, added), daemon=True).start()
        return
    if action in ("play", "pause", "previous", "next") and "sonos" in accounts:
        return cloud_playback(room, action)
    if action == "play":
        return transport(room, "Play", Speed=1)
    if action in ("pause", "stop", "previous", "next"):
        if action == "stop":
            autoplay.pop(room["id"], None)
        return transport(room, action.title())
    if action == "seek" and type(value) is int and 0 <= value < 86400:
        return transport(room, "Seek", Unit="REL_TIME", Target=f"{value // 3600}:{value // 60 % 60:02}:{value % 60:02}")
    raise ValueError()


def read_json(request):
    with urlopen(request, timeout=7) as response:
        return json.loads(response.read(3000000) or b"{}")


def save_accounts():
    temp = account_file.with_suffix(".tmp")
    with open(temp, "w", opener=lambda name, flags: os.open(name, flags, 0o600)) as file:
        json.dump(accounts, file)
    temp.replace(account_file)


def token(provider, client, **fields):
    url = sonos_login + "/access" if provider == "sonos" else "https://accounts.spotify.com/api/token"
    request = Request(url, urlencode(fields).encode())
    if client:
        auth = base64.b64encode(f"{client['key']}:{client['secret']}".encode()).decode()
        request.add_header("Authorization", "Basic " + auth)
    result = read_json(request)
    result["until"] = time.time() + int(result["expires_in"]) - 60
    return result


def cloud(client, path, post=False):
    headers = {"Authorization": "Bearer " + client["access_token"], "X-Sonos-Api-Key": client["key"],
               "Content-Type": "application/json"}
    return read_json(Request("https://api.ws.sonos.com/control/api/v1/" + path, b"{}" if post else None, headers))


def cloud_playback(room, action):
    with account_lock:
        client = accounts["sonos"]
        if client["until"] <= time.time():
            client.update(token("sonos", client, grant_type="refresh_token", refresh_token=client["refresh_token"]))
            save_accounts()
    groups = cloud(client, "households/" + quote(client["household"], safe="") + "/groups")["groups"]
    group = next((g for g in groups if g["coordinatorId"] == room["id"] and sorted(g["playerIds"]) == room["members"]), None)
    if not group:
        raise RuntimeError("Sonos reports a different group. Refresh and check the rooms.")
    method = {"next": "skipToNextTrack", "previous": "skipToPreviousTrack"}.get(action, action)
    return cloud(client, "groups/" + quote(group["id"], safe="") + "/playback/" + method, True)


def connect(body):
    provider = body.get("provider")
    if provider not in ("sonos", "spotify"):
        raise ValueError()
    if body.get("disconnect") is True:
        accounts.pop(provider, None)
        if provider == "sonos":
            pending.clear()
        else:
            spotify_token.clear()
            spotify_pending.clear()
        save_accounts()
        return {}
    if not all(isinstance(body.get(k), str) and body[k].strip() for k in ("key", "secret")):
        raise ValueError()
    client = {k: body[k].strip() for k in ("key", "secret")}
    if provider == "spotify":
        spotify_token.update(token("spotify", client, grant_type="client_credentials"))
        spotify_pending.clear()
        accounts["spotify"] = client
        save_accounts()
        return {}
    redirect = body.get("redirect", "")
    parsed = urlsplit(redirect)
    if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.path != "/api/music/callback"
            or parsed.query or parsed.fragment):
        raise RuntimeError("Enter the registered HTTPS address ending in /api/music/callback.")
    nonce = secrets.token_urlsafe(32)
    pending.clear()
    pending[nonce] = dict(client, redirect=redirect, until=time.time() + 600)
    return {"url": sonos_login + "?" + urlencode(dict(client_id=client["key"], state=nonce, redirect_uri=redirect,
                                                      response_type="code", scope="playback-control-all"))}


def callback(handler, args):
    with account_lock:
        nonce = args.get("state", [""])[0]
        client = pending.get(nonce)
        if not handler.valid_host() and (not client or handler.headers.get("Host") != urlsplit(client["redirect"]).netloc):
            return handler.send_error(403)
        pending.pop(nonce, None)
        if not client or client["until"] < time.time() or not args.get("code"):
            return handler.send_error(400, "Sign-in expired or cancelled. Return to Music to reconnect.")
        try:
            client.update(token("sonos", client, grant_type="authorization_code", code=args["code"][0],
                                redirect_uri=client["redirect"]))
            local_ids = set(current_rooms())
            for home in cloud(client, "households")["households"]:
                group_list = cloud(client, "households/" + quote(home["id"], safe="") + "/groups")
                if any(p["id"] in local_ids for p in group_list["players"]):
                    client["household"] = home["id"]
                    accounts["sonos"] = client
                    save_accounts()
                    handler.send_response(200)
                    handler.send_header("Content-Type", "text/plain; charset=utf-8")
                    handler.end_headers()
                    return handler.wfile.write(b"Sonos connected. Close this tab and return to Music.")
            return handler.send_error(409, "This account does not include the local Sonos rooms.")
        except failures:
            return handler.send_error(502, "Could not verify the Sonos account. Return to Music and try again.")


def spotify_login(h, body):
    client = accounts.get("spotify")
    if not client:
        raise RuntimeError("Set up Spotify search on the host Mac first.")
    spotify_pending.clear()
    if body.get("disconnect") is True:
        client.pop("library", None)
        save_accounts()
        return h.reply({"ok": True})
    host = h.headers["Host"]
    if not re.fullmatch(r"127\.0\.0\.1:\d{1,5}", host):
        raise RuntimeError("Open Music using 127.0.0.1 on the host Mac to sign in.")
    redirect = "http://" + host + "/callback"
    state, verifier = secrets.token_urlsafe(32), secrets.token_urlsafe(48)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    spotify_pending.update(state=state, verifier=verifier, redirect=redirect, until=time.time() + 600)
    url = "https://accounts.spotify.com/authorize?" + urlencode(dict(
        client_id=client["key"], response_type="code", redirect_uri=redirect, state=state,
        scope="playlist-read-private playlist-read-collaborative", code_challenge_method="S256", code_challenge=challenge))
    return h.reply({"url": url}, cookie=f"hb_spotify={state}; Path=/callback; HttpOnly; SameSite=Lax; Max-Age=600")


def spotify_callback(h, args):
    with account_lock:
        state = spotify_pending.get("state")
        if (h.server.server_port != 8788 or not state or state != args.get("state", [None])[0]
                or h.headers["Host"] != urlsplit(spotify_pending["redirect"]).netloc
                or f"hb_spotify={state}" not in h.headers.get("Cookie", "").split("; ")):
            return h.send_error(403, "Return to Music on the host Mac and sign in again.")
        login = spotify_pending.copy()
        spotify_pending.clear()
        status = "cancelled" if "error" in args else "expired"
        if login["until"] > time.time() and args.get("code"):
            try:
                client = accounts["spotify"]
                auth = token("spotify", None, grant_type="authorization_code", client_id=client["key"],
                             code=args["code"][0], redirect_uri=login["redirect"], code_verifier=login["verifier"])
                if auth.get("refresh_token") and auth.get("access_token"):
                    client["library"] = auth
                    save_accounts()
                    status = "connected"
                else:
                    status = "failed"
            except failures:
                status = "failed"
    h.send_response(303)
    h.send_header("Set-Cookie", "hb_spotify=; Path=/callback; HttpOnly; SameSite=Lax; Max-Age=0")
    h.send_header("Location", "/?playlists=" + status + "#music")
    h.end_headers()


def spotify_playlists(offset):
    if not 0 <= offset <= 100000:
        raise ValueError()
    with account_lock:
        client = accounts.get("spotify", {})
        auth = client.get("library")
        page = dict(pins=accounts.get("pins", []), items=[], linked=bool(auth))
        if not auth:
            return page
        url = "https://api.spotify.com/v1/me/playlists?" + urlencode(dict(limit=50, offset=offset))
        try:
            if auth["until"] <= time.time():
                auth.update(token("spotify", None, grant_type="refresh_token", client_id=client["key"],
                                  refresh_token=auth["refresh_token"]))
                save_accounts()
            data = read_json(Request(url, headers={"Authorization": "Bearer " + auth["access_token"]}))
        except HTTPError as error:
            if error.code == 401 or (error.code == 400 and error.url == "https://accounts.spotify.com/api/token"):
                client.pop("library", None)
                save_accounts()
                page.update(linked=False, message="Sign in again on the host Mac to refresh your playlists.")
            elif error.code == 403:
                page["message"] = "Spotify denied library access. Check the app’s users and playlist permissions."
            else:
                page["message"] = "Spotify couldn’t load your playlists. Try refreshing in a minute."
            return page
        except failures:
            page["message"] = "Spotify is unavailable. You can still use pinned links."
            return page
    for item in data["items"]:
        if not item or not re.fullmatch(r"spotify:playlist:[a-zA-Z0-9]{22}", item.get("uri") or ""):
            continue
        images, owner = item.get("images") or [], item.get("owner") or {}
        page["items"].append(dict(id=item["uri"], title=item["name"], artist=owner.get("display_name") or "Spotify",
                                  art=images[0]["url"] if images else "", fromSpotify=owner.get("id") == "spotify"))
    if data.get("next") and data["items"] and offset + len(data["items"]) <= 100000:
        page["next"] = offset + len(data["items"])
    return page


def pin_playlist(body):
    value = body.get("link")
    if not isinstance(value, str):
        raise ValueError()
    match = re.fullmatch(r"(?:https://open\.spotify\.com/(?:intl-[a-z]+/)?playlist/|spotify:playlist:)([a-zA-Z0-9]{22})/?(?:[?#].*)?", value.strip())
    if not match:
        raise RuntimeError("Paste a Spotify playlist link or playlist URI.")
    uri = "spotify:playlist:" + match[1]
    remove = body.get("remove") is True
    if not remove:
        try:
            item = search(uri)[0]
        except failures:
            raise RuntimeError("Spotify couldn’t open this playlist. Check its sharing link and try again.")
    with account_lock:
        pins = [p for p in accounts.get("pins", []) if p["id"] != uri]
        if not remove:
            pins.insert(0, item)
        accounts["pins"] = pins
        save_accounts()
        return {"ok": True}


def spotify_get(path, **params):
    with account_lock:
        if "spotify" not in accounts:
            return {}
        if spotify_token.get("until", 0) <= time.time():
            spotify_token.update(token("spotify", accounts["spotify"], grant_type="client_credentials"))
        auth = spotify_token["access_token"]
    url = "https://api.spotify.com/v1/" + path + "?" + urlencode(dict(market="US", **params))
    return read_json(Request(url, headers={"Authorization": "Bearer " + auth}))


def spotify_radio(seed):
    name = seed["name"] + " Radio"
    data = spotify_get("search", q=name, type="playlist", limit=1, best_match="true")
    for mix in data.get("best_match", {}).get("items", []):
        if (not mix or (mix.get("owner") or {}).get("id") != "spotify"
                or not re.fullmatch(r"spotify:playlist:[a-zA-Z0-9]{22}", mix.get("uri") or "")):
            continue
        images = mix.get("images") or []
        art = images[0]["url"] if images else ""
        source = re.search(r"/radio/(track|artist)/([a-zA-Z0-9]{22})/", art)
        if source:
            if seed["uri"] != f"spotify:{source[1]}:{source[2]}":
                continue
        elif not seed["uri"].startswith("spotify:artist:") or mix["name"].casefold() != name.casefold():
            continue
        return dict(id=mix["uri"], title=mix["name"], artist="Spotify Radio", art=art, radio=True)


def continue_radio(room, added):
    player = room["id"]
    try:
        first = int(added["FirstTrackNumberEnqueued"])
        last = int(added["NewQueueLength"])
        version = added["UpdateID"]
        while autoplay.get(player) is added:
            state = transport(room, "GetTransportInfo")["CurrentTransportState"]
            if state in ("PAUSED_PLAYBACK", "TRANSITIONING"):
                time.sleep(2)
                continue
            if state != "PLAYING":
                return
            media = transport(room, "GetMediaInfo")
            if media["CurrentURI"] != "x-rincon-queue:" + player + "#0" or int(media["NrTracks"]) != last:
                return
            position = transport(room, "GetPositionInfo")
            number = int(position["Track"])
            if not first <= number <= last:
                return
            if number < last:
                time.sleep(5)
                continue
            match = re.search(r"spotify:track:([a-zA-Z0-9]{22})", unquote(position["TrackURI"]))
            if not match:
                return
            track = spotify_get("tracks/" + match[1])
            station = spotify_radio(track)
            if not station and " - " in track["name"]:
                station = spotify_radio(dict(track, name=track["name"].split(" - ", 1)[0]))
            if not station:
                station = spotify_radio(track["artists"][0])
            if not station:
                return
            uri, metadata = spotify_item(station["id"])
            with commands:
                if autoplay.get(player) is not added or topology(room["host"]) != room:
                    return
                if (transport(room, "GetMediaInfo")["CurrentURI"] != media["CurrentURI"]
                        or browse(room, "Q:0", last - 1, 1)["UpdateID"] != version):
                    return
                if transport(room, "GetTransportInfo")["CurrentTransportState"] != "PLAYING":
                    continue
                current = transport(room, "GetPositionInfo")
                if current["Track"] != position["Track"] or current["TrackURI"] != position["TrackURI"]:
                    continue
                result = soap(room["host"], "Queue", "AddURI", QueueID=0, UpdateID=version,
                              EnqueuedURI=uri, EnqueuedURIMetaData=metadata, DesiredFirstTrackNumberEnqueued=0,
                              EnqueueAsNext=0)
                count = int(result["NumTracksAdded"])
                if (count <= 0 or int(result["NewQueueLength"]) != last + count
                        or int(result["FirstTrackNumberEnqueued"]) != last + 1):
                    return
                version = result["NewUpdateID"]
                queued = browse(room, "Q:0", last, 1)
                if queued["UpdateID"] != version:
                    return
                following = ET.fromstring(queued["Result"]).findtext(".//{*}res") or ""
                if count > 1 and match[0] in unquote(following):
                    removed = transport(room, "RemoveTrackRangeFromQueue", UpdateID=version,
                                        StartingIndex=last + 1, NumberOfTracks=1)
                    version = removed["NewUpdateID"]
                    count -= 1
                last += count
    except failures:
        pass
    finally:
        with commands:
            if autoplay.get(player) is added:
                autoplay.pop(player)


def search(query):
    link = re.fullmatch(r"(?:https://open\.spotify\.com/(?:intl-[a-z]+/)?|spotify:)(track|artist|album|playlist)[/:]([a-zA-Z0-9]{22})(?:\?.*)?", query)
    if link:
        kind, key = link.groups()
        data = read_json("https://open.spotify.com/oembed?" + urlencode({"url": f"https://open.spotify.com/{kind}/{key}"}))
        return [dict(id=f"spotify:{kind}:{key}", title=data["title"], artist="Spotify · " + kind.title(),
                     art=data.get("thumbnail_url"))]
    results = spotify_get("search", q=query, type="track,artist,album,playlist", limit=8, best_match="true")
    artists = [a for a in results.get("artists", {}).get("items", []) if a]
    best = results.get("best_match", {}).get("items") or []
    term = query.casefold()
    match = next((a for a in artists if a["name"].casefold() in (term, term.removesuffix(" radio"))), None)
    if not match and best and best[0] and best[0]["type"] == "artist":
        match = best[0]
    items = []
    station = None
    if match:
        images = match.get("images") or []
        items.append(dict(id=match["uri"], title=match["name"], artist="Artist", art=images[0]["url"] if images else ""))
        try:
            station = spotify_radio(match)
            if station:
                items.insert(0 if term.endswith(" radio") else 1, station)
        except failures:
            pass
    for kind in ("tracks", "artists", "albums", "playlists"):
        for item in results.get(kind, {}).get("items", []):
            if not item or (station and item["uri"] == station["id"]) or (match and item["uri"] == match["uri"]):
                continue
            images = item.get("album", item).get("images") or []
            artist = "Artist" if kind == "artists" else ", ".join(a["name"] for a in item.get("artists", []))
            items.append(dict(id=item["uri"], title=item["name"], artist=artist or "Playlist",
                              art=images[0]["url"] if images else ""))
    return items


radio = []


def stations():
    if not radio:
        channels = read_json("https://somafm.com/channels.json")["channels"]
        radio[:] = [dict(id="radio:" + c["id"], title=c["title"], artist=c["genre"], art=c.get("largeimage", ""))
                    for c in channels if re.fullmatch(r"[a-z0-9]+", c["id"])]
    return radio


def dispatch(h, route, body=None):
    args = parse_qs(urlsplit(h.path).query)
    local = h.server.server_port == 8788 and h.headers["Host"].split(":")[0] in ("127.0.0.1", "localhost")
    try:
        if body is not None:
            if route == "pin":
                return h.reply(pin_playlist(body))
            if route in ("connect", "spotify-login"):
                if not local:
                    return h.reply({"error": "Open Music on the host Mac to connect accounts."}, 403)
                with account_lock:
                    if route == "spotify-login":
                        return spotify_login(h, body)
                    return h.reply(connect(body))
            if route == "command":
                with commands:
                    command(body)
                return h.reply({"ok": True})
            return h.reply({"error": "Unknown music command."}, 404)
        if route == "state":
            with ThreadPoolExecutor(max_workers=4) as pool:
                players = list(pool.map(read_room, current_rooms().values()))
            return h.reply(dict(rooms=players, local=local, sonos="sonos" in accounts, spotify="spotify" in accounts,
                                playlists="library" in accounts.get("spotify", {})))
        if route == "playlists":
            return h.reply(spotify_playlists(int(args.get("offset", ["0"])[0])))
        if route == "art":
            key = args["room"][0]
            uri, version = artwork[key, args["slot"][0]]
            room = next((r for r in rooms.copy().values() if r["id"] == key), None)
            if not room or args["v"][0] != version:
                return h.send_error(404)
            with urlopen(f"http://{room['host']}:1400{uri}", timeout=4) as image:
                mime = image.headers.get_content_type()
                data = image.read(4000001)
            if mime not in ("image/jpeg", "image/png", "image/webp") or len(data) > 4000000:
                return h.send_error(404)
            h.send_response(200)
            h.send_header("Content-Type", mime)
            h.send_header("Content-Length", str(len(data)))
            h.end_headers()
            return h.wfile.write(data)
        if route == "search":
            return h.reply(search(args["q"][0][:500]))
        if route == "radio":
            return h.reply(stations())
        if route == "queue":
            room = current_rooms().get(args["room"][0])
            if not room or not room["online"] or room["group"] != room["id"]:
                raise RuntimeError("Select an available Sonos room to see its queue.")
            number = int(transport(room, "GetPositionInfo")["Track"] or 0)
            offset = max(0, number - 1) // 200 * 200
            reply = browse(room, "Q:0", offset)
            items = []
            for index, item in enumerate(ET.fromstring(reply["Result"]), offset + 1):
                items.append(dict(id=f"queue|{room['id']}|{reply['UpdateID']}|{index}", number=index,
                                  title=item.findtext("{*}title") or f"Track {index}",
                                  artist=item.findtext("{*}creator") or item.findtext("{*}album") or "Sonos",
                                  art=cover(room, item.findtext("{*}albumArtURI") or "", str(index))))
            return h.reply({"items": items, "total": int(reply["TotalMatches"])})
        if route == "library":
            room = next((r for r in current_rooms().values() if r["online"]), None)
            if not room:
                raise RuntimeError("Connect a Sonos room to browse your library.")
            items = []
            for folder in ("FV:2", "SQ:", "A:TRACKS"):
                for item in ET.fromstring(browse(room, folder)["Result"]):
                    if not item.findtext("{*}res"):
                        continue
                    items.append(dict(id=folder + "|" + item.attrib["id"], title=item.findtext("{*}title"),
                                      artist=item.findtext("{*}creator") or item.findtext("{*}description") or "Sonos",
                                      art=item.findtext("{*}albumArtURI") or ""))
            return h.reply(items)
        return h.reply({"error": "Unknown music request."}, 404)
    except RuntimeError as error:
        return h.reply({"error": str(error)}, 409)
    except (TypeError, ValueError, KeyError, IndexError):
        return h.reply({"error": "Check the music selection and try again."}, 400)
    except (OSError, ET.ParseError):
        message = {"connect": "Couldn’t connect. Check the app credentials and try again.",
                   "spotify-login": "Couldn’t save Spotify access. Try again from the host Mac.",
                   "pin": "Couldn’t save pinned playlists on the host Mac.",
                   "radio": "Radio stations are unavailable right now.",
                   "search": "Spotify couldn’t complete that search. Check the link or try again."}
        return h.reply({"error": message.get(route, "Sonos didn’t respond. Check the selected room and source.")}, 503)
