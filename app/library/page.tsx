import { Suspense } from "react";
import { Library } from "@/components/library";
import "@/components/catalog.css";
export const metadata = { title: "结构数据库" };
export default function Page() {
  return (
    <Suspense fallback={<div className="page-frame">正在打开结构数据库…</div>}>
      <Library />
    </Suspense>
  );
}
