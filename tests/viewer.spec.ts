import { expect, test, type Page } from "@playwright/test";
import { expectMolecule } from "./molecule";

function button(page: Page, name: string) {
  return page.locator(".app").getByRole("button", { name, exact: true });
}

async function ready(page: Page) {
  // WebGL initialization and the first structure load independently. Wait
  // for both on a cold browser before applying the interaction timeouts.
  await page.goto("/workbench", { waitUntil: "domcontentloaded" });
  await expect(button(page, "导出图片")).toBeEnabled({ timeout: 45000 });
  await expect(page.locator(".app h1")).toHaveText("1URN");
  await page.mouse.move(1, 1);
  await page.evaluate(() => document.fonts.ready);
  return expectMolecule(page.locator(".base"));
}

// Probe actual opaque ribbon pixels instead of coupling the pick to sidebar
// width, page header height, or a particular device pixel ratio.
async function hoverResidue(page: Page) {
  const canvas = page.locator(".base");
  const positions = await canvas.evaluate((source: HTMLCanvasElement) => {
    const copy = document.createElement("canvas");
    copy.width = 128;
    copy.height = 80;
    const ctx = copy.getContext("2d")!;
    ctx.drawImage(source, 0, 0, copy.width, copy.height);
    const pixels = ctx.getImageData(0, 0, copy.width, copy.height).data;
    const hits = [];
    for (let y = 16; y < 64; y++) {
      for (let x = 12; x < 116; x++) {
        const i = (y * copy.width + x) * 4;
        if (pixels[i + 3] < 240 || pixels[i + 1] < pixels[i] + 35) continue;
        hits.push({
          x: ((x + 0.5) * source.clientWidth) / copy.width,
          y: ((y + 0.5) * source.clientHeight) / copy.height,
        });
      }
    }
    return hits;
  });
  const step = Math.max(1, Math.ceil(positions.length / 12));
  for (let i = 0; i < positions.length; i += step) {
    await canvas.hover({ position: positions[i] });
    if (await page.locator(".hover-bubble").isVisible()) return positions[i];
  }
  throw new Error("未能在渲染的蛋白链上悬停并拾取残基");
}

test("桌面工作台拾取残基、隐藏链和序列定位", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await ready(page);
  await expect(page.locator(".letters button")).toHaveCount(117);
  await expect(page.locator(".app aside")).toContainText("1.92 Å");
  await page.screenshot({ path: "checks/desktop.png" });
  const canvas = page.locator(".base");
  const position = await hoverResidue(page);
  await expect(page.locator(".hover-bubble")).toBeVisible();
  await canvas.click({ position });
  await expect(page.locator(".selection")).toBeVisible();
  await expect(
    page.locator('.letters button[aria-pressed="true"]'),
  ).toHaveCount(1);
  await button(page, "取消定位").click();
  await expect(page.locator(".selection")).toHaveCount(0);
  await expect(page.locator("output")).toHaveText("100%");
  await button(page, "隐藏 B 链").click();
  await expect(button(page, "显示 B 链")).toBeVisible();
  const first = page.locator(".letters button").first();
  await first.click();
  await expect(page.locator(".selection")).toBeVisible();
  await expect(button(page, "隐藏 B 链")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".selection")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("工作台旋转缩放、平移与专注模式", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const before = await ready(page);
  const canvas = page.locator(".base");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("三维画布不可见");
  await page.mouse.move(box.x + box.width * 0.42, box.y + box.height * 0.45);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.56, box.y + box.height * 0.55, {
    steps: 2,
  });
  await page.mouse.up();
  await expectMolecule(canvas, before);
  await button(page, "放大").click();
  await expect(page.locator("output")).toHaveText("120%");
  await button(page, "重置视角 (R)").click();
  await expect(page.locator("output")).toHaveText("100%");
  await button(page, "自动旋转").click();
  await button(page, "停止旋转").click();
  await button(page, "平移视角").click();
  await expect(canvas).toHaveAttribute("data-pan", "true");
  await button(page, "旋转视角").click();
  await button(page, "专注模式").click();
  await expect(page.locator(".sequences")).not.toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".sequences")).toBeVisible();
  expect(errors).toEqual([]);
});

test("切换表示方式后绘出球棍与空间填充模型", async ({ page }) => {
  let frame = await ready(page);
  for (const [name, file] of [
    ["球棍", "sticks"],
    ["空间填充", "space"],
  ]) {
    await button(page, name).click();
    await expect(button(page, name)).toHaveAttribute("aria-pressed", "true");
    frame = await expectMolecule(page.locator(".base"), frame);
    await page.screenshot({ path: "checks/" + file + ".png" });
  }
});

test("工作台标签、配色、恢复默认与本地图片导出", async ({ page }) => {
  const initial = await ready(page);
  await page.getByRole("switch", { name: "背景点阵" }).click();
  await expect(page.locator('[data-slot="dot-pattern"]')).toHaveCount(0);
  await page.getByRole("switch", { name: "分子链标签" }).click();
  await page.getByRole("switch", { name: "坐标轴" }).click();
  await page.locator("input[type=color]").first().fill("#ff00ff");
  await expectMolecule(page.locator(".base"), initial);
  await button(page, "球棍").click();
  await expect(button(page, "球棍")).toHaveAttribute("aria-pressed", "true");
  await button(page, "恢复默认").click();
  await expect(page.locator("input[type=color]").first()).toHaveValue(
    "#32dcc2",
  );
  await expect(button(page, "丝带")).toHaveAttribute("aria-pressed", "true");
  const [down] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "导出图片").click(),
  ]);
  expect(down.suggestedFilename()).toEqual("RiboTrust-1URN.png");
  await down.saveAs("checks/export.png");
});

test("样例库、本地导入与可恢复的错误", async ({ page }) => {
  await ready(page);
  for (const id of ["1M8Y", "1B7F"]) {
    await button(page, "示例库").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: new RegExp(id) })
      .click();
    await expect(page.locator(".app h1")).toHaveText(id);
  }
  await button(page, "操作指南").click();
  await expect(page.getByRole("dialog")).toContainText("双指捏合");
  await page.keyboard.press("Escape");
  await button(page, "导入结构").click();
  const calls: string[] = [];
  page.on("request", (req) => {
    if (req.method() !== "GET" || req.url().includes("1URN.pdb"))
      calls.push(req.url());
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "bad.pdb",
    mimeType: "text/plain",
    buffer: Buffer.from("NO DATA"),
  });
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText(
    "未找到有效",
  );
  await page
    .locator("input[type=file]")
    .setInputFiles("public/structures/1URN.pdb");
  await expect(page.locator(".app h1")).toHaveText("1URN.pdb");
  await expect(page.locator(".app aside .chain-card")).toHaveCount(6);
  expect(calls).toEqual([]);
});

test("手机布局与小屏设置", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await page.screenshot({ path: "checks/mobile.png" });
  await button(page, "打开视图设置").click();
  await expect(page.getByRole("dialog")).toContainText("96 个残基");
  await page.getByRole("dialog").getByRole("button", { name: "球棍" }).click();
  await page.screenshot({ path: "checks/mobile-panel.png" });
  await page.keyboard.press("Escape");
  await page.locator(".app h1 button").click();
  await expect(page.getByRole("dialog")).toContainText("1M8Y");
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 640 });
  await expect
    .poll(() =>
      page.locator(".base").evaluate((node: HTMLCanvasElement) => node.width),
    )
    .toBe(320);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toEqual(320);
  await page.screenshot({ path: "checks/narrow.png" });
});

test("WebGL 不可用时显示提示且保留文件信息", async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (
        this: HTMLCanvasElement,
        kind: string,
        ...args: unknown[]
      ) {
        if (kind.startsWith("webgl")) return null;
        return Reflect.apply(original, this, [kind, ...args]);
      },
    });
  });
  await page.goto("/workbench");
  await expect(page.locator(".feedback")).toContainText("WebGL");
  await expect(button(page, "导出图片")).toBeDisabled();
  await expect(page.locator(".app h1")).toHaveText("1URN");
});
