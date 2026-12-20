/**
 * objdump (x86-64, Intel syntax) -> per-function control-flow graphs with a
 * layered "IDA graph view" layout. Runs at build time; no runtime dependencies.
 *
 * Generate input with either GNU or LLVM (macOS) objdump:
 *   objdump -d --no-show-raw-insn -M intel <binary> > writeups/<name>.asm
 * Raw instruction bytes are tolerated if --no-show-raw-insn is left out.
 */

export interface Insn {
  addr: number;
  mnem: string; // includes prefixes, e.g. "rep stosq", "notrack jmp"
  ops: string; // operands without the trailing "# ..." comment
  comment: string;
  isFunc?: boolean; // ops is a function name (call target), highlighted in the graph
}

export type EdgeKind = 'taken' | 'fall' | 'jump';

export interface Block {
  id: number;
  start: number;
  insns: Insn[];
  succ: { to: number; kind: EdgeKind }[];
}

export interface Func {
  name: string;
  addr: number;
  blocks: Block[]; // blocks[0] is the entry
}

// ---------------------------------------------------------------- parsing

const HEADER = /^([0-9a-fA-F]+)\s+<([^>]+)>:\s*$/;
const LINE = /^\s*([0-9a-fA-F]+):\s*(.*)$/;
const RAW_BYTES = /^(?:[0-9a-fA-F]{2}\s)*[0-9a-fA-F]{2}\s*$/;
const PREFIXES = new Set(['rep', 'repe', 'repz', 'repne', 'repnz', 'lock', 'bnd', 'notrack', 'data16', 'addr32', 'cs', 'ds']);
// Compiler/CRT scaffolding that clutters the function picker.
const NOISE = /(@plt|^_init$|^_fini$|^_start$|^deregister_tm_clones$|^register_tm_clones$|^__do_global_dtors_aux$|^frame_dummy$|^\.plt|^__libc_csu_)/;
// Calls that never return end a basic block (IDA does the same).
const NORETURN = /<(__stack_chk_fail|exit|_exit|abort|__assert_fail|__fortify_fail)(@plt)?>/;

function parseInsn(addr: number, rest: string): Insn | null {
  if (!rest || /^R_[A-Z0-9_]+/.test(rest)) return null; // relocation annotations (objdump -r)
  let parts = rest.split('\t').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && RAW_BYTES.test(parts[0])) parts = parts.slice(1);
  if (parts.length === 1 && RAW_BYTES.test(parts[0])) return null; // continuation line of long raw bytes
  let text = parts.join(' ').replace(/\s+/g, ' ').trim();
  if (!text || text === '(bad)') return null;

  let comment = '';
  const hash = text.indexOf('#');
  if (hash >= 0) {
    comment = text.slice(hash).trim();
    text = text.slice(0, hash).trim();
  }
  const toks = text.split(' ');
  let i = 0;
  while (i < toks.length - 1 && PREFIXES.has(toks[i])) i++;
  return { addr, mnem: toks.slice(0, i + 1).join(' '), ops: toks.slice(i + 1).join(' '), comment };
}

export function parseObjdump(text: string): { name: string; addr: number; insns: Insn[] }[] {
  const funcs: { name: string; addr: number; insns: Insn[] }[] = [];
  let cur: (typeof funcs)[number] | null = null;
  for (const line of text.split(/\r?\n/)) {
    const h = HEADER.exec(line);
    if (h) {
      cur = { name: h[2], addr: parseInt(h[1], 16), insns: [] };
      funcs.push(cur);
      continue;
    }
    if (line.startsWith('Disassembly of section')) {
      cur = null;
      continue;
    }
    const m = cur && LINE.exec(line);
    if (!cur || !m) continue;
    const insn = parseInsn(parseInt(m[1], 16), m[2]);
    if (insn) cur.insns.push(insn);
  }
  return funcs.filter((f) => f.insns.length && !NOISE.test(f.name));
}

// ---------------------------------------------------------------- CFG

const base = (mnem: string) => mnem.split(' ').pop()!;
const isRet = (m: string) => /^(ret[qnlw]?|iret[qd]?|hlt|ud2|sysret)$/.test(base(m));
const isJmp = (m: string) => base(m) === 'jmp' || base(m) === 'jmpq';
const isJcc = (m: string) => /^j[a-z]+$/.test(base(m)) && !isJmp(m);
const isNoReturn = (i: Insn) => base(i.mnem).startsWith('call') && NORETURN.test(i.ops);

/** IDA's name for a code location: loc_ + uppercase hex address. */
export const locName = (addr: number) => `loc_${addr.toString(16).toUpperCase()}`;

function directTarget(ops: string): number | null {
  const m = /^(?:0x)?([0-9a-fA-F]+)(?:\s+<[^>]*>)?$/.exec(ops.trim());
  return m ? parseInt(m[1], 16) : null;
}

export function buildCfg(fn: { name: string; addr: number; insns: Insn[] }): Func {
  const insns = fn.insns;
  const idxOf = new Map(insns.map((x, i) => [x.addr, i]));
  const leaders = new Set<number>([0]);
  insns.forEach((x, i) => {
    const branch = isJmp(x.mnem) || isJcc(x.mnem);
    if (branch) {
      const t = directTarget(x.ops);
      if (t !== null && idxOf.has(t)) leaders.add(idxOf.get(t)!);
    }
    if ((branch || isRet(x.mnem) || isNoReturn(x)) && i + 1 < insns.length) leaders.add(i + 1);
  });

  const starts = [...leaders].sort((a, b) => a - b);
  const blocks: Block[] = starts.map((s, b) => ({
    id: b,
    start: insns[s].addr,
    insns: insns.slice(s, starts[b + 1] ?? insns.length),
    succ: [],
  }));
  const blockAt = new Map(blocks.map((b) => [b.start, b.id]));

  for (const b of blocks) {
    const last = b.insns[b.insns.length - 1];
    const next = blocks[b.id + 1];
    const t = directTarget(last.ops);
    const tb = t !== null ? blockAt.get(t) : undefined;
    if (isJmp(last.mnem)) {
      if (tb !== undefined) b.succ.push({ to: tb, kind: 'jump' });
    } else if (isJcc(last.mnem)) {
      if (tb !== undefined) b.succ.push({ to: tb, kind: 'taken' });
      if (next) b.succ.push({ to: next.id, kind: 'fall' });
    } else if (!isRet(last.mnem) && !isNoReturn(last) && next) {
      b.succ.push({ to: next.id, kind: 'jump' });
    }
  }

  // IDA-style operands for display: call 0x1060 <printf@plt> -> _printf,
  // call 0x1199 <setup> -> setup, jg 0x12e4 <kyc+0xd4> -> loc_12E4.
  for (const b of blocks)
    for (const insn of b.insns) {
      const m = base(insn.mnem);
      if (!(m.startsWith('call') || isJmp(insn.mnem) || isJcc(insn.mnem))) continue;
      const t = directTarget(insn.ops);
      if (t === null) continue;
      if (t === fn.addr) (insn.ops = fn.name), (insn.isFunc = true);
      else if (!m.startsWith('call') && blockAt.has(t)) insn.ops = locName(t);
      else {
        const sym = /<([^>+]+)>$/.exec(insn.ops)?.[1]; // whole symbols only, not <foo+0x10>
        if (sym) (insn.ops = sym.endsWith('@plt') ? `_${sym.slice(0, -4)}` : sym), (insn.isFunc = true);
      }
    }

  // Keep only code reachable from the entry (drops alignment padding etc.).
  const seen = new Set<number>([0]);
  const stack = [0];
  while (stack.length) for (const e of blocks[stack.pop()!].succ) if (!seen.has(e.to)) seen.add(e.to), stack.push(e.to);
  const kept = blocks.filter((b) => seen.has(b.id));
  const remap = new Map(kept.map((b, i) => [b.id, i]));
  return {
    name: fn.name,
    addr: fn.addr,
    blocks: kept.map((b) => ({ ...b, id: remap.get(b.id)!, succ: b.succ.map((e) => ({ ...e, to: remap.get(e.to)! })) })),
  };
}

// ---------------------------------------------------------------- layout

export const FONT = { size: 12, charW: 7.4, lineH: 16 }; // monospace metrics, slightly generous
const PAD_X = 10;
const PAD_Y = 8;
const GAP_X = 36;
const GAP_Y = 56;

export interface LaidNode {
  id: number;
  x: number; // left
  y: number; // top
  w: number;
  h: number;
  label: string;
  lines: Insn[];
}
export interface LaidEdge {
  kind: EdgeKind;
  back: boolean;
  d: string; // SVG path
}
export interface Layout {
  name: string;
  width: number;
  height: number;
  nodes: LaidNode[];
  edges: LaidEdge[];
}

export const mnemPad = 8;
export const lineText = (i: Insn) => `${i.mnem.padEnd(mnemPad)}${i.ops}${i.comment ? '  ' + i.comment : ''}`;

export function layoutCfg(fn: Func): Layout {
  const N = fn.blocks.length;
  const label = (b: Block) => (b.id === 0 ? `${fn.name}:` : `${locName(b.start)}:`);
  const size = fn.blocks.map((b) => {
    const chars = Math.max(label(b).length, ...b.insns.map((i) => lineText(i).length));
    return { w: Math.ceil(chars * FONT.charW + PAD_X * 2), h: (b.insns.length + 1) * FONT.lineH + PAD_Y * 2 };
  });

  // 1. DFS order + back edges (edges into a block still on the DFS stack).
  const order: number[] = [];
  const post: number[] = [];
  const state = new Array(N).fill(0); // 0 new, 1 on stack, 2 done
  const backKey = new Set<string>();
  const dfs = (v: number) => {
    state[v] = 1;
    order.push(v);
    for (const e of fn.blocks[v].succ) {
      if (state[e.to] === 0) dfs(e.to);
      else if (state[e.to] === 1) backKey.add(`${v}>${e.to}`);
    }
    state[v] = 2;
    post.push(v);
  };
  dfs(0);

  // 2. Layering: longest path over the forward (acyclic) edges.
  const rank = new Array(N).fill(0);
  for (const v of [...post].reverse())
    for (const e of fn.blocks[v].succ) if (!backKey.has(`${v}>${e.to}`)) rank[e.to] = Math.max(rank[e.to], rank[v] + 1);

  // 3. Virtual nodes for forward edges spanning several layers so they route around blocks.
  type V = { id: number; real: boolean; rank: number; w: number; h: number; x: number };
  const vs: V[] = fn.blocks.map((b, i) => ({ id: i, real: true, rank: rank[i], w: size[i].w, h: size[i].h, x: 0 }));
  type Chain = { from: number; to: number; kind: EdgeKind; back: boolean; via: number[] };
  const chains: Chain[] = [];
  for (const b of fn.blocks)
    for (const e of b.succ) {
      const back = backKey.has(`${b.id}>${e.to}`) || e.to === b.id;
      const [hi, lo] = back ? [e.to, b.id] : [b.id, e.to];
      const via: number[] = [];
      for (let r = rank[hi] + 1; r < rank[lo]; r++) {
        vs.push({ id: vs.length, real: false, rank: r, w: 0, h: 0, x: 0 });
        via.push(vs.length - 1);
      }
      chains.push({ from: b.id, to: e.to, kind: e.kind, back, via: back ? via.reverse() : via });
    }

  // Adjacency between consecutive layers (downward direction) for ordering/placement.
  const down = vs.map(() => [] as number[]);
  const up = vs.map(() => [] as number[]);
  for (const c of chains) {
    const path = c.back ? [c.to, ...[...c.via].reverse(), c.from] : [c.from, ...c.via, c.to];
    for (let i = 0; i + 1 < path.length; i++)
      if (vs[path[i + 1]].rank === vs[path[i]].rank + 1) down[path[i]].push(path[i + 1]), up[path[i + 1]].push(path[i]);
  }

  const maxRank = Math.max(...vs.map((v) => v.rank));
  const layers: number[][] = Array.from({ length: maxRank + 1 }, () => []);
  const dfsPos = new Map(order.map((v, i) => [v, i]));
  vs.forEach((v) => layers[v.rank].push(v.id));
  layers.forEach((l) => l.sort((a, b) => (dfsPos.get(a) ?? 1e9 + a) - (dfsPos.get(b) ?? 1e9 + b)));

  // 4. Crossing reduction: barycenter sweeps.
  const pos = new Map<number, number>();
  const index = () => layers.forEach((l) => l.forEach((v, i) => pos.set(v, i)));
  index();
  const bary = (v: number, nb: number[][]) => (nb[v].length ? nb[v].reduce((s, u) => s + pos.get(u)!, 0) / nb[v].length : pos.get(v)!);
  for (let it = 0; it < 6; it++) {
    for (let r = 1; r <= maxRank; r++) layers[r].sort((a, b) => bary(a, up) - bary(b, up)), index();
    for (let r = maxRank - 1; r >= 0; r--) layers[r].sort((a, b) => bary(a, down) - bary(b, down)), index();
  }

  // 5. Horizontal placement: pull nodes toward their neighbours, keep order and spacing.
  const cx = (v: V) => v.x + v.w / 2;
  const pack = (l: number[], desired: number[]) => {
    const gap = (a: V, b: V) => (a.real && b.real ? GAP_X : a.real || b.real ? GAP_X / 2 : 14);
    const left = l.map((id) => vs[id]);
    let prevRight = -Infinity;
    left.forEach((v, i) => {
      v.x = Math.max(desired[i] - v.w / 2, i ? prevRight + gap(left[i - 1], v) : -Infinity);
      prevRight = v.x + v.w;
    });
    const shift = left.reduce((s, v, i) => s + (desired[i] - cx(v)), 0) / left.length;
    left.forEach((v) => (v.x += shift));
  };
  layers.forEach((l) => pack(l, l.map((_, i) => i * 200))); // initial spread
  for (let it = 0; it < 8; it++) {
    const nb = it % 2 ? down : up;
    const seq = it % 2 ? [...layers.keys()].reverse() : [...layers.keys()];
    for (const r of seq) {
      const l = layers[r];
      pack(l, l.map((id) => (nb[id].length ? nb[id].reduce((s, u) => s + cx(vs[u]), 0) / nb[id].length : cx(vs[id]))));
    }
  }

  // 6. Vertical placement.
  const layerTop: number[] = [];
  const layerH = layers.map((l) => Math.max(0, ...l.map((id) => vs[id].h)));
  let y = 0;
  layers.forEach((_, r) => ((layerTop[r] = y), (y += layerH[r] + GAP_Y)));

  const minX = Math.min(...vs.map((v) => v.x)) - 40;
  vs.forEach((v) => (v.x -= minX));
  const nodes: LaidNode[] = fn.blocks.map((b, i) => ({
    id: i,
    x: vs[i].x,
    y: layerTop[rank[i]],
    w: vs[i].w,
    h: vs[i].h,
    label: label(b),
    lines: b.insns,
  }));

  // 7. Edge routing: orthogonal segments with spread-out ports.
  const outs = new Map<number, Chain[]>();
  const ins = new Map<number, Chain[]>();
  for (const c of chains) {
    (outs.get(c.from) ?? outs.set(c.from, []).get(c.from)!).push(c);
    (ins.get(c.to) ?? ins.set(c.to, []).get(c.to)!).push(c);
  }
  const firstX = (c: Chain) => (c.via.length ? cx(vs[c.via[0]]) : nodes[c.to].x + nodes[c.to].w / 2);
  const lastX = (c: Chain) => (c.via.length ? cx(vs[c.via[c.via.length - 1]]) : nodes[c.from].x + nodes[c.from].w / 2);
  const port = (n: LaidNode, list: Chain[] | undefined, c: Chain, key: (c: Chain) => number) => {
    const sorted = [...(list ?? [])].sort((a, b) => key(a) - key(b));
    const k = sorted.indexOf(c);
    const step = Math.min(18, (n.w - 20) / Math.max(1, sorted.length));
    return n.x + n.w / 2 + (k - (sorted.length - 1) / 2) * step;
  };
  const rightEdge = Math.max(...nodes.map((n) => n.x + n.w));
  let lane = 0;
  const edges: LaidEdge[] = chains.map((c) => {
    const s = nodes[c.from];
    const t = nodes[c.to];
    const sx = port(s, outs.get(c.from), c, firstX);
    const tx = port(t, ins.get(c.to), c, lastX);
    const sy = s.y + s.h;
    const ty = t.y;
    const jitter = ((lane++ % 5) - 2) * 4; // separate overlapping horizontal runs
    const pts: [number, number][] = [[sx, sy]];
    if (!c.back) {
      let px = sx;
      let py = sy;
      for (const v of c.via) {
        const vy = layerTop[vs[v].rank];
        const my = (py + vy) / 2 + jitter;
        pts.push([px, my], [cx(vs[v]), my], [cx(vs[v]), vy + layerH[vs[v].rank]]);
        px = cx(vs[v]);
        py = vy + layerH[vs[v].rank];
      }
      const my = (py + ty) / 2 + jitter;
      pts.push([px, my], [tx, my], [tx, ty]);
    } else {
      // Back edge: drop below the source, run up a side lane, enter the target from above.
      const sideX = c.via.length
        ? Math.max(...c.via.map((v) => cx(vs[v])))
        : Math.max(s.x + s.w, t.x + t.w) + 24 + Math.abs(jitter) * 2;
      const laneX = Math.min(sideX, rightEdge + 30);
      const below = sy + GAP_Y / 2 + jitter;
      const above = ty - GAP_Y / 2 + jitter;
      pts.push([sx, below], [laneX, below], [laneX, above], [tx, above], [tx, ty]);
    }
    return { kind: c.kind, back: c.back, d: roundedPath(pts) };
  });

  return {
    name: fn.name,
    width: Math.ceil(rightEdge + 80), // room for back-edge lanes on the right
    height: Math.ceil(y - GAP_Y + 20),
    nodes,
    edges,
  };
}

function roundedPath(pts: [number, number][], r = 6): string {
  const p = pts.filter((q, i) => i === 0 || q[0] !== pts[i - 1][0] || q[1] !== pts[i - 1][1]);
  let d = `M${p[0][0]},${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = p[i - 1];
    const [bx, by] = p[i];
    const [cx2, cy2] = p[i + 1];
    const r1 = Math.min(r, Math.hypot(bx - ax, by - ay) / 2, Math.hypot(cx2 - bx, cy2 - by) / 2);
    const ux = Math.sign(bx - ax), uy = Math.sign(by - ay), vx = Math.sign(cx2 - bx), vy = Math.sign(cy2 - by);
    d += ` L${bx - ux * r1},${by - uy * r1} Q${bx},${by} ${bx + vx * r1},${by + vy * r1}`;
  }
  const end = p[p.length - 1];
  return d + ` L${end[0]},${end[1] - 5}`; // stop short so the arrowhead sits on the block edge
}

/** Parse an objdump listing and lay out every interesting function. */
export function graphsFromObjdump(text: string): Layout[] {
  return parseObjdump(text).map((f) => layoutCfg(buildCfg(f)));
}
