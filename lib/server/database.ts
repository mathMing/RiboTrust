import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { EXAMPLES, readStructure, type Structure } from "@/lib/structures";
import type { CatalogItem } from "@/lib/catalog";
import { buildFixture } from "./fixtures";

export const schemaVersion = 1;
const runtime = globalThis as typeof globalThis & {
  riboTrustDb?: DatabaseSync;
};

export function transaction<T>(db: DatabaseSync, write: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = write();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

// Both sample and upload metadata originate from the same file reader as the viewer.
export function insertStructure(
  db: DatabaseSync,
  owner: string | null,
  key: string,
  raw: Uint8Array,
  structure: Structure,
): CatalogItem {
  const { id, title, method, resolution, chains } = structure;
  const item: CatalogItem = {
    key,
    id,
    title,
    method,
    resolution,
    example: owner === null,
    addedAt: owner === null ? null : Date.now(),
    chains: chains.map((c) => ({
      id: c.id,
      type: c.type,
      color: c.color,
      length: c.residues.length,
    })),
    residues: chains.reduce((sum, c) => sum + c.residues.length, 0),
    atoms: chains.reduce(
      (sum, c) => sum + c.residues.reduce((n, r) => n + r.atoms.length, 0),
      0,
    ),
  };
  db.prepare(
    "INSERT INTO structures (key,owner,display_id,title,method,resolution,chains,residues,atoms,added_at) VALUES (?,?,?,?,?,?,?,?,?,?)",
  ).run(
    key,
    owner,
    id,
    title,
    method,
    resolution,
    JSON.stringify(item.chains),
    item.residues,
    item.atoms,
    item.addedAt,
  );
  db.prepare(
    "INSERT INTO structure_files(structure_key,content) VALUES (?,?)",
  ).run(key, raw);
  return item;
}

function migrate(db: DatabaseSync) {
  const version = Number(db.prepare("PRAGMA user_version").get()!.user_version);
  if (version > schemaVersion)
    throw new Error("数据库版本高于当前应用，请使用匹配版本。");
  if (version === 0) {
    db.exec(readFileSync(join(process.cwd(), "db", "001_initial.sql"), "utf8"));
    for (const example of EXAMPLES) {
      const content = readFileSync(
        join(process.cwd(), "public", "structures", example.id + ".pdb"),
      );
      const data = readStructure(content.toString("utf8"), example.id, example);
      insertStructure(db, null, example.id, content, data);
      db.prepare(
        "INSERT INTO assessments(structure_key,payload) VALUES (?,?)",
      ).run(example.id, JSON.stringify(buildFixture(data)));
    }
    db.exec("PRAGMA user_version = 1");
  }
}

export function database() {
  if (runtime.riboTrustDb) return runtime.riboTrustDb;
  const name = process.env.RIBOTRUST_DB_NAME || "ribotrust.sqlite";
  if (!/^[a-zA-Z0-9_-]+\.sqlite$/.test(name))
    throw new Error("RIBOTRUST_DB_NAME 无效。");
  const dir = join(process.cwd(), "data");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(join(dir, name), {
    allowExtension: false,
    enableForeignKeyConstraints: true,
  });
  try {
    db.exec("PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;");
    transaction(db, () => migrate(db));
    runtime.riboTrustDb = db;
    return db;
  } catch (err) {
    db.close();
    throw err;
  }
}
