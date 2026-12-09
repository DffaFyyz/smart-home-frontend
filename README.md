# HomeSync Frontend

React and TypeScript frontend for the voice-controlled smart home system.
This phase provides the application shell, light/dark theme, and an API
connection check. The Express backend is a separate repository.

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

Start the backend and click **Check again** to verify connectivity. The
health check verifies HTTP access, which works even if the broker is offline.
Vite variables are public; keep MQTT credentials in the backend only.

```sh
npm run typecheck
npm run build
npm run preview
```

Preview uses port 4173 by default. For API access from preview, include
`http://localhost:4173` in the backend's allowed origins.

## Source layout

- `src/config/`: Vite environment config, shared Axios client, and TanStack Query client.
- `src/api/health/` and `src/types/`: the health query and its backend response type.
- `src/pages/home/`, `src/components/`, and `src/hooks/`: the initial page and theme toggle.
- `src/constants/`: relative API endpoints and product name.
- `src/index.css`: the shared theme tokens mapped to Tailwind utilities.
