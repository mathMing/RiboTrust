"use client";
import Link from "next/link";
import { useState } from "react";
import {
  Download,
  Printer,
  ArrowUpRight,
  Layers3,
  ScanSearch,
  Shuffle,
  ChartNoAxesCombined,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  years,
  budgets,
  evidence,
  scope,
  endpoint,
  source,
  version,
  protocol,
} from "@/lib/research";
const signed = (x: number) => (x > 0 ? "+" + x : String(x));
export default function Evidence() {
  const [year, setYear] = useState("all");
  const [budget, setBudget] = useState(50);
  const data = evidence(year, budget);
  if (!data)
    return (
      <main className="page-frame" role="alert">
        研究数据校验失败，暂不可用。
      </main>
    );
  const { rows, total: t } = data;
  const net = t.gain - t.lost;
  const title = year === "all" ? "五年合计" : year + " 年";
  const metrics = [
    {
      label: "评测目标",
      value: t.n,
      sub: t.fail + " 份达到失败判据",
      icon: Layers3,
    },
    {
      label: "复核名额",
      value: t.k,
      sub: "各年分别向下取整",
      icon: ScanSearch,
    },
    {
      label: "名单换位",
      value: t.changed,
      sub: "最多替换年度名额的 20%",
      icon: Shuffle,
    },
    {
      label: "净增检出",
      value: signed(net),
      sub: "相对 RNA 平均 ipTM",
      icon: ChartNoAxesCombined,
    },
  ];
  const comparisons: [string, number, number][] = [
    ["分歧区 · 逻辑回归", net, t.clean],
    ["全体 · 逻辑回归", t.equal, t.cleanEqual],
    ["全体 · 十指标回归", t.lr10, t.clean10],
    ["全体 · 随机森林", t.rf, t.cleanRF],
    ["全体 · 极端随机树", t.et, t.cleanET],
  ];
  const max = Math.max(1, t.gain, t.lost, t.ceiling);
  return (
    <main className="page-frame evidence">
      <header className="page-heading">
        <div>
          <h1>科研证据</h1>
          <p>{scope}</p>
        </div>
        <div className="page-actions">
          <Button asChild variant="outline">
            <Link href={"/assistant?year=" + year + "&budget=" + budget}>
              AI 复核问答
              <ArrowUpRight />
            </Link>
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <Printer />
            打印摘要
          </Button>
          <Button asChild>
            <a
              href={
                "/api/research/review?year=" +
                year +
                "&budget=" +
                budget +
                "&format=csv"
              }
              download
            >
              <Download />
              导出明细
            </a>
          </Button>
        </div>
      </header>
      <div className="ev-filter">
        <h2>固定预算下的复核收益</h2>
        <div className="ev-controls">
          <select
            aria-label="存档年"
            value={year}
            onChange={(e) => setYear(e.target.value)}
          >
            {years.map((y) => (
              <option key={y} value={y}>
                {y === "all" ? "五年合计" : y + " 年"}
              </option>
            ))}
          </select>
          <div role="group" aria-label="复核预算">
            {budgets.map((b) => (
              <button
                key={b}
                aria-pressed={b === budget}
                onClick={() => setBudget(b)}
              >
                {b}%
              </button>
            ))}
          </div>
        </div>
        <b className="ev-print">
          {title} · {budget}%
        </b>
      </div>
      <div className="ev-stats" aria-live="polite">
        {metrics.map(({ label, value, sub, icon: Icon }) => (
          <section key={label}>
            <span>
              <Icon size={16} />
              {label}
            </span>
            <strong>{value}</strong>
            <small>{sub}</small>
          </section>
        ))}
      </div>
      <div className="ev-columns">
        <section>
          <h2>换入与换出的代价</h2>
          <p>在 ipTM 与 RNA pLDDT 意见相反的目标之间换位。</p>
          <div className="ev-bars">
            {[
              ["换入找回", t.gain],
              ["换出挤掉", t.lost],
              ["区内净增上限", t.ceiling],
            ].map(([label, v]) => (
              <div key={label}>
                <span>{label}</span>
                <i>
                  <b style={{ width: (Number(v) * 100) / max + "%" }} />
                </i>
                <strong>{v}</strong>
              </div>
            ))}
          </div>
          <div className="ev-note">
            原名单检出 <b>{t.base}</b> 份，换位后检出 <b>{t.base + net}</b>{" "}
            份，仍漏查 <b>{t.fail - t.base - net}</b>{" "}
            份。上限使用真实标签事后计算。
          </div>
        </section>
        <section>
          <h2>同换位次数对照</h2>
          <p>各列分别匹配该训练集下的换位次数。数值为净增检出。</p>
          <table>
            <thead>
              <tr>
                <th>候选范围与方法</th>
                <th>按时间 · {t.changed} 次</th>
                <th>去重后 · {t.cleanCount} 次</th>
              </tr>
            </thead>
            <tbody>
              {comparisons.map(([name, a, b]) => (
                <tr key={name}>
                  <td>{name}</td>
                  <td>{signed(a)}</td>
                  <td>{signed(b)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <small>
            去重仅剔除与当年测试目标共享 30%
            序列簇的历史记录。树模型取三个种子的平均概率。
          </small>
        </section>
      </div>
      <section>
        <h2>
          年度复核明细{" "}
          <small>
            {title}　/　{budget}%
          </small>
        </h2>
        <div className="ev-scroll">
          <table aria-label="年度复核明细">
            <thead>
              <tr>
                {[
                  "存档年",
                  "目标",
                  "失败",
                  "名额",
                  "原检出",
                  "换位",
                  "找回",
                  "挤掉",
                  "净增",
                  "区内上限",
                ].map((k) => (
                  <th key={k}>{k}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.year}>
                  {[
                    r.year,
                    r.n,
                    r.fail,
                    r.k,
                    r.base,
                    r.changed,
                    r.gain,
                    r.lost,
                    signed(r.gain - r.lost),
                    r.ceiling,
                  ].map((v, i) => (
                    <td key={i}>{v}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          同名额直接按五指标逻辑回归重排，换位 {t.swaps} 次，净增{" "}
          {signed(t.direct)} 份。
          {budget === 50 && year === "all"
            ? "分歧策略净增的 95% 簇重抽区间为 −1 至 14 份，相对同换位全体逻辑回归为 −3 至 2 份，均跨零。"
            : "该范围未展示置信区间。"}
        </p>
      </section>
      <footer>
        失败判据为{endpoint}
        。仅模拟等成本且能查出全部已复核失败的情形，不评估上传结构。无 2025
        年队列。
        <br />
        <a
          href="https://doi.org/10.5281/zenodo.23870599"
          target="_blank"
          rel="noreferrer"
        >
          原始研究归档 <ArrowUpRight size={14} />
        </a>
        　版本 {version}　年度结果 {source.slice(0, 12)}　协议{" "}
        {protocol.slice(0, 12)}
      </footer>
    </main>
  );
}
