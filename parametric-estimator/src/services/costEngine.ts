// =====================================================================
// src/services/costEngine.ts
// Pure functions. Given resource/assembly definitions and BOQ lines,
// produces line costs, a project rollup, and the analytical reports
// (Material Bill, Manpower, Cost Breakdown). No side effects.
// =====================================================================
import type {
  ResourceDef, AssemblyDef, EstimateLineInput,
  ResourceConsumption, LineCost, ProjectRollup,
  MaterialBillRow, ManpowerRow, CostBreakdownRow,
} from './engine.types';

const HOURS_PER_DAY = 8;
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export interface EngineIndex {
  resources: Map<string, ResourceDef>;
  assemblies: Map<string, AssemblyDef>;
}

export function buildIndex(
  resources: ResourceDef[],
  assemblies: AssemblyDef[],
): EngineIndex {
  return {
    resources: new Map(resources.map((r) => [r.code, r])),
    assemblies: new Map(assemblies.map((a) => [a.code, a])),
  };
}

/** Explode one BOQ line into per-resource consumption (material wastage applied). */
export function explodeLine(
  line: EstimateLineInput,
  idx: EngineIndex,
): ResourceConsumption[] {
  const asm = idx.assemblies.get(line.assemblyCode);
  if (!asm) throw new Error(`Unknown assembly: ${line.assemblyCode}`);

  return asm.items.map((item) => {
    const res = idx.resources.get(item.resourceCode);
    if (!res) throw new Error(`Unknown resource: ${item.resourceCode}`);

    const raw = line.computedQty * item.coefficient;
    const wastageFactor =
      res.resourceType === 'MATERIAL' ? 1 + res.wastagePct / 100 : 1;
    const qty = raw * wastageFactor;

    return {
      resourceCode: res.code,
      name: res.name,
      resourceType: res.resourceType,
      unit: res.unit,
      qty,
      rate: res.baseRate,
      cost: qty * res.baseRate,
      trade: res.trade ?? null,
      procurementLeadTimeDays: res.procurementLeadTimeDays,
    };
  });
}

/** Governing duration = bottleneck (min productivity) across LABOR/EQP resources. */
function lineDuration(line: EstimateLineInput, idx: EngineIndex): number {
  const asm = idx.assemblies.get(line.assemblyCode);
  if (!asm) return 0;
  let governing = Infinity;
  for (const item of asm.items) {
    const res = idx.resources.get(item.resourceCode);
    const p = res?.dailyProductivityConstant;
    if (res && (res.resourceType === 'LABOR' || res.resourceType === 'EQUIPMENT') && p && p > 0) {
      governing = Math.min(governing, p);
    }
  }
  if (!isFinite(governing)) return 0;
  return line.computedQty / governing;
}

export function computeLine(line: EstimateLineInput, idx: EngineIndex): LineCost {
  const consumption = explodeLine(line, idx);
  const asm = idx.assemblies.get(line.assemblyCode)!;

  let materialCost = 0, laborCost = 0, equipmentCost = 0;
  for (const c of consumption) {
    if (c.resourceType === 'MATERIAL') materialCost += c.cost;
    else if (c.resourceType === 'LABOR') laborCost += c.cost;
    else equipmentCost += c.cost;
  }

  const directCost = materialCost + laborCost + equipmentCost;
  const overhead = directCost * (asm.overheadPct / 100);
  const internalCost = directCost + overhead;
  const clientPrice = internalCost * (1 + line.markupPct / 100);

  return {
    lineId: line.id,
    description: line.description,
    unit: line.unit,
    qty: line.computedQty,
    materialCost: round2(materialCost),
    laborCost: round2(laborCost),
    equipmentCost: round2(equipmentCost),
    directCost: round2(directCost),
    overhead: round2(overhead),
    internalCost: round2(internalCost),
    clientPrice: round2(clientPrice),
    profit: round2(clientPrice - internalCost),
    durationDays: round2(lineDuration(line, idx)),
    consumption,
  };
}

export function rollupProject(
  lines: EstimateLineInput[],
  idx: EngineIndex,
): ProjectRollup {
  const computed = lines.map((l) => computeLine(l, idx));
  const sum = (sel: (c: LineCost) => number) =>
    computed.reduce((t, c) => t + sel(c), 0);

  const materialCost = sum((c) => c.materialCost);
  const laborCost = sum((c) => c.laborCost);
  const equipmentCost = sum((c) => c.equipmentCost);
  const overhead = sum((c) => c.overhead);
  const directCost = materialCost + laborCost + equipmentCost;
  const internalCost = directCost + overhead;
  const clientPrice = sum((c) => c.clientPrice);
  const profit = clientPrice - internalCost;

  return {
    lines: computed,
    materialCost: round2(materialCost),
    laborCost: round2(laborCost),
    equipmentCost: round2(equipmentCost),
    directCost: round2(directCost),
    overhead: round2(overhead),
    internalCost: round2(internalCost),
    clientPrice: round2(clientPrice),
    profit: round2(profit),
    marginPct: clientPrice > 0 ? round2((profit / clientPrice) * 100) : 0,
  };
}

// ---- Report 1: Total Material List (Procurement Bill) ---------------
export function materialBill(rollup: ProjectRollup): MaterialBillRow[] {
  const acc = new Map<string, MaterialBillRow>();
  for (const line of rollup.lines) {
    for (const c of line.consumption) {
      if (c.resourceType !== 'MATERIAL') continue;
      const row = acc.get(c.resourceCode);
      if (row) {
        row.totalQty += c.qty;
        row.amount += c.cost;
      } else {
        acc.set(c.resourceCode, {
          resourceCode: c.resourceCode, name: c.name, unit: c.unit,
          totalQty: c.qty, rate: c.rate, amount: c.cost,
          procurementLeadTimeDays: c.procurementLeadTimeDays,
        });
      }
    }
  }
  return [...acc.values()]
    .map((r) => ({ ...r, totalQty: round2(r.totalQty), amount: round2(r.amount) }))
    .sort((a, b) => b.amount - a.amount);
}

// ---- Report 2: Total Manpower Hours (by trade) ----------------------
export function manpowerByTrade(rollup: ProjectRollup): ManpowerRow[] {
  const acc = new Map<string, ManpowerRow>();
  for (const line of rollup.lines) {
    for (const c of line.consumption) {
      if (c.resourceType !== 'LABOR') continue;
      const trade = c.trade ?? 'Unspecified';
      const row = acc.get(trade);
      if (row) { row.laborDays += c.qty; row.cost += c.cost; }
      else acc.set(trade, { trade, laborDays: c.qty, laborHours: 0, cost: c.cost });
    }
  }
  return [...acc.values()]
    .map((r) => ({
      ...r,
      laborDays: round2(r.laborDays),
      laborHours: round2(r.laborDays * HOURS_PER_DAY),
      cost: round2(r.cost),
    }))
    .sort((a, b) => b.laborHours - a.laborHours);
}

// ---- Report 3: Cost Breakdown Dashboard -----------------------------
export function costBreakdown(rollup: ProjectRollup): CostBreakdownRow[] {
  const base = rollup.internalCost || 1;
  const mk = (bucket: CostBreakdownRow['bucket'], amount: number): CostBreakdownRow => ({
    bucket, amount: round2(amount), pct: round2((amount / base) * 100),
  });
  return [
    mk('MATERIAL', rollup.materialCost),
    mk('LABOR', rollup.laborCost),
    mk('EQUIPMENT', rollup.equipmentCost),
    mk('OVERHEAD', rollup.overhead),
  ];
}
