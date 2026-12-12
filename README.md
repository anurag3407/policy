# Policy Desk · The Policy Maze

Policy Desk answers everyday HR questions against a fictional, versioned policy corpus. Employees get cited answers or a route to HR. HR sees a review inbox and a **Policy Gap Board** with recurring gaps, affected groups, and source excerpts side by side.

## Run locally

Use Node.js 24+, npm, and Docker Compose or a PostgreSQL database. Run these commands from the extracted `policy-desk` directory.

```sh
npm install --include=optional
cp .env.example .env.local
docker compose up -d --wait db
npm run db:migrate
npm run dev
```

Fill in `.env.local` after copying it and before migration or startup. Use the exact browser origin as `APP_ORIGIN`. By default, open **http://127.0.0.1:3000**. The first online install completes the lockfile for the pinned Eve dependency. Run `npm ls eve` to confirm installation before starting the live agent. For the deterministic local mode, set `POLICY_DEMO_ROUTER=1` and leave the AI Gateway key blank.

| Environment variable | Purpose |
| --- | --- |
| `APP_ORIGIN` | Browser and Eve HTTP origin |
| `DATABASE_URL` | PostgreSQL connection string. Use a pooled Neon URL on Vercel. |
| `APP_SESSION_SECRET` | Random signing secret, 32 characters minimum |
| `EVE_SERVICE_TOKEN` | Independent server-to-server bearer token, 32 characters minimum |
| `DEMO_ACCESS_CODE` | Access code for the fictional employee profiles |
| `HR_ACCESS_CODE` | Independent code for the HR workspace |
| `AI_GATEWAY_API_KEY` | Vercel AI Gateway credential for live Eve turns and evals |
| `POLICY_DEMO_ROUTER` | Optional local development flag. Set to `1` to use the deterministic demo router without Eve or a model credential. |

## What Eve does

- **Instructions and structured output** classify the question into supported topics, languages, and risk flags. This lets a compound or code-switched question reach several rules in one turn.
- **The HTTP channel** accepts server-authenticated routing calls. The app owns sessions, access to personal mock records, and response rendering.
- **A lifecycle hook** emits metadata on settled and failed turns. The app separately records routing outcomes, latency, policy revision, and clause identifiers.
- **Native evals** cover 30 fictional inputs. Code resolves scope, effective dates, and explicit amendments after classification. HR publishes the employee-facing response from the review inbox.

Recognized sensitive language can route directly to HR before calling Eve. The confidential form always bypasses the model. Chat, tool logs, and hosted model retention must be reviewed before a real pilot. Use fictional data in this demo. The language templates cover English, Hindi, Tamil, Hinglish, and Tanglish. Provide an ISO date in a policy question to look up a historical rate.

## Two example conversations

**Vikram · Field sales.** “Can I claim broadband ₹999/month? My manager said yes.”

Policy Desk cites the March finance amendment and explains the ₹750 cap for eligible Sales. The source drawer shows which clause applied and the earlier general cap.

**Meenakshi · Hosur plant.** “Night shift allowance ₹150 ya ₹200? Payslip mein ₹150 aaya.”

Policy Desk cites the settlement and offers payroll review. Submit the case, open **HR workspace** with its separate code, publish a reply, then return to **My requests** and refresh. The Gap Board also records the handbook and settlement discrepancy.

## Verification and hosted demo

- `npm test` runs the deterministic policy and authentication tests. `npm run typecheck` checks the web application. `npm run eval` exercises 30 live Eve fixtures three times with AI Gateway credentials.
- `POLICY_TEST_DATABASE_URL=<disposable-database-url> node tests/api.integration.ts` checks the API against a test database. It also supports a local PGlite module path through `POLICY_TEST_PGLITE`. The integration test exercises case ownership, consent, idempotency, replies, and anonymous receipt access.
- With a fresh demo running, install Playwright using `npm install --no-save @playwright/test` and `npx playwright install chromium`. Then run `node --env-file=.env.local node_modules/@playwright/test/cli.js test tests/browser.spec.mjs --workers=1`.
- Complete the online install before deploying the project root to Vercel with Node.js 24 and the variables above. Set `APP_ORIGIN` to the deployed origin, leave `POLICY_DEMO_ROUTER` disabled, and run the SQL migration against the Neon demo database before opening the link. Verify employee and HR sign-in, the full payroll review loop, and that `/eve/v1/session` rejects unauthenticated requests. Share demo access codes through the event's approved submission channel.
