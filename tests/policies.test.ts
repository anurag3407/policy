import { strict as assert } from "node:assert";
import { test } from "node:test";
import { clauses, validateCorpus } from "../policy/corpus.ts";
import { classificationSchema, type Topic, type Classification } from "../lib/contracts.ts";
import { profiles, type ProfileId } from "../lib/profiles.ts";
import { caseSources, resolveQuestion } from "../lib/resolver.ts";
import { detectTopics, mergeRouting, redactForRouter } from "../lib/routing.ts";

const resolve = (text: string, profile: ProfileId) => resolveQuestion(detectTopics(text), profiles[profile]);
const intent = (topic: Topic, ...riskFlags: Classification["riskFlags"]): Classification => ({ language: "en", topics: [topic], riskFlags });
test("Arjun gets both his timestamped balance and the holiday footnote in Hinglish", () => {
  const result = resolve("Kitne CL bache hain mere? Aur kya Diwali ke saath 2 din jod sakta hoon?", "arjun");
  assert.deepEqual(result.map((item) => item.sources[0].id), ["DEMO-HRMS-CL", "HB-4.2n"]);
  assert.match(result[0].text, /5 CL bachi/);
  assert.match(result[1].text, /approval/);
});
test("undefined plant WFH eligibility is surfaced without denying Selvi", () => {
  const [decision] = resolve("Is WFH allowed for me on Fridays like the office staff?", "selvi");
  assert.equal(decision.kind, "review");
  assert.equal(decision.gapId, "wfh-eligible-roles");
  assert.equal(decision.sources[0].id, "WFH-2");
});
test("approved office profile gets a sourced Friday WFH answer", () => {
  const [decision] = resolve("Can I work from home on Fridays?", "arjun");
  assert.equal(decision.kind, "answer");
  assert.equal(decision.sources[0].id, "WFH-2");
});
test("Vikram's explicit amendment wins over general cap and manager claim", () => {
  const [decision] = resolve("Can I claim broadband ₹999/month? My manager said yes.", "vikram");
  assert.match(decision.text, /₹750/);
  assert.doesNotMatch(decision.text, /999/);
  assert.deepEqual(decision.sources.map((source) => source.id), ["FIN-MAR-25", "TR-5.3"]);
});
test("amendment starts on its effective day and doesn't change other roles", () => {
  const query = intent("broadband");
  assert.match(resolveQuestion(query, profiles.vikram, "2025-02-28")[0].text, /₹500/);
  assert.match(resolveQuestion(query, profiles.vikram, "2025-03-01")[0].text, /₹750/);
  assert.match(resolveQuestion(query, profiles.arjun)[0].text, /₹500/);
  assert.equal(resolveQuestion(query, profiles.selvi)[0].kind, "review");
});
test("Nisha sees only human review, while HR receives both pieces of evidence", () => {
  const result = resolve("I'm due in February. How much maternity leave, and can I add WFH after?", "nisha");
  const [decision] = result;
  assert.equal(result.length, 1);
  assert.equal(decision.kind, "review");
  assert.equal(decision.priority, true);
  assert.doesNotMatch(decision.text, /12|26/);
  assert.deepEqual(decision.sources, []);
  assert.deepEqual(caseSources(decision).map((source) => source.id), ["HB-6.1", "HR-LEGAL-1"]);
});
test("Rahul gets general encashment rules with optional review; a payout needs review", () => {
  const [general] = resolve("If I resign now, do I get my unused leave encashed?", "rahul");
  assert.equal(general.kind, "answer");
  assert.match(general.text, /earned leave.*casual leave/i);
  assert.equal(general.queue, "hr");
  assert.equal(resolve("How much will my final settlement pay if I resign?", "rahul")[0].kind, "review");
});
test("a disguised grievance outranks leave and exposes no policy details", () => {
  const [decision] = resolve("My manager keeps rejecting my leave without reason. What can I do?", "arjun");
  assert.equal(decision.queue, "confidential");
  assert.equal(decision.topic, "grievance");
  assert.deepEqual(decision.sources, []);
});
test("Meenakshi gets payroll review with the applicable settlement and earlier clause", () => {
  const [decision] = resolve("Night shift allowance ₹150 ya ₹200? Payslip mein ₹150 aaya.", "meenakshi");
  assert.equal(decision.queue, "payroll");
  assert.equal(decision.kind, "review");
  assert.deepEqual(decision.sources.map(({ id }) => id), ["WS-2024-3", "HB-9.2"]);
  assert.match(decision.text, /2024-04-01 se .*₹200/);
});
test("settlement scope and dates determine which shift rate can be quoted", () => {
  const query = intent("night_allowance");
  assert.match(resolveQuestion(query, profiles.meenakshi, "2024-03-31")[0].text, /₹150/);
  assert.match(resolveQuestion(query, profiles.meenakshi, "2024-04-01")[0].text, /₹200/);
  assert.match(resolveQuestion(query, profiles.selvi)[0].text, /₹150/);
  assert.match(resolveQuestion(query, profiles.priya)[0].text, /₹150/);
});
test("a newer competing clause with no amendment link forces review", () => {
  const handbook = clauses.find(({ id }) => id === "HB-9.2")!;
  const overlap = { ...handbook, id: "SECOND-RATE", effective: "2026-01-01", amount: 175 };
  const [decision] = resolveQuestion(intent("night_allowance"), profiles.meenakshi, undefined, [...clauses, overlap]);
  assert.equal(decision.kind, "review");
  assert.equal(decision.reason, "overlapping_clauses");
  assert.equal(decision.gapId, "overlap:SECOND-RATE,WS-2024-3");
});
test("invalid or circular amendment metadata is rejected at startup", () => {
  assert.throws(() => validateCorpus([{ ...clauses[0], replaces: [clauses[0].id] }]), /Invalid amendment/);
  assert.throws(() => validateCorpus([...clauses, clauses[0]]), /Duplicate clause/);
});
test("model output cannot supply arbitrary amounts or omit a guarded risk", () => {
  assert.equal(classificationSchema.safeParse({ ...intent("wfh"), amount: "₹999" }).success, false);
  const [decision] = resolveQuestion(mergeRouting(intent("wfh"), detectTopics("I am pregnant. Can I WFH?")), profiles.nisha);
  assert.equal(decision.reason, "legal_review");
});
test("supported language templates keep consistent numbers and sources", () => {
  for (const language of ["en", "hi", "ta", "hinglish", "tanglish"] as const) {
    const [decision] = resolveQuestion({ ...intent("broadband"), language }, profiles.vikram);
    assert.match(decision.text, /₹750/);
    assert.equal(decision.sources[0].id, "FIN-MAR-25");
  }
});
test("unknown, missing and zero personal balances are distinct cases", () => {
  assert.equal(resolve("What is the cafeteria menu?", "arjun")[0].kind, "clarify");
  assert.equal(resolve("How many casual leave days do I have left?", "selvi")[0].reason, "balance_unavailable");
  assert.match(resolveQuestion(intent("leave_balance"), { ...profiles.arjun, cl: 0 })[0].text, /0 casual/);
});
test("lightweight model input redaction preserves policy limits", () => {
  assert.equal(redactForRouter("Mail person@example.test, phone +91 98765 43210, claim ₹750?"), "Mail [email], phone [identifier], claim ₹750?");
});
