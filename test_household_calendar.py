import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlsplit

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
        self.members = [{"name": "Sam", "number": "2025550101", "color": "9"},
                        {"name": "Alex", "number": "2025550102", "color": "6"}]
        household.configure_members({"members": self.members})
        household.configure_sms({"account": "AC" + "1"*32, "key": "SK" + "2"*32, "secret": "test",
                                 "number": self.number})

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
        self.sms("+12025550101", "Dinner tomorrow at 3pm for 2 hours")
        self.sms("+12025550103", "Unknown sender")
        self.sms("+12025550102", "STOP")
        self.messages.append(self.messages[0])
        household.receive_messages()
        household.post_events()
        data = household.calendar_data("2026-12")
        self.assertEqual([(e["day"], e["time"], e["title"]) for e in data["events"]], [
            ("2026-12-21", "", "Pick up milk"), ("2026-12-22", "15:00", "Dentist"),
            ("2026-12-22", "15:00", "Dinner"), ("2026-12-25", "", "Trash pickup")])
        self.assertEqual([e["endTime"] for e in data["events"][1:3]], ["16:00", "17:00"])
        self.assertNotIn("202555", json.dumps(data))
        self.assertNotIn("202555", json.dumps(self.events))
        self.assertEqual([e["member"] for e in data["events"][1:3]],
                         [{"name": "Alex", "color": "6"}, {"name": "Sam", "color": "9"}])
        self.assertEqual({e["summary"]: e["colorId"] for e in self.events.values()},
                         {"Trash pickup": "9", "Dentist": "6", "Pick up milk": "9", "Dinner": "9"})
        self.assertEqual(household.store.stat().st_mode & 0o777, 0o600)
        next(iter(self.events.values()))["summary"] = "Recycling"
        next(e for e in self.events.values() if e["summary"] == "Dentist")["end"]["dateTime"] = "2026-12-22T21:30:00Z"
        self.events["other"] = {"summary": "Other", "colorId": "6", "start": {"date": "2026-12-01"},
                                "end": {"date": "2026-12-02"}}
        household.months.clear()
        events = household.calendar_data("2026-12")["events"]
        self.assertNotIn("member", events[0])
        self.assertEqual(events[2]["endTime"], "16:30")
        self.assertEqual(events[-1]["title"], "Recycling")
        self.assertEqual(events[-1]["member"], {"name": "Sam", "color": "9"})

    def test_screen_event_retry_and_all_day_dates(self):
        data = household.calendar_data("2026-12")
        self.assertEqual(data["members"], [{"name": "Sam", "color": "9"}, {"name": "Alex", "color": "6"}])
        form = {"id": "a"*32, "title": "Practice", "date": "2026-12-22", "time": "15:00",
                "endDate": "2026-12-22", "endTime": "17:00", "member": data["members"][0]}
        with self.assertRaisesRegex(ValueError, "after the start"):
            household.add_event({**form, "endTime": "14:00"})
        with self.assertRaisesRegex(ValueError, "members have changed"):
            household.add_event({**form, "member": {"name": "Sam", "color": "1"}})
        self.assertFalse(self.events)
        household.add_event(form)
        household.add_event(form)
        household.add_event({"id": "b"*32, "title": "Trip", "date": "2026-12-30", "endDate": "2026-12-31",
                             "allDay": True})
        self.assertEqual(len(self.events), 2)
        self.assertEqual(self.events["b"*32]["end"], {"date": "2027-01-01"})
        events = household.calendar_data("2026-12")["events"]
        self.assertEqual(events[0], {"title": "Practice", "day": "2026-12-22", "time": "15:00", "endTime": "17:00",
                                     "member": {"name": "Sam", "color": "9"}})
        self.assertEqual([e["day"] for e in events[1:]], ["2026-12-30", "2026-12-31"])
        self.assertNotIn("202555", json.dumps(self.events))

    def test_upcoming_spans_months_and_replaces_an_event_when_it_ends(self):
        member = household.calendar_members()[0]
        household.add_event({"id": "a"*32, "title": "Dinner", "date": "2026-12-21", "time": "18:30",
                             "endDate": "2026-12-21", "endTime": "18:55", "member": member})
        household.add_event({"id": "b"*32, "title": "Trip", "date": "2026-12-30", "endDate": "2027-01-02",
                             "allDay": True})
        for day in range(3, 7):
            household.add_event({"id": str(day)*32, "title": "Practice", "date": f"2027-01-0{day}",
                                 "endDate": f"2027-01-0{day}", "time": "09:00", "endTime": "10:00"})
        with patch.object(household.time, "time", return_value=1797897299):
            data = household.calendar_data(None)
        query = parse_qs(urlsplit(household.urlopen.call_args.args[0].full_url).query)
        self.assertEqual(query["orderBy"], ["startTime"])
        self.assertNotIn("timeMax", query)
        self.assertEqual([e["day"] for e in data["events"]], ["2026-12-21", "2026-12-30", "2027-01-03", "2027-01-04"])
        self.assertEqual(data["events"][0]["member"], member)
        self.assertEqual(data["events"][0]["end"], 1797897300000)
        self.assertNotIn("202555", json.dumps(data))
        current = household.calendar_data(None)["events"]
        self.assertEqual([e["day"] for e in current], ["2026-12-30", "2027-01-03", "2027-01-04", "2027-01-05"])
        self.assertEqual(current[0]["time"], "")

    def test_duplicate_mobile_number_cannot_replace_the_saved_members(self):
        before = household.setup_data()["members"]
        self.members[1]["number"] = "+1 (202) 555-0101"
        with self.assertRaisesRegex(ValueError, "same number"):
            household.configure_members({"members": self.members})
        self.assertEqual(household.setup_data()["members"], before)

    def test_review_and_restart_after_google_saved_before_acknowledgment(self):
        self.sms("+12025550101", "Vet Friday or Saturday")
        household.receive_messages()
        data = household.calendar_data("2026-12")
        self.assertFalse(data["events"])
        self.assertEqual(data["reviews"][0]["member"]["name"], "Sam")
        self.assertNotIn("202555", json.dumps(data))
        household.configure_members({"members": [self.members[1]]})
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
        entry = household.calendar_data("2026-12")["events"][0]
        self.assertEqual(entry["day"], "2026-12-26")
        self.assertEqual(entry["member"], {"name": "Sam", "color": "9"})
