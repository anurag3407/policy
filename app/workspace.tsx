"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import type { CaseRecord, Decision, Language } from "../lib/contracts.ts";
import { profiles, profileIds, type ProfileId } from "../lib/profiles.ts";
import { api, Icon, labels, Sources, Status } from "./ui";
import { HrDesk } from "./hr";

type View = "chat" | "cases" | "private" | "hr";
type Turn = { question: string; decisions?: Decision[]; error?: string; language?: Language };
const languageTag = { en: "en", hi: "hi", ta: "ta", hinglish: "hi-Latn", tanglish: "ta-Latn" };
const prompts = [
  { icon: "calendar", title: "Leave & holidays", text: "Kitne CL bache hain mere? Aur kya Diwali ke saath 2 din jod sakta hoon?" },
  { icon: "building", title: "Work from home", text: "Is WFH allowed for me on Fridays like the office staff?" },
  { icon: "wifi", title: "Reimbursements", text: "Can I claim broadband ₹999/month? My manager said yes." },
  { icon: "wallet", title: "Shift allowance", text: "Night shift allowance ₹150 ya ₹200? Payslip mein ₹150 aaya." },
] as const;

export function Desk() {
  const [view, setView] = useState<View>("chat");
  const [identity, setIdentity] = useState<ProfileId | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [pick, setPick] = useState<ProfileId>("arjun");
  const [code, setCode] = useState("");
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>([]);
  const [busy, setBusy] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [error, setError] = useState("");
  const [review, setReview] = useState<{ decision: Decision; question: string }>();
  const [sent, setSent] = useState<Record<string, string>>({});
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [caseError, setCaseError] = useState("");
  const [caseLoading, setCaseLoading] = useState(false);

  useEffect(() => {
    api<{ profile: ProfileId }>("employee/session")
      .then((data) => {
        setIdentity(data.profile);
        setPick(data.profile);
      })
      .catch(() => {})
      .finally(() => setSessionReady(true));
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault();
    setLoginBusy(true); setError("");
    try {
      const data = await api<{ profile: ProfileId }>("employee/login", { profile: pick, code });
      setIdentity(data.profile); setCode("");
    } catch (reason) { setError(String((reason as Error).message)); }
    finally { setLoginBusy(false); }
  }
  async function switchProfile() {
    try {
      await api("employee/logout", {});
      setIdentity(null); setTurns([]); setSent({}); setCases([]); setView("chat"); setError("");
    } catch (reason) { setError((reason as Error).message); }
  }
  async function ask(event: FormEvent) {
    event.preventDefault();
    const question = input.trim();
    if (!identity || !question || busy) return;
    setBusy(true); setInput(""); setError("");
    setTurns((current) => [...current, { question }]);
    try {
      const { decisions, language } = await api<{ decisions: Decision[]; language: Language }>("ask", { text: question });
      setTurns((current) => [...current.slice(0, -1), { question, decisions, language }]);
    } catch (reason) {
      setTurns((current) => [...current.slice(0, -1), { question, error: (reason as Error).message }]);
    } finally { setBusy(false); }
  }
  async function loadCases() {
    setCaseError(""); setCaseLoading(true);
    try { setCases((await api<{ cases: CaseRecord[] }>("cases")).cases); }
    catch (reason) { setCaseError((reason as Error).message); }
    finally { setCaseLoading(false); }
  }
  function navigate(next: View) {
    setView(next); setError("");
    if (next === "cases" && identity) void loadCases();
  }
  const profile = identity ? profiles[identity] : null;

  return <div className="shell">
    <aside className="rail">
      <div className="brand"><span className="mark"><Icon name="book" size={23} /></span><div>Policy Desk<small>PEOPLE OPERATIONS</small></div></div>
      <div className="nav-group"><p>WORKSPACE</p>
        {identity ? <>
          <button aria-current={view === "chat" ? "page" : undefined} onClick={() => navigate("chat")}><Icon name="chat" />Ask Policy Desk</button>
          <button aria-current={view === "cases" ? "page" : undefined} onClick={() => navigate("cases")}><Icon name="inbox" />My requests</button>
          <button aria-current={view === "private" ? "page" : undefined} onClick={() => navigate("private")}><Icon name="shield" />Contact HR privately</button>
        </> : (
          <button aria-current={view !== "hr" ? "page" : undefined} onClick={() => navigate("chat")}><Icon name="lock" />Employee sign-in</button>
        )}
      </div>
      <div className="nav-group hr-nav"><p>HR OPERATIONS</p><button aria-current={view === "hr" ? "page" : undefined} onClick={() => navigate("hr")}><Icon name="users" />HR workspace</button></div>
      <div className="rail-foot"><span className="avatar">{profile?.name.slice(0, 2).toUpperCase() ?? "PD"}</span><div><strong>{profile?.name ?? "Sign in required"}</strong><small>{profile?.site ?? "Protected workspace"}</small></div>{profile && <button className="quiet" onClick={switchProfile} disabled={busy} aria-label="Switch profile" title="Switch profile"><Icon name="refresh" size={16} /></button>}</div>
    </aside>
    <div className="right">
      <header className="top"><span>People Operations <b>/</b> {view === "hr" ? "HR workspace" : identity ? "Employee support" : "Sign in"}</span><span className="demo"><i />{identity ? "Authenticated session" : "Sign in required"}</span></header>
      {view === "hr" ? <HrDesk /> : !sessionReady ? <main className="main"><div className="panel hr-login">Checking session…</div></main> : !identity ? <main className="main">
        <div className="hero"><span className="hero-icon"><Icon name="lock" size={25} /></span><h1>Sign in to Policy Desk</h1><p>Enter your employee access code to ask policy questions or check your requests.</p></div>
        <section className="panel hr-login">
          <div className="panel-title"><Icon name="users" />Employee sign-in</div>
          <form onSubmit={login} className="stack">
            <label>Employee<select value={pick} onChange={(e) => setPick(e.target.value as ProfileId)}>{profileIds.map((id) => <option value={id} key={id}>{profiles[id].name} · {profiles[id].site}</option>)}</select></label>
            <label>Access code<input type="password" autoComplete="current-password" value={code} onChange={(e) => setCode(e.target.value)} required /></label>
            <button className="primary" disabled={loginBusy}>{loginBusy ? "Signing in…" : "Open employee session"}</button>
          </form>
          {error && <p className="error" role="alert">{error}</p>}
        </section>
      </main> : <main className="main">
        {view === "chat" && <>
          <div className="hero"><span className="hero-icon"><Icon name="chat" size={25} /></span><h1>Ask Policy Desk</h1><p>Get a clear answer with its source, or take the question to HR.</p></div>
          <div className="chat-grid">
            <section className="chat-main" aria-label="Employee chat">
              {turns.length === 0 && <div className="prompt-grid">{prompts.map((prompt) => <button key={prompt.title} className="prompt" onClick={() => setInput(prompt.text)}><span className="prompt-icon"><Icon name={prompt.icon} /></span><span><strong>{prompt.title}</strong><small>{prompt.text}</small></span><Icon name="arrow" size={16} /></button>)}</div>}
              <div className="transcript" aria-live="polite">{turns.map((turn, index) => <div className="turn" key={index}><p className="question">{turn.question}</p>
                {turn.error && <div className="answer"><p>{turn.error}</p><button className="text-button" onClick={() => setInput(turn.question)}>Retry question</button></div>}
                {turn.decisions?.map((d) => <article className="answer" key={d.topic}>
                  <div className="answer-label"><Icon name={d.kind === "review" ? "shield" : "check"} size={15} />{d.kind === "review" ? "Human review" : d.kind === "answer" ? "Policy answer" : "A little more detail"}<span>·</span>{labels[d.topic]}</div>
                  <p lang={turn.language ? languageTag[turn.language] : "en"}>{d.text}</p><Sources sources={d.sources} amendment={d.amendment} />
                  {d.queue === "confidential" && <button className="secondary" onClick={() => navigate("private")}><Icon name="lock" size={15} />Open confidential form</button>}
                  {d.caseToken && (sent[d.caseToken] ? <button className="text-button" onClick={() => navigate("cases")}>View submitted request <Icon name="arrow" size={14} /></button> : <button className="secondary" onClick={() => setReview({ decision: d, question: turn.question })}><Icon name="inbox" size={15} />{d.queue === "payroll" ? "Request payroll review" : "Request HR review"}</button>)}
                </article>)}
              </div>)}{busy && <div className="answer loading">Checking the policy…</div>}</div>
              <form className="composer" onSubmit={ask}><label className="sr" htmlFor="question">Your policy question</label><textarea id="question" rows={2} maxLength={1000} placeholder="Ask about leave, WFH, reimbursements…" value={input} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} /><div><span>English · தமிழ் · हिन्दी</span><button className="primary send" type="submit" disabled={!identity || busy || input.trim().length < 3} aria-label="Send question"><Icon name="up" size={19} /></button></div></form>
            </section>
            <aside className="side">
              <section className="panel"><div className="panel-title"><Icon name="users" />Signed-in profile</div>
                {profile && <><div className="profile"><span className="avatar">{profile.name.slice(0, 2).toUpperCase()}</span><div><strong>{profile.name}</strong><small>{profile.role} · {profile.site}</small></div></div><button className="text-button" onClick={switchProfile} disabled={busy}>Switch profile <Icon name="arrow" size={14} /></button></>}
              </section>
              <section className="panel privacy"><Icon name="shield" size={23} /><h2>Need to talk to HR?</h2><p>Share a concern privately. Anonymous follow-up is available.</p><button className="text-button" onClick={() => navigate("private")}>Contact HR privately <Icon name="arrow" size={14} /></button></section>
            </aside>
          </div>
        </>}
        {view === "cases" && <><div className="section-head"><div><h1>My requests</h1><p>Follow up on reviews you submitted in this employee session.</p></div><button className="secondary" onClick={() => void loadCases()}><Icon name="refresh" />Refresh</button></div>{caseError && <p className="error">{caseError}</p>}
          {caseLoading ? <div className="panel empty">Loading requests…</div> : !cases.length ? <div className="panel empty"><Icon name="inbox" size={27} /><h2>No requests yet</h2><p>Request a review from a policy answer or contact HR privately.</p></div> : <div className="case-stack">{cases.map((item) => <article className="panel case" key={item.id}><div><strong>{labels[item.topic]}</strong><small>#{item.id.slice(0, 8)}</small></div><Status status={item.status} /><p>{item.details}</p>{item.reply && <div className="reply"><strong>Reply from HR</strong><p>{item.reply}</p></div>}</article>)}</div>}
        </>}
        {view === "private" && <PrivateForm signedIn={!!identity} back={() => navigate("chat")} />}
      </main>}
    </div>
    {review && <ReviewForm decision={review.decision} question={review.question} close={() => setReview(undefined)} complete={(id) => { setSent((curr) => ({ ...curr, [review.decision.caseToken!]: id })); setReview(undefined); navigate("cases"); }} />}
  </div>;
}

function ReviewForm({ decision, question, close, complete }: { decision: Decision; question: string; close: () => void; complete: (id: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  const [details, setDetails] = useState(question);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try { complete((await api<{ id: string }>("cases", { token: decision.caseToken, details })).id); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <div className="scrim"><dialog ref={dialog} className="modal" aria-labelledby="review-title" onCancel={(event) => { event.preventDefault(); if (!busy) close(); }}><h2 id="review-title">Send to {decision.queue === "payroll" ? "payroll review" : "HR"}</h2><p>Review what HR will receive with your employee profile and applicable policy excerpts.</p><form className="stack" onSubmit={submit}><label>Details to share<textarea autoFocus rows={5} value={details} minLength={6} maxLength={1600} onChange={(e) => setDetails(e.target.value)} required /></label>{error && <p className="error" role="alert">{error}</p>}<div className="actions"><button className="secondary" type="button" onClick={close} disabled={busy}>Cancel</button><button className="primary" disabled={busy}>{busy ? "Submitting…" : "Submit review"}</button></div></form></dialog></div>;
}

function PrivateForm({ signedIn, back }: { signedIn: boolean; back: () => void }) {
  const [details, setDetails] = useState("");
  const [anonymous, setAnonymous] = useState(true);
  const [requestId, setRequestId] = useState("");
  const [submitted, setSubmitted] = useState<{ id: string; receipt: string | null }>();
  const [lookup, setLookup] = useState("");
  const [found, setFound] = useState<CaseRecord>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true);
    const id = requestId || crypto.randomUUID();
    setRequestId(id);
    try {
      const result = await api<{ id: string; receipt: string | null }>("private", { requestId: id, details, anonymous });
      setSubmitted(result); setDetails("");
      if (result.receipt) setLookup(result.receipt);
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  async function track(event: FormEvent) {
    event.preventDefault(); setError(""); setBusy(true); setFound(undefined);
    try { setFound((await api<{ case: CaseRecord }>("private/status", { receipt: lookup })).case); }
    catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  }
  return <><div className="section-head"><div><h1>Contact HR privately</h1><p>Your form goes directly to HR.</p></div></div>
    <div className="chat-grid"><section className="panel"><h2>Share a concern</h2>
      {submitted ? <div className="stack"><p>Sent to confidential HR · #{submitted.id.slice(0, 8)}</p>{submitted.receipt && <label>Save this receipt to read the reply<input readOnly value={submitted.receipt} onFocus={(event) => event.target.select()} /></label>}<button className="secondary" onClick={() => { setSubmitted(undefined); setRequestId(""); }}>Send another concern</button></div> :
        !signedIn ? <button className="secondary" onClick={back}>Open an employee session</button> :
        <form className="stack" onSubmit={submit}><label>What would you like HR to know?<textarea rows={6} placeholder="Share only the details you are comfortable sending." value={details} minLength={6} maxLength={1600} onChange={(e) => setDetails(e.target.value)} required /></label>
          <label className="checkbox"><input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />Submit anonymously</label><small>Leave out names and identifying details if you want to stay anonymous.</small><button className="primary" disabled={busy}>Send to confidential HR</button></form>}
    </section><section className="panel"><h2>Check an anonymous request</h2><form className="stack" onSubmit={track}><label>Private receipt<input value={lookup} onChange={(e) => setLookup(e.target.value)} required autoComplete="off" /></label><button className="secondary" disabled={busy}>Check status</button></form>{found && <div className="reply"><Status status={found.status} />{found.reply && <p>{found.reply}</p>}</div>}</section></div>{error && <p className="error" role="alert">{error}</p>}</>;
}
