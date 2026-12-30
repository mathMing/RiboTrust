/* Adapted from RiboView/src/structure.js. First model, coordinates in Å. */
const amino = {
  ALA: "A",
  ARG: "R",
  ASN: "N",
  ASP: "D",
  CYS: "C",
  GLN: "Q",
  GLU: "E",
  GLY: "G",
  HIS: "H",
  ILE: "I",
  LEU: "L",
  LYS: "K",
  MET: "M",
  PHE: "F",
  PRO: "P",
  SER: "S",
  THR: "T",
  TRP: "W",
  TYR: "Y",
  VAL: "V",
  MSE: "M",
  SEC: "U",
  PYL: "O",
  ASX: "B",
  GLX: "Z",
  UNK: "X",
  HYP: "P",
  SEP: "S",
  TPO: "T",
  PTR: "Y",
  CSO: "C",
  CME: "C",
};
const ribo = {
  A: "A",
  C: "C",
  G: "G",
  U: "U",
  I: "I",
  N: "N",
  RA: "A",
  RC: "C",
  RG: "G",
  RU: "U",
  ADE: "A",
  CYT: "C",
  GUA: "G",
  URA: "U",
  URI: "U",
  PSU: "U",
  H2U: "U",
  OMC: "C",
  OMG: "G",
  "1MA": "A",
  "5MU": "U",
  "5MC": "C",
  "7MG": "G",
  "2MG": "G",
  "1MG": "G",
};
const deoxy = {
  DA: "A",
  DC: "C",
  DG: "G",
  DT: "T",
  DI: "I",
  DU: "U",
  DN: "N",
  T: "T",
  THY: "T",
};
const clean = (s) => (!s || s === "." || s === "?" ? "" : s.trim());
const compact = (s) => s.replace(/\s+/g, " ").trim().slice(0, 800);

export function parse(text) {
  if (typeof text !== "string" || !text.length) throw new Error("结构文件为空");
  if (text.length > 64 * 1024 * 1024)
    throw new Error("文件过大，请截取所需链后再导入");
  text = text.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const byChain = new Map(),
    segments = [];
  const meta = { title: "", method: "", resolution: null };
  let count = 0;

  function add(id, seq, res, atom, elem, x, y, z, alt, occ) {
    res = res.toUpperCase();
    const type = amino[res]
      ? "protein"
      : ribo[res]
        ? "rna"
        : deoxy[res]
          ? "dna"
          : null;
    if (!type || !atom || !seq || !x || !y || !z) return;
    atom = atom.toUpperCase().replace(/\*/g, "'");
    elem = elem.toUpperCase() || atom.replace(/^\d+/, "")[0] || "";
    if (!elem || /^(H|D|T)$/.test(elem)) return;
    x = Number(x);
    y = Number(y);
    z = Number(z);
    if (!(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1e6)) return;
    if (++count > 250000)
      throw new Error("超过 25 万个重原子，请分别导入所需的链");

    id = id || "_";
    const key = type + ":" + id;
    let chain = byChain.get(key);
    if (!chain) {
      chain = { id, type, residues: [], index: new Map() };
      byChain.set(key, chain);
    }
    let r = chain.index.get(seq);
    if (!r) {
      r = {
        name: res,
        seq,
        letter: amino[res] || ribo[res] || deoxy[res],
        atoms: [],
        ss: "c",
        variants: new Map(),
        start: chain.residues.length,
      };
      chain.index.set(seq, r);
      chain.residues.push(r);
    }
    if (res !== r.name) return; // alternative residue identity at the same position
    let conformer = r.variants.get(alt);
    if (!conformer) {
      conformer = { atoms: new Map(), occupancy: 0 };
      r.variants.set(alt, conformer);
    }
    if (conformer.atoms.has(atom)) return;
    conformer.atoms.set(atom, { name: atom, element: elem, x, y, z });
    conformer.occupancy += occ && Number.isFinite(+occ) ? +occ : 1;
  }

  if (/^\s*_atom_site\./im.test(text)) readCIF(text, add, meta, segments);
  else readPDB(text, add, meta, segments);

  for (const [id, begin, end, ss] of segments) {
    const chain = byChain.get("protein:" + (id || "_"));
    if (!chain) continue;
    const first = chain.index.get(begin),
      last = chain.index.get(end);
    if (first && last) {
      for (let i = first.start; i <= last.start; i++) chain.residues[i].ss = ss;
    }
  }
  const chains = Array.from(byChain.values());
  if (!chains.length)
    throw new Error("未找到有效的蛋白质或核酸坐标，请检查 PDB / mmCIF 文件");
  for (const chain of chains) {
    delete chain.index;
    for (const r of chain.residues) {
      // Pick a single alternate conformation per residue, plus the shared atoms.
      let best = "",
        score = -Infinity;
      for (const [alt, variant] of r.variants) {
        if (!alt) continue;
        const mean = variant.occupancy / variant.atoms.size;
        if (mean > score || (mean === score && alt < best)) {
          best = alt;
          score = mean;
        }
      }
      const shared = r.variants.get("")?.atoms || new Map();
      if (best)
        for (const [name, atom] of r.variants.get(best).atoms)
          shared.set(name, atom);
      r.atoms = Array.from(shared.values());
      delete r.variants;
      delete r.start;
    }
  }
  meta.title = compact(meta.title);
  meta.method = compact(meta.method);
  meta.resolution =
    +meta.resolution > 0 && Number.isFinite(+meta.resolution)
      ? +meta.resolution
      : null;
  return { chains, ...meta };
}

function readPDB(text, add, meta, segments) {
  let model = false;
  for (const line of text.split("\n")) {
    const col = (a, b) => line.slice(a - 1, b).trim();
    const tag = col(1, 6);
    if (tag === "ENDMDL" || tag === "END" || (tag === "MODEL" && model)) break;
    if (tag === "MODEL") model = true;
    else if (tag === "ATOM" || tag === "HETATM") {
      add(
        col(22, 22),
        col(23, 27),
        col(18, 20),
        col(13, 16),
        col(77, 78),
        col(31, 38),
        col(39, 46),
        col(47, 54),
        col(17, 17),
        col(55, 60),
      );
    } else if (tag === "TITLE") meta.title += " " + col(11, 80);
    else if (tag === "EXPDTA") meta.method += " " + col(11, 80);
    else if (tag === "REMARK" && /^REMARK\s+2\s+RESOLUTION\./.test(line)) {
      meta.resolution = line.match(/RESOLUTION\.\s+([\d.]+)/)?.[1];
    } else if (tag === "HELIX" && col(20, 20) === col(32, 32)) {
      segments.push([col(20, 20), col(22, 26), col(34, 38), "h"]);
    } else if (tag === "SHEET" && col(22, 22) === col(33, 33)) {
      segments.push([col(22, 22), col(23, 27), col(34, 38), "s"]);
    }
  }
}

// Tokenize rather than splitting on spaces: atom names can contain primes,
// quoted strings can include spaces and text blocks start at column zero.
function* tokens(text) {
  let i = 0;
  while (i < text.length) {
    if (/\s/.test(text[i])) {
      i++;
      continue;
    }
    if (text[i] === "#") {
      i = text.indexOf("\n", i);
      if (i === -1) return;
      continue;
    }
    const q = text[i];
    if (q === ";" && (!i || text[i - 1] === "\n")) {
      const end = text.indexOf("\n;", i + 1);
      if (end < 0) throw new Error("mmCIF 多行字段缺少结束标记");
      yield { value: text.slice(i + 1, end), control: false };
      i = end + 2;
    } else if (q === '"' || q === "'") {
      const start = ++i;
      while (
        i < text.length &&
        !(text[i] === q && (i + 1 === text.length || /\s/.test(text[i + 1])))
      )
        i++;
      if (i === text.length) throw new Error("mmCIF 字符串缺少结束引号");
      yield { value: text.slice(start, i++), control: false };
    } else {
      const start = i++;
      while (i < text.length && !/\s/.test(text[i])) i++;
      const value = text.slice(start, i);
      yield {
        value,
        control: /^(?:_|loop_$|stop_$|data_|save_|global_$)/i.test(value),
      };
    }
  }
}

function readCIF(text, add, meta, segments) {
  let model = null,
    block = false;
  const fields = Object.create(null);
  function readRow(category, row) {
    const get = (key) => clean(row[category + "." + key]);
    if (category === "_atom_site") {
      const current = get("pdbx_pdb_model_num") || "1";
      if (model === null) model = current;
      if (current !== model) return;
      add(
        get("auth_asym_id") || get("label_asym_id"),
        (get("auth_seq_id") || get("label_seq_id")) + get("pdbx_pdb_ins_code"),
        get("label_comp_id") || get("auth_comp_id"),
        get("label_atom_id") || get("auth_atom_id"),
        get("type_symbol"),
        get("cartn_x"),
        get("cartn_y"),
        get("cartn_z"),
        get("label_alt_id") || get("auth_alt_id"),
        get("occupancy"),
      );
    } else if (
      category === "_struct_conf" ||
      category === "_struct_sheet_range"
    ) {
      const ss =
        category === "_struct_sheet_range"
          ? "s"
          : /^HELX/i.test(get("conf_type_id"))
            ? "h"
            : "";
      const chain = (end) =>
        get(end + "_auth_asym_id") || get(end + "_label_asym_id");
      const seq = (end) =>
        (get(end + "_auth_seq_id") || get(end + "_label_seq_id")) +
        get("pdbx_" + end + "_pdb_ins_code");
      if (ss && chain("beg") === chain("end"))
        segments.push([chain("beg"), seq("beg"), seq("end"), ss]);
    } else if (category === "_struct") meta.title ||= get("title");
    else if (category === "_exptl") meta.method ||= get("method");
    else if (category === "_refine") meta.resolution ||= get("ls_d_res_high");
    else if (category === "_em_3d_reconstruction")
      meta.resolution ||= get("resolution");
  }
  const it = tokens(text);
  let token = it.next().value;
  const next = () => {
    token = it.next().value;
  };
  while (token) {
    const key = token.value.toLowerCase();
    next();
    if (key.startsWith("data_")) {
      if (block) break;
      block = true;
    } else if (key === "loop_") {
      const names = [];
      while (token?.control && token.value.startsWith("_")) {
        names.push(token.value.toLowerCase());
        next();
      }
      if (!names.length) throw new Error("mmCIF 循环表缺少列名");
      const category = names[0].split(".")[0],
        row = Object.create(null);
      while (token && !token.control) {
        for (const name of names) {
          if (!token || token.control)
            throw new Error("mmCIF 循环表字段不完整");
          row[name] = token.value;
          next();
        }
        readRow(category, row);
      }
    } else if (key.startsWith("_") && token && !token.control) {
      fields[key] = token.value;
      next();
    }
  }
  for (const category of new Set(
    Object.keys(fields).map((k) => k.split(".")[0]),
  ))
    readRow(category, fields);
}
