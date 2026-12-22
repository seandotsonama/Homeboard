# 🏡 Homeboard

**Homeboard is a DIY dashboard for the Skylight Calendar touchscreen.** We wanted to give an underused screen a new job. Now the forecast, calendar and sticky notes share the same space, right down to the reminder to bring popcorn to movie night. 🍿

[🐳 Try it on your computer](#computer-demo) · [🔌 Connect the frame](#connect-the-frame)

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

Two pizzas, two timers, one movie to catch. Connect **Google Calendar** on the host Mac, then put **Timer** beside **Up Next** to keep an eye on dinner and showtime. Open **Menu → Music** to pick the soundtrack. 🎬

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

<a name="computer-demo"></a>

## 🐳 Try it on your computer

Start Docker, then run these commands from the project folder on `main`.

```sh
docker build -t homeboard-demo .
docker run --rm -p 127.0.0.1:8790:8788 -v homeboard-demo-data:/data homeboard-demo
```

Open [Home](http://localhost:8790/) in one tab and [the wall display](http://localhost:8790/display) in another. Pin a note on Home and watch it appear on the display, where layout and note editing are hidden. You can also go straight to [the layout editor](http://localhost:8790/editor).

This demo is local to your computer. **Ctrl+C** stops it. Docker keeps the saved board in the `homeboard-demo-data` volume.

<a name="connect-the-frame"></a>

## 🔌 How we connected the Skylight

We used **USB for setup** and **Wi-Fi for everyday use**. Our 15-inch Skylight Calendar (RK3562, Android 13) had no browser, so we installed Fully Kiosk Browser to show Homeboard and Tailscale to reach the Mac running Docker. We kept the original Skylight app and its data in place.

### 1. 🏠 Get the dashboard address

On the **Mac running Docker**, connect to [Tailscale](https://tailscale.com/download/mac) and run `tailscale ip -4`. Use that Mac’s address wherever you see `<HOST_IP>` below.

| Where | Address | What it opens |
| --- | --- | --- |
| On the Mac | [`http://127.0.0.1:8787/`](http://127.0.0.1:8787/) | Homeboard with editing controls |
| On the frame | `http://<HOST_IP>:8787/display` | The wall display over Tailscale |

On a new host, replace the existing `100.x.x.x` address in [compose.yaml](compose.yaml), [the server’s allowed hosts](server.py) and [the Blink redirect](public/app.js) with the Mac’s Tailscale address. Keep the `127.0.0.1` binding for local setup.

Start Homeboard from the project folder, then open the frame’s display address on the Mac to check that it loads.

```sh
docker compose up -d --build
```

💡 The demo on port `8790` only works on the computer that started it. On the frame, `localhost` means the frame itself.

### 2. ⌨️ Open Android Settings over USB

Keep the frame on wall power and Wi-Fi. Connect it to an unlocked Mac with a **Micro-USB data cable** and allow the accessory if macOS asks. A charge-only cable won’t work.

Install [Android SDK Platform-Tools](https://developer.android.com/tools/releases/platform-tools) on **the Mac with the USB cable**. Add the extracted `platform-tools` folder to your shell’s `PATH` and run `adb version` to check that Android Debug Bridge is available. Run all `adb` commands on this Mac with only the frame attached.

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

### 3. 💾 Back up before installing anything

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

### 5. 🖼️ Put Homeboard on the wall

In Fully, swipe in from the left edge. Open **Settings → [Web Content Settings](https://www.fully-kiosk.com/docs/en/configuration/web-content) → Start URL**. Enter `http://<HOST_IP>:8787/display` using the Docker Mac’s Tailscale address, then choose **Load Start URL**.

✅ **Touch test** — Open **Menu → Weather**, then tap **Home**. Once the board loads over Wi-Fi, you can unplug USB. Leave wall power connected.

📷 **Optional Blink pairing** — Anyone at the frame can see the cameras once paired. On the Docker Mac, open [Camera settings](http://127.0.0.1:8787/blink) and choose **Pair screen**. Tap **Pair screen** in the frame’s Blink widget and enter the eight-digit code within two minutes.

### 6. 🔄 What happens after a restart?

We turned on **Always-on VPN** for Tailscale in Android’s VPN settings and left **Block connections without VPN** off. In Fully, we enabled **[Device Management → Launch on Boot](https://www.fully-kiosk.com/docs/en/configuration/device-management)** and granted **Display over other apps**.

On our first restart, Wi-Fi and Tailscale reconnected. Fully opened, then Skylight Calendar took the screen back. **To bring Homeboard back**, reconnect USB, check `adb devices -l` and repeat the Fully launch command in step 4. The saved Start URL and Blink pairing survived the restart.
