import { z } from "zod";
import { topics } from "../lib/contracts.ts";
import type { Profile } from "../lib/profiles.ts";

const date = z.iso.date();
const clauseSchema = z.object({
  id: z.string().min(1), title: z.string().min(1), section: z.string().min(1),
  version: z.string().min(1), effective: date, expires: date.optional(),
  excerpt: z.string().min(1), topic: z.enum(topics),
  scope: z.object({ role: z.string().optional(), site: z.string().optional(), approvedWfh: z.boolean().optional(), coveredSettlement: z.boolean().optional() }).optional(),
  replaces: z.array(z.string()).optional(), amount: z.number().positive().optional(),
});
export type Clause = z.infer<typeof clauseSchema>;
export const revision = "2026-11-demo.1";
export const demoDate = "2026-11-02";
export const clauses = z.array(clauseSchema).parse([
  { id: "HB-4.2n", title: "Employee Handbook", section: "§4.2, footnote 2", version: "2022.1", effective: "2022-01-01",
    topic: "holiday_leave", excerpt: "Casual leave may be taken alongside a public holiday with prior approval. Published holidays are excluded from the casual leave deduction." },
  { id: "WFH-2", title: "Work From Home Circular", section: "§2", version: "2022.1", effective: "2022-07-01",
    topic: "wfh", excerpt: "Eligible roles may work remotely up to two days per week with manager approval. The circular does not list eligible roles or impose a separate Friday restriction." },
  { id: "TR-5.3", title: "Travel & Reimbursement Policy", section: "§5.3", version: "2023.1", effective: "2023-01-01",
    topic: "broadband", scope: { approvedWfh: true }, amount: 500, excerpt: "Employees in roles with approved WFH may claim actual broadband expenses up to ₹500 a month with a bill." },
  { id: "FIN-MAR-25", title: "Finance Amendment · March", section: "Sales internet reimbursement", version: "2025.1", effective: "2025-03-01",
    topic: "broadband", scope: { role: "Sales", approvedWfh: true }, replaces: ["TR-5.3"], amount: 750, excerpt: "From March 2025, the monthly cap in §5.3 is ₹750 for Sales with approved WFH. All other conditions and employee groups remain unchanged." },
  { id: "HB-6.1", title: "Employee Handbook", section: "§6.1", version: "2022.1", effective: "2022-01-01",
    topic: "maternity", excerpt: "This historical handbook lists 12 weeks of maternity leave. HR has flagged this entry for statutory review." },
  { id: "HR-LEGAL-1", title: "HR Policy Review Register", section: "Maternity guidance", version: "2026.1", effective: "2026-01-01",
    topic: "maternity", excerpt: "Suspend automated maternity eligibility and duration guidance. HR must verify the applicable statutory requirements and confirm any post-leave work arrangement." },
  { id: "HB-8.4", title: "Employee Handbook", section: "§8.4", version: "2022.1", effective: "2022-01-01",
    topic: "resignation", excerpt: "Unused earned leave is eligible for encashment at separation under the applicable rules. Unused casual leave lapses." },
  { id: "HB-9.2", title: "Employee Handbook", section: "§9.2", version: "2022.1", effective: "2022-01-01",
    topic: "night_allowance", amount: 150, excerpt: "The allowance is ₹150 per eligible night shift." },
  { id: "WS-2024-3", title: "2024 Plant Wage Settlement", section: "§3 · Night shift allowance", version: "2024.1", effective: "2024-04-01",
    topic: "night_allowance", scope: { site: "Hosur plant", coveredSettlement: true }, replaces: ["HB-9.2"], amount: 200, excerpt: "For Hosur employees covered by this settlement, the allowance is ₹200 per eligible night shift from 1 April 2024. This updates the rate in handbook §9.2 for that group." },
]);

export function validateCorpus(corpus: Clause[]) {
  const seen = new Set<string>();
  for (const clause of corpus) {
    if (seen.has(clause.id)) throw new Error("Duplicate clause: " + clause.id);
    seen.add(clause.id);
    if (clause.expires && clause.expires <= clause.effective) throw new Error("Invalid clause date range: " + clause.id);
    for (const replaced of clause.replaces ?? []) {
      const predecessor = corpus.find((item) => item.id === replaced);
      if (!predecessor || predecessor.topic !== clause.topic || predecessor.effective >= clause.effective) {
        throw new Error("Invalid amendment: " + clause.id);
      }
    }
  }
}
validateCorpus(clauses);

export function applicableClauses(topic: Clause["topic"], profile: Profile, date: string, corpus = clauses) {
  const candidates = corpus.filter((clause) => clause.topic === topic
    && clause.effective <= date && (!clause.expires || date < clause.expires)
    && Object.entries(clause.scope ?? {}).every(([key, value]) => profile[key as keyof Profile] === value));
  const replaced = new Set(candidates.flatMap((clause) => clause.replaces ?? []));
  return { active: candidates.filter((clause) => !replaced.has(clause.id)), replaced: candidates.filter((clause) => replaced.has(clause.id)) };
}
