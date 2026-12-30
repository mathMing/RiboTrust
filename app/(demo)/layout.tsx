import { Suspense, type ReactNode } from "react";
import { DemoFrame } from "@/components/demo-frame";
import "./demo.css";

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <main className="page-frame" role="status">
          正在打开模拟数据…
        </main>
      }
    >
      <DemoFrame>{children}</DemoFrame>
    </Suspense>
  );
}
