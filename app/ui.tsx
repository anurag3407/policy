"use client";

import type { CaseRecord, Source } from "../lib/contracts.ts";

const paths = {
  chat: "M21 11.5a8.5 8.5 0 0 1-8.5 8.5H5l1.4-3.5a8.5 8.5 0 1 1 14.6-5Z",
  shield: "M12 22s7-3 7-10V5l-7-3-7 3v7c0 7 7 10 7 10ZM9 12l2 2 4-4",
  inbox: "M4 4h16l2 12v4H2v-4L4 4ZM2 15h6l2 2h4l2-2h6",
  book: "M12 7v14M3 4c4-1 7 0 9 3 2-3 5-4 9-3v14c-4-1-7 0-9 3-2-3-5-4-9-3Z",
  arrow: "M4 12h15m-6-6 6 6-6 6",
  up: "M12 19V5m-6 6 6-6 6 6",
  lock: "M6 10h12v11H6zM8 10V7a4 4 0 0 1 8 0v3",
  refresh: "M20 7v5h-5M4 17v-5h5m-4-5a8 8 0 0 1 13-2l2 4m-16 6 2 4a8 8 0 0 0 13-2",
  check: "m5 12 4 4L19 6",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  wifi: "M3 9a15 15 0 0 1 18 0M6 12a10 10 0 0 1 12 0m-9 3a5 5 0 0 1 6 0m-3 4h.01",
  wallet: "M3 6h16a2 2 0 0 1 2 2v11H3V6Zm0 0 14-3v3m4 6h-6v4h6",
  building: "M4 21V8l8-5v18m0-13h8v13M2 21h20M8 10v1m0 4v1m8-4v1m0 3v1",
  alert: "M12 3 2 21h20L12 3Zm0 6v5m0 3h.01",
  chevron: "m9 18 6-6-6-6",
  users: "M16 21H4v-3c0-3 3-4 6-4s6 1 6 4v3Zm4 0v-3c0-2-1-3-3-4M14 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm3-3a4 4 0 0 1 0 7",
} as const;
export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export const labels: Record<string, string> = {
  leave_balance: "Casual leave balance", holiday_leave: "Leave around holidays", wfh: "Work from home",
  broadband: "Broadband reimbursement", maternity: "Maternity guidance", resignation: "Leave on resignation",
  night_allowance: "Night shift allowance", grievance: "Confidential concern", unknown: "Policy support",
};
export const queueLabels = { hr: "HR", payroll: "Payroll review", confidential: "Confidential HR" };

export function Sources({ sources, amendment = false }: { sources: Source[]; amendment?: boolean }) {
  if (!sources.length) return null;
  return <div className="sources">{sources.map((source, index) => <details key={source.id}>
    <summary><Icon name="book" size={15} /><span>{source.title} <small>{source.section}</small></span>{amendment && <em>{index === 0 ? "APPLIES" : "EARLIER CLAUSE"}</em>}<Icon name="chevron" size={14} /></summary>
    <div className="excerpt"><p>{source.excerpt}</p><small>Version {source.version} · Effective {source.effective} · {source.id}</small></div>
  </details>)}</div>;
}

export async function api<T>(path: string, body?: object): Promise<T> {
  const response = await fetch("/api/" + path, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : { cache: "no-store" });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Please try again.");
  return data as T;
}

export function Status({ status }: { status: CaseRecord["status"] }) {
  return <span className={"status " + status}><i />{status === "open" ? "Awaiting review" : "Reply published"}</span>;
}
