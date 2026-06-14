// =====================================================================
// src/renderer/lib/estimating.ts
// Pure, dependency-free helpers shared by the renderer UI. Kept separate
// from JSX so they can be unit-tested under plain node.
// =====================================================================

export interface FlatNode {
  id: number;
  parent_id: number | null;
  node_type: 'PROJECT' | 'PHASE' | 'BUILDING' | 'FLOOR' | 'ROOM' | 'STAGE';
  name: string;
}
export interface TreeNode extends FlatNode {
  children: TreeNode[];
  depth: number;
}

/** Build a nested tree from flat wbs_nodes rows (any insertion order). */
export function buildTree(flat: FlatNode[]): TreeNode[] {
  const byId = new Map<number, TreeNode>();
  for (const n of flat) byId.set(n.id, { ...n, children: [], depth: 0 });

  const roots: TreeNode[] = [];
  for (const node of byId.values()) {
    if (node.parent_id != null && byId.has(node.parent_id)) {
      byId.get(node.parent_id)!.children.push(node);
    } else {
      roots.push(node);
    }
  }
  // assign depth + stable name sort
  const walk = (nodes: TreeNode[], depth: number) => {
    nodes.sort((a, b) => a.id - b.id);
    for (const n of nodes) { n.depth = depth; walk(n.children, depth + 1); }
  };
  walk(roots, 0);
  return roots;
}

/** Flatten a tree to a list honoring a collapsed-id set (for a tree grid). */
export function flattenVisible(roots: TreeNode[], collapsed: Set<number>): TreeNode[] {
  const out: TreeNode[] = [];
  const visit = (n: TreeNode) => {
    out.push(n);
    if (!collapsed.has(n.id)) n.children.forEach(visit);
  };
  roots.forEach(visit);
  return out;
}

// ---- measurement math (the grid's inline N x L x B x D formula) -----
export interface MeasureRow {
  nos: number;
  length: number | null;
  breadth: number | null;
  depth: number | null;
  isDeduction: boolean;
}

/** One measurement row -> signed quantity. Null dims act as 1 (PWD style). */
export function rowQuantity(r: MeasureRow): number {
  const dim = (v: number | null) => (v == null || v === 0 ? 1 : v);
  // a row with no numeric dims at all contributes nothing
  if (r.length == null && r.breadth == null && r.depth == null) return 0;
  const mag = r.nos * dim(r.length) * dim(r.breadth) * dim(r.depth);
  return r.isDeduction ? -mag : mag;
}

/** Net line quantity = sum of measurement rows (deductions are negative). */
export function lineQuantity(rows: MeasureRow[]): number {
  const sum = rows.reduce((t, r) => t + rowQuantity(r), 0);
  return Math.round((sum + Number.EPSILON) * 1e4) / 1e4;
}

// ---- formatters -----------------------------------------------------
const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const inr2 = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatINR = (n: number, paise = false): string =>
  '\u20B9' + (paise ? inr2 : inr).format(n ?? 0);

export const formatQty = (n: number, unit?: string): string =>
  `${(Math.round((n + Number.EPSILON) * 1000) / 1000).toLocaleString('en-IN')}${unit ? ' ' + unit : ''}`;

export const formatPct = (n: number): string => `${(Math.round(n * 10) / 10).toFixed(1)}%`;

/** Compact INR for KPI chips: 12.4L / 3.2Cr. */
export function formatCompactINR(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e7) return `\u20B9${(n / 1e7).toFixed(2)} Cr`;
  if (a >= 1e5) return `\u20B9${(n / 1e5).toFixed(2)} L`;
  return formatINR(n);
}
