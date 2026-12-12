import { fileURLToPath } from "node:url";

const offline = process.env.POLICY_DEMO_ROUTER === "1" && !process.env.VERCEL;
const config = {
  poweredByHeader: false,
  outputFileTracingRoot: fileURLToPath(new URL(".", import.meta.url)),
  ...(offline && { webpack(settings) {
    settings.resolve.alias["eve/client"] = false;
    return settings;
  } }),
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
export default offline ? config : (await import("eve/next")).withEve(config);
