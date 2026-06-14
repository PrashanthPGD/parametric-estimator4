// =====================================================================
// src/services/wbsGenerator.ts
// Converts the Project Setup Wizard payload into an ~80%-complete
// baseline: a WBS tree (Project > Building > Floor > Stage) plus priced
// estimate lines. Wall-based trades get explicit opening DEDUCTION rows
// (PWD measurement style: N x L x B x D).
// =====================================================================
import type { BudgetTier } from './engine.types';

// ---- wizard payload shape (mirror of wizard.types, kept local so the
//      engine layer has zero coupling to the UI state module) ----------
export interface WizardFloor {
  id: string; floorName: string; floorArea: number; floorHeight: number;
}
export interface WizardOpening {
  id: string; openingType: 'DOOR' | 'WINDOW'; mark: string;
  width: number; height: number; count: number; floorId: string | null;
  deductEnabled: boolean;
}
export interface WizardPayload {
  projectName: string;
  budgetTier: BudgetTier;
  floors: WizardFloor[];
  openings: WizardOpening[];
}

/** Resolve a category+tier to a concrete assembly (backed by tier_matrix). */
export type AssemblyResolver = (
  categoryCode: string, tier: BudgetTier,
) => { code: string; unit: string } | null;

// ---- generator outputs (temp ids; the persistence layer assigns real ids) ---
export interface GenWbsNode {
  tempId: string;
  parentTempId: string | null;
  nodeType: 'PROJECT' | 'BUILDING' | 'FLOOR' | 'STAGE';
  name: string;
  floorId?: string | null;
}
export interface GenMeasurement {
  description: string;
  nos: number; length: number; breadth: number; depth: number;
  quantity: number; isDeduction: boolean; sourceOpeningId: string | null;
}
export interface GenLine {
  tempId: string;
  wbsTempId: string;
  assemblyCode: string;
  description: string;
  unit: string;
  markupPct: number;
  measurements: GenMeasurement[];
  computedQty: number;
}
export interface GenerationResult {
  nodes: GenWbsNode[];
  lines: GenLine[];
  unresolved: string[];   // trades with no assembly for this tier (gaps to fill)
}

// ---- baseline parametric rules --------------------------------------
const PARTITION_FACTOR = 2.5;   // total wall length vs external perimeter
const WALL_THICKNESS = 0.23;    // m, for masonry volume + deduction depth
const SLAB_THICKNESS = 0.15;    // m, RCC slab equivalent per floor area
const DEFAULT_MARKUP = 15;      // % client markup baseline

interface TradePlan {
  key: string;
  categoryCode: string;
  isWallBased: boolean;
  // net positive quantity before deductions, from floor metrics
  baseQty: (f: WizardFloor) => number;
  measurement: (f: WizardFloor, qty: number, unit: string) => GenMeasurement;
}

const round4 = (n: number) => Math.round((n + Number.EPSILON) * 1e4) / 1e4;
const wallLength = (area: number) => 4 * Math.sqrt(Math.max(area, 0)) * PARTITION_FACTOR;

const TRADE_PLAN: TradePlan[] = [
  {
    key: 'RCC Slab',
    categoryCode: '04.02',
    isWallBased: false,
    baseQty: (f) => round4(f.floorArea * SLAB_THICKNESS),
    measurement: (f, qty) => ({
      description: 'Slab (area x thickness)',
      nos: 1, length: round4(f.floorArea), breadth: SLAB_THICKNESS, depth: 1,
      quantity: qty, isDeduction: false, sourceOpeningId: null,
    }),
  },
  {
    key: 'Masonry',
    categoryCode: '06.01',
    isWallBased: true,
    baseQty: (f) => round4(wallLength(f.floorArea) * f.floorHeight * WALL_THICKNESS),
    measurement: (f, qty) => ({
      description: 'Gross walls (L x H x T)',
      nos: 1,
      length: round4(wallLength(f.floorArea)),
      breadth: round4(f.floorHeight),
      depth: WALL_THICKNESS,
      quantity: qty, isDeduction: false, sourceOpeningId: null,
    }),
  },
];

let seq = 0;
const tid = (p: string) => `${p}_${++seq}`;

export function generateBaseline(
  payload: WizardPayload,
  resolve: AssemblyResolver,
): GenerationResult {
  seq = 0;
  const nodes: GenWbsNode[] = [];
  const lines: GenLine[] = [];
  const unresolved = new Set<string>();

  const projectNode: GenWbsNode = {
    tempId: tid('prj'), parentTempId: null, nodeType: 'PROJECT',
    name: payload.projectName || 'Untitled Project',
  };
  const buildingNode: GenWbsNode = {
    tempId: tid('bld'), parentTempId: projectNode.tempId,
    nodeType: 'BUILDING', name: 'Main Building',
  };
  nodes.push(projectNode, buildingNode);

  for (const floor of payload.floors) {
    const floorNode: GenWbsNode = {
      tempId: tid('flr'), parentTempId: buildingNode.tempId,
      nodeType: 'FLOOR', name: floor.floorName, floorId: floor.id,
    };
    nodes.push(floorNode);

    // openings on this floor that are flagged for deduction
    const floorOpenings = payload.openings.filter(
      (o) => o.floorId === floor.id && o.deductEnabled,
    );

    for (const plan of TRADE_PLAN) {
      const asm = resolve(plan.categoryCode, payload.budgetTier);
      if (!asm) { unresolved.add(plan.key); continue; }

      const stageNode: GenWbsNode = {
        tempId: tid('stg'), parentTempId: floorNode.tempId,
        nodeType: 'STAGE', name: plan.key,
      };
      nodes.push(stageNode);

      const baseQty = plan.baseQty(floor);
      const measurements: GenMeasurement[] = [plan.measurement(floor, baseQty, asm.unit)];

      // deduction engine: wall-based trades subtract opening volume
      if (plan.isWallBased) {
        for (const o of floorOpenings) {
          const dedQty = round4(o.count * o.width * o.height * WALL_THICKNESS);
          if (dedQty <= 0) continue;
          measurements.push({
            description: `Deduct ${o.mark} (${o.openingType.toLowerCase()})`,
            nos: o.count, length: o.width, breadth: o.height, depth: WALL_THICKNESS,
            quantity: -dedQty, isDeduction: true, sourceOpeningId: o.id,
          });
        }
      }

      const computedQty = round4(
        measurements.reduce((sum, m) => sum + m.quantity, 0),
      );

      lines.push({
        tempId: tid('lin'),
        wbsTempId: stageNode.tempId,
        assemblyCode: asm.code,
        description: plan.key,
        unit: asm.unit,
        markupPct: DEFAULT_MARKUP,
        measurements,
        computedQty,
      });
    }
  }

  return { nodes, lines, unresolved: [...unresolved] };
}
