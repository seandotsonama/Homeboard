import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import urlsplit

import household_calendar as household


class CalendarTest(unittest.TestCase):
    def setUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(patch.object(household, "store", Path(folder) / "calendar.json"))
        self.enterContext(patch.object(household, "settings", {"google": {"id": "family@example.com"}}))
        self.enterContext(patch.object(household, "months", {}))
        self.enterContext(patch.object(household, "access_token", return_value="test"))
        self.enterContext(patch.object(household.time, "time", return_value=1797897300))
        self.enterContext(patch.object(household, "urlopen", side_effect=self.provider))
        self.messages = []
        self.events = {}
        self.number = "+12025550100"
        household.configure_sms({"account": "AC" + "1"*32, "key": "SK" + "2"*32, "secret": "test",
                                 "number": self.number, "senders": "2025550101\n2025550102"})

    def provider(self, request, timeout):
        url = urlsplit(request.full_url)
        if url.hostname == "api.twilio.com":
            self.assertEqual(request.get_method(), "GET")
            self.assertIn("To=%2B12025550100", url.query)
            return io.BytesIO(json.dumps({"messages": self.messages}).encode())
        self.assertEqual(url.hostname, "www.googleapis.com")
        self.assertEqual(url.path, "/calendar/v3/calendars/family%40example.com/events")
        if request.data:
            item = json.loads(request.data)
            if item["id"] in self.events:
                body = io.BytesIO(b'{"error":{"errors":[{"reason":"duplicate"}]}}')
                raise HTTPError(request.full_url, 409, "Conflict", {}, body)
            self.events[item["id"]] = item
            return io.BytesIO(b"{}")
        return io.BytesIO(json.dumps({"items": list(self.events.values())}).encode())

    def sms(self, sender, body):
        self.messages.append({"sid": "SM" + str(len(self.messages)).zfill(32), "from": sender, "to": self.number,
                              "status": "received", "direction": "inbound", "body": body,
                              "date_created": "Tue, 22 Dec 2026 04:30:00 +0000"})

    def test_household_texts_and_calendar_edits(self):
        self.sms("+12025550101", "Trash pickup Friday")
        self.sms("+12025550102", "Dentist Tuesday at 3 pm")
        self.sms("+12025550101", "Pick up milk")
        self.sms("+12025550101", "Dinner tomorrow at 7pm")
        self.sms("+12025550103", "Unknown sender")
        self.sms("+12025550102", "STOP")
        self.messages.append(self.messages[0])
        household.receive_messages()
        household.post_events()
        data = household.calendar_data("2026-12")
        self.assertEqual([(e["day"], e["time"], e["title"]) for e in data["events"]], [
            ("2026-12-21", "", "Pick up milk"), ("2026-12-22", "15:00", "Dentist"),
            ("2026-12-22", "19:00", "Dinner"), ("2026-12-25", "", "Trash pickup")])
        self.assertNotIn("202555", json.dumps(data))
        self.assertEqual(household.store.stat().st_mode & 0o777, 0o600)
        next(iter(self.events.values()))["summary"] = "Recycling"
        household.months.clear()
        self.assertEqual(household.calendar_data("2026-12")["events"][-1]["title"], "Recycling")

    def test_review_and_restart_after_google_saved_before_acknowledgment(self):
        self.sms("+12025550101", "Vet Friday or Saturday")
        household.receive_messages()
        data = household.calendar_data("2026-12")
        self.assertFalse(data["events"])
        household.resolve({"id": data["reviews"][0]["id"], "date": "2026-12-26", "title": "Vet"})
        with patch.object(household, "save", side_effect=OSError("Interrupted")):
            with self.assertRaises(OSError):
                household.post_events()
        household.settings.clear()
        with patch.object(household.threading.Thread, "start"):
            household.start()
        household.receive_messages()
        household.post_events()
        self.assertEqual(len(self.events), 1)
        self.assertFalse(household.settings["queue"])
        self.assertEqual(household.calendar_data("2026-12")["events"][0]["day"], "2026-12-26")
