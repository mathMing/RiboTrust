import type { Risk, ReviewMap } from "./demo";

export interface AssessmentDTO {
  id: string;
  mock: true;
  version: string;
  score: number;
  dimensions: { label: string; value: number }[];
  sites: {
    key: string;
    risk: Risk;
    value: number;
    issue?: { title: string; detail: string };
  }[];
  issueKeys: string[];
}

export interface ReportInput {
  title: string;
  author: string;
  sections: { overview: boolean; dimensions: boolean; reviews: boolean };
}
export interface ReportMeta extends ReportInput {
  id: string;
  structureId: string;
  mock: true;
  createdAt: number;
}
export interface ReportRecord extends ReportMeta {
  assessment: AssessmentDTO;
  reviews: ReviewMap;
}
