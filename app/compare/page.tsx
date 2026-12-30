import { Suspense } from "react";
import { Comparison } from "@/components/comparison";

export const metadata = { title: "多模型对比" };

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="page-frame" role="status">
          正在打开对比视图…
        </div>
      }
    >
      <Comparison />
    </Suspense>
  );
}
