"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Switch } from "radix-ui";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronDown,
  CircleAlert,
  Hand,
  Link2,
  LoaderCircle,
  Minus,
  Orbit,
  Plus,
  RotateCcw,
  Table2,
  Unlink2,
  Upload,
} from "lucide-react";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Button } from "@/components/ui/button";
import { type CatalogItem, useCatalog } from "@/lib/catalog";
import type { Mode, Stage } from "@/lib/stage";
import styles from "./comparison.module.css";

type Slot = "A" | "B";
type Pair = Record<Slot, Stage | null>;
const other = (slot: Slot) => (slot === "A" ? "B" : "A");
const modes = [
  ["ribbon", "丝带"],
  ["stick", "球棍"],
  ["space", "空间填充"],
] as const;
const rows: [string, (item: CatalogItem) => string][] = [
  ["数据来源", (s) => (s.example ? "RCSB PDB" : "本地文件")],
  ["实验方法", (s) => (s.method === "本地文件" ? "未标注" : s.method)],
  ["分辨率", (s) => (s.resolution ? s.resolution.toFixed(2) + " Å" : "未标注")],
  ["分子链数", (s) => String(s.chains.length)],
  ["残基总数", (s) => s.residues.toLocaleString("zh-CN")],
  ["重原子数", (s) => s.atoms.toLocaleString("zh-CN")],
];

type SharedControls = {
  stages: Pair;
  synced: boolean;
  last: Slot;
  pan: boolean;
  mode: Mode;
};

function ViewPanel({
  item,
  slot,
  controls,
  onChange,
}: {
  item: CatalogItem;
  slot: Slot;
  controls: { current: SharedControls };
  onChange: (slot: Slot, key: string) => void;
}) {
  const { getStructure, items, markViewed } = useCatalog();
  const canvas = useRef<HTMLCanvasElement>(null);
  const output = useRef<HTMLOutputElement>(null);
  const tip = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState("正在加载结构…");
  const [retry, setRetry] = useState(0);
  const [ready, setReady] = useState(false);
  const label = "模型 " + slot;
  const key = item.key;
  useEffect(() => {
    const el = canvas.current!;
    const state = controls.current;
    let dead = false;
    function lost() {
      setReady(false);
      setStatus("WebGL 上下文已丢失，请重试。");
    }
    el.addEventListener("webglcontextlost", lost);
    Promise.all([import("@/lib/stage"), getStructure(key)])
      .then(([{ createStage }, structure]) => {
        if (dead) return;
        const stage = createStage(el, {
          draw(frame) {
            if (output.current)
              output.current.textContent = Math.round(frame.zoom * 100) + "%";
          },
          cameraChanged(camera) {
            state.last = slot;
            if (state.synced) state.stages[other(slot)]?.syncCamera(camera);
          },
          hover(hit) {
            const hint = tip.current;
            if (!hint) return;
            hint.hidden = !hit;
            if (hit)
              hint.textContent =
                hit.ch.id + " · " + hit.r.name + " " + hit.r.seq;
          },
        });
        state.stages[slot] = stage;
        stage.set(structure.chains, structure.example ? structure.id : "");
        stage.mode(state.mode);
        stage.panTool(state.pan);
        const neighbor = state.stages[other(slot)];
        if (state.synced && neighbor) stage.syncCamera(neighbor.cameraState());
        stage.paint();
        setStatus("");
        setReady(true);
        markViewed(key);
      })
      .catch((error: unknown) => {
        if (dead) return;
        if (
          error instanceof Error &&
          !error.message.toLowerCase().includes("webgl")
        )
          setStatus(error.message);
        else setStatus("无法启动 WebGL 2，请启用浏览器硬件加速。");
      });
    return () => {
      dead = true;
      el.removeEventListener("webglcontextlost", lost);
      state.stages[slot]?.dispose();
      state.stages[slot] = null;
    };
  }, [key, controls, getStructure, markViewed, retry, slot]);

  return (
    <section
      className={styles.panel}
      data-slot-id={slot}
      aria-label={label + " 面板"}
    >
      <div className={styles.bar}>
        <b className={styles.tag}>{slot}</b>
        <div className={styles.picker}>
          <span>{item.id}</span>
          <ChevronDown size={15} />
          <select
            value={key}
            aria-label={label}
            onChange={(e) => onChange(slot, e.target.value)}
          >
            {items.map((i) => (
              <option value={i.key} key={i.key}>
                {i.id} · {i.title}
              </option>
            ))}
          </select>
        </div>
        <Link
          className={styles.open}
          aria-label={"在工作台打开" + label}
          href={"/workbench?id=" + encodeURIComponent(key)}
        >
          工作台
          <ArrowUpRight size={15} />
        </Link>
      </div>
      <div className={styles.viewport}>
        <DotPattern className="text-[#7999bb]/20" width={24} height={24} />
        <canvas ref={canvas} aria-label={label + " 三维视图"} />
        <span className={styles.tip} ref={tip} hidden />
        {status && (
          <div role="status" className={styles.status}>
            {status.startsWith("正在") ? (
              <LoaderCircle size={18} className="animate-spin" />
            ) : (
              <CircleAlert size={18} />
            )}
            {status}
            {!status.startsWith("正在") && (
              <button
                onClick={() => {
                  setStatus("正在加载结构…");
                  setRetry((n) => n + 1);
                }}
              >
                重试
              </button>
            )}
          </div>
        )}
        <div className={styles.zoom}>
          <button
            aria-label={"缩小" + label}
            disabled={!ready}
            onClick={() => controls.current.stages[slot]?.magnify(1 / 1.2)}
          >
            <Minus size={14} />
          </button>
          <output aria-label={label + " 缩放比例"} ref={output}>
            100%
          </output>
          <button
            aria-label={"放大" + label}
            disabled={!ready}
            onClick={() => controls.current.stages[slot]?.magnify(1.2)}
          >
            <Plus size={14} />
          </button>
        </div>
      </div>
      <footer title={item.title}>{item.title}</footer>
    </section>
  );
}

export function Comparison() {
  const params = useSearchParams();
  const { items, ready } = useCatalog();
  const controls = useRef<SharedControls>({
    stages: { A: null, B: null },
    synced: true,
    last: "A",
    pan: false,
    mode: "ribbon",
  });
  const [synced, setSynced] = useState(true);
  const [pan, setPan] = useState(false);
  const [mode, setMode] = useState<Mode>("ribbon");
  const wantedA = params.get("a"),
    wantedB = params.get("b");
  const a =
    items.find((i) => i.key === wantedA) ??
    items.find((i) => i.key === "1URN") ??
    items[0];
  const b =
    items.find((i) => i.key === wantedB) ??
    items.find((i) => i.key === "1B7F" && i.key !== a?.key) ??
    items.find((i) => i.key !== a?.key);
  const missing =
    (wantedA && wantedA !== a?.key) || (wantedB && wantedB !== b?.key);
  const setPair = useCallback((a: string, b: string) => {
    const next = new URLSearchParams({ a, b });
    window.history.replaceState(null, "", "/compare?" + next.toString());
  }, []);
  if (!ready)
    return (
      <div role="status" className="page-frame">
        正在读取结构库…
      </div>
    );
  if (!a || !b)
    return (
      <div className="page-frame">
        <Link href="/library">前往结构库添加结构</Link>
      </div>
    );
  function change(slot: Slot, key: string) {
    setPair(slot === "A" ? key : a.key, slot === "B" ? key : b!.key);
  }
  function sync(next: boolean) {
    const s = controls.current;
    s.synced = next;
    setSynced(next);
    const driver = s.stages[s.last];
    if (next && driver)
      s.stages[other(s.last)]?.syncCamera(driver.cameraState());
  }
  return (
    <div className="page-frame">
      <div className="page-heading">
        <div>
          <h1>多模型对比</h1>
          <p>双视图可同步旋转与缩放，不自动对齐结构。</p>
        </div>
        <div className="page-actions">
          <Button asChild>
            <Link href="/library?import=1">
              <Upload />
              导入结构
            </Link>
          </Button>
        </div>
      </div>
      {missing && (
        <div className={styles.notice} role="status">
          <CircleAlert size={16} />
          所选结构已移除或在当前工作区不可用，已显示替代示例。
          <button onClick={() => setPair(a.key, b.key)}>确认</button>
        </div>
      )}
      <div className={styles.toolbar}>
        <div className={styles.segment} role="group" aria-label="渲染方式">
          {modes.map(([value, title]) => (
            <button
              key={value}
              aria-pressed={mode === value}
              onClick={() => {
                controls.current.mode = value;
                setMode(value);
                Object.values(controls.current.stages).forEach((v) =>
                  v?.mode(value),
                );
              }}
            >
              {title}
            </button>
          ))}
        </div>
        <div className={styles.segment} role="group" aria-label="鼠标工具">
          {([false, true] as const).map((move) => (
            <button
              key={String(move)}
              title={move ? "平移视角" : "旋转视角"}
              aria-label={move ? "平移视角" : "旋转视角"}
              aria-pressed={pan === move}
              onClick={() => {
                controls.current.pan = move;
                setPan(move);
                Object.values(controls.current.stages).forEach((v) =>
                  v?.panTool(move),
                );
              }}
            >
              {move ? <Hand size={16} /> : <Orbit size={16} />}
            </button>
          ))}
        </div>
        <label className={styles.sync}>
          {synced ? <Link2 size={16} /> : <Unlink2 size={16} />}同步视角
          <Switch.Root
            aria-label="同步视角"
            className="toggle"
            checked={synced}
            onCheckedChange={sync}
          >
            <Switch.Thumb />
          </Switch.Root>
        </label>
        <div className={styles.actions}>
          <Button
            variant="outline"
            size="sm"
            aria-label="交换模型"
            title="交换模型"
            onClick={() => setPair(b.key, a.key)}
          >
            <ArrowLeftRight />
            <span>交换</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            aria-label="重置视角"
            title="重置视角"
            onClick={() =>
              Object.values(controls.current.stages).forEach((v) =>
                v?.reset(true),
              )
            }
          >
            <RotateCcw />
            <span>重置</span>
          </Button>
        </div>
      </div>
      <div className={styles.duo} data-pan={pan}>
        <ViewPanel
          item={a}
          key={"A" + a.key}
          slot="A"
          controls={controls}
          onChange={change}
        />
        <ViewPanel
          item={b}
          key={"B" + b.key}
          slot="B"
          controls={controls}
          onChange={change}
        />
      </div>
      <section className={styles.summary}>
        <h2>
          <Table2 size={17} />
          结构信息对比
        </h2>
        <table>
          <thead>
            <tr>
              <th scope="col">属性</th>
              {[a, b].map((i, n) => (
                <th scope="col" key={n}>
                  <b className={styles.tag}>{n ? "B" : "A"}</b>
                  {i.id}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([title, field]) => (
              <tr key={title}>
                <th scope="row">{title}</th>
                <td>{field(a)}</td>
                <td>{field(b)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
