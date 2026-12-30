import { Suspense } from "react";
import { Workbench } from "@/components/workbench";

export const metadata = { title: "三维工作台" };

export default function Page() {
  return (
    <Suspense fallback={<div className="page-frame">正在打开工作台…</div>}>
      <Workbench />
    </Suspense>
  );
}
