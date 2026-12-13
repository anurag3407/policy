import { strict as assert } from "node:assert";
import { test } from "node:test";
import { classify, extractClassificationJson, resolveCompletionsUrl } from "../lib/ai-router.ts";
import { pgConnectionConfig } from "../lib/db-config.mjs";

test("resolveCompletionsUrl handles both base URLs and full chat/completions URLs", () => {
  assert.equal(resolveCompletionsUrl("https://api.example.com/v1"), "https://api.example.com/v1/chat/completions");
  assert.equal(resolveCompletionsUrl("https://api.example.com/v1/"), "https://api.example.com/v1/chat/completions");
  assert.equal(
    resolveCompletionsUrl("https://api.example.com/v1/chat/completions"),
    "https://api.example.com/v1/chat/completions",
  );
});

test("extractClassificationJson parses raw JSON and markdown-fenced JSON", () => {
  assert.deepEqual(
    extractClassificationJson('```json\n{"language":"en","topics":["broadband"],"riskFlags":[]}\n```'),
    { language: "en", topics: ["broadband"], riskFlags: [] },
  );
  assert.deepEqual(
    extractClassificationJson('Sure:\n{"language":"hinglish","topics":["wfh"],"riskFlags":[]}'),
    { language: "hinglish", topics: ["wfh"], riskFlags: [] },
  );
});

test("pgConnectionConfig enables TLS for Supabase and keeps local Postgres plain", () => {
  const supa = pgConnectionConfig("postgresql://postgres.abc:secret@aws-0-ap-south-1.pooler.supabase.com:5432/postgres");
  assert.deepEqual(supa.ssl, { rejectUnauthorized: false });
  const local = pgConnectionConfig("postgresql://policy:policy@127.0.0.1:55432/policy");
  assert.equal(local.ssl, undefined);
});

test("classify calls custom OpenAI-compatible endpoint and preserves server risk guards", async () => {
  const prevEnv = {
    POLICY_DEMO_ROUTER: process.env.POLICY_DEMO_ROUTER,
    AI_API_BASE_URL: process.env.AI_API_BASE_URL,
    AI_API_KEY: process.env.AI_API_KEY,
    AI_MODEL: process.env.AI_MODEL,
  };
  const originalFetch = globalThis.fetch;

  try {
    process.env.POLICY_DEMO_ROUTER = "0";
    process.env.AI_API_BASE_URL = "https://custom-ai.test/v1";
    process.env.AI_API_KEY = "test-key";
    process.env.AI_MODEL = "custom-model";

    let capturedUrl = "";
    let capturedAuth = "";
    globalThis.fetch = (async (input, init) => {
      capturedUrl = String(input);
      capturedAuth = (init?.headers as Record<string, string>)?.Authorization ?? "";
      return new Response(JSON.stringify({
        choices: [{ message: { content: '{"language":"en","topics":["broadband"],"riskFlags":[]}' } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;

    const customResult = await classify("Can I claim broadband up to 999? Contact me@test.org");
    assert.equal(capturedUrl, "https://custom-ai.test/v1/chat/completions");
    assert.equal(capturedAuth, "Bearer test-key");
    assert.equal(customResult.mode, "custom-ai");
    assert.deepEqual(customResult.intent, { language: "en", topics: ["broadband"], riskFlags: [] });

    // Sensitive questions short-circuit locally without calling the external AI API.
    capturedUrl = "";
    const guardedResult = await classify("My manager keeps rejecting my leave without reason.");
    assert.equal(capturedUrl, "");
    assert.equal(guardedResult.mode, "private");
    assert.deepEqual(guardedResult.intent.riskFlags, ["grievance"]);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
});
