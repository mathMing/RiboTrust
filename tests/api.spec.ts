import { expect, test, type APIRequestContext } from "@playwright/test";
import { readFile } from "node:fs/promises";
import type { AssessmentDTO, ReportRecord } from "@/lib/contracts";

async function workspace(request: APIRequestContext) {
  const response = await request.get("/api/session");
  expect(response.ok()).toBeTruthy();
  expect(response.headers()["set-cookie"]).toMatch(/HttpOnly/i);
}
test("会话、来源、上传校验、跨工作区隔离和移除清理", async ({
  request,
  playwright,
  baseURL,
}) => {
  const health = await request.get("/api/health");
  expect(await health.json()).toMatchObject({
    status: "ok",
    database: "sqlite",
    assessmentMode: "mock",
  });
  expect((await request.get("/api/catalog")).status()).toBe(401);
  await workspace(request);
  const other = await playwright.request.newContext({ baseURL });
  try {
    await workspace(other);
    const path = "/api/structures";
    const buffer = await readFile("public/structures/1URN.pdb");
    const post = (name: string, data: Buffer) =>
      request.post(path, {
        multipart: {
          file: { name, mimeType: "application/octet-stream", buffer: data },
        },
      });
    expect((await post("test.txt", buffer)).status()).toBe(415);
    expect((await post("bad.pdb", Buffer.from("invalid file"))).status()).toBe(
      422,
    );
    expect((await request.delete(path + "/1URN")).status()).toBe(403);
    expect(
      (
        await request.put("/api/favorites/1URN", {
          data: { favorite: true },
          headers: { Origin: "https://example.invalid" },
        })
      ).status(),
    ).toBe(403);
    const upload = await post("示例结构.pdb", buffer);
    expect(upload.status()).toBe(201);
    const item = await upload.json();
    expect(item.example).toBe(false);
    expect(item.id).toBe("示例结构.pdb");
    expect(item.chains.length).toBe(6);
    const key = item.key;
    const file = await request.get(path + "/" + key + "/file");
    expect((await file.body()).equals(buffer)).toBe(true);
    expect(file.headers()["cache-control"]).toContain("no-store");
    expect((await request.get("/api/assessments/" + key)).status()).toBe(404);
    expect((await other.get(path + "/" + key + "/file")).status()).toBe(404);
    expect((await other.delete(path + "/" + key)).status()).toBe(404);
    expect(
      (
        await other.put("/api/favorites/" + key, { data: { favorite: true } })
      ).status(),
    ).toBe(404);
    expect(
      (
        await request.put("/api/favorites/" + key, {
          data: { favorite: "true" },
        })
      ).status(),
    ).toBe(400);
    for (let i = 0; i < 2; i++) {
      expect(
        await (
          await request.put("/api/favorites/" + key, {
            data: { favorite: true },
          })
        ).json(),
      ).toEqual({ favorites: [key] });
      expect(await (await request.post("/api/recent/" + key)).json()).toEqual({
        recent: [key],
      });
    }
    const untouched = await (await other.get("/api/catalog")).json();
    expect(untouched.items).toHaveLength(3);
    expect(untouched.favorites).toEqual([]);
    expect(untouched.recent).toEqual([]);
    expect((await request.delete(path + "/" + key)).status()).toBe(200);
    const result = await (await request.get("/api/catalog")).json();
    expect(result.items).toHaveLength(3);
    expect(result.favorites).toEqual([]);
    expect(result.recent).toEqual([]);
    expect((await request.get(path + "/" + key + "/file")).status()).toBe(404);
  } finally {
    await other.dispose();
  }
});

test("只使用预置评分，复核与报告隔离且归档后不可被后续修改覆盖", async ({
  request,
  playwright,
  baseURL,
}) => {
  await workspace(request);
  const other = await playwright.request.newContext({ baseURL });
  try {
    await workspace(other);
    const base = "/api/assessments/1URN";
    const data: AssessmentDTO = await (await request.get(base)).json();
    expect(data.mock).toBe(true);
    expect(data.sites).toHaveLength(117);
    expect(data.issueKeys).toHaveLength(5);
    const site = data.issueKeys[0];
    const save = (site: string, note: string, status = "confirmed") =>
      request.put(base + "/reviews/" + site, { data: { status, note } });
    expect((await save(site, "a".repeat(501))).status()).toBe(400);
    expect((await save(site, "", "bad")).status()).toBe(400);
    expect((await save("no-site", "")).status()).toBe(404);
    expect((await save(site, "第一份意见")).ok()).toBeTruthy();
    expect(await (await other.get(base + "/reviews")).json()).toEqual({
      reviews: {},
    });
    const sections = { overview: true, dimensions: true, reviews: true };
    const report = {
      title: "归档演示",
      author: "RiboTrust",
      sections,
      assessment: { mock: false, score: 1 },
    };
    const response = await request.post(base + "/reports", { data: report });
    expect(response.status()).toBe(201);
    const snapshot: ReportRecord = await response.json();
    expect(snapshot.assessment).toEqual(data);
    expect(snapshot.reviews[site]?.note).toBe("第一份意见");
    expect((await save(site, "第二份意见", "dismissed")).ok()).toBeTruthy();
    const path = "/api/reports/" + snapshot.id;
    expect((await other.get(path)).status()).toBe(404);
    expect((await other.delete(path)).status()).toBe(404);
    expect(await (await other.get(base + "/reports")).json()).toEqual({
      reports: [],
    });
    expect(await (await request.get(path)).json()).toEqual(snapshot);
    const none = { overview: false, dimensions: false, reviews: false };
    expect(
      (
        await request.post(base + "/reports", {
          data: { ...report, sections: none },
        })
      ).status(),
    ).toBe(400);
    const omitted = await (
      await request.post(base + "/reports", {
        data: { ...report, sections: { ...none, overview: true } },
      })
    ).json();
    expect(omitted.reviews).toEqual({});
    expect((await request.delete(path)).ok()).toBeTruthy();
    expect((await request.get(path)).status()).toBe(404);
    const updated = await (await request.get(base + "/reviews")).json();
    expect(updated.reviews[site].note).toBe("第二份意见");
  } finally {
    await other.dispose();
  }
});
