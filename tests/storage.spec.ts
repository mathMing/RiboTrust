import { expect, test } from "@playwright/test";

test("报告保存和从历史恢复，复核变更不影响已保存的快照", async ({ page }) => {
  await page.goto("/review?id=1URN&site=B-23");
  const note = page.getByLabel("复核备注");
  await note.fill("最初判定");
  await page.getByRole("button", { name: "已确认", exact: true }).click();
  await page.getByRole("button", { name: "保存复核" }).click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await page.getByRole("link", { name: "生成科研报告" }).click();
  const article = page.getByRole("article");
  await expect(article).toContainText("最初判定");
  await page.getByLabel("报告标题").fill("复核记录甲");
  await page.getByLabel("作者").fill("示例团队");
  await page.getByRole("button", { name: "保存报告", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("已保存报告");
  await expect(page.getByLabel("报告标题")).not.toBeEditable();
  await page.goto("/review?id=1URN&site=B-23");
  await note.fill("补充判定");
  await page.getByRole("button", { name: "保存复核" }).click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await page.goto("/reports?id=1URN");
  await expect(article).toContainText("补充判定");
  const history = page.getByRole("button", { name: "历史报告" });
  await history.click();
  await expect(page.getByRole("dialog")).toContainText("复核记录甲");
  await page.screenshot({ path: "checks/report-history.png" });
  await page.getByRole("button", { name: "查看 复核记录甲" }).click();
  await expect(article).toContainText("最初判定");
  await expect(article).not.toContainText("补充判定");
  await expect(article).toContainText("示例团队");
  await page.setViewportSize({ width: 390, height: 844 });
  await history.click();
  await page.getByRole("button", { name: "删除 复核记录甲" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(page.getByRole("dialog")).toContainText("尚未保存报告");
  await page.keyboard.press("Escape");
  await expect(article).toContainText("补充判定");
});

test("旧版浏览器的文件、收藏、访问记录和备注只有确认后才写入", async ({
  page,
}) => {
  await page.goto("/library");
  await expect(page.locator('.local-info[data-state="online"]')).toBeVisible();
  await page.evaluate(async () => {
    const file = await (await fetch("/structures/1URN.pdb")).blob();
    localStorage.setItem(
      "ribotrust-viewer-history-v1",
      JSON.stringify({
        favorites: ["local-old"],
        recent: ["local-old", "1URN"],
      }),
    );
    localStorage.setItem(
      "ribotrust.demo.v1.1URN.B-23",
      JSON.stringify({
        status: "confirmed",
        note: "旧工作区的意见",
        updatedAt: Date.now(),
      }),
    );
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("ribotrust-library", 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore("items", { keyPath: "key" });
        req.result.createObjectStore("files");
      };
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(["items", "files"], "readwrite");
        tx.objectStore("items").put({
          key: "local-old",
          id: "legacy.pdb",
          addedAt: 1,
        });
        tx.objectStore("files").put(file, "local-old");
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      };
    });
  });
  const writes: string[] = [];
  page.on("request", (r) => {
    if (r.method() !== "GET" && r.url().includes("/api/")) writes.push(r.url());
  });
  await page.reload();
  await page.getByRole("button", { name: "复制旧版数据" }).click();
  expect(writes).toEqual([]);
  await page.getByRole("button", { name: "确认复制" }).click();
  await expect(page.locator(".import-status")).toContainText("原始数据已保留");
  const data = await (await page.request.get("/api/catalog")).json();
  expect(data.items).toHaveLength(4);
  expect(data.items[3].id).toBe("legacy.pdb");
  expect(data.favorites).toEqual([data.items[3].key]);
  expect(data.recent).toEqual([data.items[3].key, "1URN"]);
  await page.reload();
  await expect(
    page.getByText("legacy.pdb", { exact: true }).first(),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "复制旧版数据" })).toHaveCount(
    0,
  );
  await page.goto("/review?id=1URN&site=B-23");
  await page.getByRole("button", { name: "载入旧版备注" }).click();
  await expect(page.getByLabel("复核备注")).toHaveValue("旧工作区的意见");
  expect(
    await (await page.request.get("/api/assessments/1URN/reviews")).json(),
  ).toEqual({ reviews: {} });
  await page.getByRole("button", { name: "保存复核" }).click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await page.reload();
  await expect(page.getByLabel("复核备注")).toHaveValue("旧工作区的意见");
  await expect(page.getByRole("button", { name: "载入旧版备注" })).toHaveCount(
    0,
  );
});

test("复核写入失败保留草稿，恢复后重试", async ({ page }) => {
  await page.goto("/review?id=1URN");
  await page.getByLabel("复核备注").fill("待重试记录");
  await page.route(
    "**/api/assessments/1URN/reviews/B-23",
    (route) =>
      route.fulfill({
        status: 503,
        json: { error: { message: "本机服务繁忙，请重试。" } },
      }),
    { times: 1 },
  );
  const save = page.getByRole("button", { name: "保存复核" });
  await save.click();
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "草稿已保留",
  );
  await expect(page.getByLabel("复核备注")).toHaveValue("待重试记录");
  await save.click();
  await expect(page.getByRole("status")).toContainText("已保存");
  await page.reload();
  await expect(page.getByLabel("复核备注")).toHaveValue("待重试记录");
});
