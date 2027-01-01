import type { NextConfig } from "next";

const config: NextConfig = {
  ...(process.env.RIBOTRUST_CLOUD_BUILD === "1"
    ? { output: "standalone" as const }
    : {}),
  env: {
    NEXT_PUBLIC_RIBOTRUST_CLOUD:
      process.env.RIBOTRUST_CLOUD_BUILD === "1" ? "1" : "0",
  },
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(),
};
export default config;
