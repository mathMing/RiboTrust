import { randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import type { CatalogItem } from "@/lib/catalog";
import { readStructure } from "@/lib/structures";
import { insertStructure, transaction } from "./database";
import { ApiError, checkLength } from "./http";

export function favorites(db: DatabaseSync, owner: string) {
  return db
    .prepare(
      "SELECT structure_key FROM favorites WHERE owner=? ORDER BY rowid DESC",
    )
    .all(owner)
    .map((row) => String(row.structure_key));
}
export function recent(db: DatabaseSync, owner: string) {
  return db
    .prepare(
      "SELECT structure_key FROM recent WHERE owner=? ORDER BY sequence DESC",
    )
    .all(owner)
    .map((row) => String(row.structure_key));
}

export function catalog(db: DatabaseSync, owner: string) {
  const rows = db
    .prepare(
      `SELECT key,display_id AS id,title,method,resolution,chains,residues,atoms,added_at AS addedAt
 FROM structures WHERE owner IS NULL OR owner=? ORDER BY owner IS NULL DESC,added_at DESC,rowid`,
    )
    .all(owner);
  const items = rows.map((r) => ({
    ...r,
    chains: JSON.parse(String(r.chains)),
    example: r.addedAt === null,
  })) as CatalogItem[];
  return { items, favorites: favorites(db, owner), recent: recent(db, owner) };
}

function requireVisible(db: DatabaseSync, owner: string, key: string) {
  if (
    !db
      .prepare(
        "SELECT 1 FROM structures WHERE key=? AND (owner=? OR owner IS NULL)",
      )
      .get(key, owner)
  )
    throw new ApiError(404, "结构不存在或已移除。");
}
export function setFavorite(
  db: DatabaseSync,
  owner: string,
  key: string,
  flag: unknown,
) {
  if (typeof flag !== "boolean") throw new ApiError(400, "请提供收藏状态。");
  return transaction(db, () => {
    requireVisible(db, owner, key);
    if (flag)
      db.prepare(
        "INSERT INTO favorites(owner,structure_key) VALUES(?,?) ON CONFLICT DO NOTHING",
      ).run(owner, key);
    else
      db.prepare("DELETE FROM favorites WHERE owner=? AND structure_key=?").run(
        owner,
        key,
      );
    return { favorites: favorites(db, owner) };
  });
}
export function recordVisit(db: DatabaseSync, owner: string, key: string) {
  return transaction(db, () => {
    requireVisible(db, owner, key);
    db.prepare("DELETE FROM recent WHERE owner=? AND structure_key=?").run(
      owner,
      key,
    );
    db.prepare(
      "INSERT INTO recent(owner,structure_key,viewed_at) VALUES(?,?,?)",
    ).run(owner, key, Date.now());
    db.prepare(
      "DELETE FROM recent WHERE owner=? AND sequence NOT IN (SELECT sequence FROM recent WHERE owner=? ORDER BY sequence DESC LIMIT 12)",
    ).run(owner, owner);
    return { recent: recent(db, owner) };
  });
}
export function fileContents(db: DatabaseSync, owner: string, key: string) {
  const row = db
    .prepare(
      "SELECT f.content FROM structure_files f JOIN structures s ON s.key=f.structure_key WHERE s.key=? AND (s.owner IS NULL OR s.owner=?)",
    )
    .get(key, owner);
  if (!row) throw new ApiError(404, "结构不存在或已移除。");
  return new Response(new Uint8Array(row.content as Uint8Array), {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": "attachment",
    },
  });
}
export function removeStructure(db: DatabaseSync, owner: string, key: string) {
  const result = db
    .prepare("DELETE FROM structures WHERE key=? AND owner=?")
    .run(key, owner);
  if (result.changes === 0) {
    requireVisible(db, owner, key);
    throw new ApiError(403, "内置示例无法移除。");
  }
  return { ok: true };
}
const maxFile = 20 * 1024 * 1024;
export async function upload(
  db: DatabaseSync,
  owner: string,
  request: Request,
) {
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data;"))
    throw new ApiError(415, "请使用表单上传结构文件。");
  checkLength(request, maxFile + 65536);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (
    !(file instanceof File) ||
    !form ||
    Array.from(form.entries()).length !== 1
  )
    throw new ApiError(400, "一次请求需要一个结构文件。");
  if (!file.size) throw new ApiError(400, "文件为空。");
  if (file.size > maxFile) throw new ApiError(413, "文件超过 20 MB。");
  if (
    file.name.length > 255 ||
    /[\\/\x00-\x1f]/.test(file.name) ||
    !/[.](pdb|ent|cif|mmcif)$/i.test(file.name)
  )
    throw new ApiError(415, "请使用 PDB、ENT、CIF 或 mmCIF 文件。");
  const raw = new Uint8Array(await file.arrayBuffer());
  let structure;
  try {
    structure = readStructure(new TextDecoder().decode(raw), file.name);
  } catch (error) {
    throw new ApiError(
      422,
      error instanceof Error && error.constructor === Error
        ? error.message
        : "无法解析这个结构文件。",
    );
  }
  return transaction(db, () =>
    insertStructure(db, owner, "local-" + randomUUID(), raw, structure),
  );
}
