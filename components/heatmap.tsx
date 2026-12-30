"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Grid2X2,
  RotateCcw,
  Scan,
} from "lucide-react";
import {
  useDemo,
  riskLabels,
  riskColors,
  type Site,
  type Risk,
} from "@/lib/demo";
import type { Stage } from "@/lib/stage";
import type { Residue } from "@/lib/structures";
import s from "./heatmap.module.css";

const levels: Risk[] = ["low", "medium", "high"];
function label(site: Site) {
  return `${site.chain.id} 链 · ${site.residue.name} ${site.residue.seq}`;
}

function Locator({
  site,
  onPick,
}: {
  site: Site;
  onPick: (residue: Residue) => void;
}) {
  const { structure } = useDemo();
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<Stage | null>(null);
  const pick = useRef(onPick);
  const [status, setStatus] = useState("正在加载三维结构…");
  const [full, setFull] = useState(false);
  useEffect(() => {
    pick.current = onPick;
  }, [onPick]);
  useEffect(() => {
    const el = canvas.current!;
    let dead = false;
    const lost = () => setStatus("三维视图不可用，仍可查看热图。");
    el.addEventListener("webglcontextlost", lost);
    import("@/lib/stage")
      .then(({ createStage }) => {
        if (dead) return;
        const view = createStage(el, {
          draw() {},
          pick(hit) {
            if (hit) {
              setFull(false);
              pick.current(hit.r);
            }
          },
        });
        stage.current = view;
        view.set(structure.chains, structure.id);
        setStatus("");
      })
      .catch(() => {
        if (!dead) lost();
      });
    return () => {
      dead = true;
      el.removeEventListener("webglcontextlost", lost);
      stage.current?.dispose();
      stage.current = null;
    };
  }, [structure]);
  useEffect(() => {
    if (!status) stage.current?.choose(full ? [] : [site.residue]);
  }, [site.residue, status, full]);
  return (
    <div className={s.viewport}>
      <canvas
        ref={canvas}
        data-ready={!status}
        aria-label={full ? "三维结构全貌" : "三维定位 " + label(site)}
      />
      {status ? (
        <p role="status">{status}</p>
      ) : (
        <>
          <button
            type="button"
            className={s.toggle}
            onClick={() => setFull(!full)}
          >
            {full ? (
              <>
                <Crosshair size={14} />
                定位残基
              </>
            ) : (
              <>
                <Scan size={14} />
                查看全貌
              </>
            )}
          </button>
          <button
            type="button"
            className={s.reset}
            title="重置视角"
            aria-label="重置视角"
            onClick={() => {
              stage.current?.reset(true);
              if (!full) stage.current?.choose([site.residue]);
            }}
          >
            <RotateCcw size={14} />
          </button>
          <small>按链着色 · 拖动旋转</small>
        </>
      )}
    </div>
  );
}

export function Heatmap() {
  const { structure, sites, selected, issues, href } = useDemo();
  const [current, setCurrent] = useState(selected ?? issues[0] ?? sites[0]);
  const [peek, setPeek] = useState<Site | null>(null);
  const [chain, setChain] = useState("");
  const [level, setLevel] = useState<Risk | "all">("all");
  const matrix = useRef<HTMLDivElement>(null);
  const detail = useRef<HTMLElement>(null);
  const visible = sites.filter((site) => !chain || site.chain.id === chain);
  const matches = visible.filter(
    (site) => level === "all" || site.risk === level,
  );
  const active = matches.find((site) => site.key === current.key) ?? matches[0];
  const shown = peek && matches.includes(peek) ? peek : active;
  const position = matches.indexOf(active);

  // Scroll only the matrix, so selecting a residue never moves the entire page.
  useEffect(() => {
    const box = matrix.current;
    const cell = box?.querySelector<HTMLButtonElement>(
      "button[aria-pressed=true]",
    );
    if (!box || !cell) return;
    const top =
      cell.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 3 || top + cell.offsetHeight + 3 > box.clientHeight)
      box.scrollTop += top - box.clientHeight / 2;
  }, [active.key, chain]);

  function move(e: KeyboardEvent<HTMLButtonElement>) {
    const grid = e.currentTarget.parentElement!;
    const cells = Array.from(
      grid.querySelectorAll<HTMLButtonElement>("button"),
    );
    const columns =
      getComputedStyle(grid).gridTemplateColumns.split(" ").length;
    const steps: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: columns,
      ArrowUp: -columns,
    };
    const step = steps[e.key];
    if (!step && e.key !== "Home" && e.key !== "End") return;
    e.preventDefault();
    const direction = step ?? (e.key === "Home" ? 1 : -1);
    let index = step
      ? cells.indexOf(e.currentTarget) + step
      : e.key === "Home"
        ? 0
        : cells.length - 1;
    while (cells[index]?.disabled) index += direction;
    cells[index]?.focus();
  }

  function pick(residue: Residue) {
    const site = sites.find((item) => item.residue === residue);
    if (!site) return;
    if (chain && chain !== site.chain.id) setChain("");
    if (level !== "all" && level !== site.risk) setLevel("all");
    setCurrent(site);
  }

  return (
    <div className={s.layout}>
      <section className={`demo-card ${s.matrixCard}`}>
        <div className={s.heading}>
          <h2>
            <Grid2X2 size={17} />
            残基分布
          </h2>
          <div className={s.chains} role="group" aria-label="筛选分子链">
            {["", ...structure.chains.map((c) => c.id)].map((id) => (
              <button
                key={id}
                aria-pressed={chain === id}
                onClick={() => {
                  setChain(id);
                  if (
                    id &&
                    level !== "all" &&
                    !sites.some(
                      (item) => item.chain.id === id && item.risk === level,
                    )
                  )
                    setLevel("all");
                }}
              >
                {id ? id + " 链" : "全部链"}
              </button>
            ))}
          </div>
        </div>
        <div className={s.filters} role="group" aria-label="筛选风险等级">
          <button
            aria-pressed={level === "all"}
            onClick={() => setLevel("all")}
          >
            全部 <b>{visible.length}</b>
          </button>
          {levels.map((risk) => {
            const count = visible.filter((site) => site.risk === risk).length;
            return (
              <button
                key={risk}
                disabled={!count}
                aria-pressed={level === risk}
                onClick={() => setLevel(risk)}
              >
                <i style={{ background: riskColors[risk] }} />
                {riskLabels[risk]} <b>{count}</b>
              </button>
            );
          })}
        </div>
        <div className={s.readout}>
          <span>{label(shown)}</span>
          <span style={{ color: riskColors[shown.risk] }}>
            {riskLabels[shown.risk]} · {shown.value}/100
          </span>
          <button
            className={s.jump}
            onClick={() => {
              setPeek(null);
              detail.current?.focus({ preventScroll: true });
              detail.current?.scrollIntoView({ block: "start" });
            }}
          >
            <Crosshair size={13} />看 3D
          </button>
        </div>
        <div className={s.matrix} ref={matrix}>
          {structure.chains
            .filter((c) => !chain || c.id === chain)
            .map((c) => {
              const row = visible.filter((site) => site.chain.id === c.id);
              const tabStop =
                c.id === active.chain.id
                  ? active
                  : matches.find((site) => site.chain.id === c.id);
              return (
                <section key={c.id} aria-label={c.id + " 链热图"}>
                  <h3>
                    <i style={{ background: c.color }} />
                    {c.id} 链 · {c.type === "protein" ? "蛋白质" : "RNA"}
                    <span>{row.length} 个残基</span>
                  </h3>
                  <div className={s.grid}>
                    {row.map((site) => (
                      <button
                        key={site.key}
                        data-seq={site.residue.seq}
                        data-risk={site.risk}
                        data-issue={!!site.issue}
                        tabIndex={site === tabStop ? 0 : -1}
                        disabled={level !== "all" && site.risk !== level}
                        style={
                          { "--tone": riskColors[site.risk] } as CSSProperties
                        }
                        aria-label={`${label(site)} · ${riskLabels[site.risk]} · ${site.value}${site.issue ? " · 复核项" : ""}`}
                        aria-pressed={site === active}
                        onMouseEnter={() => setPeek(site)}
                        onMouseLeave={() => setPeek(null)}
                        onFocus={() => setPeek(site)}
                        onBlur={() => setPeek(null)}
                        onKeyDown={move}
                        onClick={() => setCurrent(site)}
                      >
                        {site.residue.letter}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
        </div>
        <p className={s.help}>
          行首为残基编号，角标代表复核项。点击色块定位，或用方向键移动后按 Enter
          选中。
        </p>
      </section>
      <aside
        className={`demo-card ${s.detail}`}
        aria-label="残基详情"
        ref={detail}
        tabIndex={-1}
      >
        <div className={s.heading}>
          <h2>
            <Crosshair size={17} />
            残基定位
          </h2>
          <div className={s.pager}>
            <button
              aria-label="上一个残基"
              disabled={position <= 0}
              onClick={() => setCurrent(matches[position - 1])}
            >
              <ChevronLeft size={16} />
            </button>
            {position + 1} / {matches.length}
            <button
              aria-label="下一个残基"
              disabled={position === matches.length - 1}
              onClick={() => setCurrent(matches[position + 1])}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
        <Locator site={active} onPick={pick} />
        <div className={s.info}>
          <div aria-live="polite">
            <strong>{label(active)}</strong>
            <span
              className="demo-pill"
              style={{ color: riskColors[active.risk] }}
            >
              {riskLabels[active.risk]}
            </span>
          </div>
          <div>
            <span>模拟风险值</span>
            <b>{active.value} / 100</b>
          </div>
          <div className={s.track}>
            <i
              style={{
                width: active.value + "%",
                background: riskColors[active.risk],
              }}
            />
          </div>
          <h3>{active.issue?.title ?? "无预设复核项"}</h3>
          <p>
            {active.issue?.detail ??
              "可选择带角标的残基，查看对应的模拟复核记录。"}
          </p>
          {active.issue ? (
            <Link className="demo-btn primary" href={href("review", active)}>
              复核此残基 <ArrowUpRight size={16} />
            </Link>
          ) : (
            <Link className="demo-btn" href={href("review")}>
              查看复核队列 <ArrowUpRight size={16} />
            </Link>
          )}
        </div>
      </aside>
    </div>
  );
}
