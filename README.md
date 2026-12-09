# HomeSync Frontend

React and TypeScript frontend for the voice-controlled smart home system.
HomeSync monitors system connectivity, device state, and sensor readings
through the Express backend in a separate repository.

## Local development

Use Node.js 22.12+ and npm:

```sh
npm ci
cp .env.example .env
npm run dev
```

Open `http://localhost:5173`. `VITE_API_BASE_URL` is required and should
include `/api` (the example points at `http://127.0.0.1:8000/api`). Restart
Vite after changing it. The backend must allow this frontend's exact origin
in `CORS_ORIGINS`; `http://localhost:5173` is already its default.

Start the backend to load the dashboard. Vite variables are public; keep
MQTT credentials in the backend only.

```sh
npm run typecheck
npm run build
npm run preview
```

Preview uses port 4173 by default. For API access from preview, include
`http://localhost:4173` in the backend's allowed origins.

## Monitoring and local integration check

The dashboard reads `GET /api/health`, `GET /api/devices`, and
`GET /api/sensors` on mount and about every two seconds while the tab is
visible. **Check again** refreshes the system connection. During an outage,
last known values stay visible with an unavailable or disconnected notice.

The device switches send dashboard commands through the Express API and
reflect the last reported state. Devices marked **Not synced** offer explicit
actions until their first state report. Controls wait for the backend's
confirmation, and commands are never automatically retried. Expand the card's
footer label to see its last report time or the details of a warning.

1. Run Mosquitto, the Express backend, and the frontend. Open HomeSync and
   check that the Backend API and MQTT broker show **Connected**.
2. Start Wokwi and wait for its MQTT connection. Change temperature or
   humidity and trigger the PIR sensor. HomeSync should display the reported
   values and timestamps on the next poll.
3. Toggle the light, fan, and front door in both directions. Check that the
   Wokwi LEDs and servo respond and HomeSync displays the states Wokwi reports,
   including **Closed**.
4. Run `.venv/bin/python voice_mqtt.py` from the Python/ESP32 repository.
   Say “Turn on the light.” Once Wokwi reports the new state over MQTT,
   the Light card should show **ON** without reloading the page.
5. Pause Wokwi while leaving Express and Mosquitto running. Send a
   command and check that only that device's controls are disabled while
   waiting. After the backend timeout, the last reported state should
   remain visible, and new state reports should still appear.
6. Stop and restart the broker or backend. HomeSync should disable commands,
   label last known values, and restore controls after connectivity returns.

## Source layout

- `src/config/`: Vite environment config, shared Axios client, and TanStack Query client.
- `src/api/` and `src/types/`: monitoring queries, device commands, and API types.
- `src/pages/home/`, `src/components/`, and `src/hooks/`: dashboard and theme toggle.
- `src/constants/`: relative API endpoints and product name.
- `src/index.css`: the shared theme tokens mapped to Tailwind utilities.
