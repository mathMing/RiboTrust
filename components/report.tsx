"use client";

import { useRef, useState } from "react";
import {
  ArrowLeft,
  Download,
  FileText,
  History,
  Printer,
  Save,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { api } from "@/lib/api-client";
import type { ReportInput, ReportMeta, ReportRecord } from "@/lib/contracts";
import { useDemo, riskLabels, statusLabels } from "@/lib/demo";
import styles from "./report.module.css";

const defaultTitle = "蛋白质–RNA 复合物结构评估报告";
const sections = [
  { key: "overview", label: "可信度与风险分布" },
  { key: "dimensions", label: "分项评分" },
  { key: "reviews", label: "复核清单与备注" },
] as const;

// Export only the rendered, text-escaped article. The downloaded file is
// readable offline and carries no app scripts, browser state or coordinates.
function downloadReport(article: HTMLElement, id: string) {
  const html = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>RiboTrust · ${id} · 模拟数据报告</title>
<style>
body{max-width:760px;margin:4vw auto;padding:0 4vw;font:14px/1.65 system-ui,sans-serif;color:#162739;overflow-wrap:anywhere}
header,footer{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}
header,footer,h3{padding:9px 0;border-bottom:1px solid #b9d2d2;color:#0d7067}
header{border-bottom:2px solid #118377}header b{font-size:20px}
small{color:#94500e;border:1px solid #f1c78d;border-radius:4px;padding:2px 8px}
h2{font-size:23px;line-height:1.4;margin-bottom:10px}
article>p{margin:4px 0;color:#526379}article>p span+span{margin-left:16px}
article>p:last-of-type{font-size:13px;color:#79501d;border-left:3px solid #eeae58;background:#fffaef;padding:9px 12px;margin-top:15px}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:12px;background:#f1f7f9;border-radius:6px;padding:12px;text-align:center}
dl:has(svg){grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:12px 6%;text-align:left;padding:0;background:none}
dl:has(svg)>div{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:5px}
dt{color:#506276}dd{margin:0;font-weight:bold}dd span{font-size:12px;color:#526379}table{border-collapse:collapse;width:100%}
th,td{padding:8px 4px;text-align:left;border-bottom:1px solid #dae1e8;vertical-align:top}
th{background:#f1f6f8}td:nth-child(2),td:last-child{white-space:nowrap}
td p{white-space:pre-wrap;margin:4px 0;color:#49586c}
h3{break-after:avoid}tr,dl{break-inside:avoid}footer{margin-top:24px}
@media(max-width:540px){body{font-size:13px}table{font-size:12px}dl{grid-template-columns:repeat(2,1fr)}}
@media print{@page{size:A4 portrait;margin:14mm 15mm}body{margin:0;padding:0;font-size:12px;print-color-adjust:exact}}
</style></head><body>${article.outerHTML}</body></html>`;
  const url = URL.createObjectURL(
    new Blob([html], { type: "text/html;charset=utf-8" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `RiboTrust-${id}-模拟报告.html`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

function savedAt(record: ReportMeta) {
  return new Date(record.createdAt).toLocaleString("zh-CN", { hour12: false });
}

function failure(error: unknown) {
  return error instanceof Error
    ? error.message
    : "无法连接工作区数据库，请重试。";
}

function ReportHistory({
  structureId,
  disabled,
  onOpen,
  onDelete,
}: {
  structureId: string;
  disabled: boolean;
  onOpen: (record: ReportRecord) => void;
  onDelete: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [records, setRecords] = useState<ReportMeta[]>([]);
  const [pending, setPending] = useState<"list" | "read" | "delete" | null>(
    null,
  );
  const [removing, setRemoving] = useState<ReportMeta | null>(null);
  const [error, setError] = useState("");
  const request = useRef(0);

  async function load() {
    const token = ++request.current;
    setPending("list");
    setError("");
    setRecords([]);
    setRemoving(null);
    try {
      const { reports } = await api<{ reports: ReportMeta[] }>(
        "/api/assessments/" + structureId + "/reports",
      );
      if (token === request.current) setRecords(reports);
    } catch (e) {
      if (token === request.current) setError(failure(e));
    } finally {
      if (token === request.current) setPending(null);
    }
  }
  async function select(record: ReportMeta, action: "read" | "delete") {
    const token = ++request.current;
    setPending(action);
    setError("");
    const path = "/api/reports/" + encodeURIComponent(record.id);
    try {
      if (action === "delete") {
        await api(path, { method: "DELETE" });
        setRecords((rows) => rows.filter((row) => row.id !== record.id));
        setRemoving(null);
        onDelete(record.id);
      } else {
        const entry = await api<ReportRecord>(path);
        if (token !== request.current) return;
        onOpen(entry);
        setOpen(false);
      }
    } catch (e) {
      if (token === request.current) setError(failure(e));
    } finally {
      if (token === request.current) setPending(null);
    }
  }
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending === "delete") return;
        setOpen(next);
        if (next) void load();
        else request.current++;
      }}
    >
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          className={styles.historyTrigger}
        >
          <History size={15} />
          历史报告
        </button>
      </DialogTrigger>
      <DialogContent
        className={"modal-shell " + styles.history}
        showCloseButton={pending !== "delete"}
      >
        <DialogHeader>
          <DialogTitle>{removing ? "删除报告" : "历史报告"}</DialogTitle>
          <DialogDescription>
            {removing
              ? "删除后无法恢复，此操作不影响原始复核记录。"
              : structureId + " · 已保存的模拟报告保留当时的评分与所选章节。"}
          </DialogDescription>
        </DialogHeader>
        {removing ? (
          <>
            <div className={styles.record}>
              <strong>{removing.title}</strong>
              <small>{savedAt(removing)}</small>
            </div>
            <div className={styles.confirm}>
              <Button
                variant="outline"
                disabled={!!pending}
                onClick={() => {
                  setRemoving(null);
                  setError("");
                }}
              >
                取消
              </Button>
              <Button
                variant="destructive"
                disabled={!!pending}
                onClick={() => select(removing, "delete")}
              >
                {pending ? "正在删除…" : "确认删除"}
              </Button>
            </div>
          </>
        ) : (
          <div className={styles.entries}>
            {pending === "list" ? (
              <p role="status">正在读取历史报告…</p>
            ) : (
              !records.length && !error && <p>尚未保存报告</p>
            )}
            {records.map((record) => (
              <div className={styles.entry} key={record.id}>
                <button
                  className={styles.record}
                  aria-label={"查看 " + record.title}
                  disabled={!!pending}
                  onClick={() => select(record, "read")}
                >
                  <strong>{record.title}</strong>
                  <small>
                    {savedAt(record)}
                    {record.author && " · " + record.author}
                  </small>
                </button>
                <Button
                  size="icon"
                  variant="ghost"
                  className={styles.delete}
                  aria-label={"删除 " + record.title}
                  disabled={!!pending}
                  onClick={() => {
                    setError("");
                    setRemoving(record);
                  }}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            {pending === "read" && <p role="status">正在打开报告…</p>}
          </div>
        )}
        {error && (
          <p role="alert" className={styles.error}>
            {error}{" "}
            <button disabled={!!pending} onClick={load}>
              刷新列表
            </button>
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function Report() {
  const live = useDemo();
  const { structure } = live;
  const paper = useRef<HTMLElement>(null);
  const [draft, setDraft] = useState<ReportInput>({
    title: defaultTitle,
    author: "",
    sections: { overview: true, dimensions: true, reviews: true },
  });
  const [snapshot, setSnapshot] = useState<ReportRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const { title, author, sections: sectionsOn } = snapshot ?? draft;
  const locked = !!snapshot || saving;
  const { score, dimensions, sites } = snapshot?.assessment ?? live;
  const reviews = snapshot?.reviews ?? live.reviews;
  const labels = new Map(
    live.sites.map(({ key, chain, residue }) => [
      key,
      chain.id + " · " + residue.name + residue.seq,
    ]),
  );
  // Only residue names come from coordinates. Historical flags and reviews
  // must stay fixed even if the current assessment or queue changes.
  const issues = snapshot
    ? snapshot.assessment.issueKeys.flatMap((key) =>
        snapshot.assessment.sites.filter((site) => site.key === key),
      )
    : live.issues;
  const active = sections.filter(({ key }) => sectionsOn[key]);
  const reviewed = issues.filter(
    ({ key }) => (reviews[key]?.status ?? "pending") !== "pending",
  ).length;
  function viewSnapshot(record: ReportRecord | null) {
    setError("");
    setSnapshot(record);
  }
  async function save() {
    setSaving(true);
    setError("");
    try {
      const record = await api<ReportRecord>(
        "/api/assessments/" + structure.id + "/reports",
        {
          method: "POST",
          body: JSON.stringify({
            title: title.trim() || defaultTitle,
            author: author.trim(),
            sections: sectionsOn,
          }),
        },
      );
      viewSnapshot(record);
    } catch (e) {
      setError(failure(e));
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className={`demo-report ${styles.layout}`}>
      <aside className={`demo-card ${styles.options}`} aria-label="报告设置">
        <div className={styles.heading}>
          <h2>
            <SlidersHorizontal size={17} />
            {snapshot ? "报告快照" : "报告设置"}
          </h2>
          <ReportHistory
            structureId={structure.id}
            disabled={saving}
            onOpen={viewSnapshot}
            onDelete={(id) => {
              if (snapshot?.id === id) viewSnapshot(null);
            }}
          />
        </div>
        {snapshot && (
          <p role="status" className={styles.saved}>
            已保存报告 · {savedAt(snapshot)}
            <br />
            当前为只读快照，后续复核不会改动此版本。
          </p>
        )}
        <label className={styles.field}>
          报告标题
          <input
            value={title}
            maxLength={80}
            placeholder={defaultTitle}
            readOnly={locked}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
        </label>
        <label className={styles.field}>
          作者
          <input
            value={author}
            maxLength={48}
            placeholder="可选，填写姓名或团队"
            readOnly={locked}
            onChange={(e) => setDraft({ ...draft, author: e.target.value })}
          />
        </label>
        <fieldset>
          <legend>报告内容</legend>
          {sections.map(({ key, label }) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={sectionsOn[key]}
                disabled={locked || (active.length === 1 && sectionsOn[key])}
                onChange={() =>
                  setDraft({
                    ...draft,
                    sections: { ...sectionsOn, [key]: !sectionsOn[key] },
                  })
                }
              />
              {label}
            </label>
          ))}
        </fieldset>
        <div className={styles.actions}>
          {snapshot ? (
            <Button onClick={() => viewSnapshot(null)}>
              <ArrowLeft />
              返回编辑
            </Button>
          ) : (
            <Button disabled={saving || live.savingReview} onClick={save}>
              <Save />
              {saving ? "保存中…" : "保存报告"}
            </Button>
          )}
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            打印 / 保存 PDF
          </Button>
          <Button
            variant="outline"
            onClick={() =>
              paper.current && downloadReport(paper.current, structure.id)
            }
          >
            <Download />
            下载 HTML
          </Button>
        </div>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <p>
          {!snapshot &&
            "报告保存到工作区数据库，仅包含所选章节和已保存的复核内容。"}
          保存 PDF 时，请在打印窗口中选择“另存为 PDF”。
        </p>
      </aside>

      <section className={`demo-card ${styles.preview}`} aria-label="报告预览">
        <div className={styles.toolbar}>
          <h2>
            <FileText size={17} />
            {snapshot ? "历史报告预览" : "实时预览"}
          </h2>
          <span>A4 · 纵向</span>
        </div>
        <article ref={paper} className={styles.sheet} aria-label="科研报告正文">
          <header>
            <b>RiboTrust</b>
            <small>模拟数据 · 仅供演示</small>
          </header>
          <h2>{title.trim() || defaultTitle}</h2>
          <p className={styles.subject}>
            <b>{structure.id}</b>　{structure.title}
          </p>
          <p className={styles.meta}>
            {author.trim() && <span>作者　{author.trim()}</span>}
            {snapshot && <span>保存于　{savedAt(snapshot)}</span>}
            <span>
              链 {structure.chains.map((c) => c.id).join(" / ")}　共{" "}
              {sites.length} 个残基
            </span>
          </p>
          <p className={styles.notice}>
            评分、风险与复核条目均为模拟数据，未运行 AI
            模型。复核状态与备注来自当前工作区，仅供演示，不能作为科研结论。
          </p>
          {active.map(({ key, label }, index) => (
            <section key={key}>
              <h3>
                <span>0{index + 1}</span> {label}
              </h3>
              {key === "overview" && (
                <dl className={styles.stats}>
                  <div>
                    <dt>综合可信度</dt>
                    <dd>
                      {score}
                      <span> / 100</span>
                    </dd>
                  </div>
                  {(["low", "medium", "high"] as const).map((risk) => (
                    <div key={risk}>
                      <dt>{riskLabels[risk]}</dt>
                      <dd>
                        {sites.filter((s) => s.risk === risk).length}
                        <span> 个</span>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {key === "dimensions" && (
                <dl className={styles.scores}>
                  {dimensions.map(({ label, value }) => (
                    <div key={label}>
                      <dt>{label}</dt>
                      <dd>{value} / 100</dd>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 100 3"
                        preserveAspectRatio="none"
                        width="100%"
                        height="5"
                      >
                        <rect width="100" height="3" fill="#e4ebf1" rx="1.5" />
                        <rect
                          width={value}
                          height="3"
                          fill="#168879"
                          rx="1.5"
                        />
                      </svg>
                    </div>
                  ))}
                </dl>
              )}
              {key === "reviews" && (
                <>
                  <p className={styles.progress}>
                    已复核 {reviewed} / {issues.length} 项
                  </p>
                  <table>
                    <thead>
                      <tr>
                        <th>链与残基</th>
                        <th>风险</th>
                        <th>复核条目与备注</th>
                        <th>状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {issues.map(({ key, risk, issue }) => {
                        const review = reviews[key];
                        return (
                          <tr key={key}>
                            <td>{labels.get(key) ?? key}</td>
                            <td>{riskLabels[risk]}</td>
                            <td>
                              {issue?.title}
                              {review?.note && <p>备注　{review.note}</p>}
                            </td>
                            <td>{statusLabels[review?.status ?? "pending"]}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </>
              )}
            </section>
          ))}
          <footer>
            <span>RiboTrust　/　{structure.id}</span>
            <span>模拟数据 · 仅供演示</span>
          </footer>
        </article>
      </section>
    </div>
  );
}
