import type { Frame } from "./stage";
import type { Chain, Residue, Structure } from "./structures";

export const chainName = (c: Chain) =>
  c.type === "protein" ? "蛋白质" : c.type.toUpperCase();
export const residueName = (r: Residue) => r.name + " " + r.seq;

export function drawOverlay(
  canvas: HTMLCanvasElement,
  frame: Frame,
  labels: boolean,
  axes: boolean,
) {
  const { width: w, height: h, orientation: q } = frame;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  if (
    canvas.width !== Math.round(w * dpr) ||
    canvas.height !== Math.round(h * dpr)
  ) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const circle = (x: number, y: number, r: number, color: string) => {
    ctx.beginPath();
    ctx.fillStyle = color;
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  if (axes && frame.list.length) {
    const small = w < 620;
    const ox = small ? 40 : 56,
      oy = small && h < 500 ? 113 : h - (small ? 109 : 56);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.font = "600 11px Arial";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    [
      ["X", "#fb868e"],
      ["Y", "#58d6ab"],
      ["Z", "#78aaff"],
    ]
      .map(([title, color], i) => {
        const v = frame.list[0].v
          .clone()
          .set(0, 0, 0)
          .setComponent(i, 1)
          .applyQuaternion(q);
        return { v, title, color };
      })
      .sort((a, b) => a.v.z - b.v.z)
      .forEach(({ v, title, color }) => {
        const d = small ? 21 : 27;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(d * v.x, -d * v.y);
        ctx.lineWidth = 1.8;
        ctx.strokeStyle = color;
        ctx.stroke();
        circle(d * v.x, -d * v.y, 2.7, color);
        ctx.fillText(title, (d + 12) * v.x, -(d + 12) * v.y);
      });
    circle(0, 0, 3.1, "#b1bfcd");
    ctx.restore();
  }
  if (!labels) return;
  // Anchor labels to visible residues. Bound the leader lines to the crop.
  const small = w < 600;
  const seen = new Set<Chain>();
  const occupied: { x: number; y: number; w: number }[] = [];
  for (const entry of frame.list) {
    const c = entry.ch;
    if (!c.visible || seen.has(c) || seen.size >= (small ? 2 : 6)) continue;
    seen.add(c);
    const sign = c.type === "protein" ? -1 : 1;
    const points = frame.list
      .filter((item) => item.ch === c)
      .map((item) => frame.project(item.v))
      .filter((p) => p.x > 6 && p.x < w - 6 && p.y > 74 && p.y < h - 84);
    if (!points.length) continue;
    const rank = (p: (typeof points)[0]) =>
      sign * p.x -
      0.51 * Math.abs(p.y - h * (sign < 0 ? 0.48 : 0.43)) +
      0.32 * p.z;
    const point = points.reduce((best, p) => (rank(p) > rank(best) ? p : best));
    const title = chainName(c) + " · " + c.id.slice(0, 8);
    ctx.font =
      (small ? "500 11px" : "500 12px") +
      ' "Segoe UI", "Microsoft YaHei", sans-serif';
    const bw = Math.ceil(ctx.measureText(title).width) + 34,
      bh = small ? 26 : 30;
    const x = Math.max(
      12,
      Math.min(
        w - bw - 12,
        point.x + (sign < 0 ? -bw : 0) + sign * (small ? 30 : 76),
      ),
    );
    let y = point.y + (sign < 0 ? 1 : -1) * (small ? 66 : 52) - bh / 2;
    y = Math.max(83, Math.min(h - 106 - bh, y));
    if (
      Math.abs(x + bw / 2 - point.x) < bw / 2 &&
      Math.abs(y + bh / 2 - point.y) < bh
    )
      y = point.y - 75;
    while (
      occupied.some(
        (a) =>
          a.x < x + bw + 5 && a.x + a.w + 5 > x && Math.abs(a.y - y) < bh + 6,
      )
    )
      y += bh + 7;
    if (y > h - 80 || y < 72 || w < 300) continue;
    occupied.push({ x, y, w: bw });
    // Near the viewport edges the badge moves inwards. Connect it vertically
    // instead of folding the line back across the ribbon.
    const beside = point.x < x - 18 || point.x > x + bw + 18;
    const endX = beside
      ? point.x < x
        ? x
        : x + bw
      : Math.min(x + bw - 12, Math.max(x + 12, point.x));
    const midY = y + bh / 2;
    const endY = beside ? midY : point.y < midY ? y : y + bh;
    ctx.beginPath();
    ctx.moveTo(point.x, point.y);
    if (beside) ctx.lineTo(endX + Math.sign(point.x - endX) * 16, endY);
    ctx.lineTo(endX, endY);
    ctx.lineWidth = 1;
    ctx.strokeStyle = c.color + "bb";
    ctx.stroke();
    circle(point.x, point.y, 6, c.color + "40");
    circle(point.x, point.y, 3.5, "#f1fdff");
    circle(point.x, point.y, 2.4, c.color);
    ctx.fillStyle = "#101927f5";
    ctx.strokeStyle = c.color + "7a";
    ctx.beginPath();
    ctx.roundRect(x + 0.5, y + 0.5, bw, bh, 7);
    ctx.fill();
    ctx.stroke();
    circle(x + 13, midY, 3.4, c.color);
    ctx.fillStyle = "#e4ecf6";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(title, x + 23, midY + 1);
  }
}

export function saveSnapshot(
  base: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  s: Structure,
) {
  const canvas = document.createElement("canvas");
  const w = (canvas.width = base.width),
    h = (canvas.height = base.height);
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(
    w / 2,
    h / 2,
    0,
    w / 2,
    h / 2,
    w * 0.68,
  );
  grad.addColorStop(0, "#152733");
  grad.addColorStop(1, "#090e18");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(base, 0, 0);
  ctx.drawImage(overlay, 0, 0, w, h);
  ctx.fillStyle = "#f3f5ff";
  const f = Math.max(16, Math.round(w / 47));
  ctx.font = "600 " + f + "px Arial";
  ctx.fillText(s.id, f, f * 2, w * 0.75);
  ctx.font = "500 " + f * 0.65 + "px Arial";
  ctx.fillStyle = "#9aaec1";
  ctx.textAlign = "right";
  ctx.fillText("RiboTrust", w - f, h - f);
  canvas.toBlob((blob) => {
    if (!blob) return;
    const a = document.createElement("a");
    a.download = "RiboTrust-" + s.id + ".png";
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
}
