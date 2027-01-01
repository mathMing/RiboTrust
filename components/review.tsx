"use client";

import Link from "next/link";
import { useEffect, useState, useRef } from "react";
import {
  ArrowUpRight,
  Check,
  CircleCheck,
  CircleDashed,
  CircleMinus,
  ClipboardCheck,
  FileText,
  Grid2X2,
  Save,
  Sparkles,
} from "lucide-react";
import {
  useDemo,
  riskColors,
  riskLabels,
  statusLabels,
  type ReviewEntry,
  type ReviewStatus,
  type Site,
} from "@/lib/demo";
import styles from "./review.module.css";

const verdicts = [
  { status: "pending", icon: CircleDashed },
  { status: "confirmed", icon: CircleCheck },
  { status: "dismissed", icon: CircleMinus },
] as const;
type Draft = Pick<ReviewEntry, "status" | "note">;
type Filter = "all" | "pending" | "done";
const empty: Draft = { status: "pending", note: "" };
const residueLabel = (site: Site) =>
  site.chain.id + " · " + site.residue.name + " " + site.residue.seq;

// Read the browser-only version as an optional draft source. Never write it
// to the workspace unless the user explicitly loads and then saves a draft.
function legacyDrafts(id: string, issues: Site[]) {
  const entries: Record<string, Draft> = {};
  for (const site of issues) {
    try {
      const raw = localStorage.getItem(
        "ribotrust.demo.v1." + id + "." + site.key,
      );
      if (!raw) continue;
      const entry: Draft = JSON.parse(raw);
      if (
        entry &&
        typeof entry.status === "string" &&
        Object.hasOwn(statusLabels, entry.status) &&
        typeof entry.note === "string" &&
        entry.note.length <= 500 &&
        (entry.note || entry.status !== "pending")
      ) {
        entries[site.key] = { status: entry.status, note: entry.note };
      }
    } catch {
      // The server workspace is still usable without local storage.
    }
  }
  return entries;
}

function Segment({ sites, current }: { sites: Site[]; current: Site }) {
  const chain = sites.filter((s) => s.chain.id === current.chain.id);
  const index = chain.findIndex((s) => s.key === current.key);
  const start = Math.max(0, Math.min(index - 6, chain.length - 13));
  const segment = chain.slice(start, start + 13);
  return (
    <div className={styles.segment}>
      <div className={styles.between}>
        <span>
          {current.chain.type === "protein" ? "蛋白质" : "RNA"} · 链{" "}
          {current.chain.id}
        </span>
        <span>
          模拟风险强度{" "}
          <b style={{ color: riskColors[current.risk] }}>{current.value}</b> /
          100
        </span>
      </div>
      <div
        className={styles.track}
        role="img"
        aria-label={"局部序列，当前残基 " + residueLabel(current)}
      >
        {segment.map((site) => (
          <div
            key={site.key}
            data-current={site.key === current.key}
            style={{ color: riskColors[site.risk] }}
            title={
              residueLabel(site) +
              " · " +
              riskLabels[site.risk] +
              " " +
              site.value
            }
          >
            <b>{site.residue.letter}</b>
            <span>{site.residue.seq}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Review() {
  const {
    structure,
    issues,
    sites,
    selected,
    reviews,
    saveReview,
    href,
    savingReview,
  } = useDemo();
  const [legacy] = useState(() => legacyDrafts(structure.id, issues));
  const [saveError, setSaveError] = useState("");
  const [key, setKey] = useState(selected?.key);
  const [filter, setFilter] = useState<Filter>("all");
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [saved, setSaved] = useState("");
  const panel = useRef<HTMLElement>(null);
  const currentRow = useRef<HTMLButtonElement>(null);
  const statusOf = (site: Site): ReviewStatus =>
    reviews[site.key]?.status ?? "pending";
  const pending = issues.filter((s) => statusOf(s) === "pending");
  const done = issues.length - pending.length;
  const filtered =
    filter === "all"
      ? issues
      : filter === "pending"
        ? pending
        : issues.filter((s) => statusOf(s) !== "pending");
  const active = filtered.find((s) => s.key === key) ?? filtered[0];
  const record = active && reviews[active.key];
  const draft = active && (drafts[active.key] ?? record ?? empty);

  useEffect(() => {
    // A heatmap deep link can open a row below the mobile queue's fold.
    const row = currentRow.current;
    const list = row?.parentElement;
    if (!row || !list || list.scrollHeight <= list.clientHeight) return;
    const bounds = list.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    if (rect.top < bounds.top) list.scrollTop += rect.top - bounds.top;
    if (rect.bottom > bounds.bottom)
      list.scrollTop += rect.bottom - bounds.bottom;
  }, [active?.key, filter]);

  function changed(site: Site) {
    const entry = reviews[site.key] ?? empty;
    const local = drafts[site.key];
    return (
      local && (local.status !== entry.status || local.note !== entry.note)
    );
  }
  function edit(change: Partial<Draft>) {
    setSaved("");
    setSaveError("");
    setDrafts((prev) => ({ ...prev, [active.key]: { ...draft, ...change } }));
  }
  async function save() {
    setSaveError("");
    setSaved("");
    try {
      await saveReview(active, draft.status, draft.note);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "工作区数据库未能保存复核记录。",
      );
      return;
    }
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[active.key];
      return next;
    });
    setKey(active.key);
    setSaved(residueLabel(active));
  }
  function choose(site: Site) {
    setKey(site.key);
    setSaveError("");
    setSaved("");
    if (window.matchMedia("(max-width: 800px)").matches) {
      panel.current?.scrollIntoView({ block: "start" });
    }
  }
  return (
    <div className={styles.layout}>
      <section className={"demo-card " + styles.queue} aria-label="复核队列">
        <div className={styles.queueHead}>
          <div className={styles.between}>
            <h2>
              <ClipboardCheck size={17} />
              复核队列
            </h2>
            <span>
              已复核 <b>{done}</b> / {issues.length}
            </span>
          </div>
          <div className={styles.progress} aria-hidden="true">
            {issues.map((s, i) => (
              <i key={s.key} data-done={i < done} />
            ))}
          </div>
          <div
            className={styles.filters}
            role="group"
            aria-label="筛选复核状态"
          >
            {(
              [
                ["all", "全部", issues.length],
                ["pending", "待复核", pending.length],
                ["done", "已复核", done],
              ] as const
            ).map(([value, label, count]) => (
              <button
                key={value}
                aria-pressed={filter === value}
                disabled={savingReview}
                onClick={() => {
                  setFilter(value);
                  setSaved("");
                  setSaveError("");
                }}
              >
                {label} <span>{count}</span>
              </button>
            ))}
          </div>
        </div>
        <div className={styles.rows}>
          {filtered.map((s) => (
            <button
              key={s.key}
              ref={active.key === s.key ? currentRow : undefined}
              onClick={() => choose(s)}
              disabled={savingReview}
              aria-pressed={active.key === s.key}
            >
              <i style={{ backgroundColor: riskColors[s.risk] }} />
              <span>
                <b>{s.issue?.title}</b>
                <small>
                  {residueLabel(s)}{" "}
                  <span style={{ color: riskColors[s.risk] }}>
                    {riskLabels[s.risk]}
                  </span>
                </small>
              </span>
              <em data-state={changed(s) ? "draft" : statusOf(s)}>
                {changed(s) ? "未保存" : statusLabels[statusOf(s)]}
              </em>
            </button>
          ))}
          {!active && (
            <p className={styles.empty}>
              {filter === "done" ? "还没有已复核的条目" : "全部条目已复核"}
            </p>
          )}
        </div>
      </section>
      <div className={styles.right}>
        {active ? (
          <section
            className={"demo-card " + styles.panel}
            ref={panel}
            aria-label="复核详情"
          >
            <div className={styles.between}>
              <h2>
                {residueLabel(active)}{" "}
                <span
                  className="demo-pill"
                  style={{ color: riskColors[active.risk] }}
                >
                  {riskLabels[active.risk]}
                </span>
              </h2>
              <Link className={styles.link} href={href("heatmap", active)}>
                <Grid2X2 size={14} />
                热图定位
                <ArrowUpRight size={14} />
              </Link>
            </div>
            <Segment sites={sites} current={active} />
            <div className={styles.explain}>
              <h3>
                <Sparkles size={16} />
                {active.issue?.title}
                <small>模拟提示</small>
              </h3>
              <p>{active.issue?.detail}</p>
            </div>
            {!record && !changed(active) && legacy[active.key] && (
              <div className="demo-warning mt-4">
                旧版浏览器记录可载入为草稿。点击“保存复核”后才会写入工作区数据库。
                <button
                  className="demo-btn"
                  disabled={savingReview}
                  onClick={() => edit(legacy[active.key])}
                >
                  载入旧版备注
                </button>
              </div>
            )}
            <fieldset disabled={savingReview}>
              <legend>人工判定</legend>
              <div className={styles.options}>
                {verdicts.map(({ status, icon: Icon }) => (
                  <button
                    key={status}
                    aria-pressed={draft.status === status}
                    onClick={() => edit({ status })}
                  >
                    <Icon size={16} />
                    {statusLabels[status]}
                  </button>
                ))}
              </div>
            </fieldset>
            <div className={styles.between}>
              <label htmlFor="review-note">复核备注</label>
              <span>{draft.note.length} / 500</span>
            </div>
            <textarea
              id="review-note"
              maxLength={500}
              rows={3}
              placeholder="记录判断依据或需要进一步核对的内容（可选）"
              value={draft.note}
              disabled={savingReview}
              onChange={(e) => edit({ note: e.target.value })}
            />
            {saveError && (
              <p className="demo-warning" role="alert">
                {saveError} 草稿已保留，请重试。
              </p>
            )}
            <div className={styles.between}>
              <span>
                {changed(active)
                  ? "未保存的更改"
                  : record
                    ? "更新于 " +
                      new Date(record.updatedAt).toLocaleString("zh-CN")
                    : "保存至工作区数据库并同步至报告"}
              </span>
              <button
                className="demo-btn primary"
                onClick={save}
                disabled={savingReview || !changed(active)}
              >
                <Save size={15} />
                {savingReview ? "正在保存…" : "保存复核"}
              </button>
            </div>
          </section>
        ) : (
          <div className={"demo-card " + styles.blank}>
            <ClipboardCheck size={36} />
            <p>
              {filter === "done"
                ? "选取待复核条目，保存人工判定。"
                : "可在报告中查看全部复核记录。"}
            </p>
            <button className="demo-btn" onClick={() => setFilter("all")}>
              查看全部条目
            </button>
          </div>
        )}
        <div className={styles.between}>
          <span role="status" className={styles.saved}>
            {saved && (
              <>
                <Check size={14} />
                {saved} 已保存
              </>
            )}
            {!savingReview &&
              issues.some(changed) &&
              "请先保存，离开页面将丢弃草稿"}
          </span>
          <Link
            className="demo-btn"
            aria-disabled={savingReview}
            onClick={(e) => {
              if (savingReview) e.preventDefault();
            }}
            href={href("reports")}
          >
            <FileText size={15} />
            生成科研报告
          </Link>
        </div>
      </div>
    </div>
  );
}
