# 🏡 Homeboard

**Homeboard is a DIY dashboard for the Skylight Calendar touchscreen.** We wanted to give an underused screen a new job. Now the forecast, calendar and sticky notes share the same space, right down to the reminder to bring popcorn to movie night. 🍿

## ⏪ Before · Skylight Calendar

Skylight’s built-in software gives the day’s schedule and the meal plan their own screens. These screenshots come from Skylight’s support guides, with the profile photos cropped out of the day view.

| 📅 [Day view](https://skylight.zendesk.com/hc/en-us/articles/48026687853083-Example-Calendar-Views) | 🥞 [Meal planner](https://skylight.zendesk.com/hc/en-us/articles/26901740297627-How-To-Create-A-Meal-Plan) |
| :---: | :---: |
| <img src="docs/screenshots/skylight-day.png" width="420" alt="Skylight’s month grid beside a color-coded agenda for the day"> | <img src="docs/screenshots/skylight-meals.png" width="420" alt="Skylight’s meal plan with the breakfast picker open"> |

## ✨ After · Homeboard

Pick up to six widgets and give the ones you use most a little extra room. Here’s a four-card layout for Saturday morning.

![Homeboard showing a rain chart, three sticky notes, science headlines and the current month](docs/screenshots/home.png)

*We captured Homeboard in a browser with sample data. Even the great pineapple-on-pizza debate is staged. 🍍*

## 👆 Take a spin

Use **Menu** to open a section and **Home** to get back to the board. The clock and date stay at the top.

| Widget | What to try |
| --- | --- |
| 🌤️ **Weather** | Swipe through the next 24 hours or tap the sky for a seven-day forecast. Sunrise and sunset sit under the high and low. The rain chart appears when the next hour looks wet. |
| 🗺️ **Radar** | Tap the map to enlarge it. Zoom in, press ▶️ to replay recent radar, or drag the timeline to see when a shower passed through. **Change city** in Weather moves the map too. |
| 📌 **Notes** | Tap **+**, pick a color and save a reminder. Use **Pin to top** for the one nobody should miss. Tap a note to edit it. |
| 📆 **Calendar** | Page through the months with the arrows. Tap **Today** to jump back to the current month. |
| ⏲️ **Timer** | Tap a preset or use **+** for a custom countdown or alarm. You can run two countdowns at once and pause or stop either one. Keep the tab open for the chime. |
| 📰 **Top stories** | Pick a BBC News topic, tap a headline for a summary, then choose **Next story** or **Read on BBC**. |
| 📷 **Blink cameras** | Once paired, the card shows timestamped snapshots. Tap one to request a live view. Closing the viewer stops the stream. |

## 🎛️ Make it yours

1. Open **Edit layout → Widgets**. For the layout above, select **Weather**, **Notes**, **Top stories** and **Calendar**, then tap **Done**.
2. Drag cards to swap them, or tap two in sequence. On a wide screen, drag the dividers to resize them.
3. Tap **Save layout**. Other screens pick up the change automatically. **Cancel** discards the draft.

| 🔎 Tap the sky for the week ahead | 🧩 Pick the cards for Home |
| :---: | :---: |
| <img src="docs/screenshots/forecast.png" width="454" alt="Seven-day forecast with feels-like temperature, humidity and wind"> | <img src="docs/screenshots/widgets.png" width="386" alt="Widget picker with the four cards from the example enabled"> |

**Menu → Settings** separates shared choices like layout, city and news topic from this screen’s dark mode and full-screen controls. 🌙

## 🍕 Pizza night on the expanded dashboard

Two pizzas, two timers, one movie to catch. The expanded dashboard pairs the timers with **Up Next** and adds **Google Calendar** and **Music**. Those three additions are on feature branches outside `main`.

![Two independent countdowns beside four color-coded upcoming events in dark mode](docs/screenshots/timers-and-up-next.png)

- 🗓️ **Calendar** — Tap a date for its agenda or **Add event** to schedule something. Colors identify calendar members. With Twilio connected, approved senders can text in events. Unclear messages wait for review.
- 🔜 **Up Next** — See the next four events. Tap an event for that day’s agenda or the heading for the full calendar.
- 🎶 **Music** — Choose a Sonos room and browse its queue, favorites or radio stations. Connect Spotify to search for tracks and pin playlists. Tap the search field for the on-screen keyboard.

![Homeboard’s Music screen with a sample Sonos room, playback controls and a five-track queue](docs/screenshots/music.png)

## 🛠️ How we built it

Docker runs a Python web server on the host computer. The touchscreen opens the dashboard in a browser. Here’s how a sticky note travels from one screen to another.

1. ✍️ The browser draws the cards with [HTML](public/index.html), [CSS](public/style.css) and [plain JavaScript](public/app.js). Tapping **Save note** sends the updated notes to `/api/state`.
2. 🐍 The [Python server](server.py) checks whether another screen changed those notes first. If the edit is current, it saves the new revision in `/data/home.json`.
3. 🔄 An idle, visible board checks for changes every five seconds. The new note appears without a reload.

The server also caches Open-Meteo forecasts, BBC headlines and the list of recent RainViewer radar frames. The browser layers those frames over OpenStreetMap tiles.

🔔 Timers stay in the tab that started them, so the pizza countdown only rings on one screen.

## 🐳 Try it on your computer

Start Docker, then run these commands from the project folder on `main`.

```sh
docker build -t homeboard-demo .
docker run --rm -p 127.0.0.1:8790:8788 -v homeboard-demo-data:/data homeboard-demo
```

Open [Home](http://localhost:8790/) in one tab and [the wall display](http://localhost:8790/display) in another. Pin a note on Home and watch it appear on the display, where layout and note editing are hidden. You can also go straight to [the layout editor](http://localhost:8790/editor).

This demo is local to your computer. **Ctrl+C** stops it. Docker keeps the saved board in the `homeboard-demo-data` volume. Setting up a browser on the physical frame is a separate step.
