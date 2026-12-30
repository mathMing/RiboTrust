"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  FlaskConical,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";
import { EXAMPLES, loadExample } from "@/lib/structures";
import { api } from "@/lib/api-client";
import type { AssessmentDTO } from "@/lib/contracts";
import {
  DemoContext,
  bindAssessment,
  type ReviewMap,
  type DemoPage,
} from "@/lib/demo";

const pages = {
  assessment: "AI 可信评估中心",
  heatmap: "残基级风险热图",
  review: "智能复核中心",
  reports: "科研报告生成",
};

function reviewPath(id: string) {
  return "/api/assessments/" + id + "/reviews";
}

async function contentFor(id: string) {
  const [structure, assessment, { reviews }] = await Promise.all([
    loadExample(id),
    api<AssessmentDTO>("/api/assessments/" + id),
    api<{ reviews: ReviewMap }>(reviewPath(id)),
  ]);
  return { ...bindAssessment(structure, assessment), reviews };
}
type Content = Awaited<ReturnType<typeof contentFor>>;

function DemoData({
  id,
  site,
  children,
}: {
  id: string;
  site: string | null;
  children: ReactNode;
}) {
  const [content, setContent] = useState<Content | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [savingReview, setSavingReview] = useState(false);
  const [stale, setStale] = useState(false);
  const revision = useRef(0);
  useEffect(() => {
    let alive = true;
    contentFor(id)
      .then((data) => {
        if (alive) setContent(data);
      })
      .catch((e) => {
        if (alive)
          setError(e instanceof Error ? e.message : "无法读取模拟评估数据。");
      });
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  // Refresh on tab return. A response started before a save must not replace it.
  const ready = !!content;
  useEffect(() => {
    if (!ready || savingReview) return;
    let alive = true;
    async function sync() {
      const current = ++revision.current;
      try {
        const { reviews } = await api<{ reviews: ReviewMap }>(reviewPath(id));
        if (!alive || current !== revision.current) return;
        setContent((previous) => previous && { ...previous, reviews });
        setStale(false);
      } catch {
        if (alive && current === revision.current) setStale(true);
      }
    }
    window.addEventListener("focus", sync);
    return () => {
      alive = false;
      window.removeEventListener("focus", sync);
    };
  }, [id, ready, savingReview]);
  if (error)
    return (
      <section role="alert" className="demo-wait demo-card">
        {error}
        <button
          onClick={() => {
            setError("");
            setAttempt((n) => n + 1);
          }}
          className="demo-btn"
        >
          重新加载
        </button>
      </section>
    );
  if (!content)
    return (
      <div className="demo-wait demo-card" role="status">
        <LoaderCircle size={19} className="motion-safe:animate-spin" />
        正在载入 {id} 模拟数据…
      </div>
    );
  const selected = content.sites.find((item) => item.key === site) ?? null;
  return (
    <DemoContext.Provider
      key={site ?? ""}
      value={{
        ...content,
        selected,
        href: (page, target) =>
          "/" +
          page +
          "?id=" +
          id +
          (target ? "&site=" + encodeURIComponent(target.key) : ""),
        savingReview,
        async saveReview(target, status, note) {
          if (!content.issues.includes(target))
            throw new Error("请重新选择复核项。");
          revision.current++;
          setSavingReview(true);
          try {
            const { reviews } = await api<{ reviews: ReviewMap }>(
              reviewPath(id) + "/" + encodeURIComponent(target.key),
              {
                method: "PUT",
                body: JSON.stringify({ status, note }),
              },
            );
            if (!reviews[target.key])
              throw new Error("服务未返回已保存的记录，请重试。");
            setContent((current) => current && { ...current, reviews });
            setStale(false);
          } finally {
            setSavingReview(false);
          }
        },
      }}
    >
      {stale && (
        <p role="status" className="demo-warning">
          <TriangleAlert size={16} />
          暂时无法同步复核记录，当前显示上一次获取的内容。请检查本机服务并刷新。
        </p>
      )}
      {children}
    </DemoContext.Provider>
  );
}

export function DemoFrame({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const current =
    EXAMPLES.find((e) => e.id === params.get("id")) ?? EXAMPLES[0];
  return (
    <main className="page-frame demo-frame">
      <header className="page-heading demo-header">
        <div>
          <div className="demo-heading-title">
            <h1>{pages[path.slice(1) as DemoPage]}</h1>
            <span>
              <FlaskConical size={13} />
              模拟数据
            </span>
          </div>
          <p>结构来自内置样例，评分和风险标记仅供演示。</p>
        </div>
        <label className="demo-picker">
          <span
            style={{
              backgroundImage: "url(/previews/" + current.id + ".webp)",
            }}
            aria-hidden="true"
          />
          <b>{current.id}</b>
          <small>{current.title}</small>
          <ChevronDown size={16} />
          <select
            aria-label="切换演示结构"
            value={current.id}
            onChange={(e) =>
              router.push(path + "?id=" + e.target.value, { scroll: false })
            }
          >
            {EXAMPLES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.id} · {item.title}
              </option>
            ))}
          </select>
        </label>
      </header>
      <DemoData id={current.id} key={current.id} site={params.get("site")}>
        {children}
      </DemoData>
    </main>
  );
}
