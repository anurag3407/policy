import { strict as assert } from "node:assert";
import { randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { NextRequest } from "next/server.js";
import { GET, POST } from "../app/api/[...route]/route.ts";
import { db } from "../lib/db.ts";

const origin = "http://127.0.0.1:3000";
const employeeCode = randomBytes(24).toString("hex");
const hrCode = randomBytes(24).toString("hex");
Object.assign(process.env, {
  APP_ORIGIN: origin, APP_SESSION_SECRET: randomBytes(32).toString("hex"),
  DEMO_ACCESS_CODE: employeeCode, HR_ACCESS_CODE: hrCode, POLICY_DEMO_ROUTER: "1",
});

const fixtureModule = process.env.POLICY_TEST_PGLITE;
let close: () => Promise<void>;
const sql = await readFile(new URL("../db/001-initial.sql", import.meta.url), "utf8");
if (fixtureModule) {
  const { PGlite } = await import(pathToFileURL(fixtureModule).href);
  const pool = new PGlite();
  await pool.exec(sql);
  const adapter = { query: pool.query.bind(pool), connect: async () => ({
    query: pool.query.bind(pool), release() {},
  }) };
  Object.assign(globalThis, { policyPool: adapter });
  process.env.DATABASE_URL = "pglite-fixture";
  close = () => pool.close();
} else {
  assert.ok(process.env.POLICY_TEST_DATABASE_URL, "Set POLICY_TEST_DATABASE_URL to a disposable PostgreSQL database");
  process.env.DATABASE_URL = process.env.POLICY_TEST_DATABASE_URL;
  const pool = db();
  close = () => pool.end();
  await pool.query(sql);
}

async function call(path: string, body?: object, cookie = "", requestOrigin = origin) {
  const headers = new Headers({ cookie, origin: requestOrigin });
  if (body) headers.set("Content-Type", "application/json");
  const req = new NextRequest(origin + "/api/" + path, { method: body ? "POST" : "GET", headers, body: body ? JSON.stringify(body) : undefined });
  const response = await (body ? POST : GET)(req, { params: Promise.resolve({ route: path.split("/") }) });
  return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie")?.split(";")[0] ?? "" };
}

try {
  assert.equal((await call("hr/dashboard")).status, 401);
  assert.equal((await call("employee/login", { code: employeeCode, profile: "vikram" }, "", "https://other.invalid")).status, 403);
  const employee = (await call("employee/login", { code: employeeCode, profile: "meenakshi" })).cookie;
  const other = (await call("employee/login", { code: employeeCode, profile: "arjun" })).cookie;
  const hr = (await call("hr/login", { code: hrCode })).cookie;
  assert.ok(employee && other && hr);
  assert.equal((await call("hr/dashboard", undefined, employee)).status, 401);

  const legal = await call("ask", { text: "I’m pregnant. What maternity leave do I get?" }, employee);
  assert.equal(legal.data.decisions[0].kind, "review");
  const legalOffer = JSON.parse(Buffer.from(legal.data.decisions[0].caseToken.split(".")[0], "base64url").toString());
  assert.deepEqual(legalOffer.clauseIds, ["HB-6.1", "HR-LEGAL-1"]);
  assert.equal(legalOffer.sources, undefined);
  assert.deepEqual(legal.data.decisions[0].sources, []);

  const question = "Night shift allowance ₹150 ya ₹200? Payslip mein ₹150 aaya.";
  const verdict = await call("ask", { text: question }, employee);
  assert.equal(verdict.status, 200);
  assert.equal(verdict.data.decisions[0].queue, "payroll");
  const offer = verdict.data.decisions[0].caseToken;
  assert.equal((await call("cases", { token: offer, details: question }, other)).status, 403);
  assert.equal((await call("cases", undefined, employee)).data.cases.length, 0);
  const created = await call("cases", { token: offer, details: question }, employee);
  const duplicate = await call("cases", { token: offer, details: question }, employee);
  assert.equal(created.status, 201);
  assert.equal(duplicate.data.id, created.data.id);
  assert.ok(!(await call("cases", undefined, other)).data.cases.some((entry: { id: string }) => entry.id === created.data.id));

  const message = "Payroll will check the covered shifts and reply with its findings.";
  assert.equal((await call("hr/reply", { caseId: created.data.id, reply: message }, employee)).status, 401);
  const dashboard = (await call("hr/dashboard", undefined, hr)).data;
  assert.ok(dashboard.gaps.find((gap: { id: string }) => gap.id === "night-shift-handbook"));
  assert.ok(dashboard.cases.find((entry: { id: string }) => entry.id === created.data.id));
  assert.equal((await call("hr/reply", { caseId: created.data.id, reply: message }, hr)).status, 200);
  assert.equal((await call("hr/reply", { caseId: created.data.id, reply: message }, hr)).status, 409);
  assert.equal((await call("cases", undefined, employee)).data.cases[0].reply, message);

  const privateForm = { requestId: randomUUID(), anonymous: true, details: "My leave has been repeatedly denied without explanation." };
  const privateCase = await call("private", privateForm, employee);
  assert.equal(privateCase.status, 201);
  assert.equal((await call("private", privateForm, employee)).data.receipt, privateCase.data.receipt);
  assert.equal((await call("private/status", { receipt: privateCase.data.receipt })).data.case.status, "open");
  assert.equal((await call("private/status", { receipt: randomBytes(32).toString("base64url") })).status, 404);
  assert.equal((await call("hr/dashboard", undefined, hr)).data.cases.find((entry: { id: string }) => entry.id === privateCase.data.id).identity, null);
  const anonymousReply = "A member of HR will review how your leave requests have been handled.";
  assert.equal((await call("hr/reply", { caseId: privateCase.data.id, reply: anonymousReply }, hr)).status, 200);
  const anonymousStatus = (await call("private/status", { receipt: privateCase.data.receipt })).data.case;
  assert.equal(anonymousStatus.reply, anonymousReply);
  assert.equal(anonymousStatus.details, undefined);
  assert.equal(anonymousStatus.identity, undefined);
  assert.equal((await call("cases", undefined, employee)).data.cases.length, 1);

  console.log("API integration passed: consent, role and ownership boundaries, retry, publish-once, employee reply, anonymous receipt, and Gap Board.");
} finally { await close(); }
