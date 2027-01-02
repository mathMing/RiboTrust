import { test, expect } from "@playwright/test";

test("从首页进入问答并检查校验信息、移动端和错误提示", async ({ page }) => {
  await page.route("**/api/assistant", async (route) => {
    const q = route.request().postDataJSON().q;
    if (q.includes("2025"))
      return route.fulfill({ status: 400, json: { error: "年份超出范围" } });
    await route.fulfill({
      json: {
        answer: "59",
        scope: "五年合计 · 50% 预算",
        label: "调整后漏查数",
        unit: "个",
        formula: "181 − 122 = 59",
        year: 0,
        budget: 50,
        context: "调整后漏查数为59个。",
        status: "已用汇总表校正",
        raw: "24",
        model: "Qwen",
        version: "14.1",
        stats: {
          base: 118,
          hits: 122,
          fail: 181,
          gain: 9,
          lost: 5,
          k: 141,
          n: 286,
          changed: 12,
          miss: 59,
          recall: 67.4,
          precision: 86.5,
        },
      },
    });
  });
  await page.goto("/");
  await page.locator(".hero-ask").click();
  await expect(page.locator(".qa-number strong")).toHaveText("59");
  await expect(page.locator(".qa-grid code")).toHaveText("24");
  await expect(page.getByText("已用汇总表校正")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page
    .getByRole("textbox", { name: "输入复核问题" })
    .fill("2025年的漏查数");
  await page.getByRole("button", { name: "查询", exact: true }).click();
  await expect(page.locator(".qa").getByRole("alert")).toContainText(
    "年份超出范围",
  );
  await expect(page.locator(".qa-number")).toHaveCount(0);
});
test("问答 API 拒绝跨源请求", async ({ request }) => {
  const response = await request.post("/api/assistant", {
    data: { q: "漏查数" },
    headers: { Origin: "https://other.invalid" },
  });
  expect(response.status()).toBe(403);
});
