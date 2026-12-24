import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import DEFAULT, Mock, patch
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
        household.configure_members({"members": self.members, "revision": 0})
        household.configure_sms({"account": "AC" + "1"*32, "key": "SK" + "2"*32, "secret": "test",
                                 "number": self.number})

    def provider(self, request, timeout):
        url = urlsplit(request.full_url)
        if url.hostname == "api.twilio.com":
            self.assertEqual(request.get_method(), "GET")
            self.assertIn("To=%2B12025550100", url.query)
            return io.BytesIO(json.dumps({"messages": self.messages}).encode())
        self.assertEqual(url.hostname, "www.googleapis.com")
        base = "/calendar/v3/calendars/family%40example.com/events"
        if url.path.startswith(base + "/"):
            key = url.path.removeprefix(base + "/")
            if key not in self.events:
                raise HTTPError(request.full_url, 410, "Gone", {}, io.BytesIO())
            current = self.events[key]
            if request.get_method() != "GET":
                if request.get_header("If-match") != current["etag"]:
                    raise HTTPError(request.full_url, 412, "Stale", {}, io.BytesIO())
                if request.get_method() == "DELETE":
                    del self.events[key]
                    return io.BytesIO()
                self.assertEqual(request.get_method(), "PATCH")
                changes = json.loads(request.data)
                if "attendees" in changes:
                    self.assertEqual(changes, {"attendeesOmitted": True,
                                               "attendees": [{"email": "family@example.com", "responseStatus": "accepted"}]})
                    guest = next(a for a in current["attendees"] if a.get("self"))
                    self.assertEqual(guest["responseStatus"], "needsAction")
                    guest["responseStatus"] = "accepted"
                    current["etag"] = '"accepted"'
                    return io.BytesIO(json.dumps(current).encode())
                for field in ("start", "end"):
                    changes[field] = {k: v for k, v in changes[field].items() if v is not None}
                current.update(changes, etag='"changed"')
            return io.BytesIO(json.dumps(current).encode())
        self.assertEqual(url.path, base)
        if request.data:
            item = json.loads(request.data)
            private = item.get("extendedProperties", {}).get("private", {})
            self.assertTrue(all(isinstance(value, str) for value in private.values()))
            if item["id"] in self.events:
                body = io.BytesIO(b'{"error":{"errors":[{"reason":"duplicate"}]}}')
                raise HTTPError(request.full_url, 409, "Conflict", {}, body)
            self.events[item["id"]] = {**item, "etag": '"initial"'}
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
        self.events["other"] = {"id": "other", "etag": '"other"', "summary": "Other", "colorId": "6", "start": {"date": "2026-12-01"},
                                "end": {"date": "2026-12-02"}}
        household.months.clear()
        events = household.calendar_data("2026-12")["events"]
        self.assertNotIn("member", events[0])
        self.assertEqual(events[2]["endTime"], "16:30")
        self.assertEqual(events[-1]["title"], "Recycling")
        self.assertEqual(events[-1]["member"], {"name": "Sam", "color": "9"})

    def test_note_commands_bypass_calendar_and_keep_the_sender(self):
        self.sms("+12025550101", "NOTE: Buy milk tomorrow")
        self.sms("+12025550102", "Please add Note — pick up the note at 4")
        self.sms("+12025550101", "Add note:  ")
        self.sms("+12025550103", "Note from an unknown sender")
        self.sms("+12025550101", "Notebook pickup Friday")
        self.messages.append(self.messages[0])
        add_notes = Mock(return_value={})
        with patch.object(household.wake, "wait", side_effect=StopIteration), self.assertRaises(StopIteration):
            household.poll(add_notes)
        add_notes.assert_called_once()
        self.assertEqual(list(add_notes.call_args.args[0].values()), [
            {"content": "Buy milk tomorrow", "member": {"name": "Sam", "color": "9"}},
            {"content": "pick up the note at 4", "member": {"name": "Alex", "color": "6"}}])
        data = household.calendar_data("2026-12")
        self.assertEqual([e["title"] for e in data["events"]], ["Notebook pickup"])
        self.assertFalse(data["waiting"] or data["reviews"])
        household.settings.clear()
        with patch.object(household.threading.Thread, "start"):
            household.start(self.fail)
        household.receive_messages()
        self.assertFalse(household.settings["pending_notes"])

    def test_text_ranges_and_context(self):
        examples = [
            ("Dinner tomorrow 6-8PM", "Dinner", "18:00", "20:00"),
            ("Practice tomorrow for 2 hours starting at 3", "Practice", "15:00", "17:00"),
            ("Breakfast tomorrow 7-8", "Breakfast", "07:00", "08:00"),
            ("Dinner tomorrow 6-8", "Dinner", "18:00", "20:00"),
            ("Supper tomorrow 7–8", "Supper", "19:00", "20:00"),
            ("Game tomorrow night at 8", "Game", "20:00", "21:00"),
            ("Breakfast tomorrow at 6", "Breakfast", "06:00", "07:00"),
            ("Lunch tomorrow from 11:30 to 1 PM", "Lunch", "11:30", "13:00"),
            ("Dinner tomorrow 6 AM to 8 AM", "Dinner", "06:00", "08:00"),
            ("Shift tomorrow 11pm-1", "Shift", "23:00", "01:00"),
        ]
        for text, *_ in examples:
            self.sms("+12025550101", text)
        household.receive_messages()
        household.post_events()
        household.receive_messages()
        household.post_events()
        data = household.calendar_data("2026-12")
        self.assertFalse(data["reviews"])
        self.assertEqual(len(self.events), len(examples))
        self.assertCountEqual([(e["title"], e["time"], e["endTime"]) for e in data["events"]
                               if e["day"] == "2026-12-22"], [row[1:] for row in examples])
        self.assertEqual(data["events"][-1]["endDay"], "2026-12-23")
        self.assertTrue(all(e["member"] == {"name": "Sam", "color": "9"} for e in data["events"]))

    def test_repeating_calendar_texts(self):
        self.sms("+12025550101", "Work Tues 6-9 repeat weekly")
        self.sms("+12025550102", "Work Tues 6-9 repeat every 2 weeks")
        self.sms("+12025550101", "Trash Friday REPEAT")
        invalid = ["Work Tues repeat every 0 weeks", "Work Tues repeat weekly repeat every 2 weeks"]
        for text in invalid:
            self.sms("+12025550101", text)
        household.receive_messages()
        with patch.object(household, "save", side_effect=OSError("Interrupted")), self.assertRaises(OSError):
            household.post_events()
        household.receive_messages()
        household.post_events()
        weekly, alternate, trash = self.events.values()
        for weeks, item in enumerate((weekly, alternate), 1):
            self.assertEqual(item["summary"], "Work")
            self.assertEqual(item["start"], {"dateTime": "2026-12-22T18:00:00-05:00", "timeZone": "America/New_York"})
            self.assertEqual(item["end"], {"dateTime": "2026-12-22T21:00:00-05:00", "timeZone": "America/New_York"})
            self.assertEqual(item["recurrence"], [f"RRULE:FREQ=WEEKLY;INTERVAL={weeks};UNTIL=20271222T045900Z"])
        self.assertEqual(trash["recurrence"], ["RRULE:FREQ=WEEKLY;INTERVAL=1;UNTIL=20271224"])
        self.assertEqual([item["colorId"] for item in self.events.values()], ["9", "6", "9"])
        data = household.calendar_data("2026-12")
        sam, alex = data["members"]
        self.assertEqual([e["member"] for e in data["events"]], [sam, alex, sam])
        self.assertEqual([r["review"] for r in data["reviews"]], invalid)

    def test_all_day_text_range_survives_retry(self):
        self.sms("+12025550102", "Cruise Dec 12-14")
        self.sms("+12025550101", "Dinner tomorrow")
        self.sms("+12025550102", "Trip Feb 28-31")
        self.sms("+12025550102", "New Year Dec 30-Jan 2")
        household.receive_messages()
        with patch.object(household, "save", side_effect=OSError("Interrupted")):
            with self.assertRaises(OSError):
                household.post_events()
        household.receive_messages()
        household.post_events()
        self.assertEqual(len(self.events), 3)
        new_year, = [e for e in self.events.values() if e["summary"] == "New Year"]
        self.assertEqual((new_year["start"]["date"], new_year["end"]["date"]), ("2026-12-30", "2027-01-03"))
        cruise, = [e for e in self.events.values() if e["summary"] == "Cruise"]
        self.assertEqual((cruise["start"]["date"], cruise["end"]["date"]), ("2027-12-12", "2027-12-15"))
        data = household.calendar_data("2027-12")
        self.assertEqual([e["day"] for e in data["events"]], ["2027-12-12", "2027-12-13", "2027-12-14"])
        self.assertTrue(all(e["member"]["name"] == "Alex" and not e["time"] for e in data["events"]))
        self.assertEqual([r["review"] for r in data["reviews"]], ["Trip Feb 28-31"])
        dinner = household.calendar_data("2026-12")["events"][0]
        self.assertEqual((dinner["day"], dinner["title"], dinner["time"]), ("2026-12-22", "Dinner", ""))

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
                             "allDay": True, "member": None})
        self.assertEqual(len(self.events), 2)
        self.assertEqual(self.events["b"*32]["end"], {"date": "2027-01-01"})
        events = household.calendar_data("2026-12")["events"]
        self.assertEqual(events[0]["member"], {"name": "Sam", "color": "9"})
        self.assertEqual((events[0]["time"], events[0]["endTime"]), ("15:00", "17:00"))
        self.assertEqual([e["day"] for e in events[1:]], ["2026-12-30", "2026-12-31"])
        self.assertNotIn("202555", json.dumps(self.events))
        household.change_event({**form, "versions": events[0]["versions"], "time": "15:30",
                                "member": data["members"][1], "description": "Court 2"}, deleting=False)
        edited = household.calendar_data("2026-12")["events"][0]
        self.assertEqual((edited["description"], edited["time"], edited["member"]["name"]), ("Court 2", "15:30", "Alex"))
        self.assertEqual(self.events[edited["id"]]["colorId"], "6")
        with self.assertRaisesRegex(ValueError, "event changed"):
            household.change_event(events[0], deleting=True)
        self.assertIn(edited["id"], self.events)

    def test_edit_split_range_from_middle_and_delete_only_that_event(self):
        root = "f"*64
        for offset in range(4):
            key = root + (str(offset) if offset else "")
            self.events[key] = {"id": key, "etag": f'"{offset}"', "summary": "Trip",
                                "start": {"date": f"2026-12-{24+offset}"}, "end": {"date": f"2026-12-{25+offset}"}}
        for day in (28, 29):
            household.add_event({"id": str(day)*16, "title": "Trip", "allDay": True,
                                 "date": f"2026-12-{day}", "endDate": f"2026-12-{day}"})
        self.assertEqual(len(household.calendar_data(None)["events"]), 3)
        middle = household.calendar_data("2026-12")["events"][1]
        self.assertEqual((middle["startDay"], middle["endDay"]), ("2026-12-24", "2026-12-27"))
        with self.assertRaisesRegex(ValueError, "same event"):
            household.change_event({**middle, "versions": {**middle["versions"], "28"*16: '"initial"'}}, deleting=True)
        edit = {**middle, "date": "2026-12-30", "endDate": "2027-01-02", "title": "Holiday", "allDay": True}

        def interrupted(request, timeout):
            if request.get_method() == "DELETE" and request.full_url.endswith(root + "2"):
                raise OSError("Interrupted")
            return self.provider(request, timeout)

        with patch.object(household, "urlopen", side_effect=interrupted), self.assertRaises(OSError):
            household.change_event(edit, deleting=False)
        household.change_event(edit, deleting=False)
        self.assertEqual(len(self.events), 3)
        self.assertEqual(self.events[root]["end"]["date"], "2027-01-03")
        january = household.calendar_data("2027-01")["events"]
        self.assertEqual([e["day"] for e in january], ["2027-01-01", "2027-01-02"])
        self.assertEqual(january[0]["startDay"], "2026-12-30")
        household.change_event(january[0], deleting=True)
        self.assertEqual(set(self.events), {"28"*16, "29"*16})
        self.assertEqual(len(household.calendar_data(None)["events"]), 2)
        self.assertFalse(household.calendar_data("2027-01")["events"])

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
        before = household.setup_data()
        editor = household.member_settings(local=False)
        self.assertNotIn("202555", json.dumps(editor))
        self.assertEqual(editor["members"][0]["last4"], "0101")
        editor["members"] = [{**self.members[0], "number": "", "index": 0},
                             {**self.members[1], "number": "+1 (202) 555-0101"}]
        with self.assertRaisesRegex(ValueError, "same number"):
            household.configure_members(editor)
        self.assertEqual(household.setup_data(), before)

    def test_invitation_addresses_and_explicit_assignment(self):
        for key, sender in enumerate(("Sam@Example.com", "work@example.com", "alex@example.com", "other@example.com")):
            self.events[str(key)] = {"id": str(key), "etag": '"initial"', "summary": str(key),
                                     "start": {"date": "2027-01-29"}, "end": {"date": "2027-02-01"},
                                     "organizer": {"email": sender}, "attendees": [{"email": "sam@example.com"}]}
        self.assertNotIn("member", household.calendar_data("2027-01")["events"][0])
        self.members[0]["emails"] = [" sam@Example.com ", "WORK@example.com"]
        self.members[1]["emails"] = ["alex@example.com"]
        household.configure_members({"members": self.members, "revision": 1})
        editor = household.member_settings(local=True)
        self.assertEqual(editor["members"][0]["emails"], ["sam@example.com", "work@example.com"])
        editor["members"][1]["emails"] = [" Work@example.com "]
        with self.assertRaisesRegex(ValueError, "same email"):
            household.configure_members(editor)
        shared = household.member_settings(local=False)
        self.assertEqual(shared["members"][0]["emailCount"], 2)
        shared["members"] = [dict(row, index=i, number="") for i, row in enumerate(shared["members"])]
        household.configure_members(shared)
        data, upcoming = household.calendar_data("2027-01"), household.calendar_data(None)
        self.assertNotIn("@", json.dumps([data, upcoming, shared, household.setup_data()]))
        sam, alex = data["members"]
        self.assertEqual([e.get("member") for e in upcoming["events"]], [sam, sam, alex, None])
        self.assertEqual([e["day"] for e in data["events"] if e["id"] == "0"],
                         ["2027-01-29", "2027-01-30", "2027-01-31"])
        self.assertFalse(household.calendar_data("2027-02")["events"])
        for member in (alex, None, alex):
            entry = household.calendar_data("2027-01")["events"][0]
            household.change_event({**entry, "date": entry["startDay"], "endDate": entry["endDay"],
                                    "allDay": True, "member": member}, deleting=False)
            self.assertEqual(household.calendar_data(None)["events"][0].get("member"), member)

    def test_poll_accepts_only_pending_household_invites_once(self):
        self.members[0]["emails"] = ["sam@example.com", "work@example.com"]
        household.configure_members({"members": self.members, "revision": 1})
        for key in ("open", "overlap", "declined", "tentative", "unknown", "removed", "cancelled", "ours"):
            day = 24 if key == "open" else 22
            status = key if key in ("declined", "tentative") else "needsAction"
            self.events[key] = {"id": key, "etag": '"initial"', "status": "cancelled" if key == "cancelled" else "confirmed",
                                "start": {"date": f"2026-12-{day}"}, "end": {"date": f"2026-12-{day+1}"},
                                "organizer": {"email": "Sam@example.com", "self": key == "ours"},
                                "attendees": [{"email": "work@example.com", "responseStatus": "declined"},
                                              {"email": "family@example.com", "self": True, "responseStatus": status}]}
        self.events["overlap"]["organizer"]["email"] = "work@example.com"
        self.events["unknown"]["organizer"]["email"] = "unknown@example.com"
        self.events["removed"]["attendees"].pop()
        invitations = list(self.events.values())
        self.sms("+12025550101", "Trip Dec 26-27")
        self.sms("+12025550102", "Practice Dec 29")
        rejected = HTTPError("https://example.com", 400, "Required", {}, io.BytesIO())
        with rejected, patch.object(household, "post_event", wraps=household.post_event, side_effect=[rejected, DEFAULT]):
            with patch.object(household.wake, "wait", side_effect=StopIteration), self.assertRaises(StopIteration):
                household.poll(self.fail)
        self.assertIn("400", household.sync_error)
        self.assertEqual([e["summary"] for e in household.settings["queue"].values()], ["Trip"])
        self.assertEqual([e["summary"] for e in self.events.values() if "summary" in e], ["Practice"])
        self.assertEqual([item["id"] for item in invitations if item["attendees"][-1]["responseStatus"] == "accepted"],
                         ["open", "overlap"])
        self.assertTrue(all(e["attendees"][0]["responseStatus"] == "declined" for e in invitations))
        household.settings.clear()
        with patch.object(household.threading.Thread, "start"):
            household.start(self.fail)
        with patch.object(household.wake, "wait", side_effect=StopIteration), self.assertRaises(StopIteration):
            household.poll(self.fail)
        self.assertFalse(household.sync_error or household.settings["queue"])
        self.assertEqual([e["summary"] for e in self.events.values() if "summary" in e], ["Practice", "Trip"])
        self.assertEqual(len([c for c in household.urlopen.call_args_list if c.args[0].get_method() == "PATCH"]), 2)

    def test_shared_user_edit_keeps_the_right_number_and_rejects_stale_changes(self):
        editor = household.member_settings(local=False)
        editor["members"] = [{"name": "Avery", "number": "", "index": 1, "color": "5"}]
        household.configure_members(editor)
        with self.assertRaisesRegex(ValueError, "Another screen"):
            household.configure_members(editor)
        self.assertEqual(household.setup_data()["members"],
                         [{"name": "Avery", "number": "+12025550102", "color": "5"}])
        self.sms("+12025550101", "Removed sender")
        self.sms("+12025550102", "Dinner tomorrow")
        household.receive_messages()
        household.post_events()
        events = household.calendar_data("2026-12")["events"]
        self.assertEqual([e["member"] for e in events], [{"name": "Avery", "color": "5"}])

    def test_review_and_restart_after_google_saved_before_acknowledgment(self):
        self.sms("+12025550101", "Vet Friday or Saturday")
        household.receive_messages()
        data = household.calendar_data("2026-12")
        self.assertFalse(data["events"])
        self.assertEqual(data["reviews"][0]["member"]["name"], "Sam")
        self.assertNotIn("202555", json.dumps(data))
        household.configure_members({"members": [self.members[1]], "revision": household.setup_data()["revision"]})
        form = {"id": data["reviews"][0]["id"], "date": "2026-12-26", "title": "Vet", "time": "15:00"}
        with self.assertRaisesRegex(ValueError, "after the start"):
            household.resolve({**form, "endTime": "14:00"})
        household.resolve({**form, "endTime": "17:00"})
        with patch.object(household, "save", side_effect=OSError("Interrupted")):
            with self.assertRaises(OSError):
                household.post_events()
        household.settings.clear()
        with patch.object(household.threading.Thread, "start"):
            household.start(self.fail)
        household.receive_messages()
        household.post_events()
        self.assertEqual(len(self.events), 1)
        self.assertFalse(household.settings["queue"])
        entry = household.calendar_data("2026-12")["events"][0]
        self.assertEqual(entry["day"], "2026-12-26")
        self.assertEqual((entry["time"], entry["endTime"]), ("15:00", "17:00"))
        self.assertEqual(entry["member"], {"name": "Sam", "color": "9"})
