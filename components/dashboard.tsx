"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Columns2,
  Database,
  Dna,
  Layers,
  Star,
  Upload,
} from "lucide-react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/button";
import {
  PreviewImage,
  StorageNotice,
  StarButton,
  openPath,
  resolutionText,
} from "./structure-card";
import { useCatalog, type CatalogItem } from "@/lib/catalog";
import { DotPattern } from "./ui/dot-pattern";

const chainTypes = [
  { id: "protein", name: "蛋白质", color: "#4adfc0" },
  { id: "rna", name: "RNA", color: "#ac91ff" },
  { id: "dna", name: "DNA", color: "#6bacff" },
];
const fmt = (n: number) => n.toLocaleString("zh-CN");

function Distribution({ items }: { items: CatalogItem[] }) {
  const [byLength, setByLength] = useState(true);
  const [hover, setHover] = useState("");
  const values = items.flatMap((i) => i.chains);
  const slices = chainTypes
    .map((t) => ({
      ...t,
      count: values
        .filter((c) => c.type === t.id)
        .reduce((s, c) => s + (byLength ? c.length : 1), 0),
    }))
    .filter((t) => t.count);
  const total = slices.reduce((n, t) => n + t.count, 0),
    selected = slices.find((t) => t.id === hover);
  return (
    <section className="sheet distribution">
      <header>
        <h2>分子组成</h2>
        <div className="layout-switch">
          <button aria-pressed={byLength} onClick={() => setByLength(true)}>
            残基
          </button>
          <button aria-pressed={!byLength} onClick={() => setByLength(false)}>
            链
          </button>
        </div>
      </header>
      <div className="distribution-body">
        <div className="ring">
          <svg
            viewBox="0 0 132 132"
            fill="none"
            role="img"
            aria-label={slices.map((t) => t.name + " " + t.count).join("，")}
          >
            {slices.map((t, i) => {
              const size = (100 * t.count) / total,
                offset = slices
                  .slice(0, i)
                  .reduce((n, r) => n + (100 * r.count) / total, 0);
              const length =
                slices.length === 1
                  ? 100
                  : Math.max(0.08, size - Math.min(0.85, size * 0.12));
              return (
                <circle
                  key={t.id}
                  cx={66}
                  cy={66}
                  r={54}
                  pathLength={100}
                  stroke={t.color}
                  strokeWidth={selected?.id === t.id ? 16 : 12}
                  opacity={selected && selected.id !== t.id ? 0.4 : 1}
                  strokeDasharray={length + " " + (100 - length)}
                  strokeDashoffset={-offset}
                  onMouseEnter={() => setHover(t.id)}
                  onMouseLeave={() => setHover("")}
                />
              );
            })}
          </svg>
          <div>
            <strong>{fmt(selected ? selected.count : total)}</strong>
            <span>{selected?.name || (byLength ? "总残基数" : "总链数")}</span>
          </div>
        </div>
        <div className="ring-notes">
          {slices.map((t) => (
            <button
              key={t.id}
              onMouseEnter={() => setHover(t.id)}
              onMouseLeave={() => setHover("")}
              onFocus={() => setHover(t.id)}
              onBlur={() => setHover("")}
              onClick={() => setHover(hover === t.id ? "" : t.id)}
            >
              <i style={{ background: t.color }} />
              <span>{t.name}</span>
              <b>{fmt(t.count)}</b>
              <small>{((100 * t.count) / total).toFixed(1)}%</small>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
export function Dashboard() {
  const { items, favorites, recent } = useCatalog();
  const [tab, setTab] = useState("all");
  const viewed = recent
    .map((key) => items.find((i) => i.key === key))
    .filter((i): i is CatalogItem => !!i);
  const focus = viewed[0] || items[0];
  const rows =
    tab === "recent"
      ? viewed
      : tab === "star"
        ? items.filter((i) => favorites.includes(i.key))
        : [...items].sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0));
  const stats = [
    {
      label: "结构总数",
      value: items.length,
      icon: Database,
      color: "#50e1c5",
      href: "/library",
    },
    {
      label: "分子链",
      value: items.reduce((sum, i) => sum + i.chains.length, 0),
      icon: Dna,
      color: "#b29aff",
    },
    {
      label: "残基总数",
      value: items.reduce((sum, i) => sum + i.residues, 0),
      icon: Layers,
      color: "#7bb9ff",
    },
    {
      label: "我的收藏",
      value: favorites.length,
      icon: Star,
      color: "#f1be76",
      href: "/library?filter=stars",
    },
  ];
  return (
    <main className="page-frame dashboard">
      <header className="page-heading">
        <div>
          <h1>科研概览</h1>
          <p>查看工作区数据库中当前工作区的结构统计与最近访问记录。</p>
        </div>
        <div className="page-actions">
          <Button asChild variant="outline">
            <Link href="/research">
              <ArrowUpRight />
              查看科研证据
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/compare">
              <Columns2 />
              多模型对比
            </Link>
          </Button>
          <Button asChild>
            <Link href="/library?import=1">
              <Upload />
              导入结构
            </Link>
          </Button>
        </div>
      </header>
      <StorageNotice />
      <div className="metric-grid">
        {stats.map(({ label, value, icon: Icon, color, href }) => (
          <div
            key={label}
            className="sheet number-card"
            style={{ "--tone": color } as CSSProperties}
          >
            <i>
              <Icon />
            </i>
            <div>
              <span>{label}</span>
              <motion.strong
                key={value}
                initial={{ opacity: 0.8 }}
                animate={{ opacity: 1 }}
              >
                {fmt(value)}
              </motion.strong>
            </div>
            {href && (
              <Link
                className="metric-link"
                aria-label={"查看" + label}
                href={href}
              >
                <ArrowUpRight size={16} />
              </Link>
            )}
          </div>
        ))}
      </div>
      <div className="dashboard-highlights">
        <section className="sheet welcome">
          <DotPattern
            width={20}
            height={20}
            cr={0.72}
            className="text-cyan-200/15"
          />
          <div className="feature-txt">
            <div className="smallcaps">
              <Box size={16} />
              {viewed.length ? "继续查看" : "精选示例"}
            </div>
            <h2 title={focus.id}>{focus.id}</h2>
            <p title={focus.title}>{focus.title}</p>
            <div className="entry-stats">
              <span>{focus.chains.length} 条链</span>
              <i />
              <span>{focus.residues} 个残基</span>
              <i />
              <span>{resolutionText(focus.resolution)}</span>
            </div>
            <Button asChild className="standard-btn">
              <Link href={openPath(focus)}>
                进入工作台
                <ArrowRight />
              </Link>
            </Button>
          </div>
          <Link
            className="focus-image"
            aria-label={"打开 " + focus.id}
            href={openPath(focus)}
          >
            <PreviewImage item={focus} />
          </Link>
        </section>
        <Distribution items={items} />
      </div>
      <section className="sheet snapshot-list">
        <header>
          <div className="filter-tabs" role="group" aria-label="结构清单">
            {Object.entries({
              all: "结构一览",
              recent: "最近查看",
              star: "我的收藏",
            }).map(([value, title]) => (
              <button
                key={value}
                aria-pressed={tab === value}
                onClick={() => setTab(value)}
              >
                {title}
              </button>
            ))}
          </div>
          <Link href={tab === "star" ? "/library?filter=stars" : "/library"}>
            查看全部
            <ArrowRight size={15} />
          </Link>
        </header>
        {rows.length === 0 ? (
          <div className="nothing">
            <Star size={23} />
            <p>
              {tab === "recent"
                ? "打开一个结构后，最近的访问记录会出现在这里。"
                : "在结构旁点击星标，即可添加到收藏。"}
            </p>
            <Button variant="outline" asChild>
              <Link href="/library">去结构数据库</Link>
            </Button>
          </div>
        ) : (
          <div className="record-table">
            <div className="table-row table-titles">
              <span>结构名称</span>
              <span>来源</span>
              <span>链数</span>
              <span>残基数</span>
              <span>分辨率</span>
              <span>操作</span>
            </div>
            {rows.slice(0, 6).map((item) => (
              <div className="table-row" key={item.key}>
                <Link
                  className="table-entry"
                  href={openPath(item)}
                  title={item.title}
                >
                  <PreviewImage item={item} />
                  <div>
                    <b>{item.id}</b>
                    <small>{item.title}</small>
                  </div>
                </Link>
                <span>{item.example ? "RCSB PDB" : "本地导入"}</span>
                <span>{item.chains.length}</span>
                <span>{fmt(item.residues)}</span>
                <span>{resolutionText(item.resolution)}</span>
                <div className="table-tools">
                  <StarButton item={item} />
                  <Link
                    href={openPath(item)}
                    aria-label={"在工作台查看 " + item.id}
                  >
                    <ArrowUpRight size={17} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
