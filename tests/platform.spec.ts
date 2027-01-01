import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { expectMolecule } from "./molecule";

async function snapshot(page: Page, name: string) {
  await page.mouse.move(1, 1);
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: "checks/" + name + ".png" });
}

async function expectRepositoryLink(page: Page) {
  const link = page.getByRole("link", { name: /GitHub 项目仓库/ });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("title", "在 GitHub 查看 RiboTrust 源码");
  await expect(link).toHaveAttribute(
    "href",
    "https://github.com/mathMing/RiboTrust",
  );
  await expect(link).toHaveAttribute("target", "_blank");
  await expect(link).toHaveAttribute("rel", "noopener noreferrer");
}

async function home(page: Page, name: string) {
  const shadowWarnings: string[] = [];
  page.on("console", (message) => {
    if (
      message.type() === "warning" &&
      message.text().includes("PCFSoftShadowMap")
    )
      shadowWarnings.push(message.text());
  });
  await page.goto("/");
  await expectRepositoryLink(page);
  const hero = page.getByTestId("hero-canvas");
  await expect(hero).toHaveAttribute("data-ready", "true", { timeout: 45000 });
  await expectMolecule(hero);
  await snapshot(page, name);
  await page.getByText("进入工作台", { exact: true }).first().click();
  await expect(page).toHaveURL(/\/workbench(?:\?|$)/);
  await expectMolecule(page.locator(".base"));
  expect(shadowWarnings).toEqual([]);
}

test("科技首页与工作台入口，科研概览与结构库侧栏切换", async ({ page }) => {
  await home(page, "home");
  await expectRepositoryLink(page);
  await page.locator('.workspace-nav a[href="/dashboard"]').click();
  await expect(page.getByRole("heading", { name: "科研概览" })).toBeVisible();
  await expect(page.getByText("1URN", { exact: true }).first()).toBeVisible();
  await snapshot(page, "dashboard");
  await page.locator('.workspace-nav a[href="/library"]').click();
  await expect(page.getByRole("heading", { name: "结构数据库" })).toBeVisible();
  await expect(page.getByTestId("item-1URN")).toBeVisible();
  await snapshot(page, "library");
});

test("移动端首页、结构数据库和单栏访问", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await home(page, "home-mobile");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expectRepositoryLink(page);
  const brand = await page.locator(".public-nav .logo").boundingBox();
  const repo = await page.locator(".public-nav .repository-link").boundingBox();
  expect(brand!.x + brand!.width).toBeLessThan(repo!.x);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/library");
  await expect(page.getByTestId("item-1URN")).toBeVisible();
  await snapshot(page, "library-mobile");
  await page.getByRole("button", { name: "打开导航" }).click();
  await expectRepositoryLink(page);
});

test("结构数据库搜索、收藏、持久化和打开指定条目", async ({ page }) => {
  await page.goto("/library");
  const first = page.getByTestId("item-1URN");
  const second = page.getByTestId("item-1B7F");
  const search = page.getByTestId("library-search");
  await expect(first).toBeVisible();
  await search.fill("1b7f");
  await expect(first).not.toBeVisible();
  await expect(second).toBeVisible();
  await search.fill("");
  const star = first.locator('[data-action="favorite"]');
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await second.locator('[data-action="open"]').click();
  await expect(page).toHaveURL(/\/workbench\?id=1B7F/);
  await expect(page.locator(".app h1")).toHaveText("1B7F");
  await expect(page.locator(".letters button")).toHaveCount(179);
  await page.goto("/library");
  await expect(star).toHaveAttribute("aria-pressed", "true");
  await star.click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
});

test("结构库上传到本站，刷新后从数据库重新加载原文件", async ({ page }) => {
  // Samples render before the first catalog request completes. Hold that
  // request open to exercise the real loading state, then let it reach SQLite.
  const catalog = Promise.withResolvers<void>();
  await page.route(
    "**/api/catalog",
    async (route) => {
      await catalog.promise;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto("/library");
  await expect(page.getByTestId("item-1URN")).toBeVisible();
  await page
    .getByRole("button", { name: "导入结构", exact: true })
    .first()
    .click();
  const name = "viewer-local-test.pdb";
  const buffer = await readFile("public/structures/1URN.pdb");
  const uploads: string[] = [];
  const reads: string[] = [];
  page.on("request", (req) => {
    if (
      (req.method() === "POST" && !req.url().includes("/api/recent/")) ||
      req.url().includes(name)
    )
      uploads.push(req.url());
    if (/\/api\/structures\/local-.*\/file$/.test(req.url()))
      reads.push(req.url());
  });
  const input = page.getByRole("dialog").getByLabel("选择结构文件");
  try {
    await expect(input).toBeDisabled();
  } finally {
    catalog.resolve();
  }
  await expect(input).toBeEnabled();
  const [upload] = await Promise.all([
    page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/structures" &&
        response.request().method() === "POST",
    ),
    input.setInputFiles({ name, mimeType: "chemical/x-pdb", buffer }),
  ]);
  expect(upload.status()).toBe(201);
  const imported = page
    .locator('[data-testid^="item-"]')
    .filter({ hasText: name });
  await expect(imported).toBeVisible();
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(imported).toBeVisible();
  await imported.locator('[data-action="open"]').click();
  await expect(page.locator(".app h1")).toHaveText(name);
  await expect(page.locator(".app aside .chain-card")).toHaveCount(6);
  expect(uploads).toEqual([new URL("/api/structures", page.url()).href]);
  expect(reads.length).toBeGreaterThan(0);
});

test("从结构库选择两份结构进行对比", async ({ page }) => {
  await page.goto("/library");
  for (const id of ["1URN", "1B7F"]) {
    const choose = page
      .getByTestId("item-" + id)
      .locator('[data-action="compare"]');
    await choose.click();
    await expect(choose).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("link", { name: /开始对比/ }).click();
  await expect(page).toHaveURL(/\/compare\?a=1URN&b=1B7F/);
  await expect(page.locator('select[aria-label="模型 A"]')).toHaveValue("1URN");
  await expect(page.locator('select[aria-label="模型 B"]')).toHaveValue("1B7F");
});

test("双结构视角联动、解除、还原、切换模式和交换", async ({ page }) => {
  await page.goto("/compare?a=1URN&b=1B7F");
  const a = page.locator('canvas[aria-label="模型 A 三维视图"]');
  const b = page.locator('canvas[aria-label="模型 B 三维视图"]');
  await expectMolecule(a);
  await expectMolecule(b);
  await snapshot(page, "compare");
  const sync = page.getByRole("switch", { name: "同步视角" });
  const zoomA = page.locator('output[aria-label="模型 A 缩放比例"]');
  const zoomB = page.locator('output[aria-label="模型 B 缩放比例"]');
  const plus = page.getByRole("button", { name: "放大模型 A" });
  await expect(sync).toBeChecked();
  await plus.click();
  await expect(zoomA).toHaveText("120%");
  await expect(zoomB).toHaveText("120%");
  await sync.click();
  await expect(sync).not.toBeChecked();
  await plus.click();
  await expect(zoomA).not.toHaveText("120%");
  await expect(zoomB).toHaveText("120%");
  await sync.click();
  await page.getByRole("button", { name: "重置视角", exact: true }).click();
  await expect(zoomA).toHaveText("100%");
  await expect(zoomB).toHaveText("100%");
  for (const name of ["球棍", "空间填充", "丝带"]) {
    const toggle = page.getByRole("button", { name, exact: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
  }
  await page.getByRole("button", { name: "交换模型" }).click();
  await expect(page).toHaveURL(/\/compare\?a=1B7F&b=1URN/);
  const modelA = page.locator('select[aria-label="模型 A"]');
  await expect(modelA).toHaveValue("1B7F");
  await modelA.selectOption("1M8Y");
  await expect(page).toHaveURL(/\/compare\?a=1M8Y&b=1URN/);
  await expectMolecule(a);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectMolecule(a);
  await expectMolecule(b);
  await snapshot(page, "compare-mobile");
});
