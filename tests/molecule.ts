import { expect, type Locator } from "@playwright/test";

// Sample the transparent WebGL layer in the browser. A cleared frame must
// never count as a successful rotation or representation change.
export async function expectMolecule(canvas: Locator, previous?: number) {
  const timeout = previous === undefined ? 45_000 : 15_000;
  await expect(canvas).toBeVisible({ timeout });
  let frame = 0;
  await expect
    .poll(
      async () => {
        const sample = await canvas.evaluate((source: HTMLCanvasElement) => {
          const copy = document.createElement("canvas");
          copy.width = copy.height = 64;
          const ctx = copy.getContext("2d")!;
          ctx.drawImage(source, 0, 0, 64, 64);
          const pixels = ctx.getImageData(0, 0, 64, 64).data;
          let count = 0;
          let signature = 0;
          for (let i = 0; i < pixels.length; i++) {
            if (i % 4 === 3 && pixels[i] > 80) count++;
            signature = (Math.imul(signature, 31) + pixels[i]) | 0;
          }
          return { count, signature };
        });
        frame = sample.signature;
        return sample.count > 30 && frame !== previous;
      },
      {
        timeout,
        message:
          previous === undefined ? "等待分子绘制完成" : "等待分子画面变化",
      },
    )
    .toBe(true);
  return frame;
}
