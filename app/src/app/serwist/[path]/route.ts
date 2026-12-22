import { createSerwistRoute } from "@serwist/turbopack";
import { spawnSync } from "node:child_process";

// A new revision on every deploy, so the offline page is refreshed with the app.
const revision =
  process.env.VERCEL_GIT_COMMIT_SHA ??
  (spawnSync("git", ["rev-parse", "HEAD"], { encoding: "utf-8" }).stdout?.trim() || crypto.randomUUID());

// Only these two exports: `dynamic`, `dynamicParams` and `revalidate` are not allowed with
// Cache Components, and the route is static through generateStaticParams anyway.
export const { generateStaticParams, GET } = createSerwistRoute({
  swSrc: "src/sw.ts",
  useNativeEsbuild: true,
  additionalPrecacheEntries: [
    { url: "/~offline", revision },
    { url: "/scan", revision },
    { url: "/counts", revision },
    { url: "/stock", revision },
    { url: "/settings", revision },
    { url: "/capture/receiving", revision },
    { url: "/capture/stocktake", revision },
    { url: "/review", revision },
  ],
});
