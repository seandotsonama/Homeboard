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
        return json.load(response)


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


def google(bearer, path="", data=None):
    return fetch(Request(google_api + path, data=json.dumps(data).encode() if data is not None else None,
                         headers={"Authorization": "Bearer " + bearer, "Content-Type": "application/json"}))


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


def configure_members(body):
    rows = body.get("members")
    if not isinstance(rows, list):
        raise ValueError("Enter the calendar members.")
    members = {}
    now = int(time.time())
    with lock:
        previous = settings.get("members", {})
        for row in rows:
            if not isinstance(row, dict) or not all(isinstance(row.get(k), str) for k in ("name", "number", "color")):
                raise ValueError("Enter a name, mobile number and color for each person.")
            number = phone(row["number"])
            name = row["name"].strip()
            if not 1 <= len(name) <= 40 or sum(c.isdigit() for c in name) >= 7:
                raise ValueError("Use a display name of up to 40 characters without a phone number.")
            if number in members:
                raise ValueError("Two people have the same number. Use a different mobile number for each person.")
            if number == settings.get("twilio", {}).get("number"):
                raise ValueError("Use the person’s mobile number instead of the Twilio number.")
            if row["color"] not in event_colors:
                raise ValueError("Choose a calendar color for each person.")
            members[number] = {"name": name, "color": row["color"], "since": previous.get(number, {}).get("since", now)}
        save(members=members)
    wake.set()


weekdays = {name.lower(): i for names in (calendar.day_name, calendar.day_abbr)
            for i, name in enumerate(names)}
weekdays.update(tues=1, thur=3, thurs=3)
month_names = {name.lower(): i for names in (calendar.month_name, calendar.month_abbr)
               for i, name in enumerate(names) if name}
date_pattern = re.compile(
    r"\b(today|day after tomorrow|tomorrow|tonight|(?:(?:next|this) )?(?:" + "|".join(weekdays) +
    r")|\d{4}-\d{1,2}-\d{1,2}|\d{1,2}/\d{1,2}(?:/\d{4})?|(?P<month>" + "|".join(month_names) +
    r")\.? +\d{1,2}(?:st|nd|rd|th)?(?: *(?:[-–—]|to|through) *(?:(?P=month)\.? +)?(?P<last>\d{1,2})(?:st|nd|rd|th)?"
    r"(?!:| *[ap]\.?m\b| *[-–—]))?(?:,? +\d{4})?)\b(?: (?:morning|afternoon|evening|night)\b)?", re.I)
clock_text = r"(?:noon|midnight|\d{1,2}(?::\d\d)?(?: *[ap]\.?m\.?)?)"
time_pattern = re.compile(
    rf"(?<![\w:/–—-])(?:(?P<prefix>starting(?: at)?|starts? at|at|from|@) *)?(?P<start>{clock_text})"
    rf"(?: *(?:[-–—]|to|until) *(?P<end>{clock_text}))?(?![\w:/–—-])", re.I)
duration_pattern = re.compile(r"\b(?:for )?(one|two|\d{1,4}(?:\.\d+)?) *(hours?|hrs?|h|minutes?|mins?)\b", re.I)
unclear = re.compile(r"\b(?:yesterday|weekends?|weeks?|months?|years?|someday|sometime|later|soon|"
                     r"daily|weekly|monthly|every|next|this|"
                     r"at +\d+|in +\d+|or +\d+|\d+(?:st|nd|rd|th)|"
                     + "|".join(month_names) + r")\b|\d[/-]\d|\d:\d|\?", re.I)


def local_time(day, clock):
    value = datetime.combine(day, datetime.strptime(clock, "%H:%M").time(), zone)
    if value.utcoffset() != value.replace(fold=1).utcoffset():
        raise ValueError("Choose an unambiguous Eastern time outside the daylight saving change.")
    return value


def event(title, day, clock=None, *, minutes=60, end_day=None, end_clock=None):
    if not 1900 <= day.year <= 9998 or (end_day and not 1900 <= end_day.year <= 9998):
        raise ValueError("Choose a date in the calendar range.")
    if end_day and end_day < day:
        raise ValueError("The end date cannot be before the start date.")
    if not clock:
        return {"summary": title, "start": {"date": day.isoformat()},
                "end": {"date": ((end_day or day) + timedelta(days=1)).isoformat()}}
    start = local_time(day, clock)
    end = (local_time(end_day, end_clock) if end_day else
           (start.astimezone(timezone.utc) + timedelta(minutes=minutes)).astimezone(zone))
    if end <= start:
        raise ValueError("Choose an end time after the start.")
    return {"summary": title, "start": {"dateTime": start.isoformat(), "timeZone": zone.key},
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
    if not title or unclear.search(title):
        return None
    day = today
    try:
        if when:
            value = when[1].lower()
            weekday = value.split()[-1]
            if weekday in weekdays:
                days = (weekdays[weekday] - today.weekday()) % 7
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
                    year = nums[2] if len(nums) == 3 else today.year + int((nums[0], last) < (today.month, today.day))
                    day = date(year, nums[0], nums[1])
                    if when["last"]:
                        return None if times else event(title, day, end_day=day.replace(day=last))
        if not times:
            return event(title, day)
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
            return event(title, day, clock, minutes=minutes)
        end = min(ends, key=lambda t: (t - start) % 1440)
        span = (end - start) % 1440
        if not span or (end < start and span > 720) or (durations and span != minutes):
            return None
        return event(title, day, clock, end_day=day + timedelta(days=end < start),
                     end_clock=f"{end // 60:02d}:{end % 60:02d}")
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
    batch = {}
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
            day = received.astimezone(zone).date()
            item = parse_note(text, day) or {"review": text, "received": day.isoformat()}
            if member["name"]:
                item["member"] = {"name": member["name"], "color": member["color"]}
            if "date" in item.get("start", {}):
                first = date.fromisoformat(item["start"]["date"])
                after = date.fromisoformat(item["end"]["date"])
                for offset in range((after - first).days):
                    entry = event(item["summary"], first + timedelta(days=offset))
                    batch[key if not offset else key + str(offset)] = {**item, **entry}
            else:
                batch[key] = item
        if not cursor:
            break
    if batch:
        with lock:
            if config is settings["twilio"] and members is settings["members"]:
                save(queue={**settings.get("queue", {}), **batch}, seen=seen, last_batch=started)


def post_event(key, item):
    payload = {"id": key, **item}
    member = payload.pop("member", None)
    if member:
        payload["colorId"] = member["color"]
        payload["extendedProperties"] = {"private": {"homeboardName": member["name"],
                                                     "homeboardColor": member["color"]}}
    try:
        google(access_token(), events_path(), payload)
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


def add_event(body):
    if "google" not in settings:
        raise ValueError("Connect Google Calendar on the host Mac first.")
    key, title, member = body.get("id"), body.get("title"), body.get("member")
    if not isinstance(key, str) or not re.fullmatch(r"[0-9a-f]{32}", key):
        raise ValueError("Reopen Add Event and try again.")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 1600:
        raise ValueError("Enter a title of up to 1,600 characters.")
    if member is not None and member not in calendar_members():
        raise ValueError("Calendar members have changed. Reopen Add Event to choose a member.")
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
    if member:
        item["member"] = member
    try:
        post_event(key, item)
    except (HTTPException, KeyError, ValueError, TypeError) as error:
        raise OSError from error


def post_events():
    for key, item in list(settings.get("queue", {}).items()):
        if "review" in item:
            continue
        post_event(key, item)
        with lock:
            queue = settings["queue"].copy()
            del queue[key]
            save(queue=queue)


def poll():
    global sync_error
    while True:
        wake.clear()
        problem = ""
        if "twilio" in settings:
            try:
                receive_messages()
            except (OSError, HTTPException, KeyError, ValueError, TypeError, OverflowError):
                problem = "Unable to check Twilio. Check the connection in Calendar settings."
        if "google" in settings:
            try:
                post_events()
            except (OSError, HTTPException, KeyError, ValueError, TypeError):
                problem = "Google Calendar sync paused. Unsent entries are saved for retry."
        sync_error = problem
        wake.wait(30)


def start():
    if store.exists():
        settings.update(json.loads(store.read_text()))
        config = settings.get("twilio", {})
        if "senders" in config:
            senders = config.pop("senders")
            config["since"] = min(senders.values())
            settings["members"] = {number: {"name": "", "color": "", "since": since}
                                   for number, since in senders.items()}
    threading.Thread(target=poll, daemon=True).start()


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


def load_events(first):
    params = {"singleEvents": "true", "timeZone": zone.key,
              "fields": "nextPageToken,items(status,summary,start,end,extendedProperties/private)"}
    if first is None:
        now = time.time()
        params.update(timeMin=datetime.fromtimestamp(now, zone).isoformat(), orderBy="startTime", maxResults=4)
    else:
        after = (first + timedelta(days=32)).replace(day=1)
        params.update(timeMin=datetime.combine(first, datetime.min.time(), zone).isoformat(),
                      timeMax=datetime.combine(after, datetime.min.time(), zone).isoformat(), maxResults=2500)
    entries = []
    while True:
        result = google(access_token(), events_path() + "?" + urlencode(params))
        for item in result.get("items", []):
            if item.get("status") == "cancelled":
                continue
            start, end = item["start"], item["end"]
            times = {"time": ""}
            if "date" in start:
                day = date.fromisoformat(start["date"])
                local = datetime.combine(day, datetime.min.time(), zone)
                finish = datetime.combine(date.fromisoformat(end["date"]), datetime.min.time(), zone)
            else:
                local = datetime.fromisoformat(start["dateTime"]).astimezone(zone)
                day = local.date()
                finish = datetime.fromisoformat(end["dateTime"]).astimezone(zone)
                times = {"time": local.strftime("%H:%M"), "endTime": finish.strftime("%H:%M")}
                if first is not None and finish.date() != day:
                    times.update(startDay=day.isoformat(), endDay=finish.date().isoformat())
            props = item.get("extendedProperties", {}).get("private", {})
            name, color = props.get("homeboardName"), props.get("homeboardColor")
            entry = {**times, "title": item.get("summary") or "Untitled event"}
            if name and color in event_colors:
                entry["member"] = {"name": name, "color": color}
            if first is None:
                if finish.timestamp() <= now:
                    continue
                entries.append({**entry, "day": day.isoformat(), "start": int(local.timestamp()*1000),
                                "end": int(finish.timestamp()*1000)})
                if len(entries) == 4:
                    return entries
                continue
            current = max(day, first)
            last = max(day, (finish - timedelta(microseconds=1)).date())
            while current <= last and current < after:
                entries.append({**entry, "day": current.isoformat()})
                current += timedelta(days=1)
        if not result.get("nextPageToken"):
            if first is None:
                return entries
            return sorted(entries, key=lambda entry: (entry["day"], entry["time"], entry["title"]))
        params["pageToken"] = result["nextPageToken"]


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
    return {"connected": "google" in settings, "account": config.get("account", ""),
            "key": config.get("key", ""), "number": config.get("number", ""),
            "members": [{"number": number, "name": m["name"], "color": m["color"]}
                        for number, m in settings.get("members", {}).items()], "error": sync_error}
