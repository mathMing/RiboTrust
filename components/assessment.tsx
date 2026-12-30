"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ChartNoAxesColumn,
  ClipboardCheck,
  FileText,
  Grid2X2,
  ScanLine,
  ChevronRight,
  Clock3,
  CircleCheck,
  CircleMinus,
} from "lucide-react";
import {
  useDemo,
  riskColors,
  riskLabels,
  statusLabels,
  type Site,
} from "@/lib/demo";
import styles from "./assessment.module.css";

function Gauge({ score }: { score: number }) {
  return (
    <div className={styles.gauge}>
      <svg viewBox="0 0 206 188" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="spectrum" x1="0" x2="0.98" y1="0.6" y2="0.75">
            <stop stopColor="#6fa1ff" />
            <stop offset=".56" stopColor="#47d9e7" />
            <stop offset="1" stopColor="#50ebbf" />
          </linearGradient>
        </defs>
        <path
          d="M37.5 173.2 A96 96 0 1 1 168.5 173.2"
          pathLength="275"
          stroke="#65829d"
          opacity=".76"
          strokeDasharray=".85 3.15"
          strokeWidth="5"
        />
        <g transform="rotate(133 103 103)">
          <circle
            cx="103"
            cy="103"
            r="82"
            pathLength="360"
            stroke="#253649"
            strokeDasharray="274 360"
            strokeWidth="11"
            strokeLinecap="round"
          />
          <circle
            cx="103"
            cy="103"
            r="82"
            pathLength="360"
            stroke="url(#spectrum)"
            strokeDasharray={score * 2.74 + " 360"}
            strokeWidth="11"
            strokeLinecap="round"
          />
          <circle
            cx="185"
            cy="103"
            r="5.5"
            stroke="#4be2ce"
            fill="#effffb"
            strokeWidth="2.8"
            transform={"rotate(" + score * 2.74 + " 103 103)"}
          />
        </g>
        <path d="M60 150A64 64 0 1 1 146 150" stroke="#6baac9" opacity=".2" />
      </svg>
      <div>
        <small>综合可信度</small>
        <strong>{score}</strong>
        <span>/ 100</span>
      </div>
    </div>
  );
}

const levels = ["low", "medium", "high"] as const;
function RiskChart() {
  const { sites, structure, href } = useDemo();
  const [hover, setHover] = useState<Site | null>(null);
  const readout =
    hover &&
    hover.chain.id +
      " 链 · " +
      hover.residue.name +
      " " +
      hover.residue.seq +
      "　" +
      riskLabels[hover.risk] +
      " " +
      hover.value;
  return (
    <section className={"demo-card " + styles.risk}>
      <header>
        <h2>
          <ChartNoAxesColumn size={17} />
          残基风险分布
        </h2>
        <Link href={href("heatmap")}>
          查看热图
          <ArrowUpRight size={15} />
        </Link>
      </header>
      <div className={styles.counts}>
        {levels.map((level) => (
          <span key={level}>
            <i style={{ background: riskColors[level] }} />
            {riskLabels[level]}
            <b>{sites.filter((site) => site.risk === level).length}</b>
          </span>
        ))}
      </div>
      <div className={styles.plot}>
        <div className={styles.axis}>
          <span>100</span>
          <span>50</span>
          <span>0</span>
        </div>
        <div className={styles.trace}>
          {structure.chains.map((c) => (
            <div
              key={c.id}
              className={styles.track}
              style={{ flex: c.residues.length }}
            >
              {sites
                .filter((site) => site.chain === c)
                .map((site) => (
                  <Link
                    key={site.key}
                    href={href("heatmap", site)}
                    prefetch={false}
                    data-issue={!!site.issue}
                    aria-label={
                      "定位 " +
                      site.chain.id +
                      " 链 " +
                      site.residue.name +
                      " " +
                      site.residue.seq
                    }
                    tabIndex={site.issue ? 0 : -1}
                    onMouseEnter={() => setHover(site)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(site)}
                    onBlur={() => setHover(null)}
                  >
                    <i
                      style={{
                        height: site.value + "%",
                        background: riskColors[site.risk],
                      }}
                    />
                  </Link>
                ))}
              <span style={{ color: c.color }}>{c.id} 链</span>
            </div>
          ))}
        </div>
      </div>
      <p>{readout ?? "按链内顺序显示风险强度，点击柱条定位残基。"}</p>
    </section>
  );
}
const states = {
  pending: Clock3,
  confirmed: CircleCheck,
  dismissed: CircleMinus,
};

export function Assessment() {
  const { score, dimensions, issues, href, reviews, structure } = useDemo();
  const pending = issues.filter(
    (site) => (reviews[site.key]?.status ?? "pending") === "pending",
  );
  return (
    <div className={styles.assessment}>
      <div className={styles.row}>
        <section className={"demo-card " + styles.score}>
          <header>
            <h2>
              <ScanLine size={17} />
              可信度概览
            </h2>
            <Link href={"/workbench?id=" + structure.id}>
              三维工作台
              <ArrowUpRight size={15} />
            </Link>
          </header>
          <div className={styles.metrics}>
            <Gauge score={score} />
            <dl>
              {dimensions.map(({ label, value }, i) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                  <div>
                    <i
                      style={{
                        width: value + "%",
                        background: [
                          "#49dfc2",
                          "#a992ff",
                          "#63b9fd",
                          "#6ed9e8",
                        ][i],
                      }}
                    />
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>
        <RiskChart />
      </div>
      <section className={"demo-card " + styles.queue}>
        <header>
          <div>
            <h2>
              <ClipboardCheck size={17} />
              重点复核项
            </h2>
            <span>
              已复核 {issues.length - pending.length} / {issues.length}
            </span>
          </div>
          <div>
            <Link className="demo-btn" href={href("reports")}>
              <FileText size={15} />
              生成报告
            </Link>
            <Link
              className="demo-btn primary"
              href={href("review", pending[0])}
            >
              {pending.length ? "开始复核" : "查看复核"}
              <ArrowRight size={15} />
            </Link>
          </div>
        </header>
        <div className={styles.heading} aria-hidden="true">
          <span>链与残基</span>
          <span>模拟提示</span>
          <span>风险等级</span>
          <span>风险强度</span>
          <span>复核状态</span>
          <span>操作</span>
        </div>
        <ul>
          {issues.map((site) => {
            const status = reviews[site.key]?.status ?? "pending";
            const Icon = states[status];
            return (
              <li key={site.key}>
                <b>
                  <i style={{ color: site.chain.color }}>{site.chain.id}</i>
                  {site.residue.name} {site.residue.seq}
                </b>
                <span>{site.issue?.title}</span>
                <span
                  className="demo-pill"
                  style={{ color: riskColors[site.risk] }}
                >
                  {riskLabels[site.risk]}
                </span>
                <span className={styles.intensity}>
                  <span>
                    <i
                      style={{
                        background: riskColors[site.risk],
                        width: site.value + "%",
                      }}
                    />
                  </span>
                  {site.value}
                </span>
                <span className={styles.status} data-status={status}>
                  <Icon size={14} />
                  {statusLabels[status]}
                </span>
                <div className={styles.actions}>
                  <Link href={href("heatmap", site)}>
                    <Grid2X2 size={14} />
                    热图定位
                  </Link>
                  <Link href={href("review", site)}>
                    复核
                    <ChevronRight size={14} />
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
