import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

import climate


class ClimateTest(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(climate, "store", Path(directory) / "climate.json"))
        self.enterContext(patch.object(climate, "settings", {}))

    @patch("climate.HTTPConnection")
    def test_fan_connection_is_read_only_and_speed_and_off_send_one_action_each(self, connect):
        connection = connect.return_value
        response = connection.getresponse.return_value
        response.status = 200
        unit = {"bondid": "test"}
        response.read.side_effect = map(json.dumps, [
            unit, {"1": {}, "_": "hash"}, {"type": "CF", "actions": ["TurnOff", "SetSpeed"]},
            {"max_speed": 6}, {"power": 1, "speed": 3}, unit, {"power": 1, "speed": 6},
            unit, {"power": 0, "speed": 6}, {"bondid": "different"}])
        self.assertEqual(climate.pair_fan({"host": "192.168.1.2", "token": "a" * 16}), {"speed": 3})
        self.assertTrue(all(call.args[0] == "GET" for call in connection.request.call_args_list))
        self.assertEqual(climate.fan({"speed": 6}), {"speed": 6})
        self.assertEqual(climate.fan({"speed": 0}), {"speed": 0})
        with self.assertRaises(ValueError):
            climate.fan({"speed": 4})
        self.assertNotIn("BOND-Token", connection.request.call_args.args[3])
        self.assertEqual([(c.args[1], json.loads(c.args[2])) for c in connection.request.call_args_list
                          if c.args[0] == "PUT"], [("/v2/devices/1/actions/SetSpeed", {"argument": 6}),
                                                  ("/v2/devices/1/actions/TurnOff", {})])

    @patch("climate.bond")
    def test_light_changes_leave_fan_speed_alone_and_off_hides_remembered_brightness(self, bond):
        climate.settings["bond"] = {"id": "1", "unit": "test"}
        unit = {"bondid": "test"}
        bond.side_effect = [unit, None, {"power": 0, "speed": 3, "light": 1, "brightness": 100},
                            unit, {"power": 1, "speed": 3, "light": 1, "brightness": 100},
                            unit, None, {"power": 1, "speed": 3, "light": 0, "brightness": 100}]
        self.assertEqual(climate.fan({"brightness": 100}), {"speed": 0, "brightness": 100})
        self.assertEqual(climate.fan(), {"speed": 3, "brightness": 100})
        self.assertEqual(climate.fan({"brightness": 0}), {"speed": 3, "brightness": 0})
        self.assertEqual([c.args[1:] for c in bond.call_args_list if len(c.args) == 3],
                         [("/1/actions/SetBrightness", {"argument": 100}), ("/1/actions/TurnLightOff", {})])

    @patch("climate.bond")
    def test_invalid_slider_values_never_reach_bond(self, bond):
        climate.settings["bond"] = {"id": "1"}
        for invalid in (-1, 7, True, 1.5, "1", None):
            with self.assertRaises(ValueError):
                climate.fan({"speed": invalid})
        for body in ({"brightness": -1}, {"brightness": 101}, {"brightness": False}, {"brightness": 0.5},
                     {"brightness": "30"}, {"brightness": 50, "speed": 1}):
            with self.assertRaises(ValueError):
                climate.fan(body)
        bond.assert_not_called()

    @patch("climate.exchange")
    @patch("climate.sdm")
    def test_nest_requires_matching_login_and_checks_live_mode_before_changes(self, sdm, exchange):
        self.enterContext(patch.object(climate, "access", None))
        self.enterContext(patch.object(climate, "reading", None))
        project = "00000000-0000-0000-0000-000000000000"
        host = "127.0.0.1:8787"
        web = {"client_id": "test.apps.googleusercontent.com", "client_secret": "example"}
        url = climate.login({"project": project, "web": web}, host)
        self.assertEqual(climate.finish_login({"state": ["wrong"], "code": ["test"]}, host), "expired")
        exchange.assert_not_called()
        exchange.return_value = {"access_token": "test", "expires_in": 3600, "refresh_token": "refresh"}
        mode = {"mode": "COOL", "availableModes": ["HEAT", "COOL"]}
        device = {"name": f"enterprises/{project}/devices/one", "type": "sdm.devices.types.THERMOSTAT", "traits": {
            "sdm.devices.traits.ThermostatMode": mode, "sdm.devices.traits.Humidity": {"ambientHumidityPercent": 48},
            "sdm.devices.traits.Temperature": {"ambientTemperatureCelsius": 24.4},
            "sdm.devices.traits.ThermostatTemperatureSetpoint": {"coolCelsius": 23.3, "heatCelsius": 20}}}
        sdm.return_value = {"devices": [device]}
        args = {"state": parse_qs(urlsplit(url).query)["state"], "code": ["test"]}
        self.assertEqual(climate.finish_login(args, host), "connected")
        self.assertEqual(climate.finish_login(args, host), "expired")
        self.assertEqual(climate.nest(), {"mode": "COOL", "canSwitch": True, "inside": 76, "humidity": 48, "target": 74})
        sdm.return_value = device
        climate.nest({"mode": "COOL", "toggle": True})
        self.assertEqual(sdm.call_args_list[-2].args[2], {
            "command": "sdm.devices.commands.ThermostatMode.SetMode", "params": {"mode": "HEAT"}})
        mode["mode"] = "HEAT"
        climate.nest({"mode": "HEAT", "target": 69})
        self.assertEqual(sdm.call_args_list[-2].args[2], {
            "command": "sdm.devices.commands.ThermostatTemperatureSetpoint.SetHeat", "params": {"heatCelsius": 20.6}})
        sdm.reset_mock()
        with self.assertRaises(ValueError):
            climate.nest({"mode": "COOL", "target": 75})
        sdm.assert_called_once_with("test", device["name"])
