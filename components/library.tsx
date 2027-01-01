"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  Columns2,
  Database,
  FileUp,
  LayoutGrid,
  List,
  LoaderCircle,
  Search,
  Star,
  Upload,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  findLegacy,
  useCatalog,
  type CatalogItem,
  type LegacyCatalog,
} from "@/lib/catalog";
import { StorageNotice, StructureCard } from "@/components/structure-card";
const tabs = [
  ["all", "全部结构"],
  ["examples", "内置示例"],
  ["local", "本地导入"],
  ["stars", "我的收藏"],
] as const;
type Filter = (typeof tabs)[number][0];

export function Library() {
  const params = useSearchParams();
  const {
    items,
    connected,
    favorites,
    ready,
    addFile,
    removeItem,
    copyLegacy,
  } = useCatalog();
  const [legacy, setLegacy] = useState<LegacyCatalog | null>(null);
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let alive = true;
    findLegacy()
      .then((data) => {
        if (alive) setLegacy(data);
      })
      .catch(() => {
        if (alive)
          setMessage("无法读取旧版浏览器中的结构库，可从磁盘导入文件。");
      });
    return () => {
      alive = false;
    };
  }, []);
  const [text, setText] = useState("");
  const [list, setList] = useState(false);
  const [sorted, setSorted] = useState("recent");
  const [filter, setFilter] = useState<Filter>(
    tabs.find(([key]) => key === params.get("filter"))?.[0] || "all",
  );
  const [upload, setUpload] = useState(params.get("import") === "1");
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState(false);
  const [staged, setStaged] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<CatalogItem>();
  const pair = staged
    .map((k) => items.find((i) => i.key === k))
    .filter((d): d is CatalogItem => !!d);
  const select = (k: string) =>
    setStaged((current) =>
      current.includes(k)
        ? current.filter((n) => n !== k)
        : current.length === 2
          ? current
          : [...current, k],
    );
  const term = text.toLocaleLowerCase().trim();
  const match = (item: CatalogItem, f: Filter) =>
    f === "all" ||
    (f === "examples"
      ? item.example
      : f === "local"
        ? !item.example
        : favorites.includes(item.key));
  const shown = items.filter(
    (i) =>
      match(i, filter) &&
      [i.id, i.title, i.method].some((s) => s.toLowerCase().includes(term)),
  );
  shown.sort((a, b) =>
    sorted === "name"
      ? a.id.localeCompare(b.id, "zh-CN", { numeric: true })
      : sorted === "count"
        ? b.residues - a.residues
        : sorted === "quality"
          ? (a.resolution ?? Infinity) - (b.resolution ?? Infinity)
          : (b.addedAt ?? 0) - (a.addedAt ?? 0),
  );
  function reset() {
    setText("");
    setFilter("all");
  }
  function close() {
    setUpload(false);
    setCopying(false);
    setDeleting(undefined);
    setOver(false);
    setError("");
    if (params.has("import")) window.history.replaceState(null, "", "/library");
  }
  async function read(files: File[]) {
    if (!files.length || busy || !ready || !connected) return;
    setBusy(true);
    setError("");
    setMessage("");
    const fail: string[] = [];
    for (const file of files) {
      try {
        await addFile(file);
      } catch (e) {
        fail.push(
          file.name +
            " · " +
            (e instanceof Error ? e.message : "无法识别结构文件"),
        );
      }
    }
    const n = files.length - fail.length;
    if (n) {
      reset();
      setSorted("recent");
      setMessage("已导入 " + n + " 份结构");
    }
    setBusy(false);
    if (fail.length) setError(fail.join("\n"));
    else close();
  }
  async function confirmCopy() {
    if (!legacy || busy) return;
    setBusy(true);
    setError("");
    try {
      await copyLegacy(legacy);
      reset();
      setMessage("已将旧版数据复制到工作区数据库。浏览器内的原始数据已保留。");
      setLegacy(null);
      close();
    } catch (e) {
      setError(
        (e instanceof Error ? e.message : "复制失败") +
          " 已复制的文件会保留，重试将跳过这些文件。",
      );
    } finally {
      setBusy(false);
    }
  }
  async function confirmDelete() {
    if (!deleting) return;
    setBusy(true);
    try {
      await removeItem(deleting.key);
      setStaged((prev) => prev.filter((k) => k !== deleting.key));
      setMessage("已从本地库移除 " + deleting.id);
      close();
    } catch (e) {
      setError(e instanceof Error ? e.message : "移除失败");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="page-frame catalog-page">
      <header className="page-heading">
        <div>
          <h1>结构数据库</h1>
          <p>
            {process.env.NEXT_PUBLIC_RIBOTRUST_CLOUD === "1"
              ? "导入文件将保存到云端。请仅上传获准共享的结构，临时查看可使用三维工作台。"
              : "浏览实验结构，管理保存在本机数据库中的坐标文件。"}
          </p>
        </div>
        <div className="page-actions">
          <Button
            disabled={ready && !connected}
            onClick={() => {
              setUpload(true);
              setError("");
            }}
          >
            <Upload />
            导入结构
          </Button>
        </div>
      </header>
      <StorageNotice />
      {legacy && connected && (
        <div className="import-status legacy-import">
          <span>
            浏览器中有旧版数据，包含 {legacy.items.length} 份结构、
            {legacy.favorites.length} 项收藏和 {legacy.recent.length}{" "}
            条浏览记录。
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setCopying(true);
              setError("");
            }}
          >
            复制旧版数据
          </Button>
        </div>
      )}
      {message && (
        <div role="status" className="import-status">
          {message}
          <button aria-label="关闭消息" onClick={() => setMessage("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <div className="filter-tabs" role="group" aria-label="结构来源">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
          >
            {key === "stars" && <Star size={14} />}
            {label}
            <span>{items.filter((i) => match(i, key)).length}</span>
          </button>
        ))}
      </div>
      <div className="library-controls">
        <div className="filter-input">
          <Search size={17} />
          <input
            data-testid="library-search"
            type="search"
            aria-label="搜索结构"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="搜索 PDB 编号、结构名称或文件名"
          />
          {text && (
            <button aria-label="清空搜索" onClick={() => setText("")}>
              <X size={16} />
            </button>
          )}
        </div>
        <div className="sort-select">
          <select
            aria-label="结构排序"
            value={sorted}
            onChange={(e) => setSorted(e.target.value)}
          >
            <option value="recent">最近导入</option>
            <option value="name">按名称排序</option>
            <option value="count">残基数从多到少</option>
            <option value="quality">分辨率数值升序</option>
          </select>
          <ChevronDown size={15} />
        </div>
        <div className="layout-switch">
          <button
            aria-label="网格布局"
            aria-pressed={!list}
            onClick={() => setList(false)}
          >
            <LayoutGrid size={17} />
          </button>
          <button
            aria-label="列表布局"
            aria-pressed={list}
            onClick={() => setList(true)}
          >
            <List size={19} />
          </button>
        </div>
      </div>
      {!!shown.length ? (
        <div className="library-cards" data-list={list}>
          {shown.map((i) => (
            <StructureCard
              key={i.key}
              item={i}
              chosen={staged.includes(i.key)}
              toggle={() => select(i.key)}
              limit={pair.length >= 2}
              remove={() => {
                setDeleting(i);
                setError("");
              }}
            />
          ))}
        </div>
      ) : (
        <div className="nothing">
          <Database size={31} />
          <h2>
            {term
              ? "未找到匹配的结构"
              : filter === "stars"
                ? "还没有收藏的结构"
                : "还没有导入结构"}
          </h2>
          <Button variant="outline" onClick={reset}>
            查看全部结构
          </Button>
        </div>
      )}
      {pair.length > 0 && (
        <div className="compare-tray">
          <Columns2 size={17} />
          <span>已选 {pair.length} / 2</span>
          {pair.map((x) => (
            <button
              className="pair-object"
              onClick={() => select(x.key)}
              key={x.key}
              aria-label={"移除 " + x.id}
            >
              <span>{x.id}</span>
              <X size={13} />
            </button>
          ))}
          {pair.length === 2 ? (
            <Button asChild>
              <Link
                href={
                  "/compare?a=" +
                  encodeURIComponent(pair[0].key) +
                  "&b=" +
                  encodeURIComponent(pair[1].key)
                }
              >
                开始对比
                <ArrowRight />
              </Link>
            </Button>
          ) : (
            <span className="pair-hint">再选择一份结构</span>
          )}
        </div>
      )}
      <Dialog
        open={upload || !!deleting || copying}
        onOpenChange={(v) => {
          if (!v && !busy) close();
        }}
      >
        <DialogContent
          className="modal-shell max-h-[90dvh] overflow-y-auto"
          showCloseButton={!busy}
        >
          <DialogHeader>
            <DialogTitle>
              {copying
                ? "将旧版数据复制到工作区数据库？"
                : deleting
                  ? "从结构库移除？"
                  : "导入结构"}
            </DialogTitle>
            <DialogDescription className="break-all">
              {copying
                ? process.env.NEXT_PUBLIC_RIBOTRUST_CLOUD === "1"
                  ? "旧文件、收藏和最近记录将上传至云端工作区，请确认已获得授权。"
                  : "将浏览器中的旧结构文件、收藏和最近记录复制到当前工作区。旧版数据保持不变，最近记录优先保留当前工作区的访问。"
                : deleting
                  ? "移除 " +
                    deleting.id +
                    " 后，收藏和最近记录也会清除。磁盘上的原文件不受影响。"
                  : process.env.NEXT_PUBLIC_RIBOTRUST_CLOUD === "1"
                    ? "文件将上传至云服务器并持久保存。请勿上传未获授权或敏感数据。只想临时查看时，请在三维工作台打开文件。"
                    : "文件会发送至本机服务并保存在当前工作区的数据库中。仅需临时查看时，请在三维工作台打开文件。"}
            </DialogDescription>
          </DialogHeader>
          {copying ? (
            <>
              {!!legacy?.items.length && (
                <ul className="max-h-40 overflow-auto break-all text-sm text-slate-300">
                  {legacy.items.map((item) => (
                    <li key={item.key}>{item.id}</li>
                  ))}
                </ul>
              )}
              <div className="flex justify-end gap-3">
                <Button variant="outline" onClick={close} disabled={busy}>
                  取消
                </Button>
                <Button onClick={confirmCopy} disabled={busy || !connected}>
                  {busy ? "正在复制…" : "确认复制"}
                </Button>
              </div>
            </>
          ) : deleting ? (
            <div className="flex justify-end gap-3">
              <Button variant="outline" onClick={close} disabled={busy}>
                取消
              </Button>
              <Button
                className="bg-red-400 text-red-950 hover:bg-red-300"
                onClick={confirmDelete}
                disabled={busy}
              >
                确认移除
              </Button>
            </div>
          ) : (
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
                void read([...e.dataTransfer.files]);
              }}
            >
              {busy ? (
                <LoaderCircle className="animate-spin" />
              ) : (
                <FileUp size={30} />
              )}
              <strong>
                {busy
                  ? "正在保存至工作区数据库…"
                  : !ready
                    ? "正在连接工作区数据库…"
                    : !connected
                      ? "工作区数据库未连接"
                      : "点击选择文件，或拖放到这里"}
              </strong>
              <span>PDB、ENT、CIF、mmCIF · 每份最大 20 MB</span>
              <input
                aria-label="选择结构文件"
                className="sr-only"
                type="file"
                multiple
                disabled={busy || !ready || !connected}
                accept=".pdb,.ent,.cif,.mmcif"
                onChange={(e) => {
                  void read(Array.from(e.target.files || []));
                  e.target.value = "";
                }}
              />
            </label>
          )}
          {!connected && ready && <StorageNotice />}
          {error && (
            <p
              role="alert"
              className="whitespace-pre-line break-all text-sm text-rose-300"
            >
              {error}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </main>
  );
}
