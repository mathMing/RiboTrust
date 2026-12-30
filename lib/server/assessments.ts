import { randomUUID } from "node:crypto";
import type { DatabaseSync, SQLOutputValue } from "node:sqlite";
import type {
  AssessmentDTO,
  ReportInput,
  ReportMeta,
  ReportRecord,
} from "@/lib/contracts";
import type { ReviewMap, ReviewStatus } from "@/lib/demo";
import { transaction } from "./database";
import { ApiError, isObject } from "./http";

export function assessment(db: DatabaseSync, id: string): AssessmentDTO {
  const row = db
    .prepare("SELECT payload FROM assessments WHERE structure_key=?")
    .get(id);
  if (!row) throw new ApiError(404, "该结构没有模拟评估记录。请选择内置样例。");
  return JSON.parse(String(row.payload));
}

export function readReviews(
  db: DatabaseSync,
  owner: string,
  id: string,
): ReviewMap {
  const keys = assessment(db, id).issueKeys;
  const rows = db
    .prepare(
      "SELECT site_key,status,note,updated_at FROM reviews WHERE owner=? AND structure_key=?",
    )
    .all(owner, id);
  const result: ReviewMap = {};
  for (const row of rows) {
    const key = String(row.site_key);
    if (keys.includes(key))
      result[key] = {
        status: row.status as ReviewStatus,
        note: String(row.note),
        updatedAt: Number(row.updated_at),
      };
  }
  return result;
}

export function saveReview(
  db: DatabaseSync,
  owner: string,
  id: string,
  key: string,
  input: Record<string, unknown>,
) {
  const { status, note } = input;
  if (
    typeof status !== "string" ||
    !["pending", "confirmed", "dismissed"].includes(status) ||
    typeof note !== "string" ||
    note.length > 500
  )
    throw new ApiError(400, "请选择有效的复核状态，备注不能超过 500 字。");
  return transaction(db, () => {
    if (!assessment(db, id).issueKeys.includes(key))
      throw new ApiError(404, "该残基没有预设复核项。");
    db.prepare(
      `INSERT INTO reviews(owner,structure_key,site_key,status,note,updated_at) VALUES (?,?,?,?,?,?)
  ON CONFLICT(owner,structure_key,site_key) DO UPDATE SET status=excluded.status,note=excluded.note,updated_at=excluded.updated_at`,
    ).run(owner, id, key, status, note, Date.now());
    return readReviews(db, owner, id);
  });
}

function validateReport(input: Record<string, unknown>): ReportInput {
  const { title, author, sections } = input;
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 80 ||
    typeof author !== "string" ||
    author.length > 48
  )
    throw new ApiError(400, "报告标题不能为空且最多 80 字，作者最多 48 字。");
  if (
    !isObject(sections) ||
    typeof sections.overview !== "boolean" ||
    typeof sections.dimensions !== "boolean" ||
    typeof sections.reviews !== "boolean" ||
    !(sections.overview || sections.dimensions || sections.reviews)
  )
    throw new ApiError(400, "请至少选择一个有效章节。");
  return {
    title: title.trim(),
    author: author.trim(),
    sections: {
      overview: sections.overview,
      dimensions: sections.dimensions,
      reviews: sections.reviews,
    },
  };
}

type Row = Record<string, SQLOutputValue>;
function summary(row: Row): ReportMeta {
  return {
    id: String(row.id),
    structureId: String(row.structure_key),
    title: String(row.title),
    author: String(row.author),
    sections: JSON.parse(String(row.sections)),
    createdAt: Number(row.created_at),
    mock: true,
  };
}
export function report(
  db: DatabaseSync,
  owner: string,
  id: string,
): ReportRecord {
  const row = db
    .prepare("SELECT * FROM reports WHERE id=? AND owner=?")
    .get(id, owner);
  if (!row) throw new ApiError(404, "报告不存在或已删除。");
  return {
    ...summary(row),
    assessment: JSON.parse(String(row.assessment_snapshot)),
    reviews: JSON.parse(String(row.reviews_snapshot)),
  };
}
export function listReports(
  db: DatabaseSync,
  owner: string,
  structureId: string,
) {
  assessment(db, structureId);
  return db
    .prepare(
      "SELECT id,structure_key,title,author,sections,created_at FROM reports WHERE owner=? AND structure_key=? ORDER BY created_at DESC,rowid DESC",
    )
    .all(owner, structureId)
    .map(summary);
}
export function saveReport(
  db: DatabaseSync,
  owner: string,
  structureId: string,
  input: Record<string, unknown>,
) {
  const { title, author, sections } = validateReport(input);
  return transaction(db, () => {
    // The client can choose sections but never supply scores or review snapshots.
    const data = assessment(db, structureId);
    const reviews = sections.reviews ? readReviews(db, owner, structureId) : {};
    const id = randomUUID();
    db.prepare(
      `INSERT INTO reports(id,owner,structure_key,title,author,sections,created_at,assessment_snapshot,reviews_snapshot)
   VALUES (?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      owner,
      structureId,
      title,
      author,
      JSON.stringify(sections),
      Date.now(),
      JSON.stringify(data),
      JSON.stringify(reviews),
    );
    return report(db, owner, id);
  });
}
export function removeReport(db: DatabaseSync, owner: string, id: string) {
  const result = db
    .prepare("DELETE FROM reports WHERE id=? AND owner=?")
    .run(id, owner);
  if (!result.changes) throw new ApiError(404, "报告不存在或已删除。");
  return { ok: true };
}
