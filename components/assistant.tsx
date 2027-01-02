"use client";
import Link from "next/link";
import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ArrowRight,
  BookOpen,
  ChartColumnIncreasing,
  MessageCircleQuestion,
  LoaderCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { years, budgets } from "@/lib/research";

type Result = {
  answer: string;
  scope: string;
  label: string;
  unit: string;
  formula: string;
  year: number;
  budget: number;
  context: string;
  status: string;
  raw: string;
  model: string | null;
  version: string;
  stats: {
    base: number;
    hits: number;
    fail: number;
    gain: number;
    lost: number;
    k: number;
    n: number;
    changed: number;
    miss: number;
    recall: number;
    precision: number;
  };
};
const examples = [
  ["半额漏查", "五年合计，50% 预算下还漏查了多少个失败目标？"],
  ["七成命中率", "五年合计，70% 预算的命中率是多少？"],
  ["2026 年净增", "2026 年五成预算，净增检出几个？"],
  ["2024 年召回率", "2024 年 50% 预算下的召回率是多少？"],
];
async function query(q: string, signal?: AbortSignal): Promise<Result> {
  const response = await fetch("/api/assistant", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q }),
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(16000)])
      : AbortSignal.timeout(16000),
  });
  if (response.status === 429) throw Error("请求较多，请稍等几秒再试。");
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw Error("问答服务暂不可用，请稍后重试。");
  const data = await response.json();
  if (!response.ok)
    throw Error(
      typeof data.error === "string"
        ? data.error
        : "暂时无法查询，请稍后重试。",
    );
  return data;
}

function Answer({ data: d }: { data: Result }) {
  const s = d.stats;
  return (
    <div className="qa-grid">
      <section>
        <div className="qa-row">
          <h2>{d.label}</h2>
          <span>{d.scope}</span>
        </div>
        <div className="qa-number">
          <strong>{d.answer}</strong> {d.unit}
        </div>
        <div className="qa-formula">{d.formula}</div>
        <div className="qa-source">
          <h3>
            <BookOpen size={16} /> 检索证据
          </h3>
          <p>{d.context}</p>
          <span>
            年度汇总 v{d.version} · {s.n} 个评测目标
          </span>
        </div>
        <details open>
          <summary>{d.status}</summary>
          <p>
            {d.model ? (
              <>
                模型原文　<code>{d.raw || "（空）"}</code>
                <br />
                {d.model}
              </>
            ) : (
              "本次直接使用年度汇总表。"
            )}
          </p>
        </details>
      </section>
      <section>
        <div className="qa-row">
          <h2>
            <ChartColumnIncreasing size={18} />
            同预算下的检出情况
          </h2>
          <span>共 {s.k} 个名额</span>
        </div>
        <dl>
          {[
            ["失败总数", s.fail],
            ["找回", s.gain],
            ["损失", s.lost],
            ["漏查", s.miss],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {[s.base, s.hits].map((hits, i) => {
          const rate = ((100 * hits) / s.fail).toFixed(1) + "%";
          return (
            <div className="qa-bar" key={i}>
              <div className="qa-row">
                <b>{i ? "分歧区换位" : "按 ipTM 排序"}</b>
                <span>
                  {hits} / {s.fail}　召回率 {rate}
                </span>
              </div>
              <i>
                <span style={{ width: rate }} />
              </i>
            </div>
          );
        })}
        <p>
          换位 {s.changed} 次，检出 {s.hits} 个失败目标，复核精确率{" "}
          {s.precision}%。
        </p>
        <a
          href={
            "/api/research/review?year=" +
            (d.year || "all") +
            "&budget=" +
            d.budget +
            "&format=csv"
          }
          download
        >
          下载本次查询的年度明细 <ArrowUpRight size={15} />
        </a>
      </section>
    </div>
  );
}
function Panel({ initial }: { initial: string }) {
  const [q, setQ] = useState(initial);
  const [last, setLast] = useState(initial);
  const [data, setData] = useState<Result | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    query(initial, controller.signal)
      .then(setData)
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [initial]);
  async function ask(question: string) {
    if (busy) return;
    setQ(question);
    setLast(question);
    setBusy(true);
    setError("");
    setData(null);
    try {
      setData(await query(question));
    } catch (e) {
      setError(
        e instanceof Error && e.name === "Error"
          ? e.message
          : "连接超时，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(q.trim());
        }}
      >
        <MessageCircleQuestion size={23} />
        <input
          value={q}
          maxLength={120}
          onChange={(e) => setQ(e.target.value)}
          aria-label="输入复核问题"
          placeholder="例如，五成预算下的漏查数是多少？"
        />
        <Button type="submit" disabled={busy || !q.trim()}>
          查询{" "}
          {busy ? <LoaderCircle className="animate-spin" /> : <ArrowRight />}
        </Button>
      </form>
      <div className="qa-examples">
        {examples.map(([label, text]) => (
          <button
            key={label}
            disabled={busy}
            onClick={() => void ask(text)}
            aria-pressed={text === last && !error}
          >
            {label}
          </button>
        ))}
      </div>
      {error && <div role="alert">{error}</div>}
      <div aria-live="polite" aria-busy={busy}>
        {busy ? (
          <p role="status">正在检索年度汇总并核对数值…</p>
        ) : (
          data && (
            <>
              <p className="qa-last">{last}</p>
              <Answer data={data} />
            </>
          )
        )}
      </div>
    </>
  );
}
function ScopedPanel() {
  const params = useSearchParams();
  const year = params.get("year") || "";
  const budget = Number(params.get("budget"));
  const initial =
    years.includes(year) || budgets.includes(budget)
      ? (year !== "all" && years.includes(year) ? year + " 年" : "五年合计") +
        "，" +
        (budgets.includes(budget) ? budget : 50) +
        "% 预算下还漏查了多少个失败目标？"
      : examples[0][1];
  return <Panel key={initial} initial={initial} />;
}
export default function Assistant() {
  return (
    <main className="page-frame qa">
      <header className="page-heading">
        <div>
          <h1>AI 复核问答</h1>
          <p>按年份和预算查询 AlphaFold 3 复核结果，核对证据与计算过程。</p>
        </div>
        <div className="page-actions">
          <Button asChild variant="outline">
            <Link href="/research">
              科研证据 <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </header>
      <Suspense fallback={<p>正在打开问答…</p>}>
        <ScopedPanel />
      </Suspense>
      <aside>
        <strong>提问范围</strong>　2021、2022、2023、2024、2026
        年或五年合计，预算 20%、50%、70%。每次查询一个指标，默认五年合计、50%
        预算。
        <br />
        可查目标总数、失败总数、复核名额、换位次数、原名单及调整后检出数、净增检出数、漏查数、召回率和精确率。失败判据为最差界面
        iRMSD 大于 4 Å。
      </aside>
    </main>
  );
}
