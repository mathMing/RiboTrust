"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { api, apiBytes } from "@/lib/api-client";
import {
  EXAMPLES,
  loadExample,
  loadFile,
  type Chain,
  type Structure,
} from "./structures";

export interface CatalogItem {
  key: string;
  id: string;
  title: string;
  example: boolean;
  method: string;
  resolution: number | null;
  chains: { id: string; type: Chain["type"]; length: number; color: string }[];
  residues: number;
  atoms: number;
  addedAt: number | null;
}

interface Snapshot {
  items: CatalogItem[];
  ready: boolean;
  connected: boolean;
  favorites: string[];
  recent: string[];
  storageError: string;
}

interface Catalog extends Snapshot {
  refresh(): Promise<void>;
  copyLegacy(data: LegacyCatalog): Promise<void>;
  toggleFavorite(key: string): void;
  markViewed(key: string): void;
  getStructure(key: string): Promise<Structure>;
  addFile(file: File): Promise<CatalogItem>;
  removeItem(key: string): Promise<void>;
}

// Counts from the selected chains in public/structures (non-hydrogen atoms).
// Keep listing the catalog independent of downloading or parsing coordinates.
const counts: Record<string, [number, number, number]> = {
  "1URN": [96, 21, 1206],
  "1M8Y": [341, 10, 2979],
  "1B7F": [167, 12, 1576],
};
const samples: CatalogItem[] = EXAMPLES.map((entry) => {
  const [protein, rna, atoms] = counts[entry.id];
  return {
    ...entry,
    key: entry.id,
    example: true,
    method: "X 射线衍射",
    addedAt: null,
    residues: protein + rna,
    atoms,
    chains: [
      {
        id: entry.chains[0],
        type: "protein",
        length: protein,
        color: "#32dcc2",
      },
      { id: entry.chains[1], type: "rna", length: rna, color: "#a98afa" },
    ],
  };
});

// Read v1 only on the library page. Nothing leaves the browser until the
// user explicitly requests a copy. Never mutate the original object stores.
const copyKey = "ribotrust-catalog-copy-v1";
type CatalogData = Pick<Snapshot, "items" | "favorites" | "recent">;
export type LegacyCatalog = CatalogData & { copied: Record<string, string> };
async function legacyRead<T>(
  store: "items" | "files",
  read: (source: IDBObjectStore) => IDBRequest<T>,
): Promise<T | undefined> {
  if (!("indexedDB" in window)) return;
  if (
    indexedDB.databases &&
    !(await indexedDB.databases()).some((db) => db.name === "ribotrust-library")
  )
    return;
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ribotrust-library");
    // Avoid creating an empty legacy database on older browsers.
    request.onupgradeneeded = () => {
      request.transaction?.abort();
      resolve(undefined);
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const result = read(
          db.transaction(store, "readonly").objectStore(store),
        );
        result.onsuccess = () => resolve(result.result);
        result.onerror = () => reject(result.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
function browserRecord(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
export async function findLegacy(): Promise<LegacyCatalog | null> {
  const progress = browserRecord(copyKey);
  if (progress.complete === true) return null;
  const items: CatalogItem[] =
    (await legacyRead<CatalogItem[]>("items", (store) => store.getAll())) ?? [];
  const stored = browserRecord("ribotrust-viewer-history-v1");
  const keys = new Set([...samples, ...items].map((item) => item.key));
  function valid(list: unknown): string[] {
    return Array.isArray(list)
      ? [
          ...new Set(
            list.filter(
              (k): k is string => typeof k === "string" && keys.has(k),
            ),
          ),
        ]
      : [];
  }
  const favorites = valid(stored.favorites),
    recent = valid(stored.recent).slice(0, 12);
  return items.length || favorites.length || recent.length
    ? { items, favorites, recent, copied: progress.copied ?? {} }
    : null;
}

const initial: Snapshot = {
  items: samples,
  ready: false,
  connected: false,
  favorites: [],
  recent: [],
  storageError: "",
};
function createCatalog() {
  let snapshot = initial;
  const listeners = new Set<() => void>();
  function publish(patch: Partial<Snapshot>) {
    snapshot = { ...snapshot, ...patch };
    listeners.forEach((fn) => fn());
  }

  // Serialize refreshes and writes, so a late snapshot cannot undo a change.
  let tail = Promise.resolve();
  function enqueue<T>(action: () => Promise<T>) {
    const result = tail.then(action);
    tail = result.then(
      () => {},
      () => {},
    );
    return result;
  }
  let refreshTask: Promise<void> | undefined;
  function refresh() {
    return (refreshTask ??= enqueue(async () => {
      try {
        const data = await api<CatalogData>("/api/catalog");
        publish({ ...data, ready: true, connected: true, storageError: "" });
      } catch (e) {
        publish({
          ready: true,
          connected: false,
          storageError:
            (e instanceof Error ? e.message : "无法连接工作区数据库") +
            " 当前显示内置样例或上次加载的记录。",
        });
      }
    }).finally(() => {
      refreshTask = undefined;
    }));
  }
  let channel: BroadcastChannel | undefined;
  function start() {
    void refresh();
    function reload() {
      void refresh();
    }
    window.addEventListener("focus", reload);
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("ribotrust-catalog");
      channel.onmessage = reload;
    }
    return () => {
      window.removeEventListener("focus", reload);
      channel?.close();
      channel = undefined;
    };
  }
  function changed(patch: Partial<CatalogData>) {
    publish({ ...patch, connected: true, storageError: "" });
    channel?.postMessage("changed");
  }
  function historyFailure(e: unknown) {
    publish({
      storageError:
        e instanceof Error ? e.message : "无法保存收藏或最近查看记录。",
    });
  }
  async function setFavorite(key: string, favorite: boolean) {
    const { favorites } = await api<{ favorites: string[] }>(
      "/api/favorites/" + encodeURIComponent(key),
      { method: "PUT", body: JSON.stringify({ favorite }) },
    );
    changed({ favorites });
  }
  function toggleFavorite(key: string) {
    void enqueue(async () => {
      if (!snapshot.items.some((i) => i.key === key)) return;
      await setFavorite(key, !snapshot.favorites.includes(key));
    }).catch(historyFailure);
  }
  async function recordView(key: string) {
    const { recent } = await api<{ recent: string[] }>(
      "/api/recent/" + encodeURIComponent(key),
      { method: "POST", keepalive: true },
    );
    changed({ recent });
  }
  function markViewed(key: string) {
    void enqueue(async () => {
      if (
        !snapshot.connected ||
        snapshot.recent[0] === key ||
        !snapshot.items.some((i) => i.key === key)
      )
        return;
      await recordView(key);
    }).catch(historyFailure);
  }
  async function getStructure(key: string): Promise<Structure> {
    if (samples.some((i) => i.key === key)) return loadExample(key);
    if (!snapshot.ready) await refresh();
    const item = snapshot.items.find((i) => i.key === key);
    if (!item)
      throw new Error(snapshot.storageError || "当前工作区中找不到该结构。");
    const bytes = await apiBytes(
      "/api/structures/" + encodeURIComponent(key) + "/file",
    );
    return loadFile(new File([bytes], item.id));
  }
  async function upload(file: File) {
    if (file.size > 20 * 1024 * 1024) throw new Error("文件超过 20 MB。");
    const form = new FormData();
    form.append("file", file);
    const item = await api<CatalogItem>("/api/structures", {
      method: "POST",
      body: form,
    });
    changed({
      items: [
        ...samples,
        item,
        ...snapshot.items.filter((i) => !i.example && i.key !== item.key),
      ],
    });
    return item;
  }
  function addFile(file: File) {
    return enqueue(() => upload(file));
  }
  function removeItem(key: string) {
    return enqueue(async () => {
      const item = snapshot.items.find((i) => i.key === key);
      if (!item) return;
      if (item.example) throw new Error("内置示例无法移除。");
      await api("/api/structures/" + encodeURIComponent(key), {
        method: "DELETE",
      });
      changed({
        items: snapshot.items.filter((i) => i.key !== key),
        favorites: snapshot.favorites.filter((k) => k !== key),
        recent: snapshot.recent.filter((k) => k !== key),
      });
    });
  }
  function copyLegacy(legacy: LegacyCatalog) {
    return enqueue(async () => {
      const { copied } = legacy;
      function remember(complete: boolean) {
        try {
          localStorage.setItem(copyKey, JSON.stringify({ copied, complete }));
        } catch {
          /* Keep the retry mapping in memory if browser storage is restricted. */
        }
      }
      for (const entry of [...legacy.items].sort(
        (a, b) => (a.addedAt ?? 0) - (b.addedAt ?? 0),
      )) {
        if (
          snapshot.items.some((i) => !i.example && i.key === copied[entry.key])
        )
          continue;
        const blob = await legacyRead<Blob>("files", (store) =>
          store.get(entry.key),
        );
        if (!(blob instanceof Blob))
          throw new Error(entry.id + " 缺少原始文件，请从磁盘重新导入。");
        copied[entry.key] = (await upload(new File([blob], entry.id))).key;
        remember(false);
      }
      const mapped = (id: string) =>
        samples.some((s) => s.key === id) ? id : copied[id];
      for (const key of legacy.favorites.map(mapped).reverse()) {
        if (!snapshot.favorites.includes(key)) await setFavorite(key, true);
      }
      // Keep current workspace activity ahead of imported history.
      const recent = [
        ...new Set([...snapshot.recent, ...legacy.recent.map(mapped)]),
      ].slice(0, 12);
      if (recent.length > snapshot.recent.length) {
        for (const key of recent.reverse()) await recordView(key);
      }
      remember(true);
    });
  }
  return {
    subscribe(notify: () => void) {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    start,
    snapshot: () => snapshot,
    actions: {
      refresh,
      addFile,
      removeItem,
      getStructure,
      toggleFavorite,
      markViewed,
      copyLegacy,
    },
  };
}

const CatalogContext = createContext<Catalog | null>(null);

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createCatalog);
  const snapshot = useSyncExternalStore(
    store.subscribe,
    store.snapshot,
    () => initial,
  );
  useEffect(() => store.start(), [store]);
  return (
    <CatalogContext.Provider value={{ ...snapshot, ...store.actions }}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog(): Catalog {
  const value = useContext(CatalogContext);
  if (!value) throw new Error("请在 CatalogProvider 中使用 useCatalog");
  return value;
}
