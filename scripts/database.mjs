import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";

const command = process.argv[2];
if (!["backup", "check"].includes(command))
  throw new Error("使用 npm run db:check 或 npm run db:backup");
const name = process.env.RIBOTRUST_DB_NAME || "ribotrust.sqlite";
if (!/^[a-zA-Z0-9_-]+\.sqlite$/.test(name))
  throw new Error("RIBOTRUST_DB_NAME 无效。");
const path = join("data", name);
if (!existsSync(path))
  throw new Error("请先启动网站并访问 /api/health，完成数据库初始化。");
function check(db) {
  const result = db.prepare("PRAGMA quick_check").all();
  if (
    result.length !== 1 ||
    result[0].quick_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").all().length
  )
    throw new Error("数据库完整性检查未通过");
  console.log(
    "数据库已通过完整性与外键检查",
    db.prepare("PRAGMA user_version").get(),
  );
}
const db = new DatabaseSync(path, { readOnly: true });
try {
  check(db);
  if (command === "backup") {
    const output = join(
      "data",
      "backups",
      name.replace(".sqlite", "") + "-" + Date.now() + ".sqlite",
    );
    mkdirSync(join("data", "backups"), { recursive: true });
    if (existsSync(output)) throw new Error("备份已存在");
    db.prepare("VACUUM INTO ?").run(output);
    const copy = new DatabaseSync(output, { readOnly: true });
    try {
      check(copy);
    } finally {
      copy.close();
    }
    console.log("已备份", output);
  } else {
    for (const table of [
      "workspaces",
      "structures",
      "structure_files",
      "assessments",
      "favorites",
      "recent",
      "reviews",
      "reports",
    ]) {
      console.log(
        table,
        db.prepare("SELECT count(*) AS n FROM " + table).get().n,
      );
    }
  }
} finally {
  db.close();
}
