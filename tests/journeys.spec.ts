import { test, expect } from "@playwright/test";

test("首页样例切换与移动导航", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(page.getByTestId("hero-canvas")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 45000 },
  );
  await page.getByRole("button", { name: "下一个结构" }).click();
  await expect(page.locator(".structure-caption")).toContainText("1M8Y");
  await page.getByRole("link", { name: "进入工作台" }).click();
  await expect(page.locator(".app h1")).toHaveText("1M8Y");
  await page.getByRole("button", { name: "打开导航" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "科研概览" })).toBeInViewport({
    ratio: 0.95,
  });
  await page.screenshot({ path: "checks/mobile-navigation.png" });
  await drawer.getByRole("link", { name: "科研概览" }).click();
  await expect(page.locator("h1")).toHaveText("科研概览");
  await expect(page.locator(".welcome h2")).toHaveText("1M8Y");
  await expect(page.locator(".distribution .ring strong")).toHaveText("647");
  await page.getByRole("button", { name: "链", exact: true }).click();
  await expect(page.locator(".distribution .ring strong")).toHaveText("6");
  await page.getByRole("button", { name: "打开导航" }).click();
  await drawer.getByRole("link", { name: "结构数据库" }).click();
  await expect(page.getByTestId("item-1URN")).toBeVisible();
  expect(errors).toEqual([]);
});

test("批量导入、筛选、刷新与移除后概览一致", async ({ page }) => {
  // This journey renders two local WebGL previews and renders the survivor
  // again after reload. Keep the per-assertion timeout for every step.
  test.setTimeout(120_000);
  await page.goto("/dashboard");
  await page.getByRole("link", { name: "导入结构" }).click();
  const input = page.getByRole("dialog").getByLabel("选择结构文件");
  await expect(input).toBeEnabled();
  await input.setInputFiles([
    "public/structures/1URN.pdb",
    "public/structures/1B7F.pdb",
  ]);
  await expect(page.locator(".import-status")).toContainText("已导入 2");
  await page.getByRole("button", { name: "列表布局" }).click();
  await page.getByRole("button", { name: /本地导入/ }).click();
  await expect(page.locator(".structure-card")).toHaveCount(2);
  await page.getByLabel("结构排序").selectOption("name");
  await expect(page.locator(".entry-name").first()).toHaveText("1B7F.pdb");
  await page.getByRole("button", { name: "删除 1URN.pdb" }).click();
  await page.getByRole("button", { name: "确认移除" }).click();
  await expect(page.locator(".structure-card")).toHaveCount(1);
  const [catalog] = await Promise.all([
    page.waitForResponse("**/api/catalog"),
    page.reload({ waitUntil: "domcontentloaded" }),
  ]);
  expect(catalog.status()).toBe(200);
  await expect(page.locator(".structure-card")).toHaveCount(4);
  await expect(page.locator(".entry-name").first()).toHaveText("1B7F.pdb");
  await expect(page.getByRole("button", { name: "删除 1URN.pdb" })).toHaveCount(
    0,
  );
  await page.locator('.workspace-nav a[href="/dashboard"]').click();
  await expect(page.locator(".number-card strong").first()).toHaveText("4");
  await page.getByRole("button", { name: "收起导航栏" }).click();
  await expect(page.getByRole("button", { name: "展开导航栏" })).toBeVisible();
});
