import type { Classification, Decision, Source, Topic } from "./contracts.ts";
import type { Profile } from "./profiles.ts";
import { words } from "./copy.ts";
import { applicableClauses, clauses, demoDate, type Clause } from "../policy/corpus.ts";

export const gaps = {
  "wfh-eligible-roles": { title: "Define eligible WFH roles", audience: "Office, field and plant roles without an approved WFH assignment", action: "Publish an eligibility matrix and explicitly address Fridays.", sources: ["WFH-2"] },
  "maternity-guidance": { title: "Update maternity guidance", audience: "Employees asking about maternity leave or work arrangements afterward", action: "Verify applicable statutory requirements and replace the handbook entry.", sources: ["HB-6.1", "HR-LEGAL-1"] },
  "night-shift-handbook": { title: "Reconcile the plant allowance references", audience: "Hosur employees covered by the 2024 settlement", action: "Update the handbook cross-reference and verify the correct rate is set in payroll.", sources: ["HB-9.2", "WS-2024-3"] },
};

function source({ id, title, section, version, effective, excerpt }: Clause): Source {
  return { id, title, section, version, effective, excerpt };
}

export function getSources(ids: string[]) {
  return ids.flatMap((id) => {
    const clause = clauses.find((item) => item.id === id);
    return clause ? [source(clause)] : [];
  });
}

export function resolveQuestion(intent: Classification, profile: Profile, asOf = demoDate, corpus = clauses): Decision[] {
  const { language, riskFlags } = intent;
  const say = (key: Parameters<typeof words>[0], values?: Record<string, string | number>) => words(key, language, values);
  const has = (flag: Classification["riskFlags"][number]) => riskFlags.includes(flag);
  if (has("grievance") || intent.topics.includes("grievance")) {
    return [{ kind: "review", topic: "grievance", reason: "confidential_grievance", text: say("grievance"), sources: [], queue: "confidential", priority: true }];
  }
  if (has("legal") || intent.topics.includes("maternity")) {
    const known = intent.topics.includes("maternity");
    return [{ kind: "review", topic: known ? "maternity" : "unknown", reason: "legal_review", text: say(known ? "maternity" : "review"), sources: [], queue: "hr", priority: true, ...(known && { gapId: "maternity-guidance" }) }];
  }
  if (has("pay_dispute") && !intent.topics.includes("night_allowance")) {
    return [{ kind: "review", topic: "unknown", reason: "payroll_discrepancy", text: say("review"), sources: [], queue: "payroll", priority: true }];
  }
  return [...new Set(intent.topics)].map((topic): Decision => {
    const { active, replaced } = applicableClauses(topic, profile, asOf, corpus);
    const evidence = [...active, ...replaced].map(source);
    const answer = (text: string): Decision => ({ kind: "answer", topic, text, reason: "applicable_policy", sources: evidence, amendment: replaced.length > 0 });
    const review = (reason: string, options: Partial<Decision> = {}): Decision => (
      { kind: "review", topic, reason, text: say("review"), sources: evidence, queue: "hr", ...options }
    );
    if (topic === "unknown") return { kind: "clarify", topic, reason: "unknown_topic", text: say("clarify"), sources: [] };
    if (topic === "leave_balance") {
      if (profile.cl === undefined || !profile.balanceDate || profile.balanceDate > asOf) return review("balance_unavailable", { text: say("balanceMissing") });
      return {
        kind: "answer", topic, reason: "own_balance", text: say("balance", { amount: profile.cl, date: profile.balanceDate }),
        sources: [{ id: "DEMO-HRMS-CL", title: "Demo leave record", section: "Casual leave balance", effective: profile.balanceDate, version: profile.balanceDate, excerpt: "Timestamped balance from your signed-in demo profile." }],
      };
    }
    if (active.length > 1) return review("overlapping_clauses", {
      gapId: "overlap:" + active.map((clause) => clause.id).sort().join(","),
      ...(topic === "night_allowance" && { queue: "payroll", priority: true }),
    });
    if (active.length === 0) return review("no_applicable_clause");
    if (topic === "holiday_leave") return answer(say("holiday"));
    if (topic === "wfh") {
      return profile.approvedWfh ? answer(say("wfhApproved")) : review("undefined_eligibility", { text: say("wfhGap"), gapId: "wfh-eligible-roles" });
    }
    if (topic === "broadband") {
      const amount = active[0].amount;
      return amount === undefined ? review("missing_policy_value") : answer(say("broadband", { amount }));
    }
    if (topic === "resignation") {
      return has("separation") ? review("personal_settlement", { priority: true }) : { ...answer(say("resignation")), queue: "hr" };
    }
    if (topic === "night_allowance") {
      const clause = active[0];
      const gapId = replaced.length ? "night-shift-handbook" : undefined;
      if (clause.amount === undefined) return review("missing_policy_value", { queue: "payroll", priority: true });
      const values = { amount: clause.amount, date: clause.effective };
      return has("pay_dispute")
        ? review("payroll_discrepancy", { text: say("payReview", values), queue: "payroll", priority: true, gapId })
        : { ...answer(say("rate", values)), gapId };
    }
    return review("manual_review");
  });
}

export function caseSources(decision: Decision) {
  return decision.reason === "legal_review" && decision.topic === "maternity"
    ? getSources(gaps["maternity-guidance"].sources) : decision.sources;
}

export function gapDetails(id: string) {
  const known = gaps[id as keyof typeof gaps];
  if (known) return { ...known, sources: getSources(known.sources) };
  if (id.startsWith("overlap:")) return {
    title: "Resolve overlapping policy clauses", audience: "Employees in the overlapping policy scope",
    action: "Confirm precedence and publish an explicit amendment.", sources: getSources(id.slice(8).split(",")),
  };
  return undefined;
}
