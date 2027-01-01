import snapshot from "./research.json";

export const years = ["all", "2021", "2022", "2023", "2024", "2026"];
export const budgets = [20, 50, 70];
export const endpoint = "最差蛋白质–RNA 界面 iRMSD > 4 Å";
export const scope = "公开评分 · 回顾性模拟复核 · 独立外测待验证";
export const { version, source, protocol } = snapshot;
type Row = (typeof snapshot.rows)[number];
const fields: (keyof Row)[] = [
  "year",
  "budget",
  "n",
  "fail",
  "k",
  "base",
  "changed",
  "gain",
  "lost",
  "ceiling",
  "equal",
  "direct",
  "swaps",
  "rf",
  "et",
  "lr10",
  "clean",
  "cleanEqual",
  "cleanRF",
  "cleanET",
  "clean10",
  "cleanCount",
];
export function valid(rows: Row[]) {
  return (
    rows.length === 15 &&
    new Set(rows.map((r) => r.year + "-" + r.budget)).size === 15 &&
    rows.every((r) => {
      const {
        year,
        budget,
        n,
        fail,
        k,
        base,
        changed,
        gain,
        lost,
        ceiling,
        swaps,
        cleanCount,
      } = r;
      const legal = (delta: number, m: number) =>
        Math.abs(delta) <= m &&
        base + delta >= Math.max(0, k + fail - n) &&
        base + delta <= Math.min(k, fail);
      return (
        Object.keys(r).length === fields.length &&
        fields.every((f) => Number.isSafeInteger(r[f])) &&
        years.includes(String(year)) &&
        budgets.includes(budget) &&
        n > 0 &&
        fail >= 0 &&
        fail <= n &&
        k === Math.floor((n * budget) / 100) &&
        legal(0, 0) &&
        Math.min(changed, gain, lost, ceiling, cleanCount) >= 0 &&
        Math.max(changed, cleanCount, ceiling) <= Math.floor(k / 5) &&
        Math.max(gain, lost) <= changed &&
        gain <= fail - base &&
        lost <= base &&
        gain - lost <= ceiling &&
        r.clean <= ceiling &&
        legal(ceiling, ceiling) &&
        swaps >= 0 &&
        swaps <= Math.min(k, n - k) &&
        legal(r.direct, swaps) &&
        [gain - lost, r.equal, r.rf, r.et, r.lr10].every((d) =>
          legal(d, changed),
        ) &&
        [r.clean, r.cleanEqual, r.cleanRF, r.cleanET, r.clean10].every((d) =>
          legal(d, cleanCount),
        )
      );
    })
  );
}
export function evidence(year: string, budget: number) {
  if (!valid(snapshot.rows)) return null;
  const rows = snapshot.rows.filter(
    (r) => (year === "all" || String(r.year) === year) && r.budget === budget,
  );
  if (!rows.length) return null;
  const total = { ...rows[0] };
  for (const r of rows.slice(1))
    for (const f of fields)
      if (f !== "year" && f !== "budget") total[f] += r[f];
  return { rows, total };
}
export function csv(rows: Row[]) {
  const columns = [
    "范围",
    "判据",
    "版本",
    "年度结果SHA256",
    "协议SHA256",
    ...fields,
    "net",
  ];
  return (
    "\uFEFF" +
    [
      columns,
      ...rows.map((r) => [
        scope,
        endpoint,
        version,
        source,
        protocol,
        ...fields.map((k) => r[k]),
        r.gain - r.lost,
      ]),
    ]
      .map((r) => r.join(","))
      .join("\r\n")
  );
}
