import { createHash, timingSafeEqual } from "node:crypto";
import { eveChannel } from "eve/channels/eve";
import { localDev, type AuthFn } from "eve/channels/auth";

const appService: AuthFn<Request> = (request) => {
  const secret = process.env.EVE_SERVICE_TOKEN;
  const authorization = request.headers.get("authorization");
  if (!secret || secret.length < 32 || !authorization) return null;
  const digest = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(digest(authorization), digest("Bearer " + secret))) return null;
  return { authenticator: "policy-desk", principalId: "policy-desk-server", principalType: "service", attributes: {} };
};

export default eveChannel({ auth: process.env.VERCEL ? [appService] : [appService, localDev()] });
