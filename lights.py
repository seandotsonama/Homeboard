import json
import socket
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from itertools import accumulate
from operator import xor
from pathlib import Path

store = Path("/data/lights.json")
inventory = json.loads(store.read_text()) if store.exists() else {}
locks = {light["host"]: threading.Lock() for light in inventory.values()}


def query(connection, stream, command, params, outlet=None):
    request = {}
    if outlet is not None:
        request["context"] = {"child_ids": [outlet]}
    request["system"] = {command: params}
    payload = json.dumps(request).encode()
    connection.sendall(len(payload).to_bytes(4, "big") + bytes(accumulate(b"\xab" + payload, xor))[1:])
    size = int.from_bytes(stream.read(4), "big")
    if not 0 < size <= 65536:
        raise ValueError()
    data = stream.read(size)
    if len(data) != size:
        raise ValueError()
    reply = json.loads(bytes(map(xor, data, b"\xab" + data)))["system"][command]
    if reply["err_code"] != 0:
        raise ValueError()
    return reply


def relay(name, on=None):
    light = inventory[name]
    host, outlet = light["host"], light.get("outlet")
    try:
        with (locks[host], socket.create_connection((host, 9999), timeout=2) as connection,
              connection.makefile("rb") as stream):
            def read():
                info = query(connection, stream, "get_sysinfo", {})
                if info["deviceId"] != light["device"]:
                    raise ValueError()
                if outlet is None:
                    label, state = info["alias"], info["relay_state"]
                else:
                    child = next(item for item in info["children"] if item["id"] == outlet)
                    label, state = child["alias"], child["state"]
                if label != name or state not in (0, 1):
                    raise ValueError()
                return bool(state)

            current = read()
            if on is None or current == on:
                return current
            query(connection, stream, "set_relay_state", {"state": int(on)}, outlet)
            time.sleep(.25)
            return read()
    except (OSError, ValueError, TypeError, KeyError, StopIteration):
        return None


def status():
    with ThreadPoolExecutor(max_workers=10) as pool:
        return [{"name": name, "on": on} for name, on in zip(inventory, pool.map(relay, inventory))]
