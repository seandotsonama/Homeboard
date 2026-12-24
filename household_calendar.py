import base64
import calendar
import hashlib
import json
import re
import secrets
import tempfile
import threading
import time
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from http.client import HTTPException
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import quote, urlencode, urlsplit
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

zone = ZoneInfo("America/New_York")
store = Path("/data/calendar.json")
lock = threading.Lock()
wake = threading.Event()
settings = {}
pending_login = None
token = None
months = {}
sync_error = ""
google_api = "https://www.googleapis.com/calendar/v3/calendars"
scope = "https://www.googleapis.com/auth/calendar.app.created"
event_colors = {str(i) for i in range(1, 12)}


def save(**changes):
    updated = {**settings, **changes}
    with tempfile.NamedTemporaryFile(dir=store.parent, mode="w", delete=False) as temp:
        json.dump(updated, temp)
    Path(temp.name).replace(store)
    settings.update(changes)


def fetch(request):
    with urlopen(request, timeout=12) as response:
        return None if request.get_method() == "DELETE" else json.load(response)


def login(client, host):
    global pending_login
    if not (isinstance(client, dict) and isinstance(client.get("client_id"), str)
            and client["client_id"].endswith(".apps.googleusercontent.com")
            and isinstance(client.get("client_secret"), str) and client["client_secret"]):
        raise ValueError("Choose the Google Desktop app credentials JSON file.")
    verifier = secrets.token_urlsafe(48)
    state = secrets.token_urlsafe(32)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    redirect = "http://" + host.replace("localhost", "127.0.0.1") + "/"
    with lock:
        pending_login = (state, time.monotonic() + 600, verifier, redirect,
                         {k: client[k] for k in ("client_id", "client_secret")})
    return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode({
        "client_id": client["client_id"], "redirect_uri": redirect, "response_type": "code",
        "scope": scope, "access_type": "offline", "prompt": "consent", "state": state,
        "code_challenge": challenge, "code_challenge_method": "S256"})


def exchange(fields):
    return fetch(Request("https://oauth2.googleapis.com/token", data=urlencode(fields).encode()))


def google(bearer, path="", data=None, *, method=None, etag=None):
    headers = {"Authorization": "Bearer " + bearer, "Content-Type": "application/json"}
    if etag:
        headers["If-Match"] = etag
    return fetch(Request(google_api + path, data=json.dumps(data).encode() if data is not None else None,
                         headers=headers, method=method))


def finish_login(args):
    global pending_login, token
    with lock:
        if not pending_login or args.get("state") != [pending_login[0]]:
            return "expired"
        _, expiry, verifier, redirect, client = pending_login
        pending_login = None
    if time.monotonic() > expiry or not args.get("code"):
        return "expired"
    try:
        auth = exchange({**client, "code": args["code"][0], "redirect_uri": redirect,
                         "grant_type": "authorization_code", "code_verifier": verifier})
        client["refresh_token"] = auth["refresh_token"]
        if "google" in settings:
            calendar_id = settings["google"]["id"]
            google(auth["access_token"], "/" + quote(calendar_id, safe="") + "/events?maxResults=1")
        else:
            calendar_id = google(auth["access_token"], data={"summary": "Household", "timeZone": zone.key})["id"]
        with lock:
            save(google={**client, "id": calendar_id})
            token = None
            months.clear()
        wake.set()
        return "connected"
    except (OSError, HTTPException, ValueError, KeyError):
        return "failed"


def access_token():
    global token
    if token and time.monotonic() < token[1]:
        return token[0]
    client = settings["google"]
    auth = exchange({**{k: client[k] for k in ("client_id", "client_secret", "refresh_token")},
                     "grant_type": "refresh_token"})
    token = (auth["access_token"], time.monotonic() + int(auth["expires_in"]) - 60)
    return token[0]


def events_path():
    return "/" + quote(settings["google"]["id"], safe="") + "/events"


def phone(value):
    number = re.sub(r"[\s().-]", "", value)
    if re.fullmatch(r"\d{10}", number):
        number = "+1" + number
    if not re.fullmatch(r"\+[1-9][0-9]{7,14}", number):
        raise ValueError("Use a 10-digit US number or a number with its +country code.")
    return number


def inbox(config, cursor=None):
    path = "/2010-04-01/Accounts/" + config["account"] + "/Messages.json"
    if cursor:
        page = urlsplit(cursor)
        if page.path != path or page.netloc or page.scheme:
            raise ValueError("Unexpected Twilio page.")
        path += "?" + page.query
    else:
        path += "?" + urlencode({"To": config["number"], "PageSize": 100})
    auth = base64.b64encode((config["key"] + ":" + config["secret"]).encode()).decode()
    return fetch(Request("https://api.twilio.com" + path, headers={"Authorization": "Basic " + auth}))


def configure_sms(body):
    old = settings.get("twilio", {})
    config = {k: str(body.get(k, "")).strip() for k in ("account", "key", "secret")}
    if not config["secret"] and config["key"] == old.get("key"):
        config["secret"] = old["secret"]
    if not (re.fullmatch(r"AC[0-9a-fA-F]{32}", config["account"]) and
            re.fullmatch(r"SK[0-9a-fA-F]{32}", config["key"]) and config["secret"]):
        raise ValueError("Enter the Twilio account SID, restricted key SID and key secret.")
    config["number"] = phone(str(body.get("number", "")))
    try:
        inbox(config)
    except (OSError, HTTPException, ValueError):
        raise ValueError("Could not read Twilio messages. Check the account, key and Messages list permission.")
    with lock:
        if config["number"] in settings.get("members", {}):
            raise ValueError("The Twilio number cannot be a family member’s number.")
        same = all(old.get(k) == config[k] for k in ("account", "number"))
        config["since"] = old["since"] if same else int(time.time())
        save(twilio=config)
    wake.set()


def member_settings(*, local):
    with lock:
        members = []
        for number, member in settings.get("members", {}).items():
            contact = {"number": number} if local else {"last4": number[-4:]}
            if member.get("emails"):
                contact.update({"emails": member["emails"]} if local else {"emailCount": len(member["emails"])})
            members.append({"name": member["name"], "color": member["color"], **contact})
        return {"members": members, "revision": settings.get("member_revision", 0)}


def configure_members(body):
    rows = body.get("members")
    if not isinstance(rows, list):
        raise ValueError("Enter the calendar members.")
    members = {}
    claimed = set()
    now = int(time.time())
    with lock:
        revision = settings.get("member_revision", 0)
        if body.get("revision") != revision:
            raise ValueError("Another screen changed the users. Reopen User management to see the latest list.")
        previous = settings.get("members", {})
        numbers = list(previous)
        for row in rows:
            if not isinstance(row, dict) or not all(isinstance(row.get(k), str) for k in ("name", "number", "color")):
                raise ValueError("Enter a name, mobile number and color for each person.")
            index = row.get("index")
            original = numbers[index] if type(index) is int and 0 <= index < len(numbers) else None
            number = original if original and not row["number"] else phone(row["number"])
            name = row["name"].strip()
            if not 1 <= len(name) <= 40 or sum(c.isdigit() for c in name) >= 7:
                raise ValueError("Use a display name of up to 40 characters without a phone number.")
            if number in members:
                raise ValueError("Two people have the same number. Use a different mobile number for each person.")
            if number == settings.get("twilio", {}).get("number"):
                raise ValueError("Use the person’s mobile number instead of the Twilio number.")
            if row["color"] not in event_colors:
                raise ValueError("Choose a calendar color for each person.")
            emails = row.get("emails", previous.get(original or number, {}).get("emails", []))
            if not isinstance(emails, list) or not all(isinstance(value, str) for value in emails):
                raise ValueError("Enter a list of email addresses.")
            emails = list(dict.fromkeys(value.strip().lower() for value in emails))
            for address in emails:
                if len(address) > 254 or not re.fullmatch(r"[^@\s,;<>]+@[^@\s,;<>.]+(?:\.[^@\s,;<>.]+)+", address):
                    raise ValueError("Check the email addresses and separate them with commas.")
                if address in claimed:
                    raise ValueError("Two people have the same email address. Use it for only one person.")
                claimed.add(address)
            members[number] = {"name": name, "color": row["color"], "emails": emails,
                               "since": previous.get(number, {}).get("since", now)}
        save(members=members, member_revision=revision + 1)
        months.clear()
    wake.set()


weekdays = {name.lower(): i for names in (calendar.day_name, calendar.day_abbr)
            for i, name in enumerate(names)}
weekdays.update(tues=1, thur=3, thurs=3)
month_names = {name.lower(): i for names in (calendar.month_name, calendar.month_abbr)
               for i, name in enumerate(names) if name}
date_pattern = re.compile(
    r"\b(today|day after tomorrow|tomorrow|tonight|(?:(?:next|this) )?(?P<weekday>" + "|".join(weekdays) +
    r")|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}/\d{1,2}(?:/\d{4})?|(?P<month>" + "|".join(month_names) +
    r")\.? +\d{1,2}(?:st|nd|rd|th)?(?: *(?:[-–—]|to|through) *(?:(?P<end_month>" + "|".join(month_names) +
    r")\.? +)?(?P<last>\d{1,2})(?:st|nd|rd|th)?"
    r"(?!:| *[ap]\.?m\b| *[-–—]))?(?:,? +\d{4})?)\b(?: (?:morning|afternoon|evening|night)\b)?", re.I)
clock_text = r"(?:noon|midnight|\d{1,2}(?::\d\d)?(?: *[ap]\.?m\.?)?)"
time_pattern = re.compile(
    rf"(?<![\w:/–—-])(?:(?P<prefix>starting(?: at)?|starts? at|at|from|@) *)?(?P<start>{clock_text})"
    rf"(?: *(?:[-–—]|to|until) *(?P<end>{clock_text}))?(?![\w:/–—-])", re.I)
duration_pattern = re.compile(r"\b(?:for )?(one|two|\d{1,4}(?:\.\d+)?) *(hours?|hrs?|h|minutes?|mins?)\b", re.I)
repeat_pattern = re.compile(r"\brepeat(?: (?P<schedule>weekly|every week|every (?P<interval>other|\d{1,10}) weeks?)\b"
                            r"|(?=[.,!]*$))", re.I)
unclear = re.compile(r"\b(?:yesterday|weekends?|weeks?|months?|years?|someday|sometime|later|soon|"
                     r"daily|weekly|monthly|repeat|every|next|this|"
                     r"at +\d+|in +\d+|or +\d+|\d+(?:st|nd|rd|th)|"
                     + "|".join(month_names) + r")\b|\d[/-]\d|\d:\d|\?", re.I)


def local_time(day, clock):
    value = datetime.combine(day, datetime.strptime(clock, "%H:%M").time(), zone)
    if value.utcoffset() != value.replace(fold=1).utcoffset():
        raise ValueError("Choose an unambiguous Eastern time outside the daylight saving change.")
    return value


def event(title, day, clock=None, *, minutes=60, end_day=None, end_clock=None, repeat_weeks=None):
    if not 1900 <= day.year <= 9998 or (end_day and not 1900 <= end_day.year <= 9998):
        raise ValueError("Choose a date in the calendar range.")
    if end_day and end_day < day:
        raise ValueError("The end date cannot be before the start date.")
    item = {"summary": title}
    if repeat_weeks:
        last = day + timedelta(weeks=52)
        until = (local_time(last, "23:59").astimezone(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
                 if clock else last.strftime("%Y%m%d"))
        item["recurrence"] = [f"RRULE:FREQ=WEEKLY;INTERVAL={repeat_weeks};UNTIL={until}"]
    if not clock:
        return {**item, "start": {"date": day.isoformat()},
                "end": {"date": ((end_day or day) + timedelta(days=1)).isoformat()}}
    start = local_time(day, clock)
    end = (local_time(end_day, end_clock) if end_day else
           (start.astimezone(timezone.utc) + timedelta(minutes=minutes)).astimezone(zone))
    if end <= start:
        raise ValueError("Choose an end time after the start.")
    return {**item, "start": {"dateTime": start.isoformat(), "timeZone": zone.key},
            "end": {"dateTime": end.isoformat(), "timeZone": zone.key}}


def clock_options(value):
    value = value.lower().replace(" ", "").replace(".", "")
    if value in ("noon", "midnight"):
        return (720,) if value == "noon" else (0,)
    marked = value.endswith("m")
    fmt = ("%I" if marked else "%H") + (":%M" if ":" in value else "") + ("%p" if marked else "")
    clock = datetime.strptime(value, fmt)
    minutes = clock.hour * 60 + clock.minute
    if marked or not 1 <= clock.hour <= 12 or (value.startswith("0") and ":" in value):
        return (minutes,)
    return minutes % 720, minutes % 720 + 720


def parse_note(text, today):
    text = " ".join(text.split())
    if re.search(r"\d{1,2}/\d{1,2}/\d{2}\b", text):
        return None
    repeat = repeat_pattern.search(text)
    weeks = None
    if repeat:
        interval = (repeat["interval"] or "1").lower()
        weeks = 2 if interval == "other" else int(interval)
        if not 1 <= weeks <= 2_147_483_647:
            return None
        text = (text[:repeat.start()] + " " + text[repeat.end():]).strip(" ,.!")
    durations = duration_pattern.findall(text.lower())
    minutes = 60
    if durations:
        if len(durations) != 1:
            return None
        amount, unit = durations[0]
        minutes = float({"one": "1", "two": "2"}.get(amount, amount)) * (60 if unit.startswith("h") else 1)
        if not minutes.is_integer() or minutes <= 0:
            return None
        text = duration_pattern.sub(" ", text)
    daypart = re.search(r"\b(morning|afternoon|evening|night|tonight)\b", text, re.I)
    hint = daypart or re.search(r"\b(breakfast|brunch|lunch|sunrise|dinner|supper|sunset|happy hour|after school|drinks|movie)\b",
                                text, re.I)
    title = text
    when = date_pattern.search(text)
    if repeat and not repeat["schedule"] and not (when and when["weekday"]):
        return None
    if when:
        after = text[when.end():]
        if date_pattern.search(after) or re.match(r" *(?:[-–—]|to) *\d{1,2}\b(?! *to\b|[:–—-])", after, re.I):
            return None
        title = text[:when.start()] + " " + after
    if daypart:
        title = re.sub(r"\b(?:this|in the|at) (?:morning|afternoon|evening|night)\b", " ", title, flags=re.I)
    times = [m for m in time_pattern.finditer(title)
             if m["prefix"] or m["end"] or not m["start"].isdigit() or
             ((when or durations or hint) and not title[m.end():].strip(" ,.") and
              not re.search(r"\b(?:for|in|of) +$", title[:m.start()], re.I))]
    if len(times) > 1:
        return None
    if times:
        match = times[0]
        title = title[:match.start()] + " " + title[match.end():]
    title = re.sub(r"\s+", " ", title).strip(" ,.-")
    title = re.sub(r"\s+(on|at|from)$", "", title, flags=re.I)
    if not title and times and (match["end"] or durations):
        title = "Event"
    remaining = re.sub(r"\bnew year\b", "", title, flags=re.I) if when and when["last"] else title
    if not title or unclear.search(remaining):
        return None
    day = today
    try:
        if when:
            value = when[1].lower()
            if when["weekday"]:
                days = (weekdays[when["weekday"].lower()] - today.weekday()) % 7
                day += timedelta(days=days or (7 if value.startswith("next ") else 0))
            elif value in ("tomorrow", "day after tomorrow"):
                day += timedelta(days=1 if value == "tomorrow" else 2)
            elif value not in ("today", "tonight"):
                nums = [int(n) for n in re.findall(r"\d+", value)]
                if value[0].isdigit() and "-" in value:
                    day = date(*nums)
                else:
                    if "/" in value:
                        if nums[0] <= 12 and nums[1] <= 12 and nums[0] != nums[1]:
                            return None
                    else:
                        if when["last"]:
                            nums.pop(1)
                        nums.insert(0, month_names[when["month"].lower()])
                    last = int(when["last"]) if when["last"] else nums[1]
                    last_month = month_names[when["end_month"].lower()] if when["end_month"] else nums[0]
                    year = nums[2] if len(nums) == 3 else today.year + int((last_month, last) < (today.month, today.day))
                    day = date(year - int(last_month < nums[0]), nums[0], nums[1])
                    if when["last"]:
                        return None if times else event(title, day, end_day=date(year, last_month, last),
                                                        repeat_weeks=weeks)
        if not times:
            return event(title, day, repeat_weeks=weeks)
        starts = clock_options(match["start"])
        ends = clock_options(match["end"]) if match["end"] else ()
        if len(ends) == 1:
            start = min(starts, key=lambda t: (ends[0] - t) % 1440)
        else:
            morning = starts[0] >= 7 * 60
            if hint and hint[0].lower() not in ("lunch", "brunch"):
                morning = hint[0].lower() in ("morning", "breakfast", "sunrise") and starts[0] >= 60
            start = starts[0] if morning else starts[-1]
        clock = f"{start // 60:02d}:{start % 60:02d}"
        if not ends:
            return event(title, day, clock, minutes=minutes, repeat_weeks=weeks)
        end = min(ends, key=lambda t: (t - start) % 1440)
        span = (end - start) % 1440
        if not span or (end < start and span > 720) or (durations and span != minutes):
            return None
        return event(title, day, clock, end_day=day + timedelta(days=end < start),
                     end_clock=f"{end // 60:02d}:{end % 60:02d}", repeat_weeks=weeks)
    except (ValueError, OverflowError):
        return None


def receive_messages():
    config = settings["twilio"]
    members = settings.get("members")
    if not members:
        return
    cursor = None
    since = max(config["since"], settings.get("last_batch", 0) - 86400)
    seen = {k: v for k, v in settings.get("seen", {}).items() if v >= since}
    previous = len(seen)
    batch = {}
    notes = {}
    started = int(time.time())
    while True:
        page = inbox(config, cursor)
        cursor = page.get("next_page_uri")
        for message in page["messages"]:
            if message["direction"] != "inbound" or message["to"] != config["number"]:
                continue
            received = parsedate_to_datetime(message["date_created"])
            timestamp = received.timestamp()
            if timestamp < since:
                cursor = None
                continue
            member = members.get(message["from"])
            if not member or timestamp < member["since"] or message["status"] != "received":
                continue
            text = (message["body"] or "").strip()
            if not text or text.upper() in ("STOP", "STOPALL", "UNSUBSCRIBE", "END", "CANCEL", "QUIT",
                                            "OPTOUT", "REVOKE", "START", "YES", "UNSTOP", "HELP", "INFO"):
                continue
            key = hashlib.sha256(message["sid"].encode()).hexdigest()
            if key in seen:
                continue
            seen[key] = timestamp
            author = {"name": member["name"], "color": member["color"]} if member["name"] else None
            command = re.search(r"\b(?:add\s+)?note\b\s*[:–—-]?\s*", text, re.I)
            if command:
                content = text[command.end():].strip()
                if content:
                    notes[key] = {"content": content, "member": author}
                continue
            day = received.astimezone(zone).date()
            item = parse_note(text, day) or {"review": text, "received": day.isoformat()}
            if author:
                item["member"] = author
            batch[key] = item
        if not cursor:
            break
    if len(seen) > previous:
        with lock:
            if config is settings["twilio"] and members is settings["members"]:
                save(queue={**settings.get("queue", {}), **batch}, seen=seen, last_batch=started,
                     pending_notes={**settings.get("pending_notes", {}), **notes})


def event_payload(item):
    payload = item.copy()
    if "member" in payload:
        member = payload.pop("member")
        if member:
            payload["colorId"] = member["color"]
            private = {"homeboardName": member["name"], "homeboardColor": member["color"]}
        else:
            private = {"homeboardUnassigned": "true"}
        payload["extendedProperties"] = {"private": private}
    return payload


def post_event(key, item):
    try:
        google(access_token(), events_path(), {"id": key, **event_payload(item)})
    except HTTPError as error:
        with error:
            if error.code != 409 or not any(detail.get("reason") == "duplicate"
                                            for detail in json.load(error)["error"]["errors"]):
                raise
    with lock:
        months.clear()


def calendar_members():
    return [{"name": m["name"], "color": m["color"]} for m in settings.get("members", {}).values()
            if m["name"] and m["color"] in event_colors]


def invitation_member(item):
    organizer = item.get("organizer", {})
    email = organizer.get("email", "").strip().lower()
    if not email or organizer.get("self") or email == settings["google"]["id"].lower():
        return
    for member in settings.get("members", {}).values():
        if email in member.get("emails", []):
            return {"name": member["name"], "color": member["color"]}


def form_event(body):
    title, member = body.get("title"), body.get("member")
    description = body.get("description", "")
    if not isinstance(description, str) or len(description) > 8192:
        raise ValueError("Enter a description of up to 8,192 characters.")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 1600:
        raise ValueError("Enter a title of up to 1,600 characters.")
    if member is not None and member not in calendar_members():
        raise ValueError("Calendar members have changed. Reopen the event to choose a member.")
    try:
        day, end_day = date.fromisoformat(body["date"]), date.fromisoformat(body["endDate"])
    except (ValueError, KeyError, TypeError):
        raise ValueError("Choose valid start and end dates.")
    clock = end_clock = None
    if body.get("allDay") is not True:
        clock, end_clock = body.get("time"), body.get("endTime")
        if not all(isinstance(t, str) and re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", t)
                   for t in (clock, end_clock)):
            raise ValueError("Choose both start and end times.")
    item = event(title.strip(), day, clock, end_day=end_day, end_clock=end_clock)
    if "member" in body:
        item["member"] = member
    item["description"] = description
    return item


def add_event(body):
    if "google" not in settings:
        raise ValueError("Connect Google Calendar on the host Mac first.")
    key = body.get("id")
    if not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{32}", key):
        raise ValueError("Reopen Add Event and try again.")
    item = form_event(body)
    try:
        post_event(key, item)
    except (HTTPException, KeyError, ValueError, TypeError) as error:
        raise OSError from error


def change_event(body, deleting):
    if "google" not in settings:
        raise ValueError("Connect Google Calendar on the host Mac first.")
    key, versions = body.get("id"), body.get("versions")
    if (not isinstance(key, str) or not re.fullmatch(r"[a-zA-Z0-9_-]{1,1024}", key)
            or not isinstance(versions, dict) or key not in versions):
        raise ValueError("Reopen the day and select the event again.")
    for part, tag in versions.items():
        if part != key and not (re.fullmatch(r"[0-9a-f]{64}", key) and re.fullmatch(key + r"[1-9][0-9]?", part)):
            raise ValueError("These entries are not part of the same event.")
        if not isinstance(tag, str) or not re.fullmatch(r'"[a-zA-Z0-9_+=./-]+"', tag):
            raise ValueError("Reopen the day to get the current event.")
    if not deleting:
        payload = event_payload(form_event(body))
        if "member" in body:
            private = payload["extendedProperties"]["private"]
            if body["member"]:
                private["homeboardUnassigned"] = None
            else:
                payload["colorId"] = None
                private.update(homeboardName=None, homeboardColor=None)
        for field in ("start", "end"):
            if "date" in payload[field]:
                payload[field].update(dateTime=None, timeZone=None)
            else:
                payload[field]["date"] = None
    try:
        bearer = access_token()
        path = events_path() + "/"
        remove = [part for part in versions if part != key]
        if deleting:
            remove.append(key)
        if len(versions) > 1:
            for part in remove:
                try:
                    current = google(bearer, path + part + "?fields=etag,status")
                except HTTPError as error:
                    error.close()
                    if error.code in (404, 410):
                        continue
                    raise
                if current.get("status") != "cancelled" and current["etag"] != versions[part]:
                    raise ValueError("This event changed. Reopen the day to see the latest version.")
        if not deleting:
            try:
                google(bearer, path + key, payload, method="PATCH", etag=versions[key])
            except HTTPError as error:
                error.close()
                if error.code != 412:
                    raise
                current = google(bearer, path + key)
                private = current.get("extendedProperties", {}).get("private", {})
                fields = payload.get("extendedProperties", {}).get("private", {})
                if (any(current.get(k) != payload[k] for k in ("summary", "colorId") if k in payload)
                        or current.get("description", "") != payload["description"]
                        or any(private.get(k) != v for k, v in fields.items())
                        or any(current[k].get(f) != v for k in ("start", "end") for f, v in payload[k].items())):
                    raise
        for part in remove:
            try:
                google(bearer, path + part, method="DELETE", etag=versions[part])
            except HTTPError as error:
                error.close()
                if error.code not in (404, 410):
                    raise
    except HTTPError as error:
        error.close()
        if error.code in (404, 410, 412):
            raise ValueError("This event changed. Reopen the day to see the latest version.") from error
        raise
    except (HTTPException, KeyError, json.JSONDecodeError, TypeError) as error:
        raise OSError from error
    finally:
        with lock:
            months.clear()


def post_events():
    failure = None
    for key, item in list(settings.get("queue", {}).items()):
        if "review" in item:
            continue
        try:
            post_event(key, item)
        except (OSError, HTTPException, KeyError, ValueError, TypeError) as error:
            failure = error
            continue
        with lock:
            queue = settings["queue"].copy()
            del queue[key]
            save(queue=queue)
    if failure:
        raise failure


def accept_invitations():
    if not any(m.get("emails") for m in settings.get("members", {}).values()):
        return
    params = {"timeMin": datetime.fromtimestamp(time.time(), zone).isoformat(timespec="seconds"),
              "fields": "nextPageToken,items(id,etag,status,organizer(email,self),attendees(email,self,responseStatus))",
              "maxAttendees": 1, "maxResults": 2500}
    calendar_id = settings["google"]["id"]
    failed = False
    while True:
        page = google(access_token(), events_path() + "?" + urlencode(params))
        for item in page.get("items", []):
            if item.get("status") == "cancelled" or not invitation_member(item):
                continue
            if not any(guest.get("self") and guest.get("email", "").lower() == calendar_id.lower()
                       and guest.get("responseStatus") == "needsAction" for guest in item.get("attendees", [])):
                continue
            response = {"attendeesOmitted": True, "attendees": [{"email": calendar_id, "responseStatus": "accepted"}]}
            try:
                google(access_token(), events_path() + "/" + quote(item["id"], safe=""), response,
                       method="PATCH", etag=item["etag"])
            except HTTPError as error:
                error.close()
                if error.code not in (404, 410, 412):
                    failed = True
            with lock:
                months.clear()
        if not page.get("nextPageToken"):
            break
        params["pageToken"] = page["nextPageToken"]
    if failed:
        raise OSError("Unable to respond to all invitations.")


def poll(add_notes):
    global sync_error
    while True:
        wake.clear()
        problem = ""
        if "twilio" in settings:
            try:
                receive_messages()
            except (OSError, HTTPException, KeyError, ValueError, TypeError, OverflowError):
                problem = "Unable to check Twilio. Check the connection in Calendar settings."
        pending = settings.get("pending_notes")
        if pending:
            try:
                remaining = add_notes(pending)
                if remaining != pending:
                    with lock:
                        save(pending_notes=remaining)
                if remaining:
                    problem = "Notes is full. Delete a note to make room for new texts."
            except OSError:
                problem = "Could not save notes. Homeboard will retry."
        if "google" in settings:
            try:
                post_events()
            except HTTPError as error:
                problem = f"Could not save an event to Google Calendar (HTTP {error.code}). Homeboard will retry."
            except (OSError, HTTPException, KeyError, ValueError, TypeError):
                problem = "Some events are waiting to sync with Google Calendar. Homeboard will retry."
            try:
                accept_invitations()
            except (OSError, HTTPException, KeyError, ValueError, TypeError):
                problem = problem or "Could not accept calendar invitations. Homeboard will retry."
        sync_error = problem
        wake.wait(30)


def start(add_notes):
    if store.exists():
        settings.update(json.loads(store.read_text()))
        config = settings.get("twilio", {})
        if "senders" in config:
            senders = config.pop("senders")
            config["since"] = min(senders.values())
            settings["members"] = {number: {"name": "", "color": "", "since": since}
                                   for number, since in senders.items()}
    threading.Thread(target=poll, args=(add_notes,), daemon=True).start()


def resolve(body):
    title = str(body.get("title", "")).strip()
    if not 0 < len(title) <= 1600:
        raise ValueError("Enter a title of up to 1,600 characters.")
    try:
        day = date.fromisoformat(body["date"])
    except (KeyError, TypeError, ValueError, OverflowError):
        raise ValueError("Choose a valid date.")
    start, end = body.get("time", ""), body.get("endTime", "")
    if not all(isinstance(t, str) and (not t or re.fullmatch(r"(?:[01]\d|2[0-3]):[0-5]\d", t)) for t in (start, end)):
        raise ValueError("Choose valid Eastern times.")
    if end and not start:
        raise ValueError("Choose a start time or leave both times blank for all day.")
    item = event(title, day, start, end_day=day if end else None, end_clock=end)
    with lock:
        key = str(body.get("id", ""))
        queue = settings.get("queue", {}).copy()
        if "review" not in queue.get(key, {}):
            raise ValueError("This note has already been reviewed.")
        if "member" in queue[key]:
            item["member"] = queue[key]["member"]
        queue[key] = item
        save(queue=queue)
    wake.set()


def calendar_items(first, after, now):
    today = datetime.fromtimestamp(now, zone).date()
    begin = first or today.replace(day=1)
    params = {"singleEvents": "true", "timeZone": zone.key, "orderBy": "startTime",
              "fields": "nextPageToken,items(id,etag,status,summary,description,start,end,organizer(email,self),extendedProperties/private)",
              "timeMin": datetime.combine(begin, datetime.min.time(), zone).isoformat(),
              "maxResults": 2500 if first else 64}
    if after:
        params["timeMax"] = datetime.combine(after, datetime.min.time(), zone).isoformat()
    items = {}
    while True:
        result = google(access_token(), events_path() + "?" + urlencode(params))
        for item in result.get("items", []):
            if item.get("status") == "cancelled":
                continue
            key = item["id"]
            if "date" in item["start"] and re.fullmatch(r"[0-9a-f]{64}[1-9][0-9]?", key):
                head = items.get(key[:64])
                if head and "date" in head["start"]:
                    head["versions"][key] = item["etag"]
                    head["end"] = item["end"]
                    continue
            item["versions"] = {key: item["etag"]}
            items[key] = item
        if not result.get("nextPageToken"):
            break
        if not first and result.get("items"):
            active = [e for e in items.values() if (e["end"]["date"] > today.isoformat() if "date" in e["end"]
                      else datetime.fromisoformat(e["end"]["dateTime"]).timestamp() > now)]
            if len(active) >= 4:
                last = result["items"][-1]["start"]
                through = (last.get("date") or last["dateTime"])[:7]
                if not any("date" in e["start"] and e["start"]["date"][:7] == through
                           and re.fullmatch(r"[0-9a-f]{64}", e["id"]) for e in active[:4]):
                    break
        params["pageToken"] = result["nextPageToken"]
    return items.values()


def load_events(first):
    now = time.time()
    after = (first + timedelta(days=32)).replace(day=1) if first else None
    entries = []
    for item in calendar_items(first, after, now):
        start, end = item["start"], item["end"]
        entry = {"title": item.get("summary") or "Untitled event", "time": ""}
        if "date" in start:
            day = date.fromisoformat(start["date"])
            local = datetime.combine(day, datetime.min.time(), zone)
            finish = datetime.combine(date.fromisoformat(end["date"]), datetime.min.time(), zone)
        else:
            local = datetime.fromisoformat(start["dateTime"]).astimezone(zone)
            day = local.date()
            finish = datetime.fromisoformat(end["dateTime"]).astimezone(zone)
            entry.update(time=local.strftime("%H:%M"), endTime=finish.strftime("%H:%M"))
        props = item.get("extendedProperties", {}).get("private", {})
        name, color = props.get("homeboardName"), props.get("homeboardColor")
        if name and color in event_colors:
            entry["member"] = {"name": name, "color": color}
        elif props.get("homeboardUnassigned") != "true":
            member = invitation_member(item)
            if member:
                entry["member"] = member
        if first is None:
            if finish.timestamp() <= now:
                continue
            entries.append({**entry, "day": day.isoformat(), "start": int(local.timestamp()*1000),
                            "end": int(finish.timestamp()*1000)})
            if len(entries) == 4:
                break
            continue
        last = max(day, (finish - timedelta(microseconds=1)).date())
        end_day = last if "date" in start else finish.date()
        entry.update(id=item["id"], versions=item["versions"], description=item.get("description", ""))
        if end_day != day:
            entry.update(startDay=day.isoformat(), endDay=end_day.isoformat())
        current = max(day, first)
        while current <= last and current < after:
            entries.append({**entry, "day": current.isoformat()})
            current += timedelta(days=1)
    if first is None:
        return entries
    return sorted(entries, key=lambda entry: (entry["day"], entry["time"], entry["title"]))


def calendar_data(month):
    first = date.fromisoformat(month + "-01") if month is not None else None
    data = {"connected": "google" in settings, "events": [], "error": ""}
    if first is not None:
        if not 1900 <= first.year <= 9998:
            raise ValueError("Choose a valid month.")
        queue = settings.get("queue", {})
        reviews = [{"id": k, **v} for k, v in queue.items() if "review" in v]
        data.update(sms="twilio" in settings, reviews=reviews, members=calendar_members(),
                    error=sync_error, waiting=len(queue) - len(reviews))
    if data["connected"]:
        cached, entries = months.get(first, (0, []))
        if first is None:
            now = time.time()*1000
            if any(item["end"] <= now for item in entries):
                entries = [item for item in entries if item["end"] > now]
                cached = 0
        if not cached or time.monotonic() - cached >= 30:
            try:
                entries = load_events(first)
                with lock:
                    if len(months) >= 12:
                        months.pop(next(iter(months)))
                    months[first] = (time.monotonic(), entries)
            except (OSError, HTTPException, ValueError, KeyError, TypeError):
                data["error"] = "Cannot refresh Google Calendar. Check the connection on the host Mac."
        data["events"] = entries
    return data


def setup_data():
    config = settings.get("twilio", {})
    users = member_settings(local=True)
    for member in users["members"]:
        member.pop("emails", None)
    return {"connected": "google" in settings, "account": config.get("account", ""),
            "key": config.get("key", ""), "number": config.get("number", ""),
            **users, "error": sync_error}
