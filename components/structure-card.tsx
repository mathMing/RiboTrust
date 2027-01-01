"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Star,
  FileBox,
  Columns2,
  Check,
  Trash2,
} from "lucide-react";
import { useCatalog, type CatalogItem } from "@/lib/catalog";
import type { Structure } from "@/lib/structures";

const cache = new Map<string, string>();
let pending = Promise.resolve();

// Render only visible, user-imported files, one renderer at a time.
async function localCover(data: Structure) {
  const { createStage } = await import("@/lib/stage");
  const canvas = document.createElement("canvas");
  canvas.style.cssText =
    "position:fixed;left:-2000px;top:0;width:360px;height:220px;visibility:hidden;pointer-events:none";
  document.body.appendChild(canvas);
  try {
    const stage = createStage(canvas, { draw() {} });
    try {
      stage.set(
        data.chains.map((c) => ({ ...c })),
        "",
      );
      stage.paint();
      return canvas.toDataURL("image/webp", 0.88);
    } finally {
      stage.dispose();
      canvas
        .getContext("webgl2")
        ?.getExtension("WEBGL_lose_context")
        ?.loseContext();
    }
  } finally {
    canvas.remove();
  }
}
export function PreviewImage({ item }: { item: CatalogItem }) {
  const { getStructure } = useCatalog();
  const ref = useRef<HTMLSpanElement>(null);
  const [rendered, setRendered] = useState<{ key: string; url: string }>();
  const id = item.key;
  useEffect(() => {
    if (item.example || !ref.current) return;
    let live = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      pending = pending
        .then(async () => {
          if (!live) return;
          let url = cache.get(id);
          if (!url) {
            const structure = await getStructure(id);
            if (!live) return;
            url = await localCover(structure);
            if (cache.size >= 12) cache.delete(cache.keys().next().value!);
            cache.set(id, url);
          }
          if (live) setRendered({ key: id, url });
        })
        .catch(() => {
          /* Preserve the file icon when WebGL is not available. */
        });
    });
    observer.observe(ref.current);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [id, item.example, getStructure]);
  const url = item.example
    ? "/previews/" + item.id + ".webp"
    : rendered?.key === id
      ? rendered.url
      : "";
  return (
    <span
      className="catalog-thumb"
      ref={ref}
      aria-hidden="true"
      style={url ? { backgroundImage: 'url("' + url + '")' } : undefined}
    >
      {!url && <FileBox />}
    </span>
  );
}
export function StorageNotice() {
  const { ready, storageError, refresh } = useCatalog();
  if (!ready)
    return (
      <div role="status" className="import-status">
        正在连接工作区数据库…
      </div>
    );
  if (!storageError) return null;
  return (
    <div role="alert" className="storage-alert">
      <AlertCircle size={16} />
      <span>{storageError}</span>
      <button onClick={() => void refresh()}>重新加载</button>
    </div>
  );
}
export function StarButton({ item }: { item: CatalogItem }) {
  const { favorites, toggleFavorite, connected } = useCatalog();
  const saved = favorites.includes(item.key);
  const label = saved ? "取消收藏" : "收藏结构";
  return (
    <button
      type="button"
      className="fave"
      title={label}
      aria-label={label + " " + item.id}
      aria-pressed={saved}
      data-action="favorite"
      disabled={!connected}
      onClick={() => toggleFavorite(item.key)}
    >
      <Star size={17} fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export const openPath = (item: CatalogItem) =>
  "/workbench?id=" + encodeURIComponent(item.key);
export const resolutionText = (n: number | null) =>
  n ? n.toFixed(2) + " Å" : "未标注";

export function StructureCard({
  item,
  chosen,
  toggle,
  remove,
  limit,
}: {
  item: CatalogItem;
  chosen: boolean;
  toggle: () => void;
  remove: () => void;
  limit: boolean;
}) {
  const href = openPath(item);
  const label = chosen ? "取消对比" : "加入对比";
  const types = [...new Set(item.chains.map((c) => c.type))];
  return (
    <article
      className="structure-card"
      data-chosen={chosen}
      data-testid={"item-" + item.key}
    >
      <div className="card-media">
        <Link
          href={href}
          aria-label={"查看 " + item.id}
          className="art-link"
          tabIndex={-1}
        >
          <PreviewImage item={item} />
        </Link>
        <span className="source">{item.example ? "PDB" : "本地"}</span>
        <StarButton item={item} />
      </div>
      <div className="card-main">
        <Link href={href} title={item.id} className="entry-name">
          {item.id}
        </Link>
        <p title={item.title}>{item.title}</p>
        <div className="chain-labels">
          {types.map((type) => (
            <span key={type} data-chain={type}>
              {type === "protein" ? "蛋白质" : type.toUpperCase()}
            </span>
          ))}
        </div>
        <div className="entry-stats">
          <span>{item.chains.length} 条链</span>
          <i />
          <span>{item.residues} 个残基</span>
          <i />
          <span>{resolutionText(item.resolution)}</span>
        </div>
      </div>
      <div className="card-foot">
        <Link href={href} data-action="open">
          打开工作台
          <ArrowUpRight size={15} />
        </Link>
        <div>
          <button
            onClick={toggle}
            aria-pressed={chosen}
            data-action="compare"
            disabled={limit && !chosen}
            title={limit && !chosen ? "已选两项，请先移除其中一项" : label}
          >
            {chosen ? <Check size={15} /> : <Columns2 size={15} />}
            {chosen ? "已选择" : "加入对比"}
          </button>
          {!item.example && (
            <button
              onClick={remove}
              aria-label={"删除 " + item.id}
              title="删除本地结构"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
