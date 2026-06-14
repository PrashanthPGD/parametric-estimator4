// =====================================================================
// src/services/engine.types.ts
// Pure data contracts for the cost engine & WBS generator.
// No DB / React imports here on purpose — keeps the engine unit-testable.
// =====================================================================

export type ResourceType = 'MATERIAL' | 'LABOR' | 'EQUIPMENT';
export type BudgetTier = 'LOW' | 'MID' | 'PREMIUM' | 'LUXURY';

export interface ResourceDef {
  code: string;
  name: string;
  resourceType: ResourceType;
  unit: string;
  baseRate: number;
  wastagePct: number;                  // applied to MATERIAL qty only
  procurementLeadTimeDays: number;
  trade?: string | null;
  dailyProductivityConstant?: number | null; // output units / day (LABOR/EQP)
}

export interface AssemblyItemDef {
  resourceCode: string;
  coefficient: number;                 // resource qty per 1 output unit
}

export interface AssemblyDef {
  code: string;
  name: string;
  unit: string;                        // output unit (cum, sqm, ...)
  overheadPct: number;
  items: AssemblyItemDef[];
}

/** A priced BOQ line. `computedQty` is already net of deductions. */
export interface EstimateLineInput {
  id: string;
  assemblyCode: string;
  description: string;
  unit: string;
  computedQty: number;
  markupPct: number;                   // client markup on internal cost
}

// ---- engine outputs -------------------------------------------------
export interface ResourceConsumption {
  resourceCode: string;
  name: string;
  resourceType: ResourceType;
  unit: string;
  qty: number;                         // incl. material wastage
  rate: number;
  cost: number;
  trade?: string | null;
  procurementLeadTimeDays: number;
}

export interface LineCost {
  lineId: string;
  description: string;
  unit: string;
  qty: number;
  materialCost: number;
  laborCost: number;
  equipmentCost: number;
  directCost: number;                  // mat + lab + eqp
  overhead: number;
  internalCost: number;                // directCost + overhead
  clientPrice: number;                 // internalCost * (1 + markup)
  profit: number;                      // clientPrice - internalCost
  durationDays: number;                // from governing productivity
  consumption: ResourceConsumption[];
}

export interface ProjectRollup {
  lines: LineCost[];
  materialCost: number;
  laborCost: number;
  equipmentCost: number;
  directCost: number;
  overhead: number;
  internalCost: number;
  clientPrice: number;
  profit: number;
  marginPct: number;                   // profit / clientPrice
}

export interface MaterialBillRow {
  resourceCode: string;
  name: string;
  unit: string;
  totalQty: number;
  rate: number;
  amount: number;
  procurementLeadTimeDays: number;
}

export interface ManpowerRow {
  trade: string;
  laborDays: number;
  laborHours: number;                  // laborDays * hoursPerDay
  cost: number;
}

export interface CostBreakdownRow {
  bucket: 'MATERIAL' | 'LABOR' | 'EQUIPMENT' | 'OVERHEAD';
  amount: number;
  pct: number;
}
