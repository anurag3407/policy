"use client";

import { type FormEvent, useEffect, useState } from "react";
import type { CaseRecord, Source } from "../lib/contracts.ts";
import { api, Icon, labels, queueLabels, Sources, Status } from "./ui";

type Dashboard = {
  cases: CaseRecord[];
  metrics: { decisions: number; answers: number; review: number };
  gaps: { id: string; title: string; audience: string; action: string; occurrences: number; sources: Source[] }[];
};

export function HrDesk() {
  const [data, setData] = useState<Dashboard>();
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"inbox" | "gaps">("inbox");
  const [selected, setSelected] = useState("");
  const [reply, setReply] = useState("");
  const [ready, setReady] = useState(false);

  async function refresh() {
    setData(await api<Dashboard>("hr/dashboard"));
  }
  useEffect(() => { refresh().catch(() => {}).finally(() => setReady(true)); }, []);
  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api("hr/login", { code }); setCode(""); await refresh(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  async function logout() {
    try { await api("hr/logout", {}); setData(undefined); setSelected(""); setReply(""); setError(""); }
    catch (reason) { setError((reason as Error).message); }
  }
  async function publish(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { await api("hr/reply", { caseId: item?.id, reply }); setReply(""); await refresh(); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  const item = data?.cases.find((entry) => entry.id === selected) ?? data?.cases[0];

  return <main className="main">
    <div className="section-head"><div><h1>HR workspace</h1><p>Review employee requests and see where guidance needs attention.</p></div>{data && <div className="actions"><button className="secondary" onClick={() => { setError(""); refresh().catch((reason: Error) => setError(reason.message)); }}><Icon name="refresh" />Refresh</button><button className="secondary" onClick={() => void logout()}>Sign out of HR</button></div>}</div>
    {error && <p className="error" role="alert">{error}</p>}
    {!ready ? <div className="panel">Loading HR workspace…</div> : !data ? <section className="panel hr-login"><div className="panel-title"><Icon name="lock" />HR sign-in</div><form className="stack" onSubmit={login}><label>HR access code<input value={code} onChange={(e) => setCode(e.target.value)} type="password" autoComplete="current-password" required /></label><button className="primary" disabled={busy}>Open HR workspace</button></form></section> : <>
      <div className="metrics">
        <section className="panel"><Icon name="check" /><strong>{data.metrics.answers}</strong><span>Policy answers</span></section>
        <section className="panel"><Icon name="inbox" /><strong>{data.metrics.review}</strong><span>Review recommendations</span></section>
        <section className="panel"><Icon name="alert" /><strong>{data.gaps.length}</strong><span>Policy gaps observed</span></section>
      </div>
      <div className="tabs"><button className={tab === "inbox" ? "active" : ""} onClick={() => setTab("inbox")}>Review inbox</button><button className={tab === "gaps" ? "active" : ""} onClick={() => setTab("gaps")}>Policy Gap Board</button></div>
      {tab === "inbox" ? !item ? <div className="panel empty"><Icon name="inbox" size={26} /><h2>Inbox is clear</h2><p>New employee review requests appear here.</p></div> : <div className="inbox-grid">
        <div className="panel inbox-list">{data.cases.map((entry) => <button key={entry.id} className={item.id === entry.id ? "selected" : ""} onClick={() => { setSelected(entry.id); setReply(""); setError(""); }}><strong>{labels[entry.topic]}</strong><small>{entry.identity ?? "Anonymous"} · {queueLabels[entry.queue]}</small><Status status={entry.status} /></button>)}</div>
        <article className="panel detail"><div className="detail-head"><div><span className="answer-label">#{item.id.slice(0, 8)} · {queueLabels[item.queue]}</span><h2>{labels[item.topic]}</h2></div><Status status={item.status} /></div>
          <div className="case-meta"><strong>{item.identity ?? "Anonymous"}</strong>{item.priority && <span className="priority">Priority review</span>}</div>
          <div className="employee-note"><span>Employee message</span><p>{item.details}</p></div><Sources sources={item.sources} />
          {item.reply ? <div className="reply"><strong>Published reply</strong><p>{item.reply}</p></div> : <form className="stack" onSubmit={publish}><label>Reply to employee<textarea rows={5} value={reply} onChange={(e) => setReply(e.target.value)} minLength={6} maxLength={1600} placeholder="Confirm what applies and explain the next step." required /></label><button className="primary" disabled={busy} type="submit">{busy ? "Publishing…" : "Publish HR reply"}</button></form>}
        </article>
      </div> : !data.gaps.length ? <div className="panel empty"><Icon name="book" size={26} /><h2>No policy gaps observed</h2><p>Ask the WFH, maternity, or payroll examples to see how they surface here.</p></div> : <div className="case-stack">{data.gaps.map((gap) => <article className="panel gap" key={gap.id}><div className="detail-head"><h2>{gap.title}</h2><span className="demo">{gap.occurrences} observed</span></div><p>{gap.audience}</p><p><strong>Proposed follow-up</strong> {gap.action}</p><Sources sources={gap.sources} /></article>)}</div>}
    </>}
  </main>;
}
