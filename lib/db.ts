import pg from "pg";
import type { CaseRecord, Decision, Queue, Source } from "./contracts.ts";
import { pgConnectionConfig, resolveDatabaseUrl } from "./db-config.mjs";
import { gapDetails } from "./resolver.ts";
import { revision } from "../policy/corpus.ts";

const globalDb = globalThis as typeof globalThis & { policyPool?: pg.Pool };
export function db() {
  const url = resolveDatabaseUrl();
  if (!url) throw new Error("Database connection unavailable");
  return globalDb.policyPool ??= new pg.Pool({
    ...pgConnectionConfig(url), max: 4, connectionTimeoutMillis: 5000, idleTimeoutMillis: 15000,
  });
}

async function transaction<T>(run: (conn: pg.PoolClient) => Promise<T>) {
  const conn = await db().connect();
  try {
    await conn.query("BEGIN");
    const result = await run(conn);
    await conn.query("COMMIT");
    return result;
  } catch (error) {
    await conn.query("ROLLBACK");
    throw error;
  } finally { conn.release(); }
}

type Queryable = pg.Pool | pg.PoolClient;
async function audit(conn: Queryable, kind: string, data: object) {
  await conn.query("INSERT INTO audit_event (kind, data) VALUES ($1, $2)", [kind, JSON.stringify(data)]);
}
export async function recordDecisions(decisions: Decision[], mode: string, durationMs: number) {
  await transaction(async (conn) => {
    const ids = [...new Set(decisions.flatMap((decision) => decision.gapId ? [decision.gapId] : []))].sort();
    for (const id of ids) {
      await conn.query(`INSERT INTO policy_gap (id, occurrences) VALUES ($1, 1)
        ON CONFLICT (id) DO UPDATE SET occurrences = policy_gap.occurrences + 1, last_seen = now()`, [id]);
    }
    await audit(conn, "question", { revision, mode, durationMs, decisions: decisions.map(
      ({ topic, kind, reason, sources }) => ({ topic, kind, reason, clauses: sources.map(({ id }) => id) }),
    ) });
  });
}

type NewCase = {
  id: string; requestKey: string; owner: string | null; receiptHash: string | null;
  identity: string | null; topic: string; queue: Queue; reason: string; priority: boolean;
  details: string; sources: Source[];
};
export async function openCase(input: NewCase) {
  return transaction(async (conn) => {
    const inserted = await conn.query<{ id: string }>(`INSERT INTO hr_case
      (id, request_key, owner, receipt_hash, identity, topic, queue, reason, priority, details, sources, policy_revision)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      ON CONFLICT (request_key) DO NOTHING RETURNING id`,
    [input.id, input.requestKey, input.owner, input.receiptHash, input.identity, input.topic, input.queue,
      input.reason, input.priority, input.details, JSON.stringify(input.sources), revision]);
    if (inserted.rows[0]) {
      await audit(conn, "case_opened", { caseId: input.id, queue: input.queue, reason: input.reason, revision });
      return input.id;
    }
    const existing = await conn.query<{ id: string }>("SELECT id FROM hr_case WHERE request_key = $1", [input.requestKey]);
    return existing.rows[0].id;
  });
}

const caseColumns = `id, topic, queue, reason, priority, identity, details, sources, reply,
  CASE WHEN resolved_at IS NULL THEN 'open' ELSE 'resolved' END AS status, created_at AS "createdAt"`;

export async function employeeCases(owner: string) {
  return (await db().query<CaseRecord>(`SELECT ${caseColumns} FROM hr_case WHERE owner = $1 ORDER BY created_at DESC LIMIT 40`, [owner])).rows;
}
export async function caseByReceipt(receiptHash: string) {
  return (await db().query<Pick<CaseRecord, "id" | "topic" | "queue" | "status" | "reply" | "createdAt">>(`
    SELECT id, topic, queue, reply, created_at AS "createdAt",
    CASE WHEN resolved_at IS NULL THEN 'open' ELSE 'resolved' END AS status
    FROM hr_case WHERE receipt_hash = $1`, [receiptHash])).rows[0];
}
export async function hrDashboard() {
  const [cases, gaps, totals] = await Promise.all([
    db().query<CaseRecord>(`SELECT ${caseColumns} FROM hr_case
      ORDER BY (resolved_at IS NULL) DESC, priority DESC, created_at DESC LIMIT 100`),
    db().query<{ id: string; occurrences: number }>("SELECT id, occurrences FROM policy_gap ORDER BY occurrences DESC, id ASC LIMIT 100"),
    db().query<{ decisions: number; answers: number; review: number }>(`SELECT
      count(*)::int AS decisions,
      count(*) FILTER (WHERE decision->>'kind' = 'answer')::int AS answers,
      count(*) FILTER (WHERE decision->>'kind' = 'review')::int AS review
      FROM audit_event, jsonb_array_elements(data->'decisions') AS decision WHERE kind = 'question'`),
  ]);
  return {
    cases: cases.rows, metrics: totals.rows[0],
    gaps: gaps.rows.flatMap((gap) => {
      const details = gapDetails(gap.id);
      return details ? [{ ...gap, ...details }] : [];
    }),
  };
}

export async function publishReply(id: string, reply: string) {
  return transaction(async (conn) => {
    const update = await conn.query("UPDATE hr_case SET reply = $2, resolved_at = now() WHERE id = $1 AND resolved_at IS NULL RETURNING id", [id, reply]);
    if (update.rowCount) await audit(conn, "reply_published", { caseId: id });
    return Boolean(update.rowCount);
  });
}

export async function checkRate(key: string, limit: number, minutes: number) {
  const result = await db().query<{ hits: number }>(`
    INSERT INTO rate_window (id, hits, expires_at) VALUES ($1, 1, now() + ($2 * interval '1 minute'))
    ON CONFLICT (id) DO UPDATE SET
      hits = CASE WHEN rate_window.expires_at <= now() THEN 1 ELSE LEAST(rate_window.hits + 1, $3 + 1) END,
      expires_at = CASE WHEN rate_window.expires_at <= now() THEN EXCLUDED.expires_at ELSE rate_window.expires_at END
    RETURNING hits`, [key, minutes, limit]);
  return result.rows[0].hits <= limit;
}
