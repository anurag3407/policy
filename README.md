# Policy Desk · The Policy Maze

Policy Desk answers everyday HR questions against a versioned, amendment-aware policy corpus. Employees sign in with an access code and get cited, role- and date-aware answers or a direct escalation to HR. HR signs into a separate workspace with a **Review Inbox**, confidential anonymous receipt tracking, and a **Policy Gap Board** surfacing recurring discrepancies and conflicting source excerpts side by side.

## Run locally

Use Node.js 24+, npm, and Docker Compose (or Supabase / PostgreSQL). Run these commands from the `policy-desk` directory:

```sh
npm install --include=optional --legacy-peer-deps
cp .env.example .env.local
docker compose up -d --wait db
npm run db:migrate
npm run dev
```

Fill in `.env.local` after copying it and before migration or startup. Use the exact browser origin as `APP_ORIGIN` (by default **http://127.0.0.1:3000**).

Policy Desk supports three routing modes:
1. **Eve mode:** Install optional dependencies (`eve`), leave `AI_API_BASE_URL` blank, and set `EVE_SERVICE_TOKEN` (32+ chars) + `AI_GATEWAY_API_KEY`. Run `npm ls eve` to confirm installation.
2. **Custom OpenAI-compatible endpoint mode:** Set `AI_API_BASE_URL`, `AI_API_KEY`, and `AI_MODEL` (e.g., River AI, OpenAI, OpenRouter, Groq, or Ollama). TLS is automatically enabled for remote PostgreSQL hosts such as Supabase.
3. **Deterministic offline mode:** Set `POLICY_DEMO_ROUTER=1` and leave AI keys blank.

| Environment variable | Purpose |
| --- | --- |
| `APP_ORIGIN` | Exact browser and server origin (`http://127.0.0.1:3000` or `https://your-domain`) |
| `SUPABASE_DB_URL` | Optional remote PostgreSQL / Supabase Session Pooler URI (overrides `DATABASE_URL`) |
| `DATABASE_URL` | PostgreSQL connection string for local dev or pooled production DB |
| `APP_SESSION_SECRET` | Random signing secret, 32 characters minimum |
| `DEMO_ACCESS_CODE` | Access code for employee workspace sign-in |
| `HR_ACCESS_CODE` | Independent access code for the HR workspace |
| `EVE_SERVICE_TOKEN` | Server-to-server bearer token for `/eve/v1/session`, 32 characters minimum (Eve mode) |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway credential for live Eve turns and `npm run eval` (Eve mode) |
| `AI_API_BASE_URL` | Custom OpenAI-compatible base URL (Custom AI mode) |
| `AI_API_KEY` | Bearer key for `AI_API_BASE_URL` (Custom AI mode) |
| `AI_MODEL` | Model ID for `AI_API_BASE_URL` (Custom AI mode) |
| `AI_TIMEOUT_MS` | Request timeout in milliseconds for custom AI calls (default `22000`) |
| `AI_DAILY_LIMIT` | Global daily cap on `/api/ask` queries enforced in PostgreSQL (default `500`) |
| `POLICY_DEMO_ROUTER` | Optional local flag (`1` for deterministic local routing without model credentials) |

## What Eve does (and how safety routing works)

- **Instructions and structured output** ([agent/agent.ts](agent/agent.ts), [agent/instructions.md](agent/instructions.md)) classify employee messages strictly into supported `language`, `topics`, and `riskFlags` JSON so compound or code-switched questions (English, Hindi, Tamil, Hinglish, Tanglish) hit all relevant rules in one turn without ever letting the model invent ₹ amounts or legal conclusions.
- **HTTP channel** ([agent/channels/eve.ts](agent/channels/eve.ts)) accepts bearer-authenticated server routing calls on `/eve/v1/session`. Server code ([lib/resolver.ts](lib/resolver.ts), [policy/corpus.ts](policy/corpus.ts)) owns sessions, role/site/date resolution, and explicit amendment precedence (`replaces`).
- **Lifecycle hook** ([agent/hooks/audit.ts](agent/hooks/audit.ts)) emits structured logs on settled and failed turns while the app records routing outcomes, latency, revision, and clause IDs into `audit_event`.
- **Native evals** ([evals/routing.eval.ts](evals/routing.eval.ts)) cover 30 multilingual fixtures including prompt-injection attempts, code-switched compound questions, and historical effective dates (`YYYY-MM-DD`).

Recognized sensitive phrases (grievances, maternity/legal, pay disputes, personal separation payouts) short-circuit directly to HR before any model call, and the confidential intake form always bypasses the model and issues an anonymous cryptographic receipt.

## Two example conversations

**Vikram · Field sales.** “Can I claim broadband ₹999/month? My manager said yes.”  
Policy Desk cites the March finance amendment (`FIN-MAR-25`) and explains the ₹750 cap for eligible Sales (`TR-5.3` shown as the superseded earlier clause).

**Meenakshi · Hosur plant.** “Night shift allowance ₹150 ya ₹200? Payslip mein ₹150 aaya.”  
Policy Desk cites the 2024 wage settlement (`WS-2024-3`) over handbook `HB-9.2`, flags the pay discrepancy for **Payroll review**, and records `night-shift-handbook` on the HR **Policy Gap Board**.

## Verification

- `npm test` runs the deterministic policy, security, and router tests.
- `npm run typecheck` checks TypeScript across the web app.
- `npm run eval` exercises the 30 Eve fixtures (`--strict --repeat 3`) with `AI_GATEWAY_API_KEY`.
- `POLICY_TEST_DATABASE_URL=<disposable-postgres-url> npm run test:api` runs end-to-end API integration tests (case ownership, idempotency, HR replies, anonymous receipts, and rate limits).
