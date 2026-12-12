import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { profileIds, type ProfileId } from "./profiles.ts";

const sessionSchema = z.object({
  id: z.uuid(), expiry: z.number(),
  scope: z.enum(["employee", "hr"]), profile: z.enum(profileIds).optional(),
}).refine((session) => session.scope === "hr" || session.profile !== undefined);
export type Session = z.infer<typeof sessionSchema>;

export function digest(value: string) {
  return createHash("sha256").update(value).digest("hex");
}
export function equalSecret(left: string, right: string) {
  return timingSafeEqual(Buffer.from(digest(left), "hex"), Buffer.from(digest(right), "hex"));
}
function mac(value: string) {
  const secret = process.env.APP_SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Session signing unavailable");
  return createHmac("sha256", secret).update(value).digest("base64url");
}
export function sign(namespace: string, data: object) {
  const body = Buffer.from(JSON.stringify(data)).toString("base64url");
  return body + "." + mac(namespace + ":" + body);
}
export function verify<T>(namespace: string, token: string, schema: z.ZodType<T>): T | undefined {
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined || !equalSecret(signature, mac(namespace + ":" + body))) return undefined;
  try {
    const parsed = schema.safeParse(JSON.parse(Buffer.from(body, "base64url").toString()));
    return parsed.success ? parsed.data : undefined;
  } catch { return undefined; }
}
export function newSession(scope: Session["scope"], profile?: ProfileId): Session {
  return { id: randomUUID(), scope, profile, expiry: Date.now() + 8 * 60 * 60 * 1000 };
}
export function readSession(value: string, scope: Session["scope"]) {
  const session = verify("session", value, sessionSchema);
  return session?.scope === scope && session.expiry > Date.now() ? session : undefined;
}
export function receipt(requestKey: string) {
  return mac("anonymous-receipt:" + requestKey);
}
