"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import { Switch, Tooltip } from "radix-ui";
import Link from "next/link";
import { useCatalog } from "@/lib/catalog";
import { useSearchParams } from "next/navigation";
import { MenuButton } from "@/components/platform";
import {
  ArrowUpRight,
  Box,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Download,
  Eye,
  EyeOff,
  FileUp,
  Focus,
  Grid2x2,
  Hand,
  Layers,
  LoaderCircle,
  Maximize,
  Minimize,
  Minus,
  Orbit,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Tags,
  Upload,
  X,
  Axis3d,
  Dna,
  Rotate3d,
  Mouse,
  Move,
  AlertCircle,
  RefreshCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DotPattern } from "@/components/ui/dot-pattern";
import { Preview, ChainIcon } from "@/components/glyphs";
import {
  EXAMPLES,
  loadFile,
  type Chain,
  type Residue,
  type Structure,
} from "@/lib/structures";
import {
  drawOverlay,
  saveSnapshot,
  chainName,
  residueName,
} from "@/lib/overlay";
import type { Mode, Stage } from "@/lib/stage";

type Modal = "samples" | "help" | "upload" | "settings" | null;
type Selection = { ch: Chain; r: Residue } | null;
type Settings = { labels: boolean; grid: boolean; axes: boolean };
const defaults: Settings = { labels: true, grid: true, axes: true };
const modes = [
  ["ribbon", "丝带"],
  ["stick", "球棍"],
  ["space", "空间填充"],
] as const;
const options = [
  ["labels", "分子链标签", Tags],
  ["grid", "背景点阵", Grid2x2],
  ["axes", "坐标轴", Axis3d],
] as const;
const tint = (color: string) => ({ "--tint": color }) as CSSProperties;

function IconButton({
  label,
  pressed,
  children,
  onClick,
  disabled = false,
}: {
  label: string;
  pressed?: boolean;
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <Button
          aria-label={label}
          variant="ghost"
          size="icon"
          aria-pressed={pressed}
          onClick={onClick}
          disabled={disabled}
        >
          {children}
        </Button>
      </Tooltip.Trigger>
      <Tooltip.Content side="top" className="tip" sideOffset={8}>
        {label}
      </Tooltip.Content>
    </Tooltip.Root>
  );
}

function Sequences({
  chains,
  active,
  select,
}: {
  chains: Chain[];
  active: Selection;
  select: (item: Selection) => void;
}) {
  const [open, setOpen] = useState(true);
  const lane = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!active || !open) return;
    const selected = lane.current?.querySelector('[aria-pressed="true"]');
    selected?.scrollIntoView({
      block: "nearest",
      inline: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }, [active, open]);
  const slide = (d: number) =>
    lane.current?.scrollBy({
      left: d * lane.current.clientWidth * 0.62,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  return (
    <section className="sequences">
      <header className="flex items-center gap-2">
        <Dna size={18} className="text-primary" />
        <h2>链序列</h2>
        <span className="seq-hint">点击残基定位</span>
        <div className="flex-1" />
        {open && (
          <>
            <IconButton label="向左浏览序列" onClick={() => slide(-1)}>
              <ChevronLeft />
            </IconButton>
            <IconButton label="向右浏览序列" onClick={() => slide(1)}>
              <ChevronRight />
            </IconButton>
            <i className="vline" />
          </>
        )}
        <IconButton
          label={open ? "收起序列" : "展开序列"}
          onClick={() => setOpen(!open)}
        >
          <ChevronDown className={open ? "" : "rotate-180"} />
        </IconButton>
      </header>
      {open && (
        <div ref={lane} className="lanes">
          {chains.map((c) => (
            <div
              className="chain-row"
              key={c.id + c.type}
              style={tint(c.color)}
            >
              <div className="row-id">
                <strong>{c.id}</strong>
                <span>{chainName(c)}</span>
              </div>
              <div className="letters">
                {c.residues.map((r, i) => (
                  <button
                    key={r.seq}
                    aria-pressed={active?.r === r}
                    title={c.id + " · " + residueName(r)}
                    aria-label={c.id + " 链 " + residueName(r)}
                    onClick={() =>
                      select(active?.r === r ? null : { ch: c, r })
                    }
                  >
                    {(i === 0 || Number(r.seq) % 10 === 0) && (
                      <small>{r.seq}</small>
                    )}
                    {r.letter}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function IntroDialog({
  modal,
  show,
  example,
  read,
  id,
  busy,
  error,
  children,
}: {
  modal: Modal;
  show: (m: Modal) => void;
  example: (id: string) => void;
  read: (file: File) => void;
  id?: string;
  busy: boolean;
  error: string;
  children: React.ReactNode;
}) {
  const [over, setOver] = useState(false);
  const t =
    modal === "help"
      ? ["操作指南", "在三维视图和链序列之间定位同一个残基。"]
      : modal === "samples"
        ? ["示例结构库", "选择一份来自 Protein Data Bank 的实验结构。"]
        : modal === "settings"
          ? ["视图设置", "调整分子表示方式与显示选项。"]
          : ["导入结构", "文件只在当前浏览器中解析，刷新后清除。"];
  return (
    <Dialog
      open={!!modal}
      onOpenChange={(v) => {
        if (!v) {
          setOver(false);
          show(null);
        }
      }}
    >
      <DialogContent className="modal-shell">
        <DialogHeader className={modal === "settings" ? "sr-only" : ""}>
          <DialogTitle>{t[0]}</DialogTitle>
          <DialogDescription>{t[1]}</DialogDescription>
        </DialogHeader>
        {modal === "samples" && (
          <div className="flex flex-col gap-2.5">
            {EXAMPLES.map((s) => (
              <button
                className="sample"
                key={s.id}
                disabled={busy}
                onClick={() => example(s.id)}
                aria-pressed={id === s.id}
              >
                <strong>{s.id}</strong>
                <span>
                  {s.title}
                  <small>
                    {s.chains.join(" / ")} 链 · {s.resolution.toFixed(2)} Å
                  </small>
                </span>
                {id === s.id ? (
                  <Check size={18} className="text-primary" />
                ) : (
                  <ChevronRight size={16} />
                )}
              </button>
            ))}
            <p className="fine">
              示例仅展示所列分子链。导入整份原始文件可查看其他链。
            </p>
            <Link className="text-primary text-sm" href="/library">
              浏览结构数据库 →
            </Link>
          </div>
        )}
        {modal === "upload" && (
          <label
            className="dropzone"
            data-over={over}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setOver(false);
              if (e.dataTransfer.files.length && !busy)
                read(e.dataTransfer.files[0]);
            }}
          >
            <FileUp size={32} strokeWidth={1.5} />
            <strong>点击选择文件，或拖放到这里</strong>
            <span>PDB、ENT、CIF、mmCIF · 最大 20 MB</span>
            <input
              className="sr-only"
              type="file"
              aria-label="选择结构文件"
              accept=".pdb,.ent,.cif,.mmcif"
              disabled={busy}
              onChange={(e) => {
                if (e.target.files?.[0]) read(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
        )}
        {modal === "help" && (
          <div className="help">
            <p>
              <Orbit />
              旋转 <span>左键拖动或单指滑动</span>
            </p>
            <p>
              <Move />
              平移 <span>右键拖动或选择手掌工具</span>
            </p>
            <p>
              <Mouse />
              缩放 <span>滚动滚轮或双指捏合</span>
            </p>
            <p>
              <Focus />
              定位 <span>点击结构或序列，Esc 取消</span>
            </p>
            <p>
              <RotateCcw />
              重置视角 <kbd>R</kbd>
            </p>
            <div className="fine">
              仅展示文件中首个模型的可识别生物大分子。丝带与球棍为示意表示，序列仅列出有坐标的残基。这里不进行结构预测或质量评分。
            </div>
          </div>
        )}
        {modal === "settings" && children}
        {error && (
          <p
            role="alert"
            className="flex items-center gap-2 text-sm text-rose-300"
          >
            <AlertCircle size={16} />
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function Workbench() {
  const { getStructure, markViewed, ready: catalogReady } = useCatalog();
  const initialKey = useSearchParams().get("id") || EXAMPLES[0].id;
  const canvas = useRef<HTMLCanvasElement>(null),
    overlay = useRef<HTMLCanvasElement>(null);
  const hover = useRef<HTMLDivElement>(null),
    zoom = useRef<HTMLOutputElement>(null);
  const stage = useRef<Stage | null>(null);
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<Structure | null>(null);
  const [chains, setChains] = useState<Chain[]>([]);
  const [selected, setSelected] = useState<Selection>(null);
  const [busy, setBusy] = useState(true),
    [error, setError] = useState(""),
    [graphicsError, setGraphicsError] = useState(false);
  const [mode, setMode] = useState<Mode>("ribbon"),
    [spin, setSpin] = useState(false),
    [pan, setPan] = useState(false);
  const [settings, setSettings] = useState<Settings>(defaults);
  const [modal, setModal] = useState<Modal>(null),
    [expanded, setExpanded] = useState(false);
  const mount = useRef<{ data: Structure; chains: Chain[] } | null>(null);
  const flags = useRef({ labels: true, axes: true });
  const request = useRef(0);
  const loadedKey = useRef<string | null>(null);
  const show = (m: Modal) => {
    setModal(m);
    setError("");
  };
  const load = useCallback(
    async (source: string | File) => {
      const token = ++request.current;
      setError("");
      setBusy(true);
      try {
        const next = await (typeof source === "string"
          ? getStructure(source)
          : loadFile(source));
        if (request.current !== token) return;
        loadedKey.current = typeof source === "string" ? source : null;
        if (typeof source === "string") {
          markViewed(source);
          window.history.replaceState(
            null,
            "",
            "/workbench?id=" + encodeURIComponent(source),
          );
        }
        setData(next);
        setChains(next.chains);
        setSelected(null);
        setMode("ribbon");
        setSpin(false);
        setPan(false);
        setModal(null);
      } catch (e) {
        if (request.current === token)
          setError(e instanceof Error ? e.message : "文件读取失败");
      } finally {
        if (request.current === token) setBusy(false);
      }
    },
    [getStructure, markViewed],
  );
  function patchChain(c: Chain, patch: Partial<Chain>) {
    setChains((cs) =>
      cs.map((x) => (x.residues === c.residues ? { ...x, ...patch } : x)),
    );
    if (patch.visible === false && selected?.ch.residues === c.residues)
      setSelected(null);
  }
  function select(item: Selection) {
    if (item && !item.ch.visible) patchChain(item.ch, { visible: true });
    setSelected(item);
    if (item) {
      setSpin(false);
      setModal(null);
    }
  }
  const reset = useCallback(() => {
    setSelected(null);
    setSpin(false);
    setPan(false);
    stage.current?.choose([]);
    stage.current?.reset();
  }, []);
  function restore() {
    if (data) setChains(data.chains);
    setMode("ribbon");
    setSettings(defaults);
    reset();
  }
  function download() {
    if (!data || !canvas.current || !overlay.current) return;
    stage.current?.paint();
    saveSnapshot(canvas.current, overlay.current, data);
  }

  useEffect(() => {
    let dead = false;
    const el = canvas.current!;
    const onLost = () => setGraphicsError(true);
    el.addEventListener("webglcontextlost", onLost);
    import("@/lib/stage")
      .then(({ createStage }) => {
        if (dead) return;
        const view = createStage(el, {
          draw(frame) {
            if (zoom.current)
              zoom.current.textContent = Math.round(frame.zoom * 100) + "%";
            if (overlay.current)
              drawOverlay(
                overlay.current,
                frame,
                flags.current.labels,
                flags.current.axes,
              );
          },
          hover(hit, x = 0, y = 0) {
            const tip = hover.current;
            if (!tip) return;
            tip.hidden = !hit;
            if (hit) {
              tip.textContent = hit.ch.id + " · " + residueName(hit.r);
              tip.style.left =
                Math.max(
                  5,
                  Math.min(x + 14, el.clientWidth - tip.offsetWidth - 8),
                ) + "px";
              tip.style.top = (y > 50 ? y - 39 : y + 16) + "px";
            }
          },
          pick(hit) {
            setSelected(hit ? { ch: hit.ch, r: hit.r } : null);
            if (hit) setSpin(false);
          },
        });
        stage.current = view;
        setReady(true);
      })
      .catch(() => {
        if (!dead) setGraphicsError(true);
      });
    return () => {
      dead = true;
      el.removeEventListener("webglcontextlost", onLost);
      stage.current?.dispose();
      stage.current = null;
      mount.current = null;
    };
  }, []);
  useEffect(() => {
    if (!catalogReady || initialKey === loadedKey.current) return;
    let ignore = false;
    const initial = request.current;
    getStructure(initialKey)
      .then((next) => {
        if (ignore || initial !== request.current) return;
        loadedKey.current = initialKey;
        setData(next);
        setChains(next.chains);
        setBusy(false);
        setError("");
        setSelected(null);
        setPan(false);
        setSpin(false);
        setMode("ribbon");
        markViewed(initialKey);
      })
      .catch((reason: unknown) => {
        if (ignore || initial !== request.current) return;
        setError(reason instanceof Error ? reason.message : "结构读取失败");
        setBusy(false);
      });
    return () => {
      ignore = true;
    };
  }, [initialKey, catalogReady, getStructure, markViewed]);
  useEffect(() => {
    const s = stage.current;
    if (!ready || !data || !s) return;
    if (mount.current?.data !== data) {
      // Stage owns only its display properties. Preserve residue identity across panels.
      const copies = chains.map((c) => ({ ...c }));
      mount.current = { data, chains: copies };
      s.set(copies, data.example ? data.id : "");
    } else {
      mount.current.chains.forEach((v, i) =>
        Object.assign(v, {
          color: chains[i].color,
          visible: chains[i].visible,
        }),
      );
      s.redraw();
    }
    if (hover.current) hover.current.hidden = true;
  }, [ready, data, chains]);
  useEffect(() => {
    if (ready) stage.current?.mode(mode);
  }, [ready, mode]);
  useEffect(() => {
    if (ready) stage.current?.spin(spin);
  }, [ready, spin]);
  useEffect(() => {
    if (ready) stage.current?.panTool(pan);
  }, [ready, pan]);
  useEffect(() => {
    flags.current = {
      labels: settings.labels && !selected,
      axes: settings.axes,
    };
    if (ready) stage.current?.paint();
  }, [ready, settings, selected]);
  useEffect(() => {
    if (ready) stage.current?.choose(selected ? [selected.r] : []);
  }, [ready, selected]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        modal ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.target instanceof HTMLInputElement
      )
        return;
      if (e.key === "Escape") {
        if (selected) setSelected(null);
        else if (expanded) setExpanded(false);
        else setPan(false);
      }
      if (e.key.toLowerCase() === "r") reset();
      if (e.key === "+" || e.key === "=") stage.current?.magnify(1.2);
      if (e.key === "-") stage.current?.magnify(1 / 1.2);
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [modal, selected, expanded, reset]);

  const panel = (
    <>
      <div className="panel-head flex items-center">
        <SlidersHorizontal size={17} />
        <h2>视图设置</h2>
        <button onClick={restore} className="reset-all">
          <RefreshCcw size={13} />
          恢复默认
        </button>
      </div>
      <div className="panel-section modes">
        <h3>渲染方式</h3>
        <div className="grid grid-cols-3 gap-2">
          {modes.map(([key, title]) => (
            <button
              key={key}
              aria-pressed={key === mode}
              onClick={() => setMode(key)}
            >
              {key === mode && (
                <motion.div
                  className="mode-highlight"
                  layoutId={modal === "settings" ? "mode-small" : "mode"}
                  transition={{ type: "spring", bounce: 0.08, duration: 0.28 }}
                />
              )}
              <Preview mode={key} />
              <span>{title}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="panel-section">
        <h3>
          分子链 <span className="count">{chains.length}</span>
        </h3>
        <div className="chains flex flex-col gap-2.5">
          {chains.map((c) => (
            <div
              key={c.type + c.id}
              className="chain-card"
              style={tint(c.color)}
              data-hidden={!c.visible}
            >
              <div className="chain-pic">
                <ChainIcon protein={c.type === "protein"} />
              </div>
              <div className="chain-description">
                <b>
                  {chainName(c)}
                  <em>{c.id}</em>
                </b>
                <small>
                  {c.residues.length} 个
                  {c.type === "protein" ? "残基" : "核苷酸"}
                </small>
              </div>
              <label className="swatch" title={"调整 " + c.id + " 链颜色"}>
                <input
                  type="color"
                  aria-label={c.id + " 链颜色"}
                  value={c.color}
                  onChange={(e) => patchChain(c, { color: e.target.value })}
                />
              </label>
              <IconButton
                label={(c.visible ? "隐藏 " : "显示 ") + c.id + " 链"}
                onClick={() => patchChain(c, { visible: !c.visible })}
              >
                {c.visible ? <Eye /> : <EyeOff />}
              </IconButton>
            </div>
          ))}
        </div>
      </div>
      <div className="panel-section options">
        <h3>辅助显示</h3>
        {options.map(([key, title, Icon]) => (
          <label key={key}>
            <Icon size={16} />
            {title}
            <Switch.Root
              checked={settings[key]}
              aria-label={title}
              className="toggle"
              onCheckedChange={(checked) =>
                setSettings({ ...settings, [key]: checked })
              }
            >
              <Switch.Thumb />
            </Switch.Root>
          </label>
        ))}
      </div>
      {data && (
        <div className="panel-section metadata">
          <h3>结构信息</h3>
          <dl>
            <dt>实验方法</dt>
            <dd>{data.method === "本地文件" ? "未标注" : data.method}</dd>
            <dt>分辨率</dt>
            <dd>
              {data.resolution ? data.resolution.toFixed(2) + " Å" : "未标注"}
            </dd>
            <dt>残基总数</dt>
            <dd>
              {data.chains
                .reduce((n, c) => n + c.residues.length, 0)
                .toLocaleString("zh-CN")}
            </dd>
            <dt>数据来源</dt>
            <dd>
              {data.example ? (
                <a
                  href={"https://www.rcsb.org/structure/" + data.id}
                  target="_blank"
                  rel="noreferrer"
                >
                  RCSB PDB <ArrowUpRight size={13} />
                </a>
              ) : (
                "本地文件"
              )}
            </dd>
          </dl>
        </div>
      )}
    </>
  );

  return (
    <MotionConfig reducedMotion="user">
      <Tooltip.Provider delayDuration={320}>
        <div className="app" data-focus={expanded}>
          <header className="topbar flex items-center">
            <MenuButton />
            <span className="small-workbench-title">三维工作台</span>
            <nav className="flex items-stretch h-full">
              <span aria-current="page">
                <Box />
                三维工作台
              </span>
              <button aria-label="示例库" onClick={() => show("samples")}>
                <Layers />
                示例库
              </button>
            </nav>
            <div className="actions ml-auto flex items-center gap-2.5">
              <Button
                variant="ghost"
                aria-label="操作指南"
                onClick={() => show("help")}
              >
                <CircleHelp />
                <span>操作指南</span>
              </Button>
              <i className="vline" />
              <Button
                variant="outline"
                aria-label="导出图片"
                onClick={download}
                disabled={!ready || !data || graphicsError}
              >
                <Download />
                <span>导出图片</span>
              </Button>
              <Button aria-label="导入结构" onClick={() => show("upload")}>
                <Upload />
                <span>导入结构</span>
              </Button>
            </div>
          </header>
          <main className="content">
            <div className="left-side">
              <section className="scene" aria-label="三维结构视图">
                {settings.grid && (
                  <DotPattern
                    width={26}
                    height={26}
                    x={9}
                    y={10}
                    cr={0.82}
                    className="text-[#7999bb]/25"
                  />
                )}
                <canvas
                  className="base"
                  aria-label="拖动旋转，滚轮缩放，右键平移"
                  ref={canvas}
                  data-pan={pan}
                />
                <canvas className="overlay" aria-hidden="true" ref={overlay} />
                <div className="hover-bubble" ref={hover} hidden />
                {data && (
                  <motion.div
                    key={data.id}
                    className="identity"
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <div className="flex items-center gap-2.5">
                      <h1>
                        <button
                          className="structure-title"
                          onClick={() => show("samples")}
                          title="切换示例结构"
                        >
                          <span>{data.id}</span>
                          <ChevronDown size={18} />
                        </button>
                      </h1>
                      <span className="pdb">
                        {data.example ? "PDB" : "本地"}
                      </span>
                    </div>
                    <p title={data.title}>{data.title}</p>
                  </motion.div>
                )}
                <div className="scene-top-right">
                  <div className="mobile-settings">
                    <IconButton
                      label="打开视图设置"
                      onClick={() => show("settings")}
                    >
                      <SlidersHorizontal />
                    </IconButton>
                  </div>
                  <IconButton
                    label={expanded ? "退出专注模式" : "专注模式"}
                    onClick={() => setExpanded((v) => !v)}
                  >
                    {expanded ? <Minimize /> : <Maximize />}
                  </IconButton>
                </div>
                {graphicsError ? (
                  <div className="feedback">
                    <AlertCircle />
                    无法启动 WebGL 2，请开启浏览器硬件加速后重试。
                  </div>
                ) : error && !modal ? (
                  <div className="feedback" role="alert">
                    {error}
                    <Button onClick={() => load("1URN")}>重新加载</Button>
                  </div>
                ) : busy || !ready ? (
                  <div className="feedback" role="status">
                    <LoaderCircle className="animate-spin" />
                    正在加载结构
                  </div>
                ) : !chains.some((c) => c.visible) ? (
                  <div className="feedback">
                    所有分子链均已隐藏
                    <Button
                      variant="outline"
                      onClick={() =>
                        setChains(chains.map((c) => ({ ...c, visible: true })))
                      }
                    >
                      显示全部
                    </Button>
                  </div>
                ) : null}
                <AnimatePresence>
                  {selected && (
                    <motion.div
                      className="selection"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                    >
                      <Focus size={16} />
                      {chainName(selected.ch)} {selected.ch.id} <i />{" "}
                      {residueName(selected.r)}
                      <IconButton
                        label="取消定位"
                        onClick={() => setSelected(null)}
                      >
                        <X />
                      </IconButton>
                    </motion.div>
                  )}
                </AnimatePresence>
                <div className="dock-wrap">
                  <div className="dock" role="group" aria-label="视角控制">
                    <IconButton
                      label="旋转视角"
                      pressed={!pan}
                      onClick={() => setPan(false)}
                    >
                      <Orbit />
                    </IconButton>
                    <IconButton
                      label="平移视角"
                      pressed={pan}
                      onClick={() => setPan(true)}
                    >
                      <Hand />
                    </IconButton>
                    <i className="vline" />
                    <IconButton
                      label="缩小"
                      onClick={() => stage.current?.magnify(1 / 1.2)}
                    >
                      <Minus />
                    </IconButton>
                    <output ref={zoom}>100%</output>
                    <IconButton
                      label="放大"
                      onClick={() => stage.current?.magnify(1.2)}
                    >
                      <Plus />
                    </IconButton>
                    <i className="vline" />
                    <IconButton
                      label={spin ? "停止旋转" : "自动旋转"}
                      pressed={spin}
                      onClick={() => setSpin(!spin)}
                    >
                      <Rotate3d />
                    </IconButton>
                    <IconButton label="重置视角 (R)" onClick={reset}>
                      <RotateCcw />
                    </IconButton>
                  </div>
                </div>
              </section>
              <Sequences
                key={data?.id}
                chains={chains}
                active={selected}
                select={select}
              />
            </div>
            <aside className="panel">{panel}</aside>
          </main>
          <IntroDialog
            modal={modal}
            show={show}
            example={load}
            read={load}
            id={data?.example ? data.id : undefined}
            busy={busy}
            error={error}
          >
            <div className="panel mobile">{panel}</div>
          </IntroDialog>
        </div>
      </Tooltip.Provider>
    </MotionConfig>
  );
}
