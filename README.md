<p align="center">
  <a name="homeboard"></a>
  <img src="docs/banner.svg" width="100%" alt="Homeboard, a shared dashboard for the Skylight Calendar. Pick up to six of nine widgets for Home.">
</p>

<p align="center">
  <a href="#connect-the-frame"><img src="https://img.shields.io/badge/Android-13-23845b?logo=android&amp;logoColor=white" alt="Android 13"></a>
  <a href="#computer-demo"><img src="https://img.shields.io/badge/Docker-Compose-1874cc?logo=docker&amp;logoColor=white" alt="Docker Compose"></a>
  <a href="#how-it-works"><img src="https://img.shields.io/badge/Python-3.12-356b99?logo=python&amp;logoColor=white" alt="Python 3.12"></a>
  <a href="#how-it-works"><img src="https://img.shields.io/badge/JavaScript-vanilla-eabd33?logo=javascript&amp;logoColor=white" alt="Vanilla JavaScript"></a>
  <a href="#wireless"><img src="https://img.shields.io/badge/Tailscale-private_network-4b5563?logo=tailscale&amp;logoColor=white" alt="Private Tailscale network"></a>
</p>

https://github.com/user-attachments/assets/353efce0-c940-4945-83c5-25f178025841

<p align="center">
  <a href="#tour">📸&nbsp;Before&nbsp;&amp;&nbsp;after</a> ·
  <a href="#widgets">🧩&nbsp;Widgets</a> ·
  <a href="#music">🎶&nbsp;Music</a> ·
  <a href="#settings">🎛️&nbsp;Settings</a> ·
  <a href="#computer-demo">🐳&nbsp;Quick&nbsp;start</a> ·
  <a href="#connect-the-frame">🔌&nbsp;Frame&nbsp;setup</a> ·
  <a href="#wireless">📡&nbsp;Wireless</a> ·
  <a href="#how-it-works">⚙️&nbsp;How&nbsp;it&nbsp;works</a>
</p>

The pizza needs another ten minutes. The movie starts at 7:30. Is it going to rain on the backyard projector? 🍕 🌦️

**Homeboard turns a Skylight Calendar into a touchscreen dashboard for the whole house.** We kept the original calendar app on the frame, put a browser in front of it and gave the kitchen wall a few more jobs.

<p align="center">
  <a href="#computer-demo"><img src="https://img.shields.io/badge/Try_it_with_Docker-087970?style=for-the-badge&amp;logo=docker&amp;logoColor=white" alt="Try it with Docker"></a>
</p>

| 👆 Arrange the board | 💬 Send a reminder | 💡 Set the scene |
| :---: | :---: | :---: |
| Pick your widgets and drag the dividers to resize them. | Text a sticky note or an event from an approved number. | Switch on the patio lights and play a playlist on Sonos. |

<a name="tour"></a>

## 📸 Before & after

### ⏪ The original Skylight

The calendar and meal planner each have their own screen. These examples come from Skylight’s support guides. We cropped the profile photos out of the day view.

| 📅 [Day view](https://skylight.zendesk.com/hc/en-us/articles/48026687853083-Example-Calendar-Views) | 🥞 [Meal planner](https://skylight.zendesk.com/hc/en-us/articles/26901740297627-How-To-Create-A-Meal-Plan) |
| :---: | :---: |
| <img src="docs/screenshots/skylight-day.png" width="420" alt="Skylight’s month grid beside a color-coded agenda for the day"> | <img src="docs/screenshots/skylight-meals.png" width="420" alt="Skylight’s meal plan with the breakfast picker open"> |

### ✨ Homeboard on the wall

![Homeboard on the wall with Weather, Notes, Lights and Calendar above the bottom dock](docs/screenshots/home.png)

Dinner starts at six. A shower is on the way, Jordan is picking pizza toppings and the string lights are already on. The colored initials beside the clock match the ones on notes and events.

*We captured Homeboard in Chrome with Playwright and sample household data. The camera previews and album covers use artwork from this repository.*

<a name="widgets"></a>

## 🧩 Widget guide

[Weather](#weather) · [Radar](#radar) · [Notes](#notes) · [Lights](#lights) · [Timer](#timer) · [Thermostat&nbsp;&amp;&nbsp;Fan](#climate) · [Blink&nbsp;cameras](#cameras) · [Up&nbsp;Next](#up-next) · [Calendar](#calendar) · [Music](#music)

Choose up to six of the nine cards in the [widget picker](docs/screenshots/widgets.png). Tap a card’s corner button to expand it and **Home** to return to your layout. **Music** opens from the dock and leaves all six Home spots free.

The **All Widgets** grid includes Music. You can adjust the climate controls directly in the grid. Tap another card to open it or **All Widgets** again to go back. **Lights** has its own shortcut in the dock.

We built the cards with [HTML](public/index.html), [CSS](public/style.css) and [plain JavaScript](public/app.js). A [Python server](server.py) connects them to household devices and online services. The [Dockerfile](Dockerfile) starts with Python 3.12 and installs BlinkPy and FFmpeg. You can [try Notes and Timer](#computer-demo) before connecting any accounts.

<a name="weather"></a>

### 🌤️ Weather

<img src="docs/screenshots/weather.png" width="620" alt="Demo Bay at 76°F with rain expected in 15 minutes and a 55% chance at 6 PM">

Swipe through the next 24 hours or tap the sky for the [seven-day forecast](docs/screenshots/forecast.png). Each percentage gives the chance of precipitation that hour. The bars show how heavy the rain could get in the next 60 minutes. In this example, the heaviest rain is 30 to 45 minutes away.

The [server](server.py) uses **Open-Meteo** for city search, forecasts and 15-minute rain estimates. Choose **Settings → Weather location** on the computer. [CSS](public/style.css) layers the [coast](public/coast.png) and [clouds](public/clouds.jpg) behind SVG weather icons. We used [ImageGen](https://github.com/seandotsonama/SkylightFrame/commit/c2d64a3d675c150f5a9631575d368cba7a0de52b) to make the cloud layer.

<a name="radar"></a>

### 🗺️ Radar

<img src="docs/screenshots/radar.png" width="620" alt="Rain bands over Seattle with zoom buttons, a play button and a timeline set to 3:40 PM">

Tap **▶** to replay recent showers or drag the timeline to a particular time. Use **+** and **−** to zoom around the location you picked in Weather.

The [server](server.py) caches a list of up to 13 recent **RainViewer** images for five minutes. [JavaScript](public/app.js) lines up the precipitation images with [OpenStreetMap](https://www.openstreetmap.org/copyright) tiles. Moving the slider swaps the radar layer while the streets stay in place.

<a name="notes"></a>

### 📌 Notes

<img src="docs/screenshots/notes.png" width="620" alt="A pinned pizza note for Jordan above library and movie reminders for Alex and Riley">

On the computer, tap **+**, write a note and select someone’s initials to assign it. Choose **Pin to top** to keep it visible, then tap **Save note**. On the wall display, tap a note to read it in full.

The browser sends edits to `/api/state`. The [Python server](server.py) saves them in `/data/home.json` and shares them with other screens. With [Twilio](#household) connected, text `Note Bring popcorn` from a saved number. The [text handler](household_calendar.py) adds the sender’s initials.

<a name="lights"></a>

### 💡 Lights

<img src="docs/screenshots/lights.png" width="620" alt="Five Kasa switches with Porch, Kitchen and String lights on and Patio and Hall off">

Tap a switch to change it. The **Lights** badge in the dock counts how many are on. If Homeboard can’t reach a device, its switch reads **Offline**.

[lights.py](lights.py) uses Python’s **socket** library to talk directly to compatible **TP-Link Kasa** devices over local TCP port 9999. It checks the device ID and alias before switching, then reads the relay state back to confirm the change.

At startup, the server reads `/data/lights.json` from the private Docker volume. Use each light’s exact Kasa alias as its key. Supply its network address as `host`, its ID as `device` and, for a power strip, the individual `outlet` ID.

<a name="timer"></a>

### ⏲️ Timer

<img src="docs/screenshots/timer.png" width="620" alt="Two countdowns with 8 minutes 42 seconds and 3 minutes 13 seconds left, each with pause and stop controls">

One timer for the crust, one for the garlic bread. Start a countdown for **1, 5, 10, 15 or 30 minutes** with one tap. Use **+** for a custom countdown, an alarm or **Test sound**. Keep the tab open on the screen where you started the timers. That’s where they ring.

[JavaScript](public/app.js) stores both timers in the tab’s `sessionStorage` and draws the dials with SVG. We used [Piper](https://github.com/seandotsonama/SkylightFrame/commit/ceec00fc6f73132e7b7514f3643043802c80ecc1) to generate HAL’s [countdown clips](public/timer-voice.mp3). The browser’s **Web Audio API** plays the duration at the start and the [alert](public/marimba.mp3) at zero. HAL says “Time’s up” once and Marimba repeats for up to three minutes.

[↑ Widget guide](#widgets)

<a name="climate"></a>

### 🌡️ Thermostat & Fan

<img src="docs/screenshots/climate.png" width="620" alt="Nest reports 75°F indoors and 48% humidity with cooling set to 73°F. The fan is set to speed 3 and its light to 65%.">

Tap **Climate** in the dock to check the indoor temperature and humidity. Switch between **Cool** and **Heat** and tap **−** or **+** to change the target by 1°F. If Nest is in Eco, Off or Heat • Cool, switch modes in Google Home first.

Release the fan slider at **Off** or **1–6**. **Last sent** shows Bond’s setting, which can differ from the fan’s actual speed. On a dimmable fan light, slide to **1–100%** for brightness or **0%** for off.

[climate.py](climate.py) connects the two devices independently. Set up either one under **Settings → Thermostat & Fan** on the host Mac.

- **Google Nest** uses Google’s Smart Device Management API. Follow the [Device Access setup](https://developers.google.com/nest/device-access/get-started), register the redirect addresses shown under **Set up thermostat**, select the Web application OAuth JSON and authorize one thermostat.
- **Bond** uses its local HTTP API. Enter the unit’s local IPv4 address and [Local Token](https://olibra.zendesk.com/hc/en-us/articles/360028751511--App-Find-Bond-Token-and-Account-code). If you have several ceiling fans on that unit, name this one **Living Room Fan** in Bond Home. Pairing checks for six speeds without running the fan.

<a name="cameras"></a>

### 📷 Blink cameras

<img src="docs/screenshots/cameras.png" width="620" alt="Two sample Blink snapshots with capture times, live view buttons and a motion badge on Bay view">

Check the timestamp on each snapshot. Tap an image to start a short live view and close the viewer to stop it.

[blink_cameras.py](blink_cameras.py) uses **BlinkPy** and **aiohttp** to sign in and fetch camera images. **FFmpeg** converts the live stream into JPEG frames that the browser displays without audio. The [Dockerfile](Dockerfile) pins `blinkpy==0.26.0` and installs FFmpeg.

On the host Mac, open **Settings → Blink cameras** and sign in. Choose **Pair screen** there and on the other screen’s camera card. Enter the eight-digit code within two minutes. Pair each display separately. Anyone at a paired display can view the cameras.

<a name="up-next"></a>

### 🔜 Up Next

<img src="docs/screenshots/up-next.png" width="620" alt="Four upcoming events, starting with pizza night in 45 minutes and a movie at 7:30 PM">

Tap an event for that day’s agenda or the heading for the full calendar. If the top event has a start time, a countdown appears in the final hour. Put [Timer and Up Next side by side](docs/screenshots/timers-and-up-next.png) to see how much time you have before dinner.

Up Next shares the [Calendar](#calendar) widget’s **Google Calendar** connection. The [Python calendar module](household_calendar.py) selects up to four events that haven’t ended. The [browser](public/app.js) reads `/api/calendar/upcoming`, calculates the countdown and refreshes the list when an event ends.

<a name="calendar"></a>

### 📆 Calendar

![June calendar with events colored by household member, a camping trip spanning three days and an Add event button](docs/screenshots/calendar.png)

Tap a date to read its agenda, edit an event or delete it. Choose **Add event** to set a time and assign a person. **Today** returns to the current month. A colored bar connects the days of a longer event.

On the host Mac, open **Settings → Household calendar**, select the JSON file for a Google **Desktop app** OAuth client and sign in. [household_calendar.py](household_calendar.py) uses the **Google Calendar API** to create a calendar named **Household**. Python’s `zoneinfo` keeps events on Eastern time. You can also [add events by text with Twilio](#household).

<a name="music"></a>

### 🎶 Music

![Sonos playing Blue Skies in the kitchen, with room selection, volume controls and a five-track queue](docs/screenshots/music.png)

Pick a **Sonos** room, adjust its volume and tap a song in **Queue**. With two rooms, choose **Both** to group them. **Radio** lists SomaFM stations. Tap the search field for the on-screen keyboard.

- [music.js](public/music.js) draws the player. [sonos.py](sonos.py) uses **SSDP** to find speakers on the local network and **UPnP/SOAP** to control them. If discovery misses a speaker, set `SONOS_HOSTS` to a comma-separated list of all speaker addresses before starting [Compose](compose.yaml).
- Add **Spotify** in the Sonos app for playback. On the host Mac, open **Music → Connections** to add Spotify Web API credentials for search. Sign in separately to browse your playlists. Anyone at a display can see pinned links and your linked playlists, including private ones.

[↑ Widget guide](#widgets) · [↑ Back to quick links](#homeboard)

<a name="settings"></a>

## 🎛️ Make it yours

### 🧱 Arrange the home screen

1. On the computer, open **Edit layout → Widgets**. For the [sample board](#tour), choose **Weather**, **Notes**, **Lights** and **Calendar**, then tap **Done**.
2. Drag cards to swap them, or tap two in sequence. On a wide screen, drag the dividers to resize them. **Undo** and **Redo** let you experiment.
3. Tap **Save layout**. Other visible boards pick up the change automatically. **Cancel** discards the draft.

If you saved a layout with News, **Thermostat & Fan** takes its place at the same size.

<a name="household"></a>

### 👥 Give each person a color

Open **Settings → User management** on the computer. Choose **Add user**, enter a display name and mobile number, pick a color and tap **Save changes**. If you add email addresses, Household automatically accepts pending invitations from those addresses, even when events overlap.

To send notes and events by text, connect **Twilio** under **Settings → Household calendar** on the host Mac. Homeboard checks incoming messages from saved numbers every 30 seconds.

| Text message | What appears |
| --- | --- |
| `Note Bring popcorn` | 📌 A sticky note with the sender’s initials. |
| `Movie night Friday at 7:30 pm` | 📆 A calendar event. Homeboard holds unclear dates for review. |

### 🖼️ Which settings follow the screen?

- **Shared across screens** includes the Home layout, weather location and user management. Tap the **Settings** gear at the top right of the computer dashboard to change them.
- **This screen** includes dark mode and full screen. On the Skylight in Fully Kiosk, you also get **Volume**, **Browser settings** and **Android settings**. These three controls use the Mac’s [Android connection](#wireless). The slider changes the frame speaker and leaves Sonos volume alone.

🌙 **Overnight sleep** uses one schedule. In the original Skylight Calendar, tap **Sleep**, switch **Sleep Mode** off and tap **Save**. Reopen **Sleep** to check that the switch stayed off. Otherwise Skylight can turn off the backlight while Homeboard is still running.

On the frame, open **Homeboard → Settings → Sleep Mode**. The shortcut uses the Mac’s [Android connection](#wireless) to open [Fully Kiosk’s schedule](https://www.fully-kiosk.com/docs/en/configuration/power). Set **Wake up time** and **Sleep time** in 24-hour format, choose **Every day**, then tap **Save & Close**. Swipe back to Homeboard to apply the schedule.

If Homeboard already shows **Screen off** and **Screen on**, set those times and turn on **Sleep Mode** there. Both controls use the same Fully PLUS schedule.

[↑ Back to quick links](#homeboard)

<a name="computer-demo"></a>

## 🐳 Try it on your computer

You can try the board without a frame or a connected service. Start Docker and run these commands from the project folder.

```sh
docker build -t homeboard-demo .
docker run --rm -p 127.0.0.1:8790:8788 -v homeboard-demo-data:/data homeboard-demo
```

Open [Home](http://localhost:8790/) in one tab and [the wall display](http://localhost:8790/display) in another. Pin a note on Home and watch it appear on the display, where layout and note editing are hidden. You can also go straight to [the layout editor](http://localhost:8790/editor).

This demo is local to your computer. **Ctrl+C** stops it. Docker keeps the saved board in the `homeboard-demo-data` volume.

<a name="connect-the-frame"></a>

## 🔌 How we connected the Skylight

[🏠 Host](#host) · [⌨️ USB](#usb) · [💾 Backup](#backup) · [📲 Apps](#install-apps) · [🖼️ Display](#display) · [🔄 Restart](#restart)

We used **USB for setup** and **Wi-Fi for everyday use**. Our 15-inch Skylight Calendar (RK3562, Android 13) had no browser, so we installed Fully Kiosk Browser to show Homeboard and Tailscale to reach the Mac running Docker. We kept the original Skylight app and its data in place.

<a name="host"></a>

### 1. 🏠 Get the dashboard address

On the **Mac running Docker**, connect to [Tailscale](https://tailscale.com/download/mac) and run `tailscale ip -4`. Use the Docker Mac’s address wherever you see `<HOST_IP>` below.

- 💻 **On the Mac**, open [`http://127.0.0.1:8787/`](http://127.0.0.1:8787/) for editing and account setup.
- 🖼️ **On the frame**, use `http://<HOST_IP>:8787/display` for the wall display over Tailscale.

On a new host, replace the existing `100.x.x.x` address in [the server’s allowed hosts](server.py) and [the Blink redirect](public/app.js) with the Mac’s Tailscale address.

Start Homeboard from the project folder. Run the second command once on the Mac to forward the private display address to Homeboard.

```sh
docker compose up -d --build
tailscale serve --bg --tcp=8787 tcp://127.0.0.1:8789
```

Set Docker Desktop and Tailscale to open at login. Docker can start before the Mac gets its Tailscale address because both [port mappings](compose.yaml) use localhost. [Tailscale Serve resumes after a reboot](https://tailscale.com/docs/reference/tailscale-cli/serve#effects-of-rebooting-and-restarting). Check `tailscale serve status` for a tailnet-only forward to `127.0.0.1:8789`, then open the display address on the frame.

> [!IMPORTANT]
> Keep the Mac’s setup port `127.0.0.1:8787` and demo port `127.0.0.1:8790` local. Forward only the display port `127.0.0.1:8789` through Serve. Keep Homeboard off the public internet.

<a name="usb"></a>

### 2. ⌨️ Open Android Settings over USB

Keep the frame on wall power and Wi-Fi. Connect it to an unlocked Mac with a **Micro-USB data cable** and allow the accessory if macOS asks. A charge-only cable won’t work.

Install [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) on **the Mac with the USB cable**. Add the extracted `platform-tools` folder to your shell’s `PATH` and run `adb version` to check that Android Debug Bridge is available. For the USB setup, run the `adb` commands on this Mac with only the frame attached.

<details>
<summary>💻 Using two Macs like we did? Connect to the USB Mac first.</summary>

Connect both Macs to the same Tailscale network. On the Mac beside the frame, open **System Settings → General → Sharing → [Remote Login](https://support.apple.com/guide/mac-help/allow-a-remote-computer-to-access-your-mac-mchlp1066/mac)**. Allow only your account and leave full disk access off.

From the Docker Mac, run `ssh <account>@<usb-mac>` with your login on the second Mac and its Tailscale name or address. This opens a Terminal session on the USB Mac. Skip SSH if the cable goes straight to the Docker Mac.

</details>

Run `ioreg -p IOUSB -w0` in Terminal. Our frame appeared as `rk3562_15_inch` even before Android debugging was on.

Swipe down from the top of the frame and look for the **⚙️ Settings** gear. Our calendar stayed in front, so we made the Mac act as a temporary [USB keyboard](https://source.android.com/docs/core/interaction/accessories/aoa2). Sending **Meta+N** once opened the notification panel and exposed the gear.

<details>
<summary>🧰 Calendar still in front? Send Meta+N from the USB Mac</summary>

This is the one-time keyboard helper we used, adapted to ask for the serial locally. It runs **before USB debugging** and only targets the USB media transfer mode we saw on the RK3562. Skip it if you can already open Settings.

On the USB Mac, use Python 3 and [Homebrew’s libusb](https://formulae.brew.sh/formula/libusb). Look up the USB serial locally with `ioreg -p IOUSB -n rk3562_15_inch -r -l -w0 | grep 'USB Serial Number'`. Keep the result private.

Paste the whole block into Terminal, then enter just the serial at the hidden prompt. Watch the frame for the notification panel and tap **⚙️ Settings**.

```sh
python3 - <<'PY'
import ctypes as c
import getpass
import subprocess
import time

expected = getpass.getpass("Frame USB serial (hidden): ").strip().encode()
if not expected:
    raise SystemExit("No serial supplied")
prefix = subprocess.check_output(["brew", "--prefix", "libusb"], text=True).strip()
usb = c.CDLL(prefix + "/lib/libusb-1.0.dylib")
ptr, u8, u16 = c.c_void_p, c.c_uint8, c.c_uint16

def bind(name, result, *args):
    f = getattr(usb, "libusb_" + name)
    f.restype, f.argtypes = result, args
    return f

init = bind("init", c.c_int, c.POINTER(ptr))
finish = bind("exit", None, ptr)
open_frame = bind("open_device_with_vid_pid", ptr, ptr, u16, u16)
close = bind("close", None, ptr)
device = bind("get_device", ptr, ptr)
describe = bind("get_device_descriptor", c.c_int, ptr, ptr)
read_serial = bind("get_string_descriptor_ascii", c.c_int, ptr, u8, ptr, c.c_int)
transfer = bind("control_transfer", c.c_int, ptr, u8, u8, u16, u16, ptr, u16, c.c_uint32)

ctx = ptr()
if init(c.byref(ctx)) != 0:
    raise SystemExit("Cannot initialize USB")
handle = open_frame(ctx, 0x2207, 0x0007)
try:
    if not handle:
        raise SystemExit("Frame not found in USB media transfer mode")
    desc, serial = c.create_string_buffer(18), c.create_string_buffer(128)
    if describe(device(handle), desc) or not desc.raw[16]:
        raise SystemExit("Cannot identify the frame")
    size = read_serial(handle, desc.raw[16], serial, len(serial))
    if size < 1 or serial.value != expected:
        raise SystemExit("Frame serial does not match")
    version = c.create_string_buffer(2)
    if transfer(handle, 0xc0, 51, 0, 0, version, 2, 1400) != 2 or version.raw != b"\x02\x00":
        raise SystemExit("Android accessory protocol 2 unavailable")

    def send(request, index=0, data=b""):
        n = transfer(handle, 0x40, request, 73, index, data or None, len(data), 1500)
        if n != len(data):
            raise SystemExit(f"USB request {request} failed")

    keyboard = bytes.fromhex(
        "05 01 09 06 a1 01 05 07 19 e0 29 e7 15 00 25 01 75 01 95 08 81 02 "
        "95 01 75 08 81 01 95 06 75 08 15 00 25 65 05 07 19 00 29 65 81 00 c0"
    )
    send(54, len(keyboard))
    try:
        send(56, 0, keyboard)
        time.sleep(1.2)
        send(57, 0, bytes([8, 0, 17, 0, 0, 0, 0, 0]))
        time.sleep(0.12)
        send(57, 0, bytes(8))
        time.sleep(0.35)
    finally:
        send(55)
finally:
    if handle:
        close(handle)
    finish(ctx)
PY
```

</details>

1. In Android Settings, open **About tablet** or **About device** and tap **Build number** seven times.
2. Go back to **System → Developer options** and turn on [USB debugging](https://developer.android.com/studio/debug/dev-options).
3. Run `adb devices -l` on the USB Mac. Approve the debugging prompt on the frame if it appears, then run the command again. Continue when the frame shows **`device`**.

If you see `unauthorized`, check the frame for the prompt. If the list is empty, unlock the Mac, reconnect just the USB cable and check for another accessory prompt.

<a name="backup"></a>

### 3. 💾 Back up the frame before installing apps

We copied the shared files, installed and factory Skylight app packages, and Android settings to private storage. We compared SHA-256 checksums and verified a second copy. **The backup excludes Skylight’s private database and sign-in.** Leave the original apps installed and avoid a factory reset.

<details>
<summary>📦 Check the model and copy the shared files</summary>

Run these commands in a new private folder outside the repository. Our model check returned `rk3562_15_inch`. Other models may use different steps.

```sh
adb shell getprop ro.product.device
adb pull -a /storage/emulated/0 ./Shared
adb shell pm path com.skylight
adb shell pm path skylight.watchdog
adb shell pm path skylight.keyboard
```

The `pull` command copies shared storage only. Each `pm path` command lists installed app files. Copy each one with `adb pull`, removing the `package:` prefix and giving each APK a distinct local name. Keep the backup private.

</details>

<a name="install-apps"></a>

### 4. 📲 Install the two apps and sign in

Download the [Fully Kiosk Browser APK](https://www.fully-kiosk.com/docs/en/getting-started/downloads) and the [Tailscale universal Android APK](https://pkgs.tailscale.com/stable/#android) to the USB Mac. Save them as `Fully.apk` and `Tailscale.apk`. From that folder, run the following commands.

```sh
adb install --no-incremental Fully.apk
adb install --no-incremental Tailscale.apk
adb shell am start -W -n com.tailscale.ipn/.MainActivity
```

Check for `Success` after each install. Scan the QR code on the frame with a phone, sign in to the same private Tailscale network as the Docker Mac and approve the new device. Accept Android’s VPN prompt if it appears. Once Tailscale shows **Connected**, launch Fully.

```sh
adb shell am start -W -a android.intent.action.MAIN \
  -c android.intent.category.LAUNCHER -n de.ozerov.fully/.MainActivity
```

<a name="display"></a>

### 5. 🖼️ Put Homeboard on the wall

In Fully, swipe in from the left edge. Open **Settings → [Web Content Settings](https://www.fully-kiosk.com/docs/en/configuration/web-content) → Start URL**. Enter `http://<HOST_IP>:8787/display` using the Docker Mac’s Tailscale address, then choose **Load Start URL**.

✅ **Touch test** — Open **Weather** from the dock, then tap **Home**. Once the board loads over Wi-Fi, you can unplug USB. Leave wall power connected.

<a name="restart"></a>

### 6. 🔄 Bring Homeboard back after a restart

Our first reboot opened Fully, then Skylight Calendar took the screen back. These settings brought Homeboard back automatically on the next test.

1. In Android’s VPN settings, turn on **Always-on VPN** for Tailscale. We left **Block connections without VPN** off.
2. In Fully, enable **[Device Management → Launch on Boot](https://www.fully-kiosk.com/docs/en/configuration/device-management)** and grant **Display over other apps**.
3. In **[Other Settings](https://www.fully-kiosk.com/docs/en/configuration/other)**, set **Regain Focus Timer** to **30 seconds**. This Fully PLUS feature brings the browser forward after inactivity, even while another app is open.

The stock calendar appeared first. About half a minute later Homeboard returned, with Blink still paired. If you’re leaving Android or Fully settings, swipe left from the right edge once per page when Android’s Back gesture is enabled.

[↑ Back to quick links](#homeboard)

<a name="wireless"></a>

## 📡 Control the frame without USB

**Viewing Homeboard only needs Wi-Fi and a connection to the host.** The Mac also needs Android Debug Bridge (ADB) for the frame’s volume slider and shortcuts into Fully and Android settings.

On the Docker Mac, install [Google’s standalone Platform-Tools](https://developer.android.com/tools/releases/platform-tools) or run [`brew install --cask android-platform-tools`](https://formulae.brew.sh/cask/android-platform-tools). Open a new Terminal window and run `adb version`. Compare its installation path with `executable_absolute_path` in `adb server-status`.

If another app’s copy is running, finish any active ADB work first. Run `adb kill-server` and then `adb start-server`. Check `adb server-status` again. If the frame is already paired, go straight to step 3 to reconnect.

1. Put the Docker Mac and frame on the same trusted network. On the frame, open **System → Developer options → Wireless debugging** and select **Pair device with pairing code**.
2. On the Docker Mac, follow [Android’s wireless pairing instructions](https://developer.android.com/tools/adb#connect-to-a-device-over-wi-fi). Run `adb pair FRAME_ADDRESS:PAIRING_PORT` with the frame’s reachable address and the port in the pairing dialog. Type the temporary code at the prompt.
3. Return to **Wireless debugging**. Use the connection port shown there for `adb connect FRAME_ADDRESS:CONNECTION_PORT`. The pairing port is only for step 2.
4. Unplug USB and run `adb devices -l`. Check that exactly one `rk3562_15_inch` shows as `device`. With Homeboard in front, open **Settings** and check that **Volume** shows a value.

> [!TIP]
> In our setup, Android changed its wireless port after a restart. We used [KeepADB](https://github.com/m00sfett/KeepADB) on trusted Wi-Fi with encrypted debugging enabled. A separate service on the signed-in Mac receives the new port over Tailscale and forwards a stable local address to the frame. We tested a restart and touchscreen navigation with USB disconnected.

<details>
<summary>🛟 Reconnect after a restart</summary>

The port-forwarding service is specific to our Mac and lives outside this repository. On a Mac with that service, `adb connect 127.0.0.1:15555` uses the latest port. Otherwise, read the current connection port from **Wireless debugging** and repeat steps 3 and 4. Keep debugging access private.

If the calendar stays in front, repeat the Fully launch command in [the app setup step](#install-apps) from the connected Mac. You can also plug USB back in and check `adb devices -l`.

</details>

[↑ Back to quick links](#homeboard)

<a name="how-it-works"></a>

## ⚙️ How it works

Follow a sticky note from the computer to the kitchen wall. 📌

1. **Write it.** The browser draws the dashboard with [HTML](public/index.html), [CSS](public/style.css) and [plain JavaScript](public/app.js). **Save note** sends the updated notes to `/api/state`.
2. **Save it.** The [Python server](server.py) checks whether another screen changed the notes first. If the edit is current, it saves the new revision in `/data/home.json` inside Docker’s data volume.
3. **See it.** A visible board checks for changes every five seconds while it’s idle. The frame picks up the note without a reload.

The [Compose file](compose.yaml) mounts the `home-data` volume at `/data`. It holds the shared board and the settings for connected services. Each browser keeps its own theme in `localStorage` and its timers in `sessionStorage`.

[↑ Back to quick links](#homeboard)
