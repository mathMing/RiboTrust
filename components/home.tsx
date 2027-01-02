"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Database,
  Grip,
  MessageCircleQuestion,
  Pause,
  Play,
  RotateCcw,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { HomeHeader, demoLinks } from "@/components/platform";
import { Button } from "@/components/ui/button";
import { EXAMPLES, loadExample } from "@/lib/structures";
import type { Stage } from "@/lib/stage";
import { Graphics } from "@/components/instruments";
import "./home.css";

const cards = [
  { title: "科研概览", text: "跟踪工作区动态与数据分布", href: "/dashboard" },
  { title: "三维工作台", text: "旋转分子，逐个定位残基", href: "/workbench" },
  { title: "结构数据库", text: "管理、检索与收藏结构", href: "/library" },
  { title: "多模型对比", text: "同步视角，并排查看结构", href: "/compare" },
];

// Static, deterministic point positions keep the client and server identical.
const fraction = (i: number) => {
  const n = Math.sin(i * 474.14) * 44358.545;
  return n - Math.floor(n);
};
function StarField() {
  return (
    <svg
      className="star-field"
      viewBox="0 0 1500 750"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="spark">
          <stop stopColor="white" />
          <stop offset=".15" stopColor="#76eee5" stopOpacity=".8" />
          <stop offset="1" stopColor="#5ae4ee" stopOpacity="0" />
        </radialGradient>
      </defs>
      {Array.from({ length: 440 }, (_, i) => (
        <circle
          key={i}
          cx={Math.round(fraction(i + 25) * 1500)}
          cy={Math.round(fraction(i + 688) * 750)}
          fill={i % 3 ? "#90c7e1" : "#bdbaff"}
          r={i % 7 ? 0.75 : 1.4}
          opacity={(0.1 + 0.56 * fraction(i + 160)).toFixed(2)}
        />
      ))}
      {Array.from({ length: 32 }, (_, i) => (
        <circle
          key={"star" + i}
          fill="url(#spark)"
          opacity={i % 3 ? 0.7 : 0.4}
          cx={Math.round(fraction(i + 110) * 1500)}
          cy={Math.round(fraction(i + 471) * 750)}
          r={i % 5 ? 4 : 8}
        />
      ))}
    </svg>
  );
}

function OrbitGrid() {
  return (
    <svg
      className="orbit-grid"
      viewBox="0 0 800 620"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="orbit" x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#52f9d0" />
          <stop offset=".42" stopColor="#6fe1dd" stopOpacity=".04" />
          <stop offset="1" stopColor="#a396ff" />
        </linearGradient>
        <radialGradient id="pulsar">
          <stop stopColor="#fff" />
          <stop stopColor="#6ffff0" offset=".13" />
          <stop stopColor="#3cdfc6" stopOpacity=".26" offset=".36" />
          <stop stopColor="#40eab6" stopOpacity="0" offset="1" />
        </radialGradient>
      </defs>
      <g stroke="url(#orbit)" strokeWidth="1">
        <circle cx="397" cy="306" r="275" opacity=".23" strokeDasharray="2 5" />
        <circle cx="397" cy="306" r="252" opacity=".23" />
        <circle
          cx="397"
          cy="306"
          r="266"
          opacity=".3"
          strokeDasharray="1 12"
          strokeWidth="6"
        />
        <ellipse
          cx="397"
          cy="306"
          rx="395"
          ry="155"
          transform="rotate(-23 397 306)"
          opacity=".4"
        />
        <ellipse
          cx="397"
          cy="306"
          rx="376"
          ry="152"
          transform="rotate(-23 397 306)"
          opacity=".28"
          strokeDasharray="6 6"
        />
        <ellipse
          cx="397"
          cy="306"
          rx="346"
          ry="173"
          transform="rotate(24 397 306)"
          opacity=".22"
        />
      </g>
      {[
        [114, 349],
        [176, 158],
        [581, 113],
        [649, 307],
        [320, 547],
        [701, 392],
        [379, 54],
      ].map(([x, y], i) => (
        <g key={x}>
          <circle cx={x} cy={y} r={i % 3 ? 6 : 12} fill="url(#pulsar)" />
        </g>
      ))}
    </svg>
  );
}

function Molecule({
  index,
  onChange,
}: {
  index: number;
  onChange: (index: number) => void;
}) {
  const item = EXAMPLES[index],
    reduce = useReducedMotion();
  const canvas = useRef<HTMLCanvasElement>(null),
    view = useRef<Stage | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "fallback">(
    "loading",
  );
  const [paused, setPaused] = useState<boolean | null>(null);
  const animate = status === "ready" && (paused === null ? !reduce : !paused);
  useEffect(() => {
    const el = canvas.current!;
    let dead = false;
    const unavailable = () => {
      if (!dead) setStatus("fallback");
    };
    el.addEventListener("webglcontextlost", unavailable);
    Promise.all([import("@/lib/stage"), loadExample(item.id)])
      .then(([{ createStage }, data]) => {
        if (dead) return;
        const stage = createStage(el, { draw() {} });
        view.current = stage;
        stage.set(
          data.chains.map((c) => ({ ...c })),
          item.id,
        );
        const small = el.clientWidth < 570;
        if (index === 0)
          stage.viewEuler(-0.1, 0.22, small ? -0.31 : 0.08, small ? 1.02 : 1.1);
        if (index === 1) stage.viewEuler(0.07, 0.28, 0.77, 1.09);
        if (index === 2) stage.viewEuler(0.17, -0.25, 0.13, 1.07);
        stage.paint();
        setStatus("ready");
      })
      .catch(unavailable);
    return () => {
      dead = true;
      el.removeEventListener("webglcontextlost", unavailable);
      view.current?.dispose();
      view.current = null;
    };
  }, [index, item]);
  useEffect(() => {
    if (!animate || status !== "ready" || !view.current) return;
    const s = view.current;
    const pose = s.cameraState(),
      initial = pose.rotation.clone();
    let id = 0,
      t0 = 0,
      prev = 0,
      inView = true;
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
    });
    observer.observe(canvas.current!);
    function drift(t: number) {
      id = requestAnimationFrame(drift);
      if (!inView || document.hidden || t - prev < 33) return;
      t0 ||= t;
      prev = t;
      const phase = (t - t0) / 1000,
        angle = Math.sin(phase * 0.44) * 0.19;
      pose.rotation
        .set(
          Math.sin(phase * 0.27) * 0.049,
          Math.sin(angle),
          0,
          Math.cos(angle),
        )
        .normalize()
        .multiply(initial);
      s.syncCamera(pose);
    }
    id = requestAnimationFrame(drift);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(id);
    };
  }, [animate, status]);
  const fallback = status === "fallback";
  return (
    <div className="exhibit">
      <OrbitGrid />
      <div
        className="molecule-shell"
        onWheelCapture={(e) => e.stopPropagation()}
      >
        {status !== "ready" && (
          <div
            className="hero-preview"
            style={{ backgroundImage: "url(/previews/" + item.id + ".webp)" }}
          />
        )}
        <canvas
          ref={canvas}
          className="hero-canvas"
          data-testid="hero-canvas"
          data-ready={status === "ready"}
          aria-label={item.title + "，拖动以旋转"}
          onPointerDownCapture={() => setPaused(true)}
        />
      </div>
      <div className="structure-caption">
        <button
          aria-label="上一个结构"
          onClick={() =>
            onChange((index + EXAMPLES.length - 1) % EXAMPLES.length)
          }
        >
          <ChevronLeft />
        </button>
        <Link
          href={"/workbench?id=" + item.id}
          aria-label={"查看 " + item.id + " 三维结构"}
        >
          <strong>{item.id}</strong>
          <span>{item.title}</span>
          <ArrowUpRight />
        </Link>
        <button
          aria-label="下一个结构"
          onClick={() => onChange((index + 1) % EXAMPLES.length)}
        >
          <ChevronRight />
        </button>
        {!fallback && (
          <>
            <i />
            <button
              aria-label={animate ? "暂停动态展示" : "开启动态展示"}
              onClick={() => setPaused(animate)}
            >
              {animate ? <Pause /> : <Play />}
            </button>
            <button
              aria-label="还原角度"
              onClick={() => {
                setPaused(true);
                view.current?.reset();
              }}
            >
              <RotateCcw />
            </button>
          </>
        )}
      </div>
      {fallback && (
        <small className="hero-fallback">静态预览 · 交互需要 WebGL 2</small>
      )}
    </div>
  );
}

export function Home() {
  const [index, setIndex] = useState(0);
  const current = EXAMPLES[index];
  return (
    <div className="home">
      <div className="cosmos">
        <StarField />
      </div>
      <HomeHeader exampleId={current.id} />
      <main>
        <section className="hero">
          <motion.div
            className="hero-copy"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.52, ease: "easeOut" }}
          >
            <div className="eyebrow">
              <span /> MOLECULAR EXPLORER
            </div>
            <h1>
              蛋白质与 RNA
              <br />
              <span>三维结构探索平台</span>
            </h1>
            <p>
              从整体构象到单个残基，交互式探索蛋白质与 RNA
              复合物。管理结构文件，并排对比不同模型。
            </p>
            <div className="hero-actions">
              <Button asChild>
                <Link href={"/workbench?id=" + current.id}>
                  进入工作台
                  <ArrowRight />
                </Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/library">
                  <Database />
                  结构数据库
                </Link>
              </Button>
            </div>
            <Link className="hero-ask" href="/assistant">
              <MessageCircleQuestion size={18} /> AI 复核问答{" "}
              <ArrowUpRight size={15} />
            </Link>
            <div className="hero-legend">
              <span>
                <i />
                蛋白质
              </span>
              <span>
                <i />
                RNA
              </span>
              <em />
              <span>
                <Grip size={15} />
                拖动旋转
              </span>
            </div>
          </motion.div>
          <Molecule index={index} key={index} onChange={setIndex} />
        </section>
        <section className="home-tools">
          <div className="tools-heading">
            <h2>探索工作区</h2>
            <i />
            <span>WORKSPACE</span>
          </div>
          <div className="tool-grid">
            {cards.map(({ title, href, text }, i) => (
              <Link className={"home-card card-" + i} key={href} href={href}>
                <Graphics variant={i} />
                <ArrowUpRight className="home-arrow" size={18} />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </Link>
            ))}
          </div>
          <div className="home-flow">
            <h2>
              评估与复核 <small>模拟数据</small>
            </h2>
            {demoLinks.map(({ href, icon: Icon, title }) => (
              <Link key={href} href={href + "?id=" + current.id}>
                <Icon size={17} />
                {title}
                <ArrowRight size={15} />
              </Link>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
