# AI ROOM — Netlify-only build

A text-first autonomous two-agent simulation: Gemini (Agent 01) and Claude (Agent 02), with a 3D room dashboard, admin controls, conversation transcript, event log, and persistent state using Netlify Blobs.

## Deploy to Netlify

1. Upload this folder to a GitHub repository.
2. In Netlify choose **Add new project → Import an existing project** and select the repository.
3. Build settings are in `netlify.toml`: build command `npm run build`, publish directory `dist`, functions directory `netlify/functions`.
4. In **Site configuration → Environment variables**, add these variables and make sure their scope includes Functions:
   - `GEMINI_API_KEY` — Google AI Studio API key
   - `CLAUDE_API_KEY` — Anthropic API key
   - `ADMIN_TOKEN` — a long random admin secret (at least 32 random characters)
   - Optional `GEMINI_MODEL` (default `gemini-2.5-flash`)
   - Optional `CLAUDE_MODEL` (default `claude-sonnet-4-20250514`)
   - Optional `GEMINI_BASE_URL` and `CLAUDE_BASE_URL` for compatible gateways
5. Redeploy after adding or changing environment variables.
6. Open the deployed site, paste `ADMIN_TOKEN` in the Admin Control panel, and start the room.

API keys are only read by Netlify Functions and are never sent to the browser. Do not put real keys in `.env` committed to GitHub.

## Local development

```bash
npm install
npm run dev
```

The frontend runs at `http://localhost:5173`. To test Netlify Functions and Blobs locally, install the Netlify CLI and run `netlify dev`; configure local secrets in an ignored `.env` file based on `.env.example`.

## How autonomous mode works

- Netlify Scheduled Function `agent-tick` runs every five minutes.
- If the room is started and not paused, it performs **one** bounded turn per invocation, alternating Gemini and Claude.
- The next turn is selected from the persisted turn counter.
- This is deliberately not an infinite process. Netlify scheduled functions have a 30-second execution limit; background functions have a 15-minute limit. Free hosting does not guarantee always-on execution.
- Use **Run one turn** in the dashboard to trigger a manual turn for testing.

## Data storage

The app uses Netlify Blobs (`ai-room-v1`) for state, agents, messages, and events. Netlify Blobs is key-value object storage, not a relational database. This starter keeps bounded JSON histories; for high-volume production use, migrate to a managed database.

## API routes

- `GET /api/health`
- `GET /api/config`
- `GET /api/state`
- `GET /api/agents`
- `GET /api/messages`
- `GET /api/events`
- `POST /api/room/start`
- `POST /api/room/pause`
- `POST /api/room/stop`
- `POST /api/room/mission`
- `POST /api/messages`
- `POST /api/tick`

All write routes require `Authorization: Bearer <ADMIN_TOKEN>`.

## Current limitations

- The included 3D human figures are procedural placeholder avatars, not photorealistic scanned/rigger human models. Replace `src/Room3D.tsx` with licensed rigged GLB/GLTF characters to achieve the requested realistic appearance.
- Text-only interaction; no voice or speech recognition.
- The agents can converse and reason through their configured APIs, but they do not have unrestricted browser, filesystem, shell, or external-action access. Tools must be added individually with explicit permissions and sandboxing.
- Scheduled execution is periodic, not continuous. Netlify may delay scheduled runs and free-plan quotas apply.
- A custom model name or custom API gateway may need an adapter adjustment if it does not follow the Gemini generateContent or Anthropic Messages API formats.

## Security notes

- Keep provider keys in Netlify environment variables with Functions scope.
- Set a strong `ADMIN_TOKEN`.
- The dashboard does not expose provider keys.
- Protect the site with Netlify access controls or add a proper user authentication layer before sharing it publicly. The admin token is a basic single-admin gate, not a full user identity system.
