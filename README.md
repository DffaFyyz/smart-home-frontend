# HomeSync Frontend

HomeSync is a single-page dashboard for a voice-controlled smart home. It
shows backend and MQTT connectivity, temperature, humidity, motion, and the
last reported state of the light, fan, and front door. Use the device controls
to send commands and the theme toggle to switch from the default light theme
to dark mode. Your theme preference is saved in the browser.

**Stack:** React, TypeScript, Vite, TanStack Query, Axios, Socket.IO, Tailwind CSS,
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

HomeSync checks `GET /api/health` about every two seconds while the tab is
visible. **Check again** shares any in-flight health request. Missing sensor
readings show **Awaiting data**. Temperature and humidity show **Stale reading**
after 30 seconds without a report, even when the socket is live. Motion
reports when it changes or the device reconnects.

Each switch reflects the last MQTT-reported state. **Not synced** offers
explicit actions until the first report. HTTP `202 Accepted` means the command
was accepted for delivery; the backend tracks device confirmation separately.
Only the pending device is locked, and HomeSync does not retry failed POSTs.
Open **Details** to see the last report or a timeout. A late report still updates
the switch.

## Real-time updates and REST fallback

Each tab opens one Socket.IO v4 connection to the origin of `VITE_API_BASE_URL`.
For `http://127.0.0.1:8000/api`, it connects to `http://127.0.0.1:8000` on
`/socket.io/` with the default transports. No extra environment variable is
needed. The backend checks `CORS_ORIGINS` for both HTTP polling and WebSocket.

| Server event | Payload beyond `instanceId` and `revision` |
| --- | --- |
| `system:snapshot` | `devices`, `sensors`, and `mqtt: { connected }` |
| `device:updated` | `device`, the full report including `lastCommand` |
| `sensor:updated` | `sensor` and `reading: { value, lastUpdatedAt }` |
| `mqtt:status` | `mqtt: { connected }` |

See the [backend API contract](https://github.com/DffaFyyz/smart-home-backend/blob/main/API.md#socketio)
for the wire types. The first valid snapshot replaces the device and sensor
query data and cancels their in-flight REST reads. **Live** appears only after
that snapshot. The client ignores duplicate and older revisions. A gap, an
invalid update, or a missing snapshot causes a reconnect for a fresh snapshot.
Each new connection starts from its snapshot's `instanceId` and `revision`, so
a backend restart can reset the revision. Missed events are never replayed.

Until synchronized, visible tabs read `GET /api/devices` and `GET /api/sensors`
about every two seconds. Losing the socket alone does not block controls if
REST and MQTT are available. If reads fail, HomeSync keeps the last known
values and labels them as such. Backend health and speech readiness still use
REST. Manual commands and completed audio uploads also stay on REST. Live
voice previews share the monitoring socket and stay in the recording tab.

## Browser Voice Assistant

Run Express, Mosquitto, and the Python speech service as described in the
[system setup guide](https://github.com/Arthurchrst/Speech-Reconition-and-Embedded-System-Project#run-the-homesync-dashboard).
From `main` in the Python/ESP32 repository, use its Python 3.13 virtual
environment to install `requirements.txt` and start Faster-Whisper through
FastAPI:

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
phone itself. When **Speech ready** appears and device controls are available,
select **Start recording** and allow microphone access. Say one command.
Words can change under **Live transcription** while you speak. The last
preview stays labeled as a preview until the final transcript arrives.
Select **Stop recording** to get the final result. The timer stops recording
after about nine seconds. **Cancel recording** discards the recording before
the final upload starts. If access was denied, allow the microphone in site
settings.
Both recording controls work with the keyboard. Assistive technology gets
recording and outcome updates without announcing every partial transcript.

| Device | Example commands |
| --- | --- |
| Light | “Turn on the light”, “Turn off the light” |
| Fan | “Turn on the fan”, “Switch the fan off” |
| Front door | “Open the door”, “Close the door” |

MediaRecorder keeps a complete clip from one microphone stream, choosing
WebM/Opus, Ogg/Opus, or MP4/AAC according to browser support. The API also
accepts WAV and enforces **5 MiB** and **10 seconds** of decoded audio. On a
browser with AudioWorklet, Web Audio mixes the same stream to mono. A silent
worklet low-pass filters and resamples from the actual AudioContext rate to
16 kHz, then sends signed 16-bit little-endian PCM in **6,400-byte** binary
chunks (200 ms). It sends silence and flushes a shorter, even-sized chunk on
stop. The same worklet measures the RMS level of the mono input about 20
times per second for the on-screen waveform. The display is local, stops
with recording or loss of the capture graph, and is hidden when reduced
motion is enabled. Browsers without the live audio path can still submit
their complete recording over REST.

| Client event | Payload | Successful acknowledgement |
| --- | --- | --- |
| `voice:start` | `{ format: "pcm_s16le_16000_mono" }` | `{ ok: true, sessionId }` |
| `voice:chunk` | `{ sessionId, sequence, pcm }` | `{ ok: true, sessionId, sequence }` |
| `voice:stop` | `{ sessionId }` | `{ ok: true, sessionId, drain }` |
| `voice:cancel` | `{ sessionId }` | `{ ok: true, sessionId }` |

Chunks are acknowledged in order, starting at sequence `0`. The server
accepts 2 to 16,000 bytes per chunk and at most 320,000 PCM bytes per session.
It allows one live session per Express process, with a three-second idle
limit and a 15-second lifetime. Failed acknowledgements contain
`{ ok: false, statusCode, msg }`. `voice:error` carries
`{ sessionId, statusCode, msg, terminal }`; a nonterminal failure can recover
within the same recording. `voice:partial` carries
`{ sessionId, sequence, transcription, isFinal: false }`. Each newer result
replaces the previous text, even when it is empty. A preview cannot run a
command.

HomeSync waits for the last chunk and `voice:stop` acknowledgements, then
submits the MediaRecorder clip once to `POST /api/voice/command`. It does
this for `drained`, `busy`, and `uncertain`. With the last two outcomes,
Python may still be processing audio, and the final request can return
busy, unavailable, or timeout. HomeSync does not retry it. Only the final
response can show a recognized command. Silence, unrelated speech, and
repeated or combined commands can return **No supported command recognized**.

If the socket or worklet is unavailable, the live slot is busy, or a chunk
is rejected or times out, HomeSync keeps the complete clip for REST. It
doesn't replay chunks or resume a preview after reconnect. Cancellation
discards the clip and closes the preview if the socket is still available.
HomeSync keeps audio and transcripts in memory and saves no history.
Express checks for a preview once a second after collecting at least half
a second of audio. Faster-Whisper inference adds to that delay. Short clips
may finish before any preview arrives. In local browser tests with prerecorded
speech, the first visible text arrived about 1.2 seconds after capture started
on a fresh session and about 2.2 to 2.3 seconds on back-to-back recordings
that started during the backend's final upload window.

**Accepted for delivery** means Express accepted the command for MQTT delivery.
The panel follows the same live reports as the device card and lists the
latest tracked command separately. The API has no ID linking that command
record to a particular upload. A later command can replace it.

## Manual integration check

Follow the [system setup guide](https://github.com/Arthurchrst/Speech-Reconition-and-Embedded-System-Project)
for Mosquitto, Wokwi firmware, and the Python voice app. Start Mosquitto, the
backend, and the frontend as above. Then:

1. Verify **Backend API** and **MQTT broker** show **Connected**, and
   **Real-time** shows **Live**. Build the
   `esp32dev_wokwi` firmware and select **Wokwi: Start Simulator**. Wait for
   MQTT to connect in the serial monitor. Light and fan should report **Off**
   and the door **Closed** without a click. Before any report, a device shows
   **Not synced**.
2. Change Wokwi's temperature and humidity and trigger the PIR. Check the
   values and last-updated timestamps on the dashboard.
3. Toggle all three devices both ways. Check the LEDs and servo, and verify
   the switches change only after a state report. During confirmation, try
   the same switch again and verify other devices remain usable.
4. Open a second tab. Check that a manual change in the first tab appears in
   the second. Start FastAPI and wait for **Speech ready**. Use the second
   tab's microphone to try all six example commands. Pause briefly before
   stopping to see the live hypothesis. Check the final transcript and recognized action, then
   verify that Wokwi and the dashboard switches follow the MQTT reports. In the
   browser Network tab, check for one `POST /api/voice/command` per completed
   recording and no separate device POST. Both tabs should show device changes,
   and only the recording tab should show its transcript. Close one tab and
   verify the other stays live. Repeat with silence, unrelated
   speech, a compound command, and a cancelled recording; none should change a device.
   While recording a compound phrase, verify no device changes even if the
   preview temporarily shows a standalone command. The
   terminal fallback is still available as `.venv/bin/python voice_mqtt.py`.
5. Stop Wokwi with the backend and broker still running. Send a voice command.
   After roughly five seconds, the latest tracked command should show
   **Confirmation timed out**, with more information in the device card's
   **Details**. The switch should keep showing the last state. Restart Wokwi
   and verify new reports appear. If a timeout persists, compare the `/set`
   and `/state` messages in the Mosquitto log with the Wokwi serial output and
   the backend's device state endpoint.
6. Watch Network while **Live** and verify recurring `/api/devices` and
   `/api/sensors` requests stop. Block `/socket.io/` requests in DevTools and
   reload. Verify **Polling** appears and the manual controls still work.
   Verify a recording can still be submitted while polling. Also try closing
   the socket mid-recording while leaving REST reachable. The preview should
   disappear and the final clip should still work. Remove the block and wait
   for **Live** and for the recurring reads to stop. A new recording can
   preview again.
7. Stop and restart Mosquitto, then repeat with the backend. Controls should
   lock during each outage and recover automatically; MQTT should show
   **Unknown** while the backend is unreachable.
8. Stop FastAPI. Voice recording should become unavailable after the health
   check while manual controls and sensors keep working. Restart FastAPI and
   wait for **Speech ready** before recording again. Try microphone denial as
   well; the dashboard should recover after restoring permission.

## Known limitations

- Broker connectivity does not prove Wokwi or an ESP32 is online. The
  dashboard shows the last reported values and when the backend received them.
- Confirmation is best effort: the backend matches state reports without
  command IDs. A timeout means no matching reply arrived in time.
- A browser can replay a request if the connection closes before any response.
  The API rejects overlapping commands for the same device, but it does not
  guarantee exactly-once delivery.
- Voice requires microphone permission and a supported MediaRecorder format.
  Live preview also needs Web Audio and AudioWorklet (current Chrome, Edge,
   Firefox, or Safari). If those APIs cannot start, recording and final
   transcription are still available. Recognition is English-only and accepts
   one standalone command per clip.
- In integration tests with synthesized audio, Whisper misheard "Turn on
  the fan" and HomeSync sent no command. "Switch the fan on" worked with
  the test fixture. Verify both phrases with the microphone used for the demo.

## Source layout

- `src/config/`: Vite environment, shared Axios, TanStack Query, and Socket.IO setup.
- `src/api/` and `src/types/`: monitoring queries, device and voice commands, and API types.
- `src/pages/home/`, `src/components/`, and `src/hooks/`: dashboard, microphone recording, and theme toggle.
- `src/constants/`: relative API endpoints and product name.
- `src/index.css`: the shared theme tokens mapped to Tailwind utilities.
