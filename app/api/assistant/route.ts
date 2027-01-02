// 本地 Next 服务代理到同机只读问答进程，公网静态站由 Nginx 转发同一路径。
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (
    origin &&
    origin !== new URL(req.url).protocol + "//" + req.headers.get("host")
  )
    return Response.json({ error: "请从本站提交问题。" }, { status: 403 });
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    !Number(req.headers.get("content-length")) ||
    Number(req.headers.get("content-length")) > 1024
  )
    return Response.json(
      { error: "请提交 1 KB 以内的 JSON。" },
      { status: 400 },
    );
  try {
    const res = await fetch("http://127.0.0.1:3429/api/assistant", {
      method: "POST",
      body: await req.text(),
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(12000),
      redirect: "error",
    });
    return Response.json(await res.json(), {
      status: res.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      { error: "问答服务暂不可用，请稍后重试或查看科研证据。" },
      { status: 503 },
    );
  }
}
