import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server.js";
import { z } from "zod";
import { topics } from "../../../lib/contracts.ts";
import { classify } from "../../../lib/ai-router.ts";
import { caseSources, getSources, resolveQuestion } from "../../../lib/resolver.ts";
import { profiles, profileIds } from "../../../lib/profiles.ts";
import { revision } from "../../../policy/corpus.ts";
import { caseByReceipt, checkRate, employeeCases, hrDashboard, openCase, publishReply, recordDecisions } from "../../../lib/db.ts";
import { digest, equalSecret, newSession, readSession, receipt, sign, verify } from "../../../lib/security.ts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 35;

const employeeCookie = "pd_employee";
const hrCookie = "pd_hr";
const question = z.string().trim().min(3).max(1000);
const details = z.string().trim().min(6).max(1600);
const loginSchema = z.object({ code: z.string().min(1).max(192), profile: z.enum(profileIds).optional() });
const offerSchema = z.object({
  id: z.uuid(), owner: z.uuid(), expiry: z.number(), topic: z.enum(topics),
  queue: z.enum(["hr", "payroll", "confidential"]), reason: z.string(), priority: z.boolean(),
  clauseIds: z.array(z.string()).max(30), revision: z.string(),
});
class RequestError extends Error {
  readonly status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}
function fail(message: string, status: number): never { throw new RequestError(message, status); }
function json(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
}
function employee(req: NextRequest) {
  return readSession(req.cookies.get(employeeCookie)?.value ?? "", "employee") ?? fail("Sign in with an employee session first.", 401);
}
function hr(req: NextRequest) {
  return readSession(req.cookies.get(hrCookie)?.value ?? "", "hr") ?? fail("Sign in to HR first.", 401);
}
async function body<T>(req: NextRequest, schema: z.ZodType<T>) {
  if (!req.headers.get("content-type")?.startsWith("application/json")) fail("Expected JSON.", 415);
  if (!req.body) return fail("Send the required fields.", 400);
  const stream = req.body.getReader();
  const decoder = new TextDecoder();
  let input = "";
  let bytes = 0;
  try {
    for (;;) {
      const { value, done } = await stream.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > 24000) { await stream.cancel(); fail("Request is too large.", 413); }
      input += decoder.decode(value, { stream: true });
    }
  } finally { stream.releaseLock(); }
  try {
    const parsed = schema.safeParse(JSON.parse(input + decoder.decode()));
    if (parsed.success) return parsed.data;
  } catch { /* handled below */ }
  return fail("Check the required fields and text length.", 400);
}
function requireOrigin(req: NextRequest) {
  const configured = process.env.APP_ORIGIN;
  if (!configured || req.headers.get("origin") !== new URL(configured).origin) fail("Request origin was rejected.", 403);
}
async function throttle(key: string, limit: number, windowMinutes: number) {
  if (!await checkRate(digest(key), limit, windowMinutes)) fail("Too many requests. Try again shortly.", 429);
}
function address(req: NextRequest) {
  return req.headers.get("cf-connecting-ip")?.trim()
    ?? req.headers.get("x-vercel-forwarded-for")?.split(",")[0]?.trim()
    ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    ?? req.headers.get("x-real-ip")?.trim()
    ?? "local";
}
function cookieOptions() {
  return { httpOnly: true, sameSite: "strict" as const, secure: process.env.APP_ORIGIN?.startsWith("https:"), path: "/" };
}

type Context = { params: Promise<{ route: string[] }> };
async function handle(req: NextRequest, context: Context) {
  const { route } = await context.params;
  const where = route.join("/");
  try {
    if (req.method === "POST") requireOrigin(req);
    if (req.method === "POST" && (where === "employee/login" || where === "hr/login")) {
      const isHr = where === "hr/login";
      const scope = isHr ? "hr" : "employee";
      const data = await body(req, loginSchema);
      const expected = isHr ? process.env.HR_ACCESS_CODE : process.env.DEMO_ACCESS_CODE;
      const clientIp = address(req);
      await throttle("login:" + scope + ":" + clientIp, 8, 15);
      if (!expected || !equalSecret(data.code, expected) || (!isHr && !data.profile)) {
        await throttle("login-fail:" + scope + ":" + clientIp, 5, 15);
        fail("Check your access code and employee profile.", 401);
      }
      const session = newSession(scope, isHr ? undefined : data.profile);
      const res = json({ profile: session.profile ?? null });
      res.cookies.set(isHr ? hrCookie : employeeCookie, sign("session", session), { ...cookieOptions(), maxAge: 8 * 3600 });
      return res;
    }
    if (req.method === "POST" && (where === "employee/logout" || where === "hr/logout")) {
      const res = json({ ok: true });
      res.cookies.set(where.startsWith("hr") ? hrCookie : employeeCookie, "", { ...cookieOptions(), maxAge: 0 });
      return res;
    }
    if (req.method === "GET" && where === "employee/session") {
      const session = employee(req);
      return json({ profile: session.profile });
    }
    if (req.method === "POST" && where === "ask") {
      const session = employee(req);
      const { text } = await body(req, z.object({ text: question }));
      const clientIp = address(req);
      const dailyLimit = Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 500);
      await throttle("ask:" + session.id, 20, 10);
      await throttle("ask-ip:" + clientIp, 40, 15);
      await throttle("ask-daily:" + new Date().toISOString().slice(0, 10), dailyLimit, 24 * 60);
      const started = Date.now();
      let routed: Awaited<ReturnType<typeof classify>>;
      try { routed = await classify(text); }
      catch {
        console.info(JSON.stringify({ event: "policy_router_unavailable", durationMs: Date.now() - started }));
        return fail("The policy check is temporarily unavailable. Try again or use the private HR form.", 503);
      }
      const dateMention = text.match(/\b\d{4}-\d{2}-\d{2}\b/g);
      const asOf = dateMention?.length === 1 && z.iso.date().safeParse(dateMention[0]).success ? dateMention[0] : undefined;
      const decisions = resolveQuestion(routed.intent, profiles[session.profile!], asOf);
      if (routed.intent.topics.includes("leave_balance") && /(?:\b(?:someone else|another employee)|(?:colleague|coworker|manager|friend|employee)[’']s)\b/iu.test(text)) {
        const index = decisions.findIndex((decision) => decision.topic === "leave_balance");
        if (index >= 0) decisions[index] = {
          kind: "clarify", topic: "leave_balance", reason: "own_balance_only",
          text: "Policy Desk can show the balance for your signed-in profile. Is that the balance you need?", sources: [],
        };
      }
      await recordDecisions(decisions, routed.mode, Date.now() - started);
      for (const decision of decisions) {
        if (decision.queue && decision.queue !== "confidential") {
          const offer = {
            id: randomUUID(), owner: session.id, expiry: Date.now() + 20 * 60_000, topic: decision.topic,
            queue: decision.queue, reason: decision.reason, priority: decision.priority ?? false,
            clauseIds: caseSources(decision).map(({ id }) => id), revision,
          };
          decision.caseToken = sign("case-offer", offer);
        }
      }
      return json({ decisions, language: routed.intent.language, mode: routed.mode });
    }
    if (req.method === "POST" && where === "cases") {
      const session = employee(req);
      const data = await body(req, z.object({ token: z.string().max(15000), details }));
      const offer = verify("case-offer", data.token, offerSchema);
      if (!offer || offer.owner !== session.id || offer.expiry <= Date.now() || offer.revision !== revision || offer.queue === "confidential") return fail("Open a fresh HR review from chat.", 403);
      await throttle("case:" + session.id, 15, 15);
      const profile = profiles[session.profile!];
      const id = await openCase({
        ...offer, identity: profile.name + " · " + profile.site, details: data.details,
        requestKey: "offer:" + offer.id, receiptHash: null, sources: getSources(offer.clauseIds),
      });
      return json({ id }, 201);
    }
    if (req.method === "GET" && where === "cases") return json({ cases: await employeeCases(employee(req).id) });
    if (req.method === "POST" && where === "private") {
      const session = employee(req);
      const data = await body(req, z.object({ requestId: z.uuid(), anonymous: z.boolean(), details }));
      await throttle("private:" + session.id, 12, 15);
      const requestKey = "private:" + (data.anonymous ? digest(data.requestId) : digest(session.id + ":" + data.requestId));
      const token = data.anonymous ? receipt(requestKey) : null;
      const id = await openCase({
        id: randomUUID(), requestKey, owner: data.anonymous ? null : session.id,
        receiptHash: token ? digest(token) : null, identity: data.anonymous ? null : profiles[session.profile!].name,
        topic: "grievance", queue: "confidential", reason: "private_intake", priority: true, details: data.details, sources: [],
      });
      return json({ id, receipt: token }, 201);
    }
    if (req.method === "POST" && where === "private/status") {
      const data = await body(req, z.object({ receipt: z.string().trim().regex(/^[a-zA-Z0-9_-]{43}$/) }));
      await throttle("receipt:" + address(req), 10, 15);
      const result = await caseByReceipt(digest(data.receipt));
      if (!result) fail("No case matches that receipt.", 404);
      return json({ case: result });
    }
    if (req.method === "GET" && where === "hr/dashboard") {
      hr(req);
      return json(await hrDashboard());
    }
    if (req.method === "POST" && where === "hr/reply") {
      hr(req);
      const data = await body(req, z.object({ caseId: z.uuid(), reply: details }));
      if (!await publishReply(data.caseId, data.reply)) fail("This case was already resolved or could not be found. Refresh the inbox.", 409);
      return json({ ok: true });
    }
    return json({ error: "Route not found." }, 404);
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    console.error(JSON.stringify({ event: "policy_desk_request_failed" }));
    return json({ error: "The service is temporarily unavailable. Please try again." }, 503);
  }
}
export const GET = handle;
export const POST = handle;
