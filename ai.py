import base64
import hashlib
import json
import os
import re
import secrets
import subprocess
import tempfile
import threading
import time
import uuid
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

import jwt

issuer = "https://auth.openai.com"
api = "https://api.openai.com/v1"
permission = "chatgpt.tokens.use.direct"
keys = jwt.PyJWKClient(issuer + "/.well-known/jwks.json", timeout=10)
store = Path("/data/ai.json")
settings = json.loads(store.read_text()) if store.exists() else {"accounts": {}}
lock = threading.Lock()
pending = None
failures = []
whisper_port = os.getenv("HOMEBOARD_WHISPER_PORT", "")
if not re.fullmatch("[0-9]{1,5}", whisper_port) or not 1 <= int(whisper_port) <= 65535:
    whisper_port = None


def save(**changes):
    with tempfile.NamedTemporaryFile(dir=store.parent, mode="w", delete=False) as temp:
        json.dump({**settings, **changes}, temp)
    Path(temp.name).replace(store)
    settings.update(changes)


def status(admin):
    with lock:
        session = settings.get("session")
        data = {"connected": bool(session), "voice": bool(whisper_port)}
        if admin:
            data["accounts"] = {key: user["email"] for key, user in settings["accounts"].items()}
            data["active"] = session["client_id"] if session else None
        return data


def pin_hash(pin, salt):
    return hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), 600000).hex()


def login(body, host):
    global pending
    pin, client = body.get("pin"), body.get("client", "")
    if not isinstance(pin, str) or not re.fullmatch("[0-9]{6}", pin):
        raise ValueError("Choose a six-digit PIN for the wall display.")
    with lock:
        if settings.get("session") or not isinstance(client, str) or (client and client not in settings["accounts"]):
            raise ValueError("Check the selected account and try again.")
        if "host" not in settings:
            save(host=uuid.uuid4().urn)
        verifier, nonce, state = secrets.token_urlsafe(48), secrets.token_urlsafe(32), secrets.token_urlsafe(32)
        redirect = "http://" + host.replace("localhost", "127.0.0.1") + "/auth/callback"
        salt = secrets.token_hex(16)
        pending = {"state": state, "nonce": nonce, "expiry": time.monotonic() + 600, "verifier": verifier,
                   "redirect": redirect, "client": client, "salt": salt, "pin": pin_hash(pin, salt)}
        params = {"client_id": client or "dynamic_agent_client", "ext_agent_host_id": settings["host"],
                  "response_type": "code", "redirect_uri": redirect, "resource": api, "state": state, "nonce": nonce,
                  "scope": "openid profile email offline_access resource.invoke " + permission,
                  "code_challenge_method": "S256", "code_challenge": base64.urlsafe_b64encode(
                      hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()}
        if not client:
            params["agent_name_hint"] = "Homeboard"
        elif settings["accounts"][client].get("limited"):
            params["prompt"] = "consent"
        return issuer + "/api/accounts/authorize?" + urlencode(params)


def exchange(client, **fields):
    body = urlencode({"client_id": client, "resource": api, **fields}).encode()
    with urlopen(issuer + "/api/accounts/oauth/token", body, timeout=12) as response:
        return json.load(response)


def credentials(client, tokens):
    return {"client_id": client, "access": tokens["access_token"], "refresh": tokens["refresh_token"],
            "expires": time.time() + int(tokens["expires_in"]), "scope": tokens["scope"]}


def finish_login(args):
    global pending
    with lock:
        if not pending or args.get("state") != [pending["state"]]:
            return "expired"
        attempt, pending = pending, None
        if time.monotonic() > attempt["expiry"] or "error" in args or not args.get("code"):
            return "cancelled"
        client = args.get("client_id", [attempt["client"]])[0]
        if not client or client == "dynamic_agent_client" or (attempt["client"] and client != attempt["client"]):
            return "failed"
        try:
            tokens = exchange(client, grant_type="authorization_code", code=args["code"][0],
                              redirect_uri=attempt["redirect"], code_verifier=attempt["verifier"])
            raw = tokens["id_token"]
            key = keys.get_signing_key_from_jwt(raw)
            identity = jwt.decode(raw, key.key, algorithms=["RS256"], audience=client, issuer=issuer,
                                  options={"require": ["exp", "sub", "nonce"]})
            previous = settings["accounts"].get(client)
            if identity["nonce"] != attempt["nonce"] or (previous and previous["sub"] != identity["sub"]):
                return "failed"
            user = {"sub": identity["sub"], "email": identity["email"]}
            if permission not in tokens.get("scope", "").split():
                save(accounts={**settings["accounts"], client: {**user, "limited": True}})
                return "limited"
            save(accounts={**settings["accounts"], client: user})
            session = credentials(client, tokens)
            request = Request(api + "/models", headers={"Authorization": "Bearer " + session["access"]})
            with urlopen(request, timeout=12) as response:
                models = json.load(response)["models"]
            model = next((m["slug"] for m in models if m["visibility"] == "list"), None)
            if not model:
                return "limited"
            save(session={**session, "model": model, "salt": attempt["salt"], "pin": attempt["pin"]})
            failures.clear()
            return "connected" if previous and not previous.get("limited") else "welcome"
        except (jwt.PyJWTError, OSError, HTTPException, ValueError, TypeError, KeyError):
            return "failed"


def logout():
    with lock:
        session = settings.get("session")
        if not session:
            return {"revoked": True}
        body = urlencode({"token": session["refresh"], "token_type_hint": "refresh_token",
                          "client_id": session["client_id"]}).encode()
        save(session=None)
    for delay in (0, 1):
        time.sleep(delay)
        try:
            with urlopen(issuer + "/api/accounts/oauth/revoke", body, timeout=6) as response:
                return {"revoked": response.status == 200}
        except (OSError, HTTPException):
            pass
    return {"revoked": False}


def ask(body, admin):
    question = body.get("question")
    if not isinstance(question, str) or not 1 <= len(question.strip()) <= 1000:
        raise ValueError("Enter a question of up to 1,000 characters.")
    with lock:
        session = settings.get("session")
        if not session:
            raise ValueError("Connect your ChatGPT plan on the Homeboard Mac first.")
        if not admin:
            pin = body.get("pin")
            now = time.monotonic()
            failures[:] = [t for t in failures if now - t < 60]
            if len(failures) >= 5:
                raise ValueError("Too many PIN attempts. Wait a minute and try again.")
            if not (isinstance(pin, str) and re.fullmatch("[0-9]{6}", pin)
                    and secrets.compare_digest(pin_hash(pin, session["salt"]), session["pin"])):
                failures.append(now)
                raise ValueError("Check your six-digit AI PIN.")
            failures.clear()
        if session["expires"] < time.time() + 60:
            try:
                tokens = exchange(session["client_id"], grant_type="refresh_token", refresh_token=session["refresh"])
            except HTTPError as error:
                if error.code >= 500:
                    raise
                problem = json.load(error).get("error")
                code = problem.get("code") if isinstance(problem, dict) else problem
                if code not in ("invalid_grant", "invalid_refresh_token", "token_expired", "refresh_token_expired",
                                "refresh_token_invalidated", "refresh_token_reused"):
                    raise
                save(session=None)
                raise ValueError("Sign in to ChatGPT again on the Homeboard Mac.")
            tokens.setdefault("scope", session["scope"])
            tokens.setdefault("refresh_token", session["refresh"])
            if permission not in tokens["scope"].split():
                save(session=None)
                raise ValueError("Allow ChatGPT plan usage on the Homeboard Mac.")
            session = {**session, **credentials(session["client_id"], tokens)}
            save(session=session)
    data = {"model": session["model"], "store": False, "stream": True,
            "instructions": "Answer the question concisely in plain text for a wall display. You have no access to household data or devices.",
            "input": [{"role": "user", "content": question.strip()}]}
    request = Request(api + "/responses", json.dumps(data).encode(),
                      {"Authorization": "Bearer " + session["access"], "Content-Type": "application/json"})
    try:
        with urlopen(request, timeout=45) as stream:
            for line in stream:
                if not line.startswith(b"data:") or line[5:].strip() == b"[DONE]":
                    continue
                event = json.loads(line[5:])
                if event["type"] == "response.completed":
                    answer = "\n".join(p.get("text") or p.get("refusal", "") for item in event["response"]["output"]
                                       if item["type"] == "message" for p in item["content"]).strip()
                    if answer:
                        return {"answer": answer}
                    break
                if event["type"] in ("error", "response.failed", "response.incomplete"):
                    error = event.get("response", {}).get("error") or event
                    if error.get("code") == "subscription_sharing_usage_limit_exceeded":
                        raise ValueError("Check your plan limits in ChatGPT settings.")
                    break
    except HTTPError as error:
        if error.code == 401:
            raise ValueError("Reconnect ChatGPT on the Homeboard Mac.")
        if error.code == 403:
            raise ValueError("This ChatGPT account or workspace does not allow this request.")
        if error.code == 429:
            raise ValueError("ChatGPT usage limit reached. Check your plan or try later.")
        raise
    raise OSError("No complete answer")


def transcribe(recording):
    if not whisper_port:
        raise ValueError("Set up local voice input on the Homeboard Mac.")
    audio = subprocess.run(["ffmpeg", "-v", "error", "-protocol_whitelist", "pipe", "-f", "webm", "-i", "pipe:0",
                            "-vn", "-t", "30", "-ar", "16000", "-ac", "1", "-f", "wav", "pipe:1"],
                           input=recording, capture_output=True, timeout=8, check=True).stdout
    boundary = secrets.token_hex(20)
    body = (f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="question.wav"\r\n'
            'Content-Type: audio/wav\r\n\r\n').encode() + audio + f"\r\n--{boundary}--\r\n".encode()
    request = Request(f"http://host.docker.internal:{whisper_port}/inference", body,
                      {"Content-Type": "multipart/form-data; boundary=" + boundary})
    with urlopen(request, timeout=30) as response:
        text = json.load(response)["text"]
    if not isinstance(text, str) or not text.strip():
        raise ValueError("No speech detected. Tap the microphone to try again.")
    return {"text": text.strip()}
