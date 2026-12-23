import json
import re
import secrets
import tempfile
import threading
import time
from http.client import HTTPConnection, HTTPException
from ipaddress import IPv4Address, IPv4Network
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request

from household_calendar import exchange, fetch

store = Path("/data/climate.json")
settings = json.loads(store.read_text()) if store.exists() else {}
lock = threading.Lock()
fan_lock = threading.Lock()
nest_lock = threading.Lock()
pending_login = None
access = None
reading = None


def save(**changes):
    with lock:
        with tempfile.NamedTemporaryFile(dir=store.parent, mode="w", delete=False) as tmp:
            json.dump({**settings, **changes}, tmp)
        Path(tmp.name).replace(store)
        settings.update(changes)


def bond(config, path, command=None):
    connection = HTTPConnection(config["host"], timeout=4)
    try:
        headers = {"Content-Type": "application/json"}
        if path != "/v2/sys/version":
            headers["BOND-Token"] = config["token"]
            path = "/v2/devices" + path
        connection.request("PUT" if command is not None else "GET", path,
                           None if command is None else json.dumps(command), headers)
        response = connection.getresponse()
        if response.status in (401, 403):
            raise ValueError("Bond rejected the Local Token. Check it in the Bond Home app.")
        if not 200 <= response.status < 300:
            raise OSError()
        if command is None:
            data = json.loads(response.read(65536))
            if not isinstance(data, dict):
                raise OSError()
            return data
    except (HTTPException, json.JSONDecodeError, UnicodeError) as error:
        raise OSError() from error
    finally:
        connection.close()


def fan_state(config):
    data = bond(config, "/" + config["id"] + "/state")
    speed = data.get("speed")
    if data.get("power") == 0:
        speed = 0
    elif data.get("power") != 1 or type(speed) is not int or not 1 <= speed <= 6:
        raise OSError()
    result = {"speed": speed}
    brightness = data.get("brightness")
    if data.get("light") == 0 and "brightness" in data:
        result["brightness"] = 0
    elif data.get("light") == 1 and type(brightness) is int and 1 <= brightness <= 100:
        result["brightness"] = brightness
    return result


def pair_fan(body):
    host, token = body.get("host"), body.get("token")
    try:
        address = IPv4Address(str(host))
        if not any(address in IPv4Network(net) for net in ("192.168.0.0/16", "172.16.0.0/12", "10.0.0.0/8")):
            raise ValueError()
    except ValueError:
        raise ValueError("Enter the local IPv4 address from Bond Home.")
    if not isinstance(token, str) or not re.fullmatch("[0-9a-fA-F]{16,64}", token):
        raise ValueError("Paste the Local Token from the Bond unit’s Advanced settings.")
    config = {"host": str(address), "token": token}
    with fan_lock:
        config["unit"] = bond(config, "/v2/sys/version").get("bondid")
        if not config["unit"]:
            raise ValueError("Check the Bond unit’s address in Bond Home.")
        fans = []
        for key in bond(config, ""):
            if not re.fullmatch("[a-fA-F0-9]{1,16}", key):
                continue
            device = bond(config, "/" + key)
            if device.get("type") == "CF":
                fans.append((key, device))
        if len(fans) > 1:
            fans = [(key, dev) for key, dev in fans if dev.get("name") == "Living Room Fan"]
        if len(fans) != 1:
            raise ValueError("Could not identify one Living Room Fan. Check the fan name in Bond Home.")
        key, device = fans[0]
        maximum = bond(config, "/" + key + "/properties").get("max_speed")
        if maximum != 6 or not {"TurnOff", "SetSpeed"}.issubset(device.get("actions") or []):
            raise ValueError("Bond must support Off and speeds 1 through 6 for this fan.")
        config["id"] = key
        state = fan_state(config)
        save(bond=config)
        return state


def fan(body=None):
    with fan_lock:
        config = settings.get("bond")
        if not config:
            if body is None:
                return {"connected": False}
            raise ValueError("Connect the fan on the host Mac first.")
        if body is not None:
            if body.keys() == {"brightness"}:
                value = body["brightness"]
                if type(value) is not int or not 0 <= value <= 100:
                    raise ValueError("Choose a light brightness from 0 to 100%.")
                action = "SetBrightness" if value else "TurnLightOff"
            else:
                value = body.get("speed")
                if body.keys() != {"speed"} or type(value) is not int or not 0 <= value <= 6:
                    raise ValueError("Choose Off or speed 1 through 6.")
                action = "SetSpeed" if value else "TurnOff"
        if bond(config, "/v2/sys/version").get("bondid") != config["unit"]:
            raise ValueError("The Bond address changed. Reconnect the fan on the host Mac.")
        if body is not None:
            bond(config, "/" + config["id"] + "/actions/" + action, {"argument": value} if value else {})
        return fan_state(config)


def login(body, host):
    global pending_login
    project, web = body.get("project"), body.get("web")
    if not isinstance(project, str) or not re.fullmatch(r"[0-9a-fA-F]{8}-(?:[0-9a-fA-F]{4}-){3}[0-9a-fA-F]{12}", project):
        raise ValueError("Enter the Project ID from the Device Access Console.")
    if not (isinstance(web, dict) and isinstance(web.get("client_id"), str)
            and web["client_id"].endswith(".apps.googleusercontent.com")
            and isinstance(web.get("client_secret"), str) and web["client_secret"]):
        raise ValueError("Choose the Web application JSON file from Google Cloud.")
    redirect = "http://" + host + "/api/climate/callback"
    state = secrets.token_urlsafe(32)
    client = {key: web[key] for key in ("client_id", "client_secret")}
    with nest_lock:
        pending_login = (state, time.monotonic() + 600, project, redirect, client)
    return "https://nestservices.google.com/partnerconnections/" + project + "/auth?" + urlencode({
        "redirect_uri": redirect, "access_type": "offline", "prompt": "consent", "client_id": client["client_id"],
        "response_type": "code", "scope": "https://www.googleapis.com/auth/sdm.service", "state": state})


def sdm(token, resource, command=None):
    url = "https://smartdevicemanagement.googleapis.com/v1/" + resource
    headers = {"Authorization": "Bearer " + token, "Content-Type": "application/json"}
    return fetch(Request(url, headers=headers, data=json.dumps(command).encode() if command else None))


def finish_login(args, host):
    global pending_login, access, reading
    with nest_lock:
        if (not pending_login or args.get("state") != [pending_login[0]]
                or pending_login[3] != "http://" + host + "/api/climate/callback"):
            return "expired"
        _, expiry, project, redirect, client = pending_login
        pending_login = None
        if time.monotonic() > expiry or not args.get("code"):
            return "expired"
        try:
            auth = exchange({**client, "code": args["code"][0], "redirect_uri": redirect,
                             "grant_type": "authorization_code"})
            devices = "enterprises/" + project + "/devices"
            result = sdm(auth["access_token"], devices)
            thermostats = [d for d in result.get("devices", []) if d["type"] == "sdm.devices.types.THERMOSTAT"]
            if len(thermostats) != 1:
                return "selection"
            device = thermostats[0]
            if not device["name"].startswith(devices + "/"):
                return "failed"
            status = nest_state(device)
            save(nest={"client": {**client, "refresh_token": auth["refresh_token"]}, "device": device["name"]})
            access = (auth["access_token"], time.monotonic() + int(auth["expires_in"]) - 60)
            reading = (status, time.monotonic())
            return "connected" if status["canSwitch"] else "limited"
        except (OSError, HTTPException, ValueError, KeyError, TypeError):
            return "failed"


def nest_state(device):
    traits = {key.removeprefix("sdm.devices.traits."): value for key, value in device["traits"].items()}
    if traits.get("Connectivity", {}).get("status") == "OFFLINE":
        raise OSError()
    thermostat = traits["ThermostatMode"]
    mode = thermostat["mode"]
    if traits.get("ThermostatEco", {}).get("mode") == "MANUAL_ECO":
        mode = "ECO"
    target = traits.get("ThermostatTemperatureSetpoint", {}).get(mode.lower() + "Celsius")
    humidity = traits.get("Humidity", {}).get("ambientHumidityPercent")
    return {"mode": mode, "canSwitch": {"HEAT", "COOL"}.issubset(thermostat["availableModes"]),
            "inside": round(traits["Temperature"]["ambientTemperatureCelsius"] * 1.8 + 32),
            "humidity": round(humidity) if humidity is not None else None,
            "target": round(target * 1.8 + 32) if target is not None else None}


def nest(body=None):
    global access, reading
    with nest_lock:
        config = settings.get("nest")
        if not config:
            if body is None:
                return {"connected": False}
            raise ValueError("Connect Google Nest on the host Mac first.")
        if body is None and reading and time.monotonic() - reading[1] < 20:
            return reading[0]
        reading = None
        device = config["device"]
        try:
            if not access or time.monotonic() >= access[1]:
                auth = exchange({**config["client"], "grant_type": "refresh_token"})
                access = (auth["access_token"], time.monotonic() + int(auth["expires_in"]) - 60)
            status = nest_state(sdm(access[0], device))
            if body is not None:
                mode = status["mode"]
                if mode not in ("HEAT", "COOL") or body.get("mode") != mode:
                    raise ValueError("Check the current mode in Google Home before changing Nest.")
                if body.keys() == {"mode", "toggle"} and body["toggle"] is True and status["canSwitch"]:
                    command = "ThermostatMode.SetMode"
                    params = {"mode": "COOL" if mode == "HEAT" else "HEAT"}
                elif (body.keys() == {"mode", "target"} and type(body["target"]) is int
                      and status["target"] is not None and abs(body["target"] - status["target"]) == 1):
                    command = "ThermostatTemperatureSetpoint.Set" + mode.title()
                    params = {mode.lower() + "Celsius": round((body["target"] - 32) / 1.8, 1)}
                else:
                    raise ValueError("Check the current Nest target and supported modes.")
                sdm(access[0], device + ":executeCommand", {"command": "sdm.devices.commands." + command,
                                                           "params": params})
                status = nest_state(sdm(access[0], device))
            reading = (status, time.monotonic())
            return status
        except HTTPError as error:
            if error.code in (401, 403):
                access = None
            if error.code == 429:
                raise ValueError("Nest is limiting requests. Wait a minute and try again.")
            raise OSError() from error
        except (KeyError, TypeError, HTTPException, json.JSONDecodeError, UnicodeError) as error:
            raise OSError() from error
