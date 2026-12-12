import { strict as assert } from "node:assert";
import { test } from "node:test";
import { randomBytes } from "node:crypto";
import { newSession, readSession, receipt, sign } from "../lib/security.ts";

process.env.APP_SESSION_SECRET = randomBytes(32).toString("hex");
test("session signatures bind role, profile and expiry", () => {
  const session = newSession("employee", "vikram");
  const token = sign("session", session);
  assert.equal(readSession(token, "employee")?.profile, "vikram");
  assert.equal(readSession(token, "hr"), undefined);
  assert.equal(readSession(token + "x", "employee"), undefined);
  assert.equal(readSession(sign("session", { ...session, expiry: 0 }), "employee"), undefined);
  assert.equal(readSession(sign("case-offer", session), "employee"), undefined);
});
test("receipt capabilities are high-entropy, URL safe and stable for retries", () => {
  const first = receipt("request:first");
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(receipt("request:first"), first);
  assert.notEqual(receipt("request:second"), first);
});
