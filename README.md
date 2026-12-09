# HomeSync Frontend

HomeSync is a single-page dashboard for a voice-controlled smart home. It
shows backend and MQTT connectivity, temperature, humidity, motion, and the
last reported state of the light, fan, and front door. Use the device controls
to send commands and the theme toggle to switch from the default light theme
to dark mode. Your theme preference is saved in the browser.

**Stack:** React, TypeScript, Vite, TanStack Query, Axios, Tailwind CSS,
Lucide icons, and Geist typography.

## Local development

Use Node.js 22.12+ and npm:

```sh
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. The frontend installs independently; to load
live data it needs the [Express backend](https://github.com/DffaFyyz/smart-home-backend)
on port `8000` by default. Set `VITE_API_BASE_URL` in `.env` to its HTTP
base URL, including `/api`. The example uses `http://127.0.0.1:8000/api`.
Restart Vite or rebuild after changing the URL. The backend must allow the
frontend's exact origin in `CORS_ORIGINS`; its default is `http://localhost:5173`.

Vite environment variables are public. Keep MQTT credentials in the
services that connect to Mosquitto; the browser only connects to Express.

```sh
npm run typecheck
npm run build
npm run preview
```

Preview uses port 4173 by default. For API access from preview, include
`http://localhost:4173` in the backend's allowed origins.

## Monitoring and controls

The dashboard reads `GET /api/health`, `GET /api/devices`, and
`GET /api/sensors` on mount and about every two seconds while the tab is
visible. **Check again** refreshes connection status without duplicating an
in-flight health request. Background refreshes and temporary failures preserve
last known values. Missing sensor readings show **Awaiting data**. Temperature
and humidity are marked **Stale reading** after 30 seconds without a report;
motion only reports when it changes or the device reconnects.

Each switch reflects the last MQTT-reported state. **Not synced** offers
explicit actions until the first report. HTTP `202 Accepted` means the command
was accepted for delivery; the backend tracks device confirmation separately.
Only the pending device is locked, and HomeSync does not retry failed POSTs.
Open **Details** to see the last report or a timeout. A late report still updates
the switch.

## Browser Voice Assistant

Run Express, Mosquitto, and the local Python speech service. From the
Python/ESP32 repository, install `requirements.txt` in the project's virtual
environment and start Faster-Whisper through FastAPI:

```sh
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python -m uvicorn speech_service:app --host 127.0.0.1 --port 8001
```

Express defaults to `http://127.0.0.1:8001` for speech service requests.
The browser uses `VITE_API_BASE_URL` to contact Express for both model
readiness and audio upload.

Open HomeSync on **localhost** or **HTTPS**. A plain HTTP LAN address usually
cannot access the microphone. On a phone, use an HTTPS dashboard and an HTTPS
Express URL reachable from the phone; the default loopback URL refers to the
phone itself. When **Model ready** appears and device controls are available,
select **Tap to speak** and allow microphone access. Say one
command, then select **Stop recording**. The timer stops the recording after
about nine seconds; **Cancel** discards it. If access was denied, allow the
microphone in your browser's site settings and try again.

| Device | Example commands |
| --- | --- |
| Light | “Turn on the light”, “Turn off the light” |
| Fan | “Turn on the fan”, “Switch the fan off” |
| Front door | “Open the door”, “Close the door” |

The browser selects WebM/Opus, Ogg/Opus, or MP4/AAC according to browser support.
The API also accepts WAV and enforces a **5 MiB** file limit and a **10-second**
decoded duration limit. HomeSync uploads one completed recording and displays
the final transcription; it does not save recording or transcript history.
Silence, unrelated speech, and repeated or combined commands may return
**No command recognized**.

**Accepted for delivery** means Express accepted the command for MQTT delivery.
The panel lists the latest tracked device command and state separately because
the API does not expose an ID linking those reports to the recording.

## Manual integration check

Follow the [system setup guide](https://github.com/Arthurchrst/Speech-Reconition-and-Embedded-System-Project)
for Mosquitto, Wokwi firmware, and the Python voice app. Start Mosquitto, the
backend, and the frontend as above. Then:

1. Verify **Backend API** and **MQTT broker** show **Connected**. Build the
   `esp32dev_wokwi` firmware and select **Wokwi: Start Simulator**. Wait for
   MQTT to connect in the serial monitor. Light and fan should report **Off**
   and the door **Closed** without a click. Before any report, a device shows
   **Not synced**.
2. Change Wokwi's temperature and humidity and trigger the PIR. Check the
   values and last-updated timestamps on the dashboard.
3. Toggle all three devices both ways. Check the LEDs and servo, and verify
   the switches change only after a state report. During confirmation, try
   the same switch again and verify other devices remain usable.
4. Start FastAPI and wait for **Model ready**. Use the website microphone to try
   all six example commands. Check the transcript and recognized action, then
   verify that Wokwi and the dashboard switches follow the MQTT reports. In the
   browser Network tab, check for one `POST /api/voice/command` per completed
   recording and no separate device POST. Repeat with silence, unrelated
   speech, and a cancelled recording; none should change a device. The
   terminal fallback is still available as `.venv/bin/python voice_mqtt.py`.
5. Stop Wokwi with the backend and broker still running. Send a voice command.
   After roughly five seconds, the latest tracked command should show
   **Device not confirmed**, with more information in the device card's
   **Details**. The switch should keep showing the last state. Restart Wokwi
   and verify new reports appear. If a timeout persists, compare the `/set`
   and `/state` messages in the Mosquitto log with the Wokwi serial output and
   the backend's device state endpoint.
6. Stop and restart Mosquitto, then repeat with the backend. Controls should
   lock during each outage and recover automatically; MQTT should show
   **Unknown** while the backend is unreachable.
7. Stop FastAPI. Voice recording should become unavailable after the health
   check while manual controls and sensors keep working. Restart FastAPI and
   wait for **Model ready** before recording again. Try microphone denial as
   well; the dashboard should recover after restoring permission.

## Known limitations

- Broker connectivity does not prove Wokwi or an ESP32 is online. The
  dashboard shows the last reported values and when the backend received them.
- Confirmation is best effort: the backend matches state reports without
  command IDs. A timeout means no matching reply arrived in time.
- A browser can replay a request if the connection closes before any response.
  The API rejects overlapping commands for the same device, but it does not
  guarantee exactly-once delivery.
- Voice requires microphone permission and a supported browser recording format.
  Recognition uses one standalone English command per clip. Audio uploads and
  final transcription are available now; live audio streaming, partial
  transcription, and Socket.IO are planned for later phases.

## Source layout

- `src/config/`: Vite environment config, shared Axios client, and TanStack Query client.
- `src/api/` and `src/types/`: monitoring queries, device and voice commands, and API types.
- `src/pages/home/`, `src/components/`, and `src/hooks/`: dashboard, microphone recording, and theme toggle.
- `src/constants/`: relative API endpoints and product name.
- `src/index.css`: the shared theme tokens mapped to Tailwind utilities.
