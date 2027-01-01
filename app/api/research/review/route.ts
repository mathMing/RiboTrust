import {
  years,
  budgets,
  evidence,
  csv,
  scope,
  endpoint,
  version,
  source,
  protocol,
} from "@/lib/research";

export function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const year = q.get("year") ?? "all",
    budget = q.get("budget") ?? "50",
    format = q.get("format") ?? "json";
  if (
    [...q.keys()].some(
      (k) =>
        !["year", "budget", "format"].includes(k) || q.getAll(k).length !== 1,
    ) ||
    !years.includes(year) ||
    !budgets.map(String).includes(budget) ||
    !["json", "csv"].includes(format)
  )
    return Response.json(
      { error: "仅支持指定存档年、预算和导出格式" },
      { status: 400 },
    );
  const result = evidence(year, Number(budget));
  if (!result)
    return Response.json({ error: "研究数据校验失败" }, { status: 503 });
  if (format === "csv")
    return new Response(csv(result.rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="RiboTrust-' + year + "-" + budget + '.csv"',
      },
    });
  return Response.json({
    year,
    budget: Number(budget),
    scope,
    endpoint,
    version,
    source,
    protocol,
    rows: result.rows,
  });
}
