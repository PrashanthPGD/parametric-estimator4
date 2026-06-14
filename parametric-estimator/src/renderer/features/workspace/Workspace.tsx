import { useMemo, useState } from 'react';
import { buildTree, flattenVisible, formatINR, formatQty, formatPct } from '../../lib/estimating';
import { costBreakdown, materialBill, manpowerByTrade } from '../../../services/costEngine';
import { EstimateGrid, type GridRow } from './EstimateGrid';
import type { WorkspaceData } from '../../lib/types';

const BAR_COLOR: Record<string, string> = {
  MATERIAL: 'var(--accent)', LABOR: '#7bd0a6', EQUIPMENT: 'var(--text-dim)', OVERHEAD: 'var(--tier)',
};

export function Workspace({ data }: { data: WorkspaceData }) {
  const roots = useMemo(() => buildTree(data.nodes), [data.nodes]);
  const [collapsed, setCollapsed] = useState<Set<number>>(new Set());
  const [selectedNode, setSelectedNode] = useState<number>(data.nodes[0]?.id ?? 0);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);

  const visible = useMemo(() => flattenVisible(roots, collapsed), [roots, collapsed]);

  // node id -> all descendant ids (inclusive)
  const descendants = useMemo(() => {
    const kids = new Map<number, number[]>();
    for (const n of data.nodes) {
      if (n.parent_id == null) continue;
      (kids.get(n.parent_id) ?? kids.set(n.parent_id, []).get(n.parent_id)!).push(n.id);
    }
    const collect = (id: number, acc: Set<number>) => {
      acc.add(id);
      for (const c of kids.get(id) ?? []) collect(c, acc);
      return acc;
    };
    return (id: number) => collect(id, new Set<number>());
  }, [data.nodes]);

  const costByLine = useMemo(() => {
    const m = new Map<string, { internalCost: number; clientPrice: number }>();
    for (const l of data.rollup.lines) m.set(l.lineId, l);
    return m;
  }, [data.rollup]);

  const gridRows = useMemo<GridRow[]>(() => {
    const set = descendants(selectedNode);
    return data.lines
      .filter((l) => set.has(l.wbs_node_id))
      .map((l) => {
        const c = costByLine.get(String(l.id));
        return {
          id: l.id, description: l.description, unit: l.unit, qty: l.computedQty,
          markupPct: l.markupPct,
          internalCost: c?.internalCost ?? 0, clientPrice: c?.clientPrice ?? 0,
        };
      });
  }, [data.lines, selectedNode, descendants, costByLine]);

  const lineMeasurements = useMemo(
    () => data.measurements.filter((m) => m.lineId === selectedLine),
    [data.measurements, selectedLine],
  );

  const breakdown = useMemo(() => costBreakdown(data.rollup), [data.rollup]);
  const bill = useMemo(() => materialBill(data.rollup).slice(0, 6), [data.rollup]);
  const manpower = useMemo(() => manpowerByTrade(data.rollup), [data.rollup]);
  const r = data.rollup;

  const toggle = (id: number) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <div className="ws">
      {/* ---- WBS tree ---- */}
      <aside className="pane pane--tree">
        <div className="pane__head">Work breakdown</div>
        <div className="tree">
          {visible.map((n) => {
            const hasKids = n.children.length > 0;
            const sel = n.id === selectedNode;
            return (
              <div key={n.id}
                   className={'tnode' + (sel ? ' tnode--sel' : '')}
                   style={{ paddingLeft: 10 + n.depth * 14 }}
                   onClick={() => setSelectedNode(n.id)}>
                <span className="tnode__twist"
                      onClick={(e) => { e.stopPropagation(); if (hasKids) toggle(n.id); }}>
                  {hasKids ? (collapsed.has(n.id) ? '▸' : '▾') : ''}
                </span>
                <span className="tnode__type">{n.node_type.slice(0, 4)}</span>
                <span className="tnode__name">{n.name}</span>
              </div>
            );
          })}
        </div>
      </aside>

      {/* ---- estimate grid + measurement sheet ---- */}
      <section className="pane--grid">
        <div className="grid__bar">
          <h3>Bill of quantities</h3>
          <span style={{ color: 'var(--text-faint)', fontSize: 12 }}>
            {gridRows.length} line{gridRows.length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="grid__host">
          <EstimateGrid rows={gridRows} onSelectLine={setSelectedLine} />
        </div>

        {selectedLine != null && lineMeasurements.length > 0 && (
          <div className="measure">
            <div className="measure__title">Detailed measurement sheet</div>
            <table className="msheet">
              <thead>
                <tr><th>Description</th><th>Nos</th><th>L</th><th>B</th><th>D</th><th>Qty</th></tr>
              </thead>
              <tbody>
                {lineMeasurements.map((m) => (
                  <tr key={m.id} className={m.isDeduction ? 'ded' : ''}>
                    <td>{m.description}</td>
                    <td>{m.nos}</td>
                    <td>{m.length ?? '—'}</td>
                    <td>{m.breadth ?? '—'}</td>
                    <td>{m.depth ?? '—'}</td>
                    <td>{formatQty(m.quantity)}</td>
                  </tr>
                ))}
                <tr className="net">
                  <td colSpan={5}>Net quantity</td>
                  <td>{formatQty(lineMeasurements.reduce((t, m) => t + m.quantity, 0))}</td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ---- reports ---- */}
      <aside className="pane pane--reports">
        <section className="report">
          <div className="report__title">Cost breakdown</div>
          {breakdown.map((b) => (
            <div className="bar" key={b.bucket}>
              <div className="bar__row">
                <span>{b.bucket[0] + b.bucket.slice(1).toLowerCase()}</span>
                <span className="num">{formatINR(b.amount)} · {formatPct(b.pct)}</span>
              </div>
              <div className="bar__track">
                <div className="bar__fill"
                     style={{ width: `${Math.min(b.pct, 100)}%`, background: BAR_COLOR[b.bucket] }} />
              </div>
            </div>
          ))}
        </section>

        <section className="report">
          <div className="report__title">Contractor's desk · P&amp;L</div>
          <div className="pl">
            <div className="pl__row"><span>Internal cost</span><span className="num">{formatINR(r.internalCost)}</span></div>
            <div className="pl__row"><span>Client quote</span><span className="num">{formatINR(r.clientPrice)}</span></div>
            <div className="pl__row pl__row--total pl__row--profit">
              <span>Gross profit · {formatPct(r.marginPct)}</span><span className="num">{formatINR(r.profit)}</span>
            </div>
          </div>
        </section>

        <section className="report">
          <div className="report__title">Procurement bill · top items</div>
          <table className="ledger">
            <tbody>
              {bill.map((m) => (
                <tr key={m.resourceCode}>
                  <td>{m.name}<div className="lead">Lead {m.procurementLeadTimeDays}d</div></td>
                  <td>{formatQty(m.totalQty, m.unit)}<br />{formatINR(m.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="report">
          <div className="report__title">Manpower · hours by trade</div>
          <table className="ledger">
            <tbody>
              {manpower.map((m) => (
                <tr key={m.trade}><td>{m.trade}</td><td>{formatQty(m.laborHours, 'h')}</td></tr>
              ))}
            </tbody>
          </table>
        </section>
      </aside>
    </div>
  );
}
