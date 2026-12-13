import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const offline = process.env.POLICY_DEMO_ROUTER === "1" && !process.env.VERCEL;
const customAi = Boolean(process.env.AI_API_BASE_URL?.trim() && process.env.AI_MODEL?.trim());

let hasEve = false;
try {
  require.resolve("eve/next");
  hasEve = true;
} catch {
  hasEve = false;
}

const useEve = !offline && !customAi && hasEve;
const config = {
  poweredByHeader: false,
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  ...(!useEve && {
    webpack(settings) {
      settings.resolve.alias["eve/client"] = false;
      return settings;
    },
  }),
  experimental: { cpus: 2 },
  async headers() {
    return [{
      source: "/:path*",
      headers: [
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
      ],
    }];
  },
};

export default useEve ? (await import("eve/next")).withEve(config) : config;
