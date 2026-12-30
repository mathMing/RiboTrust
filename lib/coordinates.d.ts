import type { Chain, Structure } from "./structures";

export function parse(text: string): Pick<
  Structure,
  "title" | "method" | "resolution"
> & {
  chains: Omit<Chain, "color" | "visible">[];
};
