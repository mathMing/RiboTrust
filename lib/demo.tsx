"use client";

import { createContext, useContext } from "react";
import type { AssessmentDTO } from "./contracts";
import type { Chain, Residue, Structure } from "./structures";

export type DemoPage = "assessment" | "heatmap" | "review" | "reports";
export type Risk = "low" | "medium" | "high";
export const riskLabels = { low: "低风险", medium: "中风险", high: "高风险" };
export const riskColors = {
  low: "#45d6bd",
  medium: "#f4bb61",
  high: "#ff7986",
};
export type ReviewStatus = "pending" | "confirmed" | "dismissed";
export const statusLabels = {
  pending: "待复核",
  confirmed: "已确认",
  dismissed: "已排除",
};
export interface ReviewEntry {
  status: ReviewStatus;
  note: string;
  updatedAt: number;
}
export type ReviewMap = Record<string, ReviewEntry | undefined>;
export interface Site {
  key: string;
  chain: Chain;
  residue: Residue;
  risk: Risk;
  value: number;
  issue?: { title: string; detail: string };
}
export interface Demo {
  structure: Structure;
  score: number;
  dimensions: { label: string; value: number }[];
  sites: Site[];
  issues: Site[];
  selected: Site | null;
  reviews: ReviewMap;
  version: string;
  savingReview: boolean;
  saveReview: (site: Site, status: ReviewStatus, note: string) => Promise<void>;
  href: (page: DemoPage, site?: Site) => string;
}

export const DemoContext = createContext<Demo | null>(null);
export function useDemo(): Demo {
  const demo = useContext(DemoContext);
  if (!demo) throw new Error("演示页面需要 DemoContext");
  return demo;
}

// Render only annotations for the exact built-in sample and original sequence.
// The viewer picks residues by object identity, not by a copied DTO.
export function bindAssessment(structure: Structure, data: AssessmentDTO) {
  const mismatch = "演示记录与内置结构不一致，请重新加载。";
  if (!structure.example || data.id !== structure.id || data.mock !== true) {
    throw new Error(mismatch);
  }
  const sites: Site[] = [];
  const byKey = new Map<string, Site>();
  for (const chain of structure.chains) {
    for (const residue of chain.residues) {
      const row = data.sites[sites.length];
      if (row?.key !== chain.id + "-" + residue.seq || byKey.has(row.key)) {
        throw new Error(mismatch);
      }
      const site = { ...row, chain, residue };
      sites.push(site);
      byKey.set(site.key, site);
    }
  }
  if (sites.length !== data.sites.length || !data.issueKeys.length)
    throw new Error(mismatch);
  const issues = data.issueKeys.map((key) => {
    const issue = byKey.get(key);
    if (!issue?.issue) throw new Error(mismatch);
    return issue;
  });
  return {
    structure,
    score: data.score,
    dimensions: data.dimensions,
    version: data.version,
    sites,
    issues,
  };
}
