import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function snapshot(page: Page, name: string) {
  await page.mouse.move(0, 0);
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator(".demo-heading-title")).toContainText("模拟数据");
  await expect(
    page.locator(".demo-card:not(.demo-wait)").first(),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({ path: "checks/" + name + ".png", fullPage: true });
}

test("内置演示切换、柱条定位、链筛选和残基三维联动", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/assessment");
  const picker = page.getByLabel("切换演示结构");
  const bars = page.getByRole("link", { name: /^定位 .* 链/ });
  await expect(bars).toHaveCount(117);
  await snapshot(page, "assessment");
  await picker.selectOption("1M8Y");
  await expect(bars).toHaveCount(351);
  await page.setViewportSize({ width: 1024, height: 768 });
  await snapshot(page, "assessment-mid");
  const allPainted = await page
    .locator("main a[data-issue] i")
    .evaluateAll((nodes) =>
      nodes.every((n) => n.getBoundingClientRect().width > 0),
    );
  expect(allPainted).toBe(true);
  await page.getByRole("link", { name: "残基级风险热图" }).click();
  await expect(page.locator("button[data-seq]")).toHaveCount(351);
  await expect(picker).toHaveValue("1M8Y");
  await picker.selectOption("1B7F");
  await expect(page.locator("button[data-seq]")).toHaveCount(179);
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  await page.waitForTimeout(540);
  await snapshot(page, "heatmap-mid");
  const levels = page.getByRole("group", { name: "筛选风险等级" });
  await levels.getByRole("button", { name: /高风险/ }).click();
  await page.getByRole("button", { name: "A 链", exact: true }).click();
  await expect(levels.getByRole("button", { name: /高风险/ })).toBeDisabled();
  await expect(page.locator("button[data-seq][aria-pressed=true]")).toHaveCount(
    1,
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/assessment?id=1URN");
  await page
    .getByRole("link", { name: "定位 B 链 LYS 23", exact: true })
    .click();
  await expect(page).toHaveURL(/heatmap\?id=1URN&site=B-23/);
  const view = page.locator("canvas[data-ready=true]");
  await expect(view).toBeVisible({ timeout: 30000 });
  await page.waitForTimeout(520);
  await snapshot(page, "heatmap");
  const row = page.getByRole("region", { name: "Q 链热图" });
  await row.locator("button[data-risk=high]").click();
  await expect(view).toHaveAttribute("aria-label", /Q 链 · U 7/);
  await page.getByRole("button", { name: "查看全貌" }).click();
  await expect(view).toHaveAttribute("aria-label", "三维结构全貌");
  await page.getByRole("button", { name: "定位残基" }).click();
  await levels.getByRole("button", { name: /高风险/ }).click();
  await page.getByRole("button", { name: "上一个残基" }).click();
  await expect(view).toHaveAttribute("aria-label", /B 链 · LYS 23/);
  expect(errors).toEqual([]);
});

test("热图 → 复核 → 报告，保存后刷新、结构隔离和离线导出", async ({ page }) => {
  await page.goto("/assessment");
  await page.getByRole("link", { name: "热图定位" }).nth(1).click();
  await page.getByRole("link", { name: "复核此残基" }).click();
  const detail = page.getByRole("region", { name: "复核详情" });
  await expect(detail.locator("h2")).toContainText("Q · U 7");
  await snapshot(page, "review");
  const note = "复核演示 <标记> & 仅供测试";
  await detail.getByRole("button", { name: "已确认" }).click();
  await page.getByLabel("复核备注").fill(note);
  await page.getByRole("button", { name: "保存复核" }).click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await page.reload();
  await expect(page.getByLabel("复核备注")).toHaveValue(note);
  await expect(detail.getByRole("button", { name: "已确认" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /已复核 1/ }).click();
  await expect(
    page
      .locator("button[aria-pressed=true]")
      .filter({ hasText: "界面标记待核对" }),
  ).toHaveCount(1);
  await page.getByRole("link", { name: "生成科研报告" }).click();
  const article = page.getByRole("article");
  await expect(article).toContainText(note);
  await expect(article).toContainText("已复核 1 / 5 项");
  await expect(article).toContainText("未运行 AI");
  const picker = page.getByLabel("切换演示结构");
  await picker.selectOption("1B7F");
  await expect(article).toContainText("1B7F");
  await expect(article).not.toContainText(note);
  await picker.selectOption("1URN");
  await expect(article).toContainText(note);
  await page.getByLabel("报告标题").fill("测试 <标题> & 1");
  await page.getByLabel("作者").fill("示例团队");
  await page.getByRole("checkbox", { name: "分项评分" }).uncheck();
  await expect(article).not.toContainText("分项评分");
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载 HTML" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toContain("1URN-模拟报告.html");
  const contents = await readFile(await file.path(), "utf8");
  expect(contents).toContain("模拟数据");
  expect(contents).toContain("复核演示 &lt;标记&gt; &amp; 仅供测试");
  expect(contents).toContain("示例团队");
  expect(contents).not.toContain("分项评分");
  expect(contents).not.toContain("<script");
  await page.getByRole("link", { name: "AI 可信评估中心" }).click();
  await expect(page.locator("main")).toContainText("已复核 1 / 5");
  await expect(page.locator("main li").nth(1)).toContainText("已确认");
});

test("A4 打印只显示带演示声明的报告", async ({ page }) => {
  await page.goto("/reports");
  await expect(page.getByRole("article")).toContainText("1URN");
  await snapshot(page, "reports");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".desktop-sidebar")).toBeHidden();
  await expect(page.locator(".demo-header")).toBeHidden();
  await expect(page.locator("aside")).toBeHidden();
  await expect(page.getByRole("article")).toContainText("模拟数据");
  const pdf = await page.pdf({
    preferCSSPageSize: true,
    printBackground: true,
    path: "checks/report-demo.pdf",
  });
  expect(pdf.length).toBeGreaterThan(10000);
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)?.length).toEqual(1);
});

test("移动导航与模拟页面，小屏浏览和本地存储受限时仍可生成报告", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("ribotrust.demo.")) throw new Error("blocked");
      set.call(this, key, value);
    };
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/assessment?id=local-unknown");
  await expect(page.getByLabel("切换演示结构")).toHaveValue("1URN");
  await snapshot(page, "assessment-mobile");
  await page.getByRole("button", { name: "打开导航" }).click();
  await page
    .getByRole("dialog")
    .getByRole("link", { name: "残基级风险热图" })
    .click();
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30000,
  });
  await page.waitForTimeout(510);
  await snapshot(page, "heatmap-mobile");
  await page.getByRole("button", { name: "看 3D" }).click();
  await expect(page.locator("canvas[data-ready=true]")).toBeInViewport({
    ratio: 0.95,
  });
  await page.getByRole("link", { name: "复核此残基" }).click();
  await snapshot(page, "review-mobile");
  await page.getByRole("button", { name: "已排除" }).click();
  await page.getByRole("button", { name: "保存复核" }).click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await page.getByRole("link", { name: "生成科研报告" }).click();
  await expect(page.getByRole("article")).toContainText("已排除");
  await page.reload();
  await expect(page.getByRole("article")).toContainText("已复核 1 / 5 项");
  await snapshot(page, "reports-mobile");
});
