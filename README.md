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

Check the rain chart, read the pizza note, switch on a light and see what’s on the calendar from one screen. The colored initials beside the clock match the ones on notes and events.

![Homeboard with an hourly forecast, color-coded sticky notes, five light switches and a monthly calendar](docs/screenshots/home.png)

*These screenshots use sample data and show the earlier navigation. The bottom dock now replaces the Menu button.*

<a name="widgets"></a>

## 🧩 Nine widgets, six spots on Home

Tap a shortcut in the bottom dock to switch screens. **Home** brings back your saved layout. In **All Widgets**, adjust the Nest target, fan speed and light directly on **Thermostat & Fan**. Tap its corner button to expand it. Tap any other card to open it, or tap **All Widgets** again to go back.

The grid includes Music. **Lights** has its own dock shortcut with a count of the lights that are on. You can also put Lights on Home. If you had News on Home, **Thermostat & Fan** takes its place at the same size.

| Widget | What you can do |
| --- | --- |
| 🌤️ **Weather** | Swipe through the next 24 hours. Tap the sky for seven days of highs, lows and rain chances. When rain is close, the chart shows the next hour. |
| 🗺️ **Radar** | Enlarge the map, zoom in and press ▶️ to replay recent radar. Drag the timeline to see when a shower passed. The map follows your weather location. |
| 📌 **Notes** | On the computer, tap **+** to write a note. Tap someone’s initials to assign it, choose **Pin to top** if needed, then tap **Save note**. Notes sent by text start with the sender’s initials. Tap any note on the frame to read it in full. |
| 💡 **Lights** | See how many lights are on and tap a switch to change it. Homeboard checks the result with the Kasa device. An unreachable switch shows **Offline**. |
| ⏲️ **Timer** | Choose a preset from 1 to 30 minutes or tap **+** for a custom countdown or alarm. Run two at once. **Test sound** previews the alert. |
| 🌡️ **Thermostat & Fan** | Tap **Climate** to see the indoor temperature, humidity and Nest target. Tap **Cool** or **Heat** to switch modes and use **−** or **+** to adjust the target by 1°F. Release the **Living Room Fan** slider at **Off** or **1–6**. **Last sent** shows Bond’s setting, which can differ from the fan’s actual speed. Use **Fan light** to set brightness from 1–100% or slide to 0% to turn the light off. |
| 📷 **Blink cameras** | Check the time on a snapshot and tap it for a live view. Closing the viewer stops the stream. Each screen needs its own pairing. |
| 🔜 **Up Next** | See the next four calendar events. The first one counts down during the last hour. Tap an event for that day’s agenda or the heading for the full calendar. |
| 📆 **Calendar** | Tap a date to read the agenda. Open the full calendar to add an event and choose who it’s for. **Today** jumps back to the current month. |

### 🍕 Pizza night, down to the second

One timer for the crust, one for the garlic bread. HAL announces the countdown length at the start and says “Time’s up” before Marimba plays. Keep the tab open on the screen where you started the timers. That’s where they ring.

![Two countdowns running beside four upcoming events in dark mode](docs/screenshots/timers-and-up-next.png)

<a name="music"></a>

### 🎶 Pick the soundtrack

Tap **Music** in the dock to open the full-screen player. All six Home widget spots stay free. Choose a Sonos room, browse the queue or tune in to SomaFM radio. Connect Spotify to search for tracks and pin playlists. Tap the search field for the on-screen keyboard.

![Homeboard’s Music screen showing a sample Sonos room, transport controls and a five-track queue](docs/screenshots/music.png)

[↑ Back to quick links](#homeboard)

<a name="settings"></a>

## 🎛️ Make it yours

### 🧱 Arrange the home screen

1. On the computer, open **Edit layout → Widgets**. For the [sample board](#tour), choose **Weather**, **Notes**, **Lights** and **Calendar**, then tap **Done**.
2. Drag cards to swap them, or tap two in sequence. On a wide screen, drag the dividers to resize them. **Undo** and **Redo** let you experiment.
3. Tap **Save layout**. Other visible boards pick up the change automatically. **Cancel** discards the draft.

<img src="docs/screenshots/forecast.png" width="458" alt="Seven-day forecast with feels-like temperature, humidity and wind">

### 👥 Give each person a color

Open **Settings → User management** on the computer. Choose **Add user**, enter a display name and mobile number, pick a color and tap **Save changes**. New entries use that color. Existing notes and events keep their original labels.

With Twilio connected, only saved numbers can send items to the board. Here are two texts to try.

| Text message | What appears |
| --- | --- |
| `Note Bring popcorn` | 📌 A sticky note with the sender’s initials. |
| `Movie night Friday at 7:30 pm` | 📆 A calendar event. Homeboard holds unclear dates for review. |

### 🔗 Connect the extras

Start with the dashboard on the host computer. Each connection is optional.

| Service | Setup |
| --- | --- |
| 🗓️ **Google Calendar & Twilio** | Open **Settings → Household calendar** on the host Mac. Connect Google Calendar for events and add Twilio for incoming texts. Calendar times use Eastern time. |
| 📷 **Blink** | On the host Mac, open **Settings → Blink cameras** and sign in. Choose **Pair screen** there and in the frame’s camera widget. Enter the eight-digit code on the frame within two minutes. Anyone at a paired screen can view the cameras. |
| 🎧 **Sonos & Spotify** | Open **Music → Connections** on the host Mac. For speakers that discovery misses, set `SONOS_HOSTS` to their comma-separated addresses before starting Compose. Playlists you pin are visible on every display. |
| 💡 **Kasa** | [Lights](lights.py) reads `/data/lights.json` when the server starts. Each light’s name must match its device alias. Supply its `host` and `device` ID, plus `outlet` for a multi-outlet device. Keep this file in the private data volume. |
| **Bond** | Open **Settings → Thermostat & Fan** on the host Mac. Enter the unit’s local IPv4 address and [Local Token](https://olibra.zendesk.com/hc/en-us/articles/360028751511--App-Find-Bond-Token-and-Account-code). If the unit has multiple ceiling fans, name the intended one **Living Room Fan** in Bond Home. Pairing checks the available commands without running the fan. |
| **Google Nest** | On the same screen, expand **Set up thermostat**. Follow the [Device Access setup](https://developers.google.com/nest/device-access/get-started), register the redirect addresses shown, and select the Web application JSON. Authorize one thermostat. Use Google Home to leave Eco, Off or Heat • Cool before adjusting a target here. |

### 🖼️ Which settings follow the screen?

- **Shared across screens** includes the Home layout, weather location and user management. Tap the **Settings** gear at the top right of the computer dashboard to change them.
- **This screen** includes dark mode and full screen. On the Skylight in Fully Kiosk, you also get **Volume**, **Browser settings** and **Android settings**. These three controls use the Mac’s [Android connection](#wireless). The slider changes the frame speaker and leaves Sonos volume alone.

🌙 **Overnight sleep** uses one schedule. In the original Skylight Calendar, tap **Sleep**, switch **Sleep Mode** off and tap **Save**. Reopen **Sleep** to check that the switch stayed off. Otherwise Skylight can turn off the backlight while Homeboard is still running.

On the frame, open **Homeboard → Settings → Sleep Mode**. The shortcut uses the Mac’s [Android connection](#wireless) to open [Fully Kiosk’s schedule](https://www.fully-kiosk.com/docs/en/configuration/power). Set **Wake up time** and **Sleep time** in 24-hour format, choose **Every day**, then tap **Save & Close**. Swipe back to Homeboard to apply the schedule.

If Homeboard already shows **Screen off** and **Screen on**, set those times and turn on **Sleep Mode** there. Both controls use the same Fully PLUS schedule.

If the frame wakes overnight, it can go back to sleep after a minute of inactivity. In Fully Kiosk 62 or later, open **Settings → Power Settings → Sleep Idle Timeout**, enter **60** seconds, tap **OK** and return to Homeboard. Each touch restarts the timer. Set it to **0** to disable the timeout.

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

The server caches Open-Meteo forecasts and RainViewer radar frames. The browser layers the radar over OpenStreetMap tiles. [Calendar and texts](household_calendar.py), [cameras](blink_cameras.py), [music](sonos.py) and [lights](lights.py) each have their own Python module.

[↑ Back to quick links](#homeboard)
