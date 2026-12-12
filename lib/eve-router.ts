import { loadEveClient } from "./eve-client.mjs";
import { z } from "zod";
import { classificationSchema, type Classification } from "./contracts.ts";
import { detectTopics, mergeRouting, redactForRouter } from "./routing.ts";

export async function classify(question: string): Promise<{ intent: Classification; mode: "eve" | "demo" | "private" }> {
  const guarded = detectTopics(question);
  if (guarded.riskFlags.length) return { intent: guarded, mode: "private" };
  if (process.env.POLICY_DEMO_ROUTER === "1" && !process.env.VERCEL) return { intent: guarded, mode: "demo" };
  const { APP_ORIGIN, EVE_SERVICE_TOKEN } = process.env;
  if (!APP_ORIGIN || !EVE_SERVICE_TOKEN || EVE_SERVICE_TOKEN.length < 32) throw new Error("Router configuration unavailable");

  const Client = await loadEveClient();
  const signal = AbortSignal.timeout(22_000);
  const client = new Client({
    baseUrl: APP_ORIGIN,
    host: APP_ORIGIN,
    headers: { Authorization: "Bearer " + EVE_SERVICE_TOKEN },
    fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, {
      ...init,
      signal: init?.signal ? AbortSignal.any([init.signal, signal]) : signal,
    }),
  });
  const { delivery, response } = await client.sessions.create({
    message: redactForRouter(question),
    outputSchema: z.toJSONSchema(classificationSchema),
    headers: { Authorization: "Bearer " + EVE_SERVICE_TOKEN },
    signal,
  });
  const result = await (delivery ?? response)?.result({ signal });
  if (result?.status !== "completed") throw new Error("Router did not complete");
  return { intent: mergeRouting(classificationSchema.parse(result.data), guarded), mode: "eve" };
}
