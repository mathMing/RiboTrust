import type { AssessmentDTO } from "@/lib/contracts";
import type { Structure } from "@/lib/structures";

// Hand-authored display fixtures only. Ordinals index the two displayed chains
// in each bundled example. Coordinates and user files never determine a value.
const notes = [
  {
    title: "局部可信度偏低",
    detail:
      "演示记录将此处标为低可信片段。请在热图中定位该残基，记录是否保留这条提示。",
  },
  {
    title: "模型间标注分歧",
    detail:
      "模拟记录中，候选 A 与候选 B 对该位置的标注不同。请核对选中的链和编号，写下复核意见。",
  },
  {
    title: "界面标记待核对",
    detail:
      "此处带有一条模拟的结合界面提示。请在三维视图中查看选中位置，记录是否需要继续关注。",
  },
  {
    title: "相邻标记差异",
    detail:
      "演示热图在该处切换了颜色等级。请浏览相邻格，注明这条提示是否需要保留。",
  },
  {
    title: "链内标注待确认",
    detail:
      "示例中这一位置的标记尚未确认。请核对残基名称与原始编号，再决定是否保留。",
  },
  {
    title: "片段边界待复核",
    detail:
      "演示记录将此处设为待核对的片段边界。可在热图中切换分子链，核对当前选择。",
  },
];
type Flag = [
  ordinal: number,
  level: "medium" | "high",
  value: number,
  noteIndex: number,
];
type Fixture = {
  score: number;
  dimensions: number[];
  flags: Flag[];
  amber: number[];
};
const fixtures: Record<string, Fixture> = {
  "1URN": {
    score: 86,
    dimensions: [93, 78, 88, 83],
    flags: [
      [22, "high", 92, 0],
      [103, "high", 86, 2],
      [56, "medium", 64, 1],
      [74, "medium", 59, 4],
      [108, "medium", 56, 3],
    ],
    amber: [
      12, 20, 21, 23, 24, 34, 37, 55, 57, 58, 64, 80, 81, 89, 102, 104, 109,
      114,
    ],
  },
  "1M8Y": {
    score: 79,
    dimensions: [85, 72, 77, 81],
    flags: [
      [63, "high", 94, 1],
      [346, "high", 89, 0],
      [237, "high", 81, 2],
      [124, "medium", 66, 5],
      [296, "medium", 60, 4],
      [350, "medium", 51, 3],
    ],
    amber: [
      12, 13, 14, 32, 46, 54, 61, 62, 64, 65, 76, 86, 87, 94, 116, 123, 125,
      132, 133, 134, 142, 147, 153, 167, 174, 175, 176, 177, 199, 204, 206, 210,
      231, 235, 236, 238, 239, 249, 261, 262, 263, 264, 274, 276, 285, 294, 295,
      297, 301, 302, 321, 322, 323, 324, 329, 333, 338, 345, 347, 351,
    ],
  },
  "1B7F": {
    score: 91,
    dimensions: [94, 87, 92, 90],
    flags: [
      [173, "high", 81, 2],
      [38, "medium", 66, 3],
      [61, "medium", 58, 1],
      [132, "medium", 52, 0],
      [100, "medium", 44, 5],
    ],
    amber: [
      14, 32, 33, 37, 39, 60, 62, 78, 92, 99, 126, 131, 158, 159, 172, 174, 175,
    ],
  },
};
const cool = [
  18, 16, 14, 11, 9, 15, 21, 29, 27, 26, 32, 24, 20, 16, 9, 8, 20, 25, 31, 29,
  17, 12, 16, 18, 19, 27, 17, 15, 24, 22, 11, 8, 6, 9, 18, 23, 19,
];
const warm = [45, 52, 46, 63, 54, 48, 42, 57, 51];
const axes = ["整体构象", "结合界面", "局部结构", "模型一致性"];

export function buildFixture(structure: Structure): AssessmentDTO {
  const fixture = fixtures[structure.id];
  if (!structure.example || !Object.hasOwn(fixtures, structure.id))
    throw new Error("仅支持内置演示结构");
  const sites: AssessmentDTO["sites"] = [];
  for (const chain of structure.chains) {
    for (const residue of chain.residues) {
      const index = sites.length + 1;
      const mark = fixture.amber.indexOf(index);
      sites.push({
        key: chain.id + "-" + residue.seq,
        risk: mark < 0 ? "low" : "medium",
        value:
          mark < 0 ? cool[(index - 1) % cool.length] : warm[mark % warm.length],
      });
    }
  }
  const issueKeys = fixture.flags.map(([n, risk, value, note]) => {
    const site = sites[n - 1];
    site.risk = risk;
    site.value = value;
    site.issue = notes[note];
    return site.key;
  });
  return {
    id: structure.id,
    mock: true,
    version: "demo-v1",
    sites,
    issueKeys,
    score: fixture.score,
    dimensions: axes.map((label, i) => ({
      label,
      value: fixture.dimensions[i],
    })),
  };
}
