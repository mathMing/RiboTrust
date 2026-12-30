"use client";

let session: Promise<void> | undefined;

async function fetchLocal(path: string, init: RequestInit = {}) {
  if (!path.startsWith("/api/")) throw new Error("仅支持当前站点的接口。");
  const headers = new Headers(init.headers);
  if (typeof init.body === "string" && !headers.has("content-type"))
    headers.set("content-type", "application/json");
  let response: Response;
  try {
    response = await fetch(path, {
      ...init,
      headers,
      credentials: "same-origin",
      mode: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: init.signal ?? AbortSignal.timeout(45000),
    });
  } catch (e) {
    if (init.signal?.aborted) throw e;
    throw new Error("无法连接本机服务，请确认服务已启动并重试。");
  }
  if (!response.ok) {
    const result = await response.json().catch(() => null);
    if (response.status === 401) session = undefined;
    throw new Error(
      result?.error?.message || "本机服务暂时不可用，请稍后重试。",
    );
  }
  return response;
}

async function openWorkspace() {
  const connect = async () => {
    await fetchLocal("/api/session");
  };
  // The first two tabs may be opened together without a workspace cookie.
  if (navigator.locks)
    await navigator.locks.request("ribotrust-workspace", connect);
  else await connect();
}
async function request(path: string, init?: RequestInit) {
  session ??= openWorkspace().catch((error) => {
    session = undefined;
    throw error;
  });
  await session;
  return fetchLocal(path, init);
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init);
  return response.json() as Promise<T>;
}

export async function apiBytes(path: string): Promise<ArrayBuffer> {
  const response = await request(path);
  return response.arrayBuffer();
}
