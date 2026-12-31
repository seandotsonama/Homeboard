import json
import os
import re
import socket
import threading
import time
from http.client import HTTPException
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from ipaddress import IPv4Address, IPv4Network
from pathlib import Path
from subprocess import SubprocessError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen
from xml.etree import ElementTree

import ai
import blink_cameras
import climate
import household_calendar
import lights
import sonos

file = Path("/data/home.json")
state_lock = threading.Lock()
settings_lock = threading.Lock()
initial = {
    "revision": 0,
    "layout": {"rows": [[["weather", 4], ["radar", 4], ["notes", 4]], [["timer", 4], ["cameras", 4], ["upcoming", 4]]], "split": 50},
    "place": {"name": "Bradenton, FL", "lat": 27.49893, "lon": -82.57482},
    "notes": [
        {"title": "Dinner on the patio", "text": "Friday at 6. Pick up limes on the way home.", "color": "yellow", "pinned": True},
        {"title": "Pool service", "text": "Leave the side gate unlocked Thursday morning.", "color": "mint", "pinned": False},
        {"title": "Grocery run", "text": "Coffee beans, sourdough, eggs and olive oil.", "color": "blue", "pinned": False},
    ]
}
state = json.loads(file.read_text()) if file.exists() else initial
state.pop("topic", None)
state.get("versions", {}).pop("topic", None)
for row in state["layout"]["rows"]:
    for cell in row:
        if cell[0] == "news":
            cell[0] = "climate"
if ("version" not in state["layout"] and state["layout"]["rows"] ==
        [initial["layout"]["rows"][0], [["timer", 4], ["cameras", 4]]]):
    state["layout"] = {**state["layout"], "rows": initial["layout"]["rows"]}
cache = {}
cache_lock = threading.Lock()


def fetch(url, ttl):
    with cache_lock:
        entry = cache.get(url)
    if entry and time.monotonic() - entry[0] < ttl:
        return entry[1]
    request = Request(url, headers={"User-Agent": "Homeboard/1.0 (personal home dashboard)"})
    with urlopen(request, timeout=9) as response:
        raw = response.read(2000000)
    data = json.loads(raw)
    with cache_lock:
        if len(cache) >= 80:
            cache.pop(next(iter(cache)))
        cache[url] = (time.monotonic(), data)
    return data


def valid_place(place):
    return (isinstance(place["name"], str) and 0 < len(place["name"]) <= 110 and
            -85 <= place["lat"] <= 85 and -180 <= place["lon"] <= 180)


def valid_changes(changes):
    if not isinstance(changes, dict) or not changes or changes.keys() - {"notes", "layout", "place"}:
        return False
    if "place" in changes and not valid_place(changes["place"]):
        return False
    if "notes" in changes:
        notes = changes["notes"]
        if not isinstance(notes, list) or len(notes) > 100:
            return False
        for note in notes:
            member = note.get("member")
            if member is not None and (not isinstance(member, dict) or set(member) != {"name", "color"}
                                       or not isinstance(member["name"], str) or not 1 <= len(member["name"]) <= 40
                                       or member["color"] not in household_calendar.event_colors):
                return False
            if "id" in note and not re.fullmatch(r"[0-9a-f]{64}", note["id"]):
                return False
            title, text = note["title"], note["text"]
            if not (isinstance(title, str) and title.strip() and isinstance(text, str) and
                    len(title + ("\n" + text if text else "")) <= 1666 and
                    note["color"] in ("yellow", "mint", "blue", "rose", "lilac") and isinstance(note["pinned"], bool)):
                return False
    if "layout" in changes:
        layout = changes["layout"]
        rows = layout["rows"]
        if not 32 <= layout["split"] <= 68 or not 1 <= len(rows) <= 2:
            return False
        seen = set()
        for row in rows:
            total = sum(w for _, w in row)
            spare_third = len(row) == 2 and abs(total - 8) <= .01
            if not 1 <= len(row) <= 3 or not (spare_third or abs(total - 12) <= .01):
                return False
            for key, width in row:
                if key in seen or key not in ("weather", "climate", "cameras", "notes", "radar", "calendar", "timer", "upcoming", "lights") or not 3 <= width <= 12:
                    return False
                seen.add(key)
    return True


def save_changes(changes, revision):
    global state
    versions = state.get("versions", {key: state["revision"] for key in initial if state[key] != initial[key]})
    if not isinstance(revision, int) or not 0 <= revision <= state["revision"]:
        raise ValueError()
    if any(versions.get(key, 0) > revision and changes[key] != state[key] for key in changes):
        return None
    number = state["revision"] + 1
    updated = {**state, **changes, "revision": number,
               "versions": {**versions, **dict.fromkeys(changes, number)}}
    temp = file.with_suffix(".tmp")
    temp.write_text(json.dumps(updated, allow_nan=False))
    temp.replace(file)
    state = updated
    return updated


def add_text_notes(pending):
    sticky_colors = {"1": "lilac", "2": "mint", "3": "lilac", "4": "rose", "5": "yellow", "6": "yellow",
                     "7": "blue", "8": "blue", "9": "blue", "10": "mint", "11": "rose"}
    with state_lock:
        notes = state["notes"]
        existing = {note.get("id") for note in notes}
        remaining = {key: item for key, item in pending.items() if key not in existing}
        incoming = []
        for key in list(remaining)[:100 - len(notes)]:
            item = remaining.pop(key)
            title, _, text = item["content"].partition("\n")
            member = item["member"]
            incoming.append({"id": key, "title": title, "text": text,
                             "member": member, "pinned": False, "color": sticky_colors[member["color"]] if member else "yellow"})
        if incoming:
            combined = sorted(incoming + notes, key=lambda n: not n["pinned"])
            save_changes({"notes": combined}, state["revision"])
        return remaining


def adb(*services):
    with (socket.create_connection(("host.docker.internal", 5037), timeout=7) as connection,
          connection.makefile("rb") as response):
        for service in services:
            connection.sendall(f"{len(service):04x}{service}".encode("ascii"))
            if response.read(4) != b"OKAY":
                raise OSError("Android connection unavailable")
        if services == ("host:devices-l",):
            return response.read(int(response.read(4), 16)).decode()
        return response.read(2000000)


def frame_control(control_id, level):
    frames = re.findall(r"^\S+\s+device .*\bmodel:rk3562_15_inch\b.*\btransport_id:(\d+)", adb("host:devices-l"), re.M)
    if len(frames) != 1:
        return None
    transport = "host:transport-id:" + frames[0]
    focused = ("dumpsys window | grep mCurrentFocus | "
               "grep -F ' de.ozerov.fully/de.ozerov.fully.FullyActivity}' >/dev/null && ")

    def screen(action="", guard=focused):
        xml = adb(transport, "exec:" + guard + action + "uiautomator dump /dev/tty")
        return ElementTree.fromstring(xml[xml.index(b"<hierarchy"):xml.index(b"</hierarchy>") + len(b"</hierarchy>")])

    def center(node):
        left, top, right, bottom = map(int, re.findall(r"\d+", node.get("bounds", "")))
        return (left + right) // 2, (top + bottom) // 2

    page = screen()
    view = page.find(".//node[@package='de.ozerov.fully'][@class='android.webkit.WebView']")
    volume = control_id.startswith("frame-volume-")
    kind = "SeekBar" if volume else "Button"
    if view is None or view.find(f".//node[@resource-id='{control_id}'][@class='android.widget.{kind}']") is None:
        return None
    if volume:
        change = "" if level is None else f" --set {level}"
        result = adb(transport, f"exec:{focused}cmd media_session volume --stream 3{change} --get")
        actual = re.search(rb"volume is (\d+) in range \[0\.\.(\d+)\]", result)
        if not actual:
            return None
        return {"level": int(actual[1]), "max": int(actual[2])}
    x, y = center(view)
    menu = screen(f"input swipe 1 {y} {x} {y} 350 && ")
    settings = menu.find(".//node[@resource-id='de.ozerov.fully:id/drawerPane']"
                         "//node[@resource-id='de.ozerov.fully:id/title'][@text='Settings']")
    if settings is None:
        return None
    if control_id.startswith("android-settings-"):
        result = adb(transport, "exec:" + focused + "input keyevent KEYCODE_BACK && "
                     "dumpsys activity activities | grep -F 'mLockTaskModeState=NONE' >/dev/null && "
                     "am start -W -a android.settings.SETTINGS -p com.android.settings")
        if b"Status: ok" in result and b"Activity: com.android.settings/" in result:
            return {"opened": True}
        return None
    x, y = center(settings)
    if control_id.startswith("sleep-settings-"):
        preferences = screen(f"input tap {x} {y} && ")
        title = ".//node[@package='de.ozerov.fully'][@resource-id='android:id/title']"
        power = preferences.find(title + "[@text='Power Settings']")
        if power is None:
            listing = preferences.find(".//node[@package='de.ozerov.fully'][@resource-id='android:id/list']")
            if listing is None or preferences.find(".//node[@resource-id='de.ozerov.fully:id/search_src_text']") is None:
                return None
            x, y = center(listing)
            preferences = screen(f"input swipe {x} {3 * y // 2} {x} {y // 2} 550 && ")
            power = preferences.find(title + "[@text='Power Settings']")
        if power is None:
            return None
        x, y = center(power)
        panel = screen(f"input tap {x} {y} && ")
        schedule = panel.find(title + "[@text='Schedule Wakeup and Sleep (PLUS)']")
        if schedule is None:
            return None
        x, y = center(schedule)
        power_focus = ("dumpsys window | grep mCurrentFocus | "
                       "grep -F ' Power Settings}' >/dev/null && ")
        dialog = screen(f"input tap {x} {y} && ", power_focus)
        if dialog.find(".//node[@resource-id='de.ozerov.fully:id/schedule_list']") is not None:
            return {"opened": True}
        return None
    if adb(transport, f"exec:{focused}input tap {x} {y} && echo ok").strip() == b"ok":
        return {"opened": True}


class Handler(SimpleHTTPRequestHandler):
    display_ip = os.getenv("HOMEBOARD_DISPLAY_IP") or None
    if display_ip and IPv4Address(display_ip) not in IPv4Network("100.64.0.0/10"):
        raise ValueError("HOMEBOARD_DISPLAY_IP must be the Mac's Tailscale IPv4 address.")

    def __init__(self, *args):
        super().__init__(*args, directory="public")

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "strict-origin-when-cross-origin")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", "default-src 'self'; img-src 'self' data: https://tile.openstreetmap.org https://tilecache.rainviewer.com https://i.scdn.co https://mosaic.scdn.co https://*.spotifycdn.com https://api.somafm.com https://somafm.com; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        self.send_header("Cache-Control", "private, max-age=86400" if self.path.endswith(".png") and not self.path.startswith("/api/") else "no-store")
        super().end_headers()

    def log_request(self, code="-", size="-"):
        if not self.path.startswith(("/api/blink/", "/api/music/", "/api/calendar", "/api/climate/", "/api/ai", "/auth/", "/callback", "/?")):
            super().log_request(code, size)

    def reply(self, data, status=200, cookie=None):
        body = json.dumps(data, allow_nan=False).encode()
        self.send_response(status)
        if cookie:
            self.send_header("Set-Cookie", cookie)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def valid_host(self):
        host = self.headers.get("Host", "").split(":")[0]
        return host in {"127.0.0.1", "localhost"} or (self.server.server_port == 8787 and host == self.display_ip)

    def local_admin(self):
        return self.server.server_port == 8788 and re.fullmatch(
            r"(?:127\.0\.0\.1|localhost)(?::[0-9]{1,5})?", self.headers["Host"])

    def member_editor(self):
        origin = "http://" + self.headers["Host"]
        page = self.headers.get("Referer", "").partition("?")[0]
        return page in (origin + "/", origin + "/index.html", origin + "/editor")

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path == "/api/music/callback":
            return sonos.callback(self, parse_qs(url.query))
        if not self.valid_host():
            return self.send_error(403)
        if url.path == "/api/ai":
            return self.reply(ai.status(self.local_admin()))
        if url.path == "/auth/callback":
            if not self.local_admin():
                return self.reply({"error": "Sign in on the Homeboard Mac."}, 403)
            result = ai.finish_login(parse_qs(url.query))
            self.send_response(303)
            self.send_header("Location", "/?ai=" + result)
            self.send_header("Content-Length", "0")
            return self.end_headers()
        if url.path == "/callback":
            return sonos.spotify_callback(self, parse_qs(url.query))
        if url.path == "/api/lights":
            return self.reply(lights.status())
        if url.path in ("/api/climate/fan", "/api/climate/nest"):
            fan = url.path.endswith("/fan")
            try:
                return self.reply(climate.fan() if fan else climate.nest())
            except (ValueError, OSError):
                return self.reply({"error": "Bond is unavailable." if fan else "Nest is unavailable."}, 503)
        if url.path in ("/climate-setup", "/api/climate/setup", "/api/climate/callback"):
            if not self.local_admin():
                return self.reply({"error": "Open climate setup on the host Mac."}, 403)
            if url.path == "/api/climate/setup":
                return self.reply({"host": climate.settings.get("bond", {}).get("host", ""),
                                   "nest": "nest" in climate.settings})
            if url.path == "/api/climate/callback":
                status = climate.finish_login(parse_qs(url.query), self.headers["Host"])
                self.send_response(303)
                self.send_header("Location", "/climate-setup?nest=" + status)
                self.send_header("Content-Length", "0")
                return self.end_headers()
            self.path = "/index.html"
            return super().do_GET()
        if url.path.startswith("/api/music/"):
            return sonos.dispatch(self, url.path.removeprefix("/api/music/"))
        args = parse_qs(url.query)
        if url.path == "/api/calendar/members":
            if not self.member_editor():
                return self.reply({"error": "Open User management from Homeboard Settings."}, 403)
            return self.reply(household_calendar.member_settings(local=self.local_admin()))
        if url.path == "/api/calendar/upcoming":
            return self.reply(household_calendar.calendar_data(None))
        if url.path == "/api/calendar":
            try:
                data = household_calendar.calendar_data(args.get("month", [""])[0])
            except ValueError:
                return self.reply({"error": "Choose a valid calendar month."}, 400)
            return self.reply(data)
        if url.path in ("/api/calendar/setup", "/calendar-setup", "/calendar-members") or (url.path == "/" and "state" in args):
            if not self.local_admin():
                return self.reply({"error": "Open calendar setup on the host Mac."}, 403)
            if url.path == "/api/calendar/setup":
                return self.reply(household_calendar.setup_data())
            if url.path == "/":
                status = household_calendar.finish_login(args)
                self.send_response(303)
                self.send_header("Location", "/calendar-setup?google=" + status)
                self.send_header("Content-Length", "0")
                return self.end_headers()
            self.path = "/index.html"
            return super().do_GET()
        if url.path.startswith("/api/blink/"):
            return blink_cameras.dispatch(self, url.path)
        if url.path in ("/", "/editor", "/display", "/blink"):
            self.path = "/index.html"
            return super().do_GET()
        if url.path == "/api/state":
            return self.reply({**state, "members": household_calendar.calendar_members()})
        if not url.path.startswith("/api/"):
            return super().do_GET()
        try:
            if url.path == "/api/places":
                name = args.get("q", [""])[0].strip()[:70]
                if len(name) < 2:
                    return self.reply([])
                query = urlencode({"name": name, "count": 7, "language": "en"})
                body = fetch("https://geocoding-api.open-meteo.com/v1/search?" + query, 3600)
                places = [{"name": ", ".join(dict.fromkeys(filter(None, [r["name"], r.get("admin1"), r.get("country_code")]))),
                           "lat": r["latitude"], "lon": r["longitude"]} for r in body.get("results", [])]
                return self.reply([place for place in places if valid_place(place)])
            if url.path == "/api/weather":
                where = state["place"]
                query = urlencode({"latitude": where["lat"], "longitude": where["lon"],
                    "current": "temperature_2m,apparent_temperature,weather_code,is_day,wind_speed_10m,relative_humidity_2m",
                    "daily": "temperature_2m_min,temperature_2m_max,weather_code,precipitation_probability_max,sunrise,sunset",
                    "hourly": "temperature_2m,weather_code,is_day,precipitation_probability",
                    "minutely_15": "rain,showers", "forecast_minutely_15": 7,
                    "temperature_unit": "fahrenheit", "wind_speed_unit": "mph", "timezone": "auto", "forecast_days": 7})
                return self.reply(fetch("https://api.open-meteo.com/v1/forecast?" + query, 600))
            if url.path == "/api/radar":
                body = fetch("https://api.rainviewer.com/public/weather-maps.json", 300)
                return self.reply(body["radar"]["past"][-13:])
        except (OSError, ValueError, KeyError) as reason:
            print("Feed error", url.path, str(reason))
            return self.reply({"error": "This feed is unavailable. Try again shortly."}, 503)
        self.send_error(404)

    def do_POST(self):
        browser = self.path in ("/api/browser-settings", "/api/android-settings", "/api/sleep-settings", "/api/frame-volume")
        event = self.path in ("/api/calendar/events", "/api/calendar/events/edit", "/api/calendar/events/delete")
        members = self.path == "/api/calendar/members"
        voice = self.path == "/api/ai/transcribe"
        setup = self.path in ("/api/ai/login", "/api/ai/logout", "/api/calendar/google", "/api/calendar/twilio", "/api/calendar/review",
                              "/api/climate/bond", "/api/climate/google")
        controls = self.path in ("/api/climate/fan", "/api/climate/nest")
        if (not self.valid_host() or self.headers.get("Origin") != "http://" + self.headers["Host"] or
                self.headers.get_content_type() != ("audio/webm" if voice else "application/json")):
            return self.reply({"error": "Submit this form from Homeboard."}, 403)
        if setup and not self.local_admin():
            return self.reply({"error": "Open setup on the host Mac."}, 403)
        if members and not self.member_editor():
            return self.reply({"error": "Open User management from Homeboard Settings."}, 403)
        if not (browser or event or members or setup or controls or voice or self.path in ("/api/lights", "/api/ai/ask")
                or self.path.startswith(("/api/blink/", "/api/music/"))):
            return self.send_error(404)
        try:
            size = int(self.headers.get("Content-Length", 0))
            if not 0 < size <= (1048576 if voice else 65536 if event else 16384 if setup or members else 4096):
                raise ValueError()
            body = self.rfile.read(size)
            if not voice:
                body = json.loads(body)
                if not isinstance(body, dict):
                    raise ValueError()
        except ValueError:
            return self.reply({"error": "Invalid Homeboard request."}, 400)
        if self.path.startswith("/api/ai/"):
            try:
                if voice:
                    return self.reply(ai.transcribe(body))
                if self.path == "/api/ai/login":
                    return self.reply({"url": ai.login(body, self.headers["Host"])})
                if self.path == "/api/ai/logout":
                    return self.reply(ai.logout())
                return self.reply(ai.ask(body, self.local_admin()))
            except (OSError, HTTPException, SubprocessError, json.JSONDecodeError, KeyError, TypeError):
                message = "Couldn’t transcribe that recording. Try typing." if voice else "AI couldn’t finish. Try again."
                return self.reply({"error": message}, 503)
            except ValueError as error:
                return self.reply({"error": str(error)}, 400)
        if controls or self.path in ("/api/climate/bond", "/api/climate/google"):
            try:
                if self.path == "/api/climate/google":
                    return self.reply({"url": climate.login(body, self.headers["Host"])})
                if self.path == "/api/climate/bond":
                    return self.reply(climate.pair_fan(body))
                return self.reply(climate.fan(body) if self.path.endswith("/fan") else climate.nest(body))
            except ValueError as reason:
                return self.reply({"error": str(reason)}, 400)
            except OSError:
                if self.path.endswith("/nest"):
                    return self.reply({"error": "Could not confirm the Nest setting. Check Google Home."}, 503)
                return self.reply({"error": "Could not confirm the fan setting. Check Bond Home."}, 503)
        if self.path == "/api/lights":
            name, on = body.get("name"), body.get("on")
            if not isinstance(name, str) or name not in lights.inventory or not isinstance(on, bool):
                return self.reply({"error": "Choose a light and an on or off state."}, 400)
            if lights.relay(name, on) is not on:
                return self.reply({"error": "Could not confirm the light's state."}, 503)
            return self.reply({"name": name, "on": on})
        if browser:
            control_id = body.get("id")
            if self.server.server_port != 8787 or not isinstance(control_id, str) or not re.fullmatch(
                    self.path.removeprefix("/api/") + r"-\d{1,10}-\d{1,10}-\d{1,10}", control_id):
                return self.reply({"error": "Use the controls on the Skylight."}, 403)
            level = body.get("level")
            if "level" in body and (self.path != "/api/frame-volume" or type(level) is not int or not 0 <= level <= 15):
                return self.reply({"error": "Choose a valid media volume."}, 400)
            try:
                with settings_lock:
                    result = frame_control(control_id, level)
            except (OSError, ValueError, ElementTree.ParseError):
                result = None
            if result:
                return self.reply(result)
            if self.path == "/api/frame-volume":
                return self.reply({"error": "Could not confirm the Skylight volume."}, 503)
            if self.path == "/api/android-settings":
                return self.reply({"error": "Could not open Android settings."}, 503)
            return self.reply({"error": "Could not open Fully Kiosk settings."}, 503)
        if event or members or setup:
            try:
                if self.path == "/api/calendar/google":
                    return self.reply({"url": household_calendar.login(body.get("installed"), self.headers["Host"])})
                if self.path == "/api/calendar/events":
                    household_calendar.add_event(body)
                elif event:
                    household_calendar.change_event(body, deleting=self.path.endswith("/delete"))
                elif self.path == "/api/calendar/twilio":
                    household_calendar.configure_sms(body)
                elif members:
                    household_calendar.configure_members(body)
                else:
                    household_calendar.resolve(body)
                return self.reply({"saved": True})
            except ValueError as reason:
                return self.reply({"error": str(reason)}, 400)
            except OSError:
                if event:
                    return self.reply({"error": "Google Calendar could not confirm the change. Try again."}, 502)
                return self.reply({"error": "Could not save calendar data on the host Mac."}, 500)
        if self.path.startswith("/api/music/"):
            return sonos.dispatch(self, self.path.removeprefix("/api/music/"), body)
        blink_cameras.dispatch(self, self.path, body)

    def do_PUT(self):
        if not self.valid_host() or self.path != "/api/state" or self.headers.get("Origin") != "http://" + self.headers["Host"]:
            return self.send_error(403)
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size < 512000:
                return self.send_error(413)
            payload = json.loads(self.rfile.read(size))
            changes = payload["changes"]
            if not valid_changes(changes):
                raise ValueError()
            if "layout" in changes:
                changes["layout"]["version"] = 2
            with state_lock:
                updated = save_changes(changes, payload["revision"])
            if updated is None:
                return self.reply({"error": "Another screen edited this item. Reload to see its latest version."}, 409)
            self.reply(updated)
        except (TypeError, AttributeError, ValueError, KeyError):
            self.reply({"error": "Check the entry and try saving again."}, 400)
        except OSError:
            self.reply({"error": "Could not save to the Docker volume."}, 500)


household_calendar.start(add_text_notes)
setup_server = ThreadingHTTPServer(("0.0.0.0", 8788), Handler)
threading.Thread(target=setup_server.serve_forever, daemon=True).start()
ThreadingHTTPServer(("0.0.0.0", 8787), Handler).serve_forever()
