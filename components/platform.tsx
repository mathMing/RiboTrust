"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  createContext,
  Suspense,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { MotionConfig, motion } from "motion/react";
import {
  ArrowUpRight,
  BookOpen,
  Box,
  ChartNoAxesCombined,
  ChartColumnIncreasing,
  MessageCircleQuestion,
  Columns2,
  Database,
  GitBranch,
  House,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  HardDrive,
  ShieldCheck,
  ScanLine,
  Grid2X2,
  ClipboardCheck,
  FileChartColumn,
} from "lucide-react";
import { CatalogProvider, useCatalog } from "@/lib/catalog";
import { EXAMPLES } from "@/lib/structures";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogTrigger,
} from "@/components/ui/dialog";

const navigation = [
  { href: "/", title: "首页", icon: House },
  { href: "/dashboard", title: "科研概览", icon: ChartNoAxesCombined },
  { href: "/workbench", title: "三维工作台", icon: Box },
  { href: "/library", title: "结构数据库", icon: Database },
  { href: "/compare", title: "多模型对比", icon: Columns2 },
];
export const demoLinks = [
  { href: "/assessment", title: "AI 可信评估中心", icon: ScanLine },
  { href: "/heatmap", title: "残基级风险热图", icon: Grid2X2 },
  { href: "/review", title: "智能复核中心", icon: ClipboardCheck },
  { href: "/reports", title: "科研报告生成", icon: FileChartColumn },
];

function Brand({ close }: { close?: () => void }) {
  return (
    <Link href="/" onClick={close} className="logo" aria-label="RiboTrust 首页">
      <span aria-hidden="true" />
      <b>RiboTrust</b>
    </Link>
  );
}
const DrawerContext = createContext(() => {});
export function MenuButton() {
  const open = useContext(DrawerContext);
  return (
    <button className="show-nav" onClick={open} aria-label="打开导航">
      <Menu size={20} />
    </button>
  );
}
function Guide() {
  return (
    <Dialog>
      <DialogTrigger
        className="platform-guide"
        title="使用指南"
        aria-label="使用指南"
      >
        <BookOpen />
        <span>使用指南</span>
      </DialogTrigger>
      <DialogContent className="modal-shell max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>RiboTrust 使用指南</DialogTitle>
          <DialogDescription>
            从内置的实验结构开始，或导入自己的坐标文件。
          </DialogDescription>
        </DialogHeader>
        <div className="guide-blocks">
          <section>
            <Database />
            <div>
              <b>管理结构</b>
              <p>
                在结构数据库中导入 PDB、ENT、CIF 或 mmCIF。导入的结构保存到本站
                SQLite 数据库，可按编号搜索或收藏。
              </p>
            </div>
          </section>
          <section>
            <Box />
            <div>
              <b>查看三维结构</b>
              <p>
                左键旋转，右键平移，滚轮缩放。点击模型或序列中的残基定位，按 R
                重置视角。
              </p>
            </div>
          </section>
          <section>
            <Columns2 />
            <div>
              <b>对比两个模型</b>
              <p>
                在结构库选择两项，或在对比页切换模型。同步视角只联动相机，不改变原始坐标。
              </p>
            </div>
          </section>
          <section>
            <ClipboardCheck />
            <div>
              <b>体验可信评估与复核</b>
              <p>
                选择内置示例，在热图中查看标记，保存人工复核意见，再到科研报告页预览或导出。所有分数和风险均为模拟数据。
              </p>
            </div>
          </section>
          <section>
            <ShieldCheck />
            <div>
              <b>本地数据</b>
              <p>
                三维工作台直接打开的文件仅供临时查看。本站通过 Cookie
                识别工作区。更换浏览器或清除 Cookie
                后，原工作区将无法直接访问，请保留原文件并导出重要报告。
              </p>
            </div>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RepositoryLink({ compact = false }: { compact?: boolean }) {
  return (
    <a
      className="repository-link"
      href="https://github.com/mathMing/RiboTrust"
      target="_blank"
      rel="noopener noreferrer"
      aria-label="GitHub 项目仓库（在新标签页打开）"
      title="在 GitHub 查看 RiboTrust 源码"
    >
      {!compact && <GitBranch />}
      <span>{compact ? "GitHub" : "GitHub 项目仓库"}</span>
      {compact && <ArrowUpRight />}
    </a>
  );
}

export function HomeHeader({ exampleId }: { exampleId: string }) {
  return (
    <header className="public-nav">
      <Brand />
      <nav aria-label="主导航">
        {navigation.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={n.href === "/" ? "page" : undefined}
          >
            {n.title}
          </Link>
        ))}
        <Link href={"/assessment?id=" + exampleId}>AI 可信评估</Link>
      </nav>
      <div className="public-tools">
        <RepositoryLink compact />
        <Guide />
        <i />
        <Link className="public-work" href="/dashboard">
          我的空间
          <ArrowUpRight size={16} />
        </Link>
        <MenuButton />
      </div>
    </header>
  );
}

function NavGroup({
  path,
  close,
  links,
  id,
}: {
  path: string;
  close?: () => void;
  links: typeof navigation;
  id?: string;
}) {
  return links.map(({ href, title, icon: Icon }) => (
    <Link
      key={href}
      href={id ? href + "?id=" + id : href}
      onClick={close}
      title={title}
      aria-label={title}
      aria-current={path === href ? "page" : undefined}
    >
      {path === href && (
        <motion.i
          layoutId={close ? "drawer-nav" : "desktop-nav"}
          transition={{ type: "spring", bounce: 0.05, duration: 0.24 }}
        />
      )}
      <Icon />
      <span>{title}</span>
    </Link>
  ));
}

function DemoNavGroup({ path, close }: { path: string; close?: () => void }) {
  const search = useSearchParams();
  const id = EXAMPLES.find((item) => item.id === search.get("id"))?.id;
  return <NavGroup path={path} close={close} links={demoLinks} id={id} />;
}

function Navigation({
  path,
  folded,
  close,
  toggle,
}: {
  path: string;
  folded: boolean;
  close?: () => void;
  toggle?: () => void;
}) {
  const { ready, connected, refresh } = useCatalog();
  const status = !ready
    ? "连接数据库…"
    : connected
      ? process.env.NEXT_PUBLIC_RIBOTRUST_CLOUD === "1"
        ? "云端数据库"
        : "本机数据库"
      : "重新连接";
  return (
    <div className="workspace-nav" data-compact={folded}>
      <div className="workspace-brand">
        <Brand close={close} />
      </div>
      <nav aria-label="工作区导航">
        <NavGroup path={path} close={close} links={navigation} />
        <NavGroup
          path={path}
          close={close}
          links={[
            {
              href: "/research",
              title: "科研证据",
              icon: ChartColumnIncreasing,
            },
            {
              href: "/assistant",
              title: "AI 复核问答",
              icon: MessageCircleQuestion,
            },
          ]}
        />
        <div className="nav-divider">
          <span>评估与复核</span>
          <span>演示</span>
        </div>
        <Suspense
          fallback={<NavGroup path={path} close={close} links={demoLinks} />}
        >
          <DemoNavGroup path={path} close={close} />
        </Suspense>
      </nav>
      <div className="nav-base">
        <RepositoryLink />
        <Guide />
        <button
          type="button"
          className="local-info"
          data-state={connected ? "online" : ready ? "offline" : "loading"}
          aria-label={status}
          disabled={!ready || connected}
          title={
            connected
              ? "已连接本站 SQLite 数据库，当前浏览器使用独立工作区"
              : status
          }
          onClick={() => void refresh()}
        >
          <HardDrive />
          <span>{status}</span>
          <i />
        </button>
        {toggle && (
          <button
            onClick={toggle}
            aria-label={folded ? "展开导航栏" : "收起导航栏"}
            title={folded ? "展开导航栏" : "收起导航栏"}
          >
            {folded ? <PanelLeftOpen /> : <PanelLeftClose />}
            <span>收起导航栏</span>
          </button>
        )}
      </div>
    </div>
  );
}

export function Platform({ children }: { children: ReactNode }) {
  const path = usePathname(),
    home = path === "/",
    viewer = path === "/workbench";
  const [drawer, setDrawer] = useState(false);
  const [compact, setCompact] = useState(false);
  const [wideViewer, setWideViewer] = useState(false);
  const collapsed = viewer ? !wideViewer : compact;
  const toggle = () =>
    viewer ? setWideViewer((v) => !v) : setCompact((v) => !v);
  return (
    <CatalogProvider>
      <MotionConfig reducedMotion="user">
        <DrawerContext.Provider value={() => setDrawer(true)}>
          {home ? (
            children
          ) : (
            <div
              className="platform"
              data-compact={collapsed}
              data-viewer={viewer}
            >
              <div className="desktop-sidebar">
                <Navigation path={path} folded={collapsed} toggle={toggle} />
              </div>
              <div className="workspace-content">
                {!viewer && (
                  <div className="workspace-mobile-bar">
                    <MenuButton />
                    <Brand />
                    <Guide />
                  </div>
                )}
                {children}
              </div>
            </div>
          )}
          <Dialog open={drawer} onOpenChange={setDrawer}>
            <DialogContent className="nav-drawer left-0 top-0 translate-x-0 translate-y-0">
              <DialogHeader className="sr-only">
                <DialogTitle>工作区导航</DialogTitle>
                <DialogDescription>选择一个页面</DialogDescription>
              </DialogHeader>
              <Navigation
                path={path}
                folded={false}
                close={() => setDrawer(false)}
              />
            </DialogContent>
          </Dialog>
        </DrawerContext.Provider>
      </MotionConfig>
    </CatalogProvider>
  );
}
