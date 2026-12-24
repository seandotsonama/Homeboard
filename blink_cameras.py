import asyncio
import base64
import contextlib
import hashlib
import json
import logging
import os
import re
import secrets
import select
import socket
import ssl
import threading
import time
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from aiohttp import ClientSession
from blinkpy import api
from blinkpy.auth import Auth, TokenRefreshFailed, UnauthorizedError
from blinkpy.blinkpy import Blink, BlinkTwoFARequiredError
from blinkpy.livestream import BlinkLiveStream

logger = logging.getLogger("blinkpy")
logger.addHandler(logging.NullHandler())
logger.propagate = False
store = Path("/data/blink.json")
saved = json.loads(store.read_text()) if store.exists() else {}
loop = asyncio.new_event_loop()
lock = asyncio.Lock()
client = None
pending = None
pending_until = last_login = last_check = updated = 0
pair_code = None
pair_until = attempts = 0
live_task = None
needs_login = False
threading.Thread(target=loop.run_forever, daemon=True).start()


class VerifiedStream(BlinkLiveStream):
    tls = ssl.create_default_context(cadata="""
-----BEGIN CERTIFICATE-----
MIIECTCCAvGgAwIBAgIJANiVYtwQer2wMA0GCSqGSIb3DQEBCwUAMIGaMQswCQYD
VQQGEwJVUzEWMBQGA1UECAwNTWFzc2FjaHVzZXR0czEPMA0GA1UEBwwGQm9zdG9u
MQ8wDQYDVQQKDAZBbWF6b24xDjAMBgNVBAsMBUJsaW5rMRswGQYDVQQDDBIqLmlt
bWVkaWEtc2VtaS5jb20xJDAiBgkqhkiG9w0BCQEWFWFkbWluQGltbWVkaWFzZW1p
LmNvbTAeFw0xNjEyMzEyMzAwMDBaFw0zOTAxMTcyMzAwMDBaMIGaMQswCQYDVQQG
EwJVUzEWMBQGA1UECAwNTWFzc2FjaHVzZXR0czEPMA0GA1UEBwwGQm9zdG9uMQ8w
DQYDVQQKDAZBbWF6b24xDjAMBgNVBAsMBUJsaW5rMRswGQYDVQQDDBIqLmltbWVk
aWEtc2VtaS5jb20xJDAiBgkqhkiG9w0BCQEWFWFkbWluQGltbWVkaWFzZW1pLmNv
bTCCASIwDQYJKoZIhvcNAQEBBQADggEPADCCAQoCggEBAJMeg6NsRJe3jA5FwkVZ
vzXXXKLQ9Gr6FHyQWg1BaNf3Ra+EM/+IBIBZMAKNl5PNAU/XEsh7/Mbfsom/+qmR
yIXI7V4AFNbcRa5aXJRHdtXQnUdF4Bk20DHQGmuE1NqSkB1MWfy/KDFx9Vy0MwHj
BlfkAqjBjZxE7JYUSgv9SpfRfu5wKGACnfxBcPXNil8Q6l0gEQIzxAseuPFluugd
YSeygbHNF9pCGpj6RMOMjlTyH+PMWtVZreO3IUjed5rJp+Ux9b594X6m7CiqN7vp
hdVIAgbAdtL6KFdf4RCiVCWJgsu1rhqdKVotDpOpCdYBLrg6loux6JNEfqtFDeJr
ThECAwEAAaNQME4wHQYDVR0OBBYEFJ+eefswfz4IjsNOevws6dxD5/ViMB8GA1Ud
IwQYMBaAFJ+eefswfz4IjsNOevws6dxD5/ViMAwGA1UdEwQFMAMBAf8wDQYJKoZI
hvcNAQELBQADggEBACqKbnlnCTtEmBjZao5rjSPmjKxZJuRZk2bosuSWDnnIqDQD
YQcL5fZv4wGgz7r76CiRma77z46aYKJAVSQkHVv1BpJgf1aBHmXuWdHcvXMSH8HO
dkGLG1d/UIDAdI2X6DlOwN/ALuxt7PlPb9C+Urh5bvBdxn0kJqQ6gMujoPN8ZtKq
WW+WW5/Zs5ZAbT4Ppgbte7febtbwA6e0ttmRwqxsnBNUtlDscXFA/BL5AWQ0cEQU
mXrwcThQR2DtREu31kd9+M/CUqzO7mjIIsTygQ/rLAgJLVlpm/2Drsy3vh6Nj9Ng
blpUmW3ZPdnqJ1YyDXkLPe2Mo+MgXNhsl4fAq7k=
-----END CERTIFICATE-----
""")

    async def auth(self):
        self.target_reader, self.target_writer = await asyncio.open_connection(
            self.target.hostname, self.target.port, ssl=self.tls,
            server_hostname=urlsplit(self.camera.sync.blink.urls.base_url).hostname,
        )
        self.target_writer.write(self.get_auth_header())
        await self.target_writer.drain()

    async def send(self):
        with contextlib.closing(self.target_writer):
            await super().send()


def persist():
    if client:
        fields = ("token", "refresh_token", "expiration_date", "expires_in", "host",
                  "region_id", "account_id", "client_id", "user_id", "hardware_id")
        attrs = client.auth.login_attributes
        saved["session"] = {key: attrs[key] for key in fields}
    temp = store.with_suffix(".pending")
    with open(os.open(temp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600), "w") as handle:
        json.dump(saved, handle)
    temp.replace(store)


async def clear_pending():
    global pending
    if pending:
        await pending.auth.session.close()
        pending = None


async def renew(auth):
    if not auth.need_refresh():
        return
    tokens = await api.oauth_refresh_token(auth, auth.refresh_token, auth.hardware_id)
    if not tokens:
        raise TokenRefreshFailed
    auth.login_response = tokens
    auth.extract_login_info()
    if auth.callback:
        auth.callback()


async def connect(data, restoring=False):
    global pending, pending_until
    await clear_pending()
    session = ClientSession()
    candidate = Blink(session=session, refresh_rate=90)
    candidate.auth = Auth(dict(data), session=session, no_prompt=True)
    try:
        if restoring:
            await renew(candidate.auth)
            candidate.setup_urls()
            success = await candidate.setup_post_verify()
        else:
            success = await candidate.start()
        if not success:
            return False
        await activate(candidate)
        return True
    except BlinkTwoFARequiredError:
        if restoring:
            return False
        pending = candidate
        pending_until = time.monotonic() + 300
        return None
    finally:
        candidate.auth.data.pop("password", None)
        candidate.auth.data.pop("username", None)
        if candidate is not client and candidate is not pending:
            await session.close()


async def activate(candidate):
    global client, pending, updated, last_check, needs_login
    if client and client is not candidate:
        await client.auth.session.close()
    if candidate is pending:
        pending = None
    if saved.get("session", {}).get("account_id") != candidate.auth.account_id:
        saved.pop("screens", None)
    client = candidate
    client.auth.callback = persist
    last_check = time.monotonic()
    updated = int(time.time())
    needs_login = False
    persist()


def cameras():
    if not client:
        return {}
    return {f"{c.network_id}-{c.camera_type}-{c.camera_id}": c for c in client.cameras.values()}


def metadata(key, cam):
    image = cam.image_from_cache
    stamp = parse_qs(urlsplit(cam.thumbnail or "").query).get("ts", [""])[0]
    taken = int(stamp[:10]) if re.fullmatch(r"\d{10}(?:\d{3})?", stamp) else None
    return {"id": key, "name": cam.name, "time": taken,
            "image": hashlib.sha256(image).hexdigest()[:16] if image else None,
            "low": str(cam.battery).lower() == "low", "motion": bool(cam.motion_detected)}


def authorized(h, local):
    if local:
        return True
    cookie = SimpleCookie()
    cookie.load(h.headers.get("Cookie", ""))
    value = cookie.get("homeboard_blink")
    if not value:
        return False
    identity = hashlib.sha256(value.value.encode()).hexdigest()
    return saved.get("screens", {}).get(identity, 0) > time.time()


async def status(h, local):
    global last_check, updated, needs_login
    if pending and time.monotonic() >= pending_until:
        await clear_pending()
    if pending and local:
        return h.reply({"phase": "verify"})
    if not saved.get("session"):
        return h.reply({"phase": "setup"})
    if not authorized(h, local):
        return h.reply({"phase": "locked"})
    if not needs_login and not live_task and (not last_check or time.monotonic() - last_check >= 90):
        last_check = time.monotonic()
        try:
            async with asyncio.timeout(35):
                if not client:
                    await connect(saved["session"], restoring=True)
                else:
                    await renew(client.auth)
                    if await client.refresh():
                        updated = int(time.time())
        except (UnauthorizedError, TokenRefreshFailed):
            needs_login = True
        except Exception:
            logger.info("Blink refresh unavailable")
    if needs_login:
        return h.reply({"phase": "reconnect"})
    if not client:
        return h.reply({"phase": "offline"})
    return h.reply({"phase": "ready", "checked": updated, "displayIP": h.display_ip if local else None,
                    "cameras": [metadata(k, c) for k, c in cameras().items()]})


async def send_video(h, cam):
    global live_task
    if live_task:
        await asyncio.wait({live_task}, timeout=2)
    if live_task:
        return h.reply({"error": "Another live view is open. Close it and try again."}, 409)
    proc = None
    h.send_response(200)
    h.send_header("Content-Type", "text/plain; charset=us-ascii")
    h.send_header("Connection", "close")
    h.end_headers()
    h.close_connection = True
    h.connection.settimeout(5)
    live_task = asyncio.current_task()
    try:
        async with asyncio.timeout(35):
            await renew(cam.sync.blink.auth)
            response = await api.request_camera_liveview(
                cam.sync.blink, cam.sync.network_id, cam.camera_id, camera_type=cam.camera_type
            )
            if not response or not response.get("server", "").startswith("immis://"):
                return
            async with VerifiedStream(cam, response) as stream:
                proc = await asyncio.create_subprocess_exec(
                    "ffmpeg", "-nostdin", "-loglevel", "error", "-protocol_whitelist", "pipe",
                    "-probesize", "100000", "-analyzeduration", "300000", "-f", "mpegts",
                    "-i", "pipe:0", "-an", "-vf", "fps=10,scale='min(1280,iw)':-2",
                    "-c:v", "mjpeg", "-q:v", "5", "-threads", "2", "-f", "mpjpeg", "pipe:1",
                    stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE,
                    stderr=asyncio.subprocess.DEVNULL,
                )

                async def feed():
                    try:
                        async for chunk in stream.iter_mpegts():
                            proc.stdin.write(chunk)
                            await proc.stdin.drain()
                    finally:
                        proc.stdin.close()

                async with asyncio.TaskGroup() as tasks:
                    tasks.create_task(feed())
                    first = True
                    while True:
                        async with asyncio.timeout(15 if first else 6):
                            header = await proc.stdout.readuntil(b"\r\n\r\n")
                            length = int(re.search(rb"Content-[Ll]ength: (\d+)", header)[1])
                            if not 0 < length < 4000000:
                                raise ValueError()
                            frame = await proc.stdout.readexactly(length)
                        await asyncio.to_thread(h.wfile.write, base64.b64encode(frame) + b"\n")
                        first = False
    except* ssl.SSLCertVerificationError:
        await asyncio.to_thread(h.wfile.write, b"!Could not verify the Blink video server.\n")
    except* Exception:
        logger.info("Blink live session ended")
    finally:
        live_task = None
        if proc and proc.returncode is None:
            with contextlib.suppress(ProcessLookupError):
                proc.kill()
            await proc.communicate()


async def handle(h, route, body, local):
    global pair_code, pair_until, attempts, last_login, live_task, client, needs_login, updated, last_check
    post = h.command == "POST"
    allowed = not needs_login and authorized(h, local)
    if not post and route.startswith("image/") and allowed:
        cam = cameras().get(route[6:])
        if not cam or not cam.image_from_cache:
            return h.reply({"error": "No snapshot available."}, 404)
        image = cam.image_from_cache
        h.send_response(200)
        h.send_header("Content-Type", "image/jpeg")
        h.send_header("Content-Length", str(len(image)))
        h.end_headers()
        return await asyncio.to_thread(h.wfile.write, image)
    if post and route == "live" and allowed:
        cam = cameras().get(str(body.get("id")))
        if not cam:
            return h.reply({"error": "Camera unavailable."}, 404)
        return await send_video(h, cam)
    async with lock:
        now = time.monotonic()
        if not post and route == "status":
            return await status(h, local)
        if post and route == "pair":
            code = str(body.get("code", ""))
            if needs_login or not pair_code or now > pair_until or attempts >= 5 or not code.isascii() or not secrets.compare_digest(code, pair_code):
                attempts += 1
                return h.reply({"error": "Check the code or get a new one on your Mac."}, 403)
            pair_code = None
            token = secrets.token_urlsafe(32)
            screens = {key: exp for key, exp in saved.get("screens", {}).items() if exp > time.time()}
            screens[hashlib.sha256(token.encode()).hexdigest()] = time.time() + 7776000
            saved["screens"] = screens
            persist()
            return h.reply({"paired": True}, cookie=f"homeboard_blink={token}; Path=/api/blink/; HttpOnly; SameSite=Strict; Max-Age=7776000")
        if not post or not local:
            return h.reply({"error": "Camera access requires pairing on the Mac."}, 403)
        if route == "code" and client and not needs_login:
            pair_code = f"{secrets.randbelow(100000000):08d}"
            attempts = 0
            pair_until = now + 120
            return h.reply({"code": pair_code})
        if route == "disconnect":
            if live_task:
                live_task.cancel()
                await asyncio.gather(live_task, return_exceptions=True)
            await clear_pending()
            if client:
                await client.auth.session.close()
            client = None
            saved.clear()
            store.unlink(missing_ok=True)
            pair_code = None
            needs_login = False
            last_check = updated = 0
            return h.reply({"phase": "setup"})
        if route == "cancel":
            await clear_pending()
            return h.reply({"phase": "setup"})
        if route == "login":
            if client and not needs_login:
                return h.reply({"error": "Disconnect the current account first."}, 409)
            email, password = body.get("email"), body.get("password")
            if not isinstance(email, str) or "@" not in email or not isinstance(password, str) or not password:
                return h.reply({"error": "Enter your Blink email and password."}, 400)
            if last_login and now - last_login < 30:
                return h.reply({"error": "Please wait 30 seconds between sign-in attempts."}, 429)
            last_login = now
            async with asyncio.timeout(60):
                result = await connect({"username": email.strip(), "password": password})
            if result is None:
                return h.reply({"phase": "verify"})
            if not result:
                return h.reply({"error": "Blink could not sign in. Check your account in the Blink app and try again."}, 401)
            return await status(h, local)
        if route == "verify":
            if not pending or now > pending_until:
                await clear_pending()
                return h.reply({"error": "The code expired. Start sign-in again."}, 400)
            code = str(body.get("code", "")).strip()
            if not re.fullmatch(r"[0-9]{4,10}", code):
                return h.reply({"error": "Enter the verification code from Blink."}, 400)
            async with asyncio.timeout(60):
                if not await pending.send_2fa_code(code):
                    return h.reply({"error": "Blink could not verify the code. Check it or start again."}, 401)
                await activate(pending)
            return await status(h, local)
        return h.reply({"error": "Unknown camera action."}, 404)


def dispatch(h, path, body=None):
    route = path.removeprefix("/api/blink/")
    local = h.server.server_port == 8788 and h.headers["Host"].split(":")[0] in ("127.0.0.1", "localhost")
    job = asyncio.run_coroutine_threadsafe(handle(h, route, body, local), loop)
    try:
        if route == "live":
            while not job.done():
                if select.select([h.connection], [], [], .25)[0] and not h.connection.recv(1, socket.MSG_PEEK):
                    job.cancel()
                    return
        job.result(timeout=75)
    except (BrokenPipeError, ConnectionResetError):
        job.cancel()
    except Exception:
        job.cancel()
        if route != "live":
            h.reply({"error": "Blink is unavailable. Check the Blink app and try again."}, 503)
