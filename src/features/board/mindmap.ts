// Mind map helpers: a tree built from board items (parent_id), a radial layout and a text outline.
// Ideas whose parent was deleted (or never existed) hang from the central topic.
export interface MmItem { id: string; body: string; parent_id: string | null; approved?: boolean }
export interface MmNode { id: string; body: string; depth: number; children: MmNode[]; item: MmItem }

export function buildTree(items: MmItem[]): MmNode[] {
  const ids = new Set(items.map(i => i.id));
  const nodes = new Map<string, MmNode>();
  for (const i of items) nodes.set(i.id, { id: i.id, body: i.body, depth: 1, children: [], item: i });
  const roots: MmNode[] = [];
  for (const i of items) {
    const n = nodes.get(i.id)!;
    if (i.parent_id && ids.has(i.parent_id) && i.parent_id !== i.id) nodes.get(i.parent_id)!.children.push(n); else roots.push(n);
  }
  // Guard against any cycle: nodes never reached from the roots are attached to the centre.
  const seen = new Set<string>();
  const walk = (n: MmNode, d: number) => { if (seen.has(n.id)) return; seen.add(n.id); n.depth = d; n.children.forEach(c => walk(c, d + 1)); };
  roots.forEach(r => walk(r, 1));
  for (const n of nodes.values()) if (!seen.has(n.id)) { n.children = n.children.filter(c => seen.has(c.id)); roots.push(n); walk(n, 1); }
  return roots;
}

export const leaves = (n: MmNode): number => n.children.length ? n.children.reduce((s, c) => s + leaves(c), 0) : 1;
export const depthOf = (roots: MmNode[]): number => roots.reduce((m, r) => Math.max(m, 1 + (r.children.length ? depthOf(r.children) : 0)), 0);

export interface Placed { id: string; body: string; x: number; y: number; px: number; py: number; depth: number; approved: boolean }
/** Radial layout around (0,0). Each branch gets an angle slice proportional to its leaves; rings are `gap` apart. */
export function layout(roots: MmNode[], gap = 120): Placed[] {
  const out: Placed[] = []; const total = roots.reduce((s, r) => s + leaves(r), 0) || 1;
  const place = (n: MmNode, a0: number, a1: number, px: number, py: number) => {
    const mid = (a0 + a1) / 2; const r = n.depth * gap;
    const x = Math.cos(mid) * r, y = Math.sin(mid) * r;
    out.push({ id: n.id, body: n.body, x, y, px, py, depth: n.depth, approved: n.item.approved !== false });
    let a = a0; const span = a1 - a0; const l = leaves(n);
    for (const c of n.children) { const w = span * leaves(c) / l; place(c, a, a + w, x, y); a += w; }
  };
  let a = -Math.PI / 2;
  for (const r of roots) { const w = 2 * Math.PI * leaves(r) / total; place(r, a, a + w, 0, 0); a += w; }
  return out;
}

export function outline(topic: string, roots: MmNode[]): string {
  const lines = [topic];
  const go = (n: MmNode, d: number) => { lines.push('  '.repeat(d) + '- ' + n.body); n.children.forEach(c => go(c, d + 1)); };
  roots.forEach(r => go(r, 0));
  return lines.join('\n');
}

/** Ids of a node and everything below it (used to stop a move into its own branch in the picker). */
export function branchIds(items: MmItem[], id: string): Set<string> {
  const s = new Set<string>([id]); let grew = true;
  while (grew) { grew = false; for (const i of items) if (i.parent_id && s.has(i.parent_id) && !s.has(i.id)) { s.add(i.id); grew = true; } }
  return s;
}
