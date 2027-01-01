import { test, expect } from "@playwright/test";
import { valid } from "../lib/research";
import snapshot from "../lib/research.json";

test("冻结表去重、匹配名额与字段边界", () => {
  expect(valid(snapshot.rows)).toBe(true);
  for (const bad of [
    { k: 100 },
    { gain: 10 },
    { cleanCount: 99 },
    { privateKey: "private" },
    snapshot.rows[1],
  ]) {
    const rows = snapshot.rows.slice();
    rows[0] = { ...rows[0], ...bad };
    expect(valid(rows)).toBe(false);
  }
});

test("科研证据与模拟工作区隔离，年度预算、对照与导出一致", async ({
  page,
  request,
}) => {
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "查看科研证据" }).click();
  await expect(page.getByRole("heading", { name: "科研证据" })).toBeVisible();
  await expect(page.getByText(/均跨零/)).toBeVisible();
  await expect(page.locator(".ev-stats strong")).toHaveText([
    "286",
    "141",
    "12",
    "+4",
  ]);
  await expect(
    page.locator(".ev-columns tbody tr").nth(1).locator("td"),
  ).toHaveText(["全体 · 逻辑回归", "+5", "+2"]);
  for (const year of ["all", "2021", "2022", "2023", "2024", "2026"]) {
    await page.getByLabel("存档年", { exact: true }).selectOption(year);
    for (const budget of [20, 50, 70]) {
      await page
        .getByRole("button", { name: budget + "%", exact: true })
        .click();
      const path = "/api/research/review?year=" + year + "&budget=" + budget;
      const res = await request.get(path);
      expect(res.status()).toBe(200);
      const data = await res.json();
      const rows = snapshot.rows.filter(
        (r) =>
          r.budget === budget && (year === "all" || String(r.year) === year),
      );
      expect(data.rows).toEqual(rows);
      await expect(page.locator(".ev-scroll tbody tr")).toHaveCount(
        rows.length,
      );
      await expect(page.locator(".ev-stats strong").nth(1)).toHaveText(
        String(rows.reduce((v, r) => v + r.k, 0)),
      );
      await expect(page.getByText(/均跨零/)).toHaveCount(
        year === "all" && budget === 50 ? 1 : 0,
      );
      await expect(
        page.getByRole("link", { name: "导出明细" }),
      ).toHaveAttribute("href", path + "&format=csv");
    }
  }
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "导出明细" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("RiboTrust-2026-70.csv");
  const csv = await request.get("/api/research/review?format=csv");
  expect((await csv.text()).split("\r\n")).toHaveLength(6);
  for (const q of [
    "year=2025",
    "budget=050",
    "year=all&year=2026",
    "key=mine",
    "format=pdf",
  ])
    expect((await request.get("/api/research/review?" + q)).status()).toBe(400);
  expect((await request.post("/api/research/review")).status()).toBe(405);
  await page.setViewportSize({ width: 390, height: 820 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".ev-print")).toContainText("2026 年");
  await expect(page.getByText(/不评估上传结构/)).toBeVisible();
});
