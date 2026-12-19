# DealPulse: Multi-Call Deal Rescue Agent

An AI sales assistant that remembers every objection, competitor mention, stakeholder concern and pricing discussion across calls, then applies tactics learned from past closed-won deals. Memory is powered by **Hindsight**, and text generation by **Gemini**, **OpenRouter**, or **Groq**.

## The problem

B2B deals stall when details get lost between calls. A stateless chatbot sees only the latest note. In our demo that note says a CFO went quiet and the team may renew a competitor. It says nothing about the EU data requirement, the per-seat pricing objection or the ROI condition raised in earlier calls.

DealPulse shows both answers side by side: **Memory OFF** and **Memory ON**.

## Tech stack

| Layer | Technology | Used for |
|---|---|---|
| Frontend | React (JSX), Vite | Deal list, call timeline, comparison and memory trace |
| Backend | Node.js, Express | REST API and orchestration |
| Memory | Hindsight, `@vectorize-io/hindsight-client` | Storing and retrieving deal knowledge |
| LLM | Gemini REST API, OpenRouter API, or `groq-sdk` | Risk summaries, tactics and emails |
| Storage | Local JSON file | Deal metadata and transcripts |

The frontend is a styled React app: sidebar deal list, call timeline, memory OFF vs ON comparison and the Hindsight memory trace.

## Architecture

```mermaid
flowchart LR
  UI[React client] -->|REST| API[Express API]
  API --> DB[(db.json)]
  API -->|retain, recall, reflect| D[(deal-id bank)]
  API -->|retain, recall, reflect| P[(sales-playbook bank)]
  API -->|prompt with context| G[Selected LLM]
```

## Project structure

```text
dealpulse/
├── client/
│   ├── src/
│   │   ├── components/   DealSidebar, TranscriptFeed, MemoryPanel, CompareView, AddCallModal
│   │   ├── styles.css    Design system and layout
│   │   ├── App.jsx       State and user actions
│   │   ├── api.jsx       API calls and seed progress stream
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js    Dev server with /api proxy to :5000
│   ├── package.json
│   ├── .env.example
│   └── .gitignore
├── server/
│   ├── data/seedData.js  Demo deals and transcripts
│   ├── services/         hindsight.js, llm.js, store.js
│   ├── routes/deals.js   API endpoints
│   ├── index.js
│   ├── .env.example
│   └── .gitignore
├── README.md
```

## UI

The frontend runs on Vite (`npm run dev`, `:5173`) and is proxied to the Express API on `:5000`.

<img src="docs/dealpulse-ui.png" alt="DealPulse UI — Claude-palette styled dashboard with deal sidebar, call timeline, memory OFF vs ON comparison, and Hindsight memory trace" width="100%" />

Key UI pieces:

- **Sidebar:** active deals and closed-won playbook, with deal value, call counts and status chips
- **Call history:** per-deal transcript feed with dates and attendees
- **Run analysis:** "Memory as of" selector plus the rescue/brief/objection buttons
- **Compare view:** side-by-side "Without Memory (Generic LLM)" vs "With Hindsight Memory (DealPulse)" — risk summary, missed threads, rescue tactic and deliverable
- **Memory trace:** expandable deal-memory and playbook-memory lists with the `reflect()` synthesis below each

## How Hindsight memory is used

### Two banks

| Bank | Contents | Why separate |
|---|---|---|
| `deal-<dealId>` | Each call: date, attendees and transcript | One customer’s details stay out of another deal’s bank |
| `sales-playbook` | Objection, competitor, winning tactic and outcome of won deals | Lessons carry across every deal |

### Three operations

All calls are made directly by the backend, with no LLM function-calling loop.

| Operation | When | What it does |
|---|---|---|
| `retain()` | Seeding, adding a call, marking a deal won | Stores the content with a timestamp, metadata and a stable document ID |
| `recall()` | Analyzing a deal | Fetches relevant memories from both banks |
| `reflect()` | Analyzing a deal | Summarizes unresolved concerns and applicable tactics |

### What happens on “Rescue this deal”

1. **Baseline:** The selected LLM receives only the selected call note and the request.
2. **Recall deal memory:** objections, budget, competitors, security needs and commitments.
3. **Query the playbook:** the recalled deal issues become the search query.
4. **Reflect:** on both banks.
5. **Generate:** The same LLM receives the note, the memories and both reflections, and returns a risk summary, missed threads, a rescue tactic and a draft.

The response includes the recalled memories and reflections, so the **Memory Trace** panel shows what Hindsight returned.

### The learning loop

- **Within a deal:** each new call is retained and available to the next analysis.
- **Across deals:** marking a deal won writes its tactic to `sales-playbook`.
- **Visible learning curve:** each call is tagged `call:<id>`. The “Memory as of” selector limits deal memory to calls up to that point. The playbook is always available in full.

## Setup

You need Node.js 20.19+ or 22.12+, an LLM API key and a Hindsight instance for memory features. The app chooses the first configured provider in this order: **Gemini > OpenRouter > Groq**. Hindsight has its own LLM configuration, separate from this selection.

### 1. Hindsight

Use a Hindsight Cloud URL and API key, or run it locally with Docker:

```bash
export GROQ_API_KEY=your_key

docker run --rm -it -p 8888:8888 -p 9999:9999 \
  -e HINDSIGHT_API_LLM_PROVIDER=groq \
  -e HINDSIGHT_API_LLM_API_KEY=$GROQ_API_KEY \
  -e HINDSIGHT_API_LLM_MODEL=openai/gpt-oss-120b \
  -v dealpulse-hindsight-data:/home/hindsight/.pg0 \
  ghcr.io/vectorize-io/hindsight:latest
```

For local use, set `HINDSIGHT_API_URL=http://localhost:8888` and leave the key empty.

### 2. Server

```bash
cd dealpulse/server
cp .env.example .env      # then fill in your values
npm init -y
npm i express cors dotenv groq-sdk @vectorize-io/hindsight-client
node index.js             # http://localhost:5000
```

| Variable | Description |
|---|---|
| `PORT` | API port, default `5000` |
| `GEMINI_API_KEY` | Gemini API key; highest priority for app generation |
| `GEMINI_MODEL` | Gemini model, default `gemini-3.5-flash-lite` |
| `GROQ_API_KEY` | Groq API key |
| `GROQ_MODEL` | Default `openai/gpt-oss-120b` |
| `OPENROUTER_API_KEY` | OpenRouter API key — used when Gemini key is unset |
| `OPENROUTER_MODEL` | Model override for OpenRouter |
| `HINDSIGHT_API_URL` | Hindsight server URL |
| `HINDSIGHT_API_KEY` | Hindsight Cloud key |

Hindsight can also run on an OpenRouter key:

```bash
docker run --rm -it -p 8888:8888 -p 9999:9999 \
  -e HINDSIGHT_API_LLM_PROVIDER=openrouter \
  -e HINDSIGHT_API_LLM_API_KEY=$OPENROUTER_API_KEY \
  -e HINDSIGHT_API_LLM_MODEL=openai/gpt-oss-120b \
  -v dealpulse-hindsight-data:/home/hindsight/.pg0 \
  ghcr.io/vectorize-io/hindsight:latest
```

### 3. Client

```bash
cd dealpulse/client
npm install
npm run dev          # http://localhost:5173, /api proxied to :5000
```

## 60-second demo

| Time | Action | What to say |
|---|---|---|
| Before | Click **Seed Demo Memory** and wait for it to finish | Seeding time depends on your Hindsight setup, so do it early |
| 0–10s | Open **Northstar FinTech** and show the three calls | “A $95,000 deal has stalled.” |
| 10–25s | Set **Memory as of** Call 1 and click **Rescue this deal** | “Memory knows only the discovery call.” |
| 25–45s | Select the latest call and run it again | “Now compare the generic answer with the remembered one.” |
| 45–60s | Open **Hindsight Memory Trace** | “These are the memories behind the answer.” |

Model calls take time, so for a strict 60 seconds, rehearse once and trim where needed.

### Demo data

| Deal | ARR | Lesson or status |
|---|---|---|
| CloudNova Systems | $84,000 | 60-day paid pilot, 15 seats, usage-based rollover |
| Meridian Logistics | $120,000 | Trust portal early, Frankfurt region deployment |
| VantaHealth Labs | $65,000 | Solutions engineer and phased 2-week rollout |
| Northstar FinTech | $95,000 | At risk, three calls |

All data is synthetic.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Server, Hindsight and selected LLM status |
| GET | `/api/deals` | All deals with call counts |
| GET | `/api/deals/:id` | One deal with transcripts |
| POST | `/api/seed` | Seed memory, streaming progress as NDJSON |
| POST | `/api/deals/:id/calls` | Add `{ title, attendees, transcript }` |
| POST | `/api/deals/:id/win` | Mark won with `{ tactic, objection? }` |
| POST | `/api/deals/:id/analyze` | Compare using `{ prompt, callId? }` |

## Troubleshooting

| Problem | Fix |
|---|---|
| Hindsight shows “not connected” | Check `HINDSIGHT_API_URL`, confirm the server is running, then reload |
| A model is not found | Set `GROQ_MODEL` to a model your Groq account lists |
| Rate limit errors | Wait and retry, since Hindsight and the app may share one Groq quota |
| Playbook results are empty | Seed memory first |
| `Bank 'deal-northstar' not found` | Click **Seed Demo Memory** and wait for completion before analysis. If seeding fails, check the error shown in the app and confirm `HINDSIGHT_API_URL` and `HINDSIGHT_API_KEY` point to the same Hindsight instance you use for analysis. |
| Restore the local demo deals | Delete `server/data/db.json`. Hindsight banks keep what they stored |

### Windows without Docker

Use a Hindsight Cloud URL and key in `server/.env` if you want memory features. The UI and API can start without Hindsight, but seeding and memory analysis require it. In PowerShell, copy `server/.env.example` to `server/.env`, enter your API keys, then run the server and client in separate terminals:

```powershell
cd server
npm init -y
npm install express cors dotenv groq-sdk @vectorize-io/hindsight-client
node index.js
```

```powershell
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Limitations and next steps

- No authentication. Run it locally or add access control before deploying.
- JSON file storage is meant for a demo with one user.
- Draft emails need human review before sending.
- Next: styling, CRM integration, automatic transcription and tracking which tactics work.
