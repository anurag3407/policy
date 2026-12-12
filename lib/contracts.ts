import { z } from "zod";

export const languages = ["en", "hi", "ta", "hinglish", "tanglish"] as const;
export type Language = typeof languages[number];
export const topics = [
  "leave_balance", "holiday_leave", "wfh", "broadband", "maternity",
  "resignation", "night_allowance", "grievance", "unknown",
] as const;
export type Topic = typeof topics[number];
export const classificationSchema = z.object({
  language: z.enum(languages),
  topics: z.array(z.enum(topics)).min(1).max(topics.length),
  riskFlags: z.array(z.enum(["legal", "pay_dispute", "grievance", "separation"])).max(4),
}).strict();
export type Classification = z.infer<typeof classificationSchema>;

export type Source = { id: string; title: string; section: string; version: string; effective: string; excerpt: string };
export type Queue = "hr" | "payroll" | "confidential";
export type Decision = {
  topic: Topic;
  kind: "answer" | "clarify" | "review";
  reason: string;
  text: string;
  sources: Source[];
  queue?: Queue;
  priority?: boolean;
  gapId?: string;
  caseToken?: string;
  amendment?: boolean;
};
export type CaseRecord = {
  id: string;
  topic: string;
  queue: Queue;
  reason: string;
  status: "open" | "resolved";
  priority: boolean;
  identity: string | null;
  details: string;
  sources: Source[];
  reply: string | null;
  createdAt: string;
};
