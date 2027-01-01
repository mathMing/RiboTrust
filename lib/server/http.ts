import { createHash, randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import type { DatabaseSync } from "node:sqlite";
import { database } from "./database";
import { workspaceOrigin } from "./origin";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
interface Context {
  request: NextRequest;
  db: DatabaseSync;
  owner: string;
  params: Record<string, string>;
}
type Handler = (ctx: Context) => Response | Promise<Response>;
const hash = (token: string) =>
  createHash("sha256").update(token).digest("hex");

function checkOrigin(request: NextRequest) {
  const expected = workspaceOrigin(
    request.headers.get("host"),
    request.nextUrl.protocol,
    process.env.RIBOTRUST_ORIGIN,
  );
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  if (
    !expected ||
    (site && !["same-origin", "none"].includes(site)) ||
    (origin && origin !== expected)
  ) {
    throw new ApiError(403, "只允许本站访问当前工作区。");
  }
}

function workspaceCookie(request: NextRequest) {
  const host = request.headers.get("host")!;
  return "ribotrust_ws_" + (host.match(/:(\d+)$/)?.[1] ?? "default");
}

function lookup(db: DatabaseSync, token?: string) {
  if (!token || !/^[0-9a-f-]{36}$/i.test(token)) return null;
  const owner = hash(token);
  return db.prepare("SELECT 1 FROM workspaces WHERE id=?").get(owner)
    ? owner
    : null;
}

function openSession({ db, request }: Context) {
  const cookie = workspaceCookie(request);
  const active = request.cookies.get(cookie)?.value;
  const token = lookup(db, active) ? active! : randomUUID();
  if (token !== active)
    db.prepare("INSERT INTO workspaces(id,created_at) VALUES(?,?)").run(
      hash(token),
      Date.now(),
    );
  const response = NextResponse.json({ ready: true });
  response.cookies.set(cookie, token, {
    httpOnly: true,
    sameSite: "strict",
    path: "/api",
    secure:
      workspaceOrigin(
        request.headers.get("host"),
        request.nextUrl.protocol,
        process.env.RIBOTRUST_ORIGIN,
      )?.startsWith("https://") === true,
    maxAge: 60 * 60 * 24 * 365,
  });
  return response;
}

function noCache(response: Response) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}

export function route(
  handler: Handler,
  access: "workspace" | "public" = "workspace",
) {
  return async function endpoint(
    request: NextRequest,
    context: { params: Promise<Record<string, string>> },
  ) {
    try {
      checkOrigin(request);
      const db = database();
      const owner =
        access === "public"
          ? ""
          : lookup(db, request.cookies.get(workspaceCookie(request))?.value);
      if (owner === null)
        throw new ApiError(
          401,
          "工作区会话不可用，请允许本站 Cookie 并刷新页面。",
        );
      const params = await context.params;
      return noCache(await handler({ db, owner, request, params }));
    } catch (err) {
      if (err instanceof ApiError)
        return noCache(
          Response.json(
            { error: { message: err.message } },
            { status: err.status },
          ),
        );
      // Do not log request bodies, file names, cookies, or review text.
      console.error(
        "[RiboTrust] API failure",
        err instanceof Error ? err.name : "unknown",
        err instanceof Error && "code" in err ? err.code : "",
      );
      return noCache(
        Response.json(
          {
            error: {
              message: "工作区数据库暂时不可用，请检查服务日志和数据目录权限。",
            },
          },
          { status: 500 },
        ),
      );
    }
  };
}
export const session = route(openSession, "public");

export function checkLength(request: Request, max: number) {
  const value = request.headers.get("content-length");
  if (!value || !/^\d+$/.test(value)) throw new ApiError(411, "缺少请求长度。");
  if (Number(value) > max) throw new ApiError(413, "提交内容超过大小限制。");
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
export async function jsonBody(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  )
    throw new ApiError(415, "请使用 JSON 格式。");
  checkLength(request, 16384);
  const data: unknown = await request.json().catch(() => null);
  if (!isObject(data)) throw new ApiError(400, "请求格式不正确。");
  return data;
}
