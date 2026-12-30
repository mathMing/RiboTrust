import type { Metadata } from "next";
import { Platform } from "@/components/platform";
import "./globals.css";
import "./platform.css";

export const metadata: Metadata = {
  title: {
    default: "RiboTrust · 蛋白质与 RNA 三维结构探索平台",
    template: "%s · RiboTrust",
  },
  description: "在本机管理、查看与对比蛋白质和 RNA 三维结构，体验模拟评估与复核。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN" className="dark">
      <body>
        <Platform>{children}</Platform>
      </body>
    </html>
  );
}
