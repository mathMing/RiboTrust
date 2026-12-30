import { parse } from "./coordinates.js";

export interface Atom {
  name: string;
  element: string;
  x: number;
  y: number;
  z: number;
}

export interface Residue {
  name: string;
  seq: string;
  letter: string;
  atoms: Atom[];
  ss: "c" | "h" | "s";
}

export interface Chain {
  id: string;
  type: "protein" | "rna" | "dna";
  residues: Residue[];
  color: string;
  visible: boolean;
}

export interface Structure {
  id: string;
  title: string;
  method: string;
  resolution: number | null;
  chains: Chain[];
  example: boolean;
}

// Samples show the same subset of the source PDB as the offline RiboView viewer.
export const EXAMPLES = [
  {
    id: "1URN",
    title: "U1A 蛋白与 RNA 发夹复合物",
    chains: ["B", "Q"],
    resolution: 1.92,
  },
  {
    id: "1M8Y",
    title: "PUM1 与 NRE2-10 RNA 复合物",
    chains: ["A", "C"],
    resolution: 2.6,
  },
  {
    id: "1B7F",
    title: "SXL 与 tra 前体 mRNA 复合物",
    chains: ["A", "P"],
    resolution: 2.6,
  },
];

const methods = new Map([
  ["X-RAY DIFFRACTION", "X 射线衍射"],
  ["ELECTRON MICROSCOPY", "电子显微镜"],
  ["ELECTRON CRYSTALLOGRAPHY", "电子晶体学"],
  ["SOLUTION NMR", "溶液核磁共振"],
  ["SOLID-STATE NMR", "固态核磁共振"],
  ["NEUTRON DIFFRACTION", "中子衍射"],
  ["FIBER DIFFRACTION", "纤维衍射"],
  ["SOLUTION SCATTERING", "溶液散射"],
  ["THEORETICAL MODEL", "理论模型"],
]);

const proteinColors = ["#32dcc2", "#70bafb", "#b3e684", "#ffd174"];
const nucleicColors = ["#a98afa", "#ef95d3", "#fca17c", "#9fa6ff"];

export function readStructure(
  text: string,
  id: string,
  example?: (typeof EXAMPLES)[number],
): Structure {
  const data = parse(text);
  const selected = example
    ? example.chains.map((chainId, index) => {
        const type = index === 0 ? "protein" : "rna";
        const match = data.chains.find(
          (c) => c.id === chainId && c.type === type,
        );
        if (!match)
          throw new Error(`示例 ${id} 缺少链 ${chainId}，请检查坐标文件。`);
        return match;
      })
    : data.chains;
  const count = selected.reduce((sum, chain) => sum + chain.residues.length, 0);
  if (count > 7000 || selected.length > 80) {
    throw new Error("结构过大，请导入不超过 7000 个残基、80 条链的子结构。");
  }

  let protein = 0;
  let nucleic = 0;
  const chains = selected.map((chain) => {
    const color =
      chain.type === "protein"
        ? proteinColors[protein++ % proteinColors.length]
        : nucleicColors[nucleic++ % nucleicColors.length];
    return { ...chain, color, visible: true };
  });
  return {
    id,
    title: example?.title || data.title || "本地结构",
    method: methods.get(data.method.toUpperCase()) || data.method || "本地文件",
    resolution: example?.resolution ?? data.resolution,
    chains,
    example: Boolean(example),
  };
}

export async function loadExample(id: string): Promise<Structure> {
  const example = EXAMPLES.find((item) => item.id === id);
  if (!example) throw new Error("找不到指定的示例结构。");
  const response = await fetch(`/structures/${example.id}.pdb`, {
    mode: "same-origin",
  });
  if (!response.ok) throw new Error(`无法读取示例 ${id}，请重试。`);
  return readStructure(await response.text(), id, example);
}

export async function loadFile(file: File): Promise<Structure> {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("文件超过 20 MB，请截取需要的链后再导入。");
  }
  return readStructure(await file.text(), file.name);
}
