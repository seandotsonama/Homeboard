import io
import json
import threading
import unittest
from unittest.mock import patch

import lights


class LightsTest(unittest.TestCase):
    def setUp(self):
        lamp = {"host": "192.0.2.1", "device": "outlet", "outlet": "bottom"}
        self.enterContext(patch.object(lights, "inventory", {"Lamp": lamp}))
        self.enterContext(patch.object(lights, "locks", {lamp["host"]: threading.Lock()}))
        self.enterContext(patch.object(lights.time, "sleep"))
        connect = self.enterContext(patch.object(lights.socket, "create_connection"))
        self.connection = connect.return_value.__enter__.return_value

    def response(self, command, **fields):
        data = bytearray(json.dumps({"system": {command: {"err_code": 0, **fields}}}).encode())
        previous = 171
        for i, value in enumerate(data):
            previous ^= value
            data[i] = previous
        return len(data).to_bytes(4, "big") + data

    def requests(self):
        for call in self.connection.sendall.call_args_list:
            payload = call.args[0][4:]
            yield json.loads(bytes(a ^ b for a, b in zip(payload, b"\xab" + payload)))

    def test_only_selected_outlet_receives_command_and_readback_wins(self):
        state = self.response("get_sysinfo", deviceId="outlet", children=[
            {"id": "top", "alias": "Fan", "state": 1}, {"id": "bottom", "alias": "Lamp", "state": 0}])
        self.connection.makefile.return_value = io.BytesIO(state + self.response("set_relay_state") + state)
        self.assertIs(lights.relay("Lamp", True), False)
        read = {"system": {"get_sysinfo": {}}}
        change = {"context": {"child_ids": ["bottom"]}, "system": {"set_relay_state": {"state": 1}}}
        self.assertEqual(list(self.requests()), [read, change, read])

    def test_reassigned_address_stops_before_switching(self):
        state = self.response("get_sysinfo", deviceId="replacement", children=[
            {"id": "bottom", "alias": "Lamp", "state": 0}])
        self.connection.makefile.return_value = io.BytesIO(state)
        self.assertIsNone(lights.relay("Lamp", True))
        self.assertEqual(list(self.requests()), [{"system": {"get_sysinfo": {}}}])
