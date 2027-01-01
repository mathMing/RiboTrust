import { test, expect } from "@playwright/test";
import { workspaceOrigin } from "../lib/server/origin";

test("工作区来源默认限回环，云端只允许配置的 HTTPS 主机和端口", () => {
  const cloud = "https://review.example.org:8443";
  const result = (host: string | null, origin?: string) =>
    workspaceOrigin(host, "http:", origin);
  expect(result("localhost:3417")).toBe("http://localhost:3417");
  expect(result("[::1]")).toBe("http://[::1]");
  expect(result("review.example.org:8443")).toBeNull();
  expect(result("REVIEW.EXAMPLE.ORG:8443", cloud)).toBe(cloud);
  for (const host of [
    null,
    "review.example.org",
    "review.example.org:443",
    "review.example.org.evil:8443",
    "127.0.0.1.example.org:8443",
    "localhost:8443@review.example.org:8443",
  ])
    expect(result(host, cloud)).toBeNull();
  for (const origin of [
    "http://review.example.org:8443",
    cloud + "/",
    cloud + "/x",
    "*",
  ])
    expect(result("review.example.org:8443", origin)).toBeNull();
});
