// src/renderer/lib/types.ts
import type { FlatNode } from './estimating';
import type { ProjectRollup, BudgetTier } from '../../services/engine.types';

export interface ProjectMetaRow {
  project_name: string;
  client_name: string | null;
  construction_type: string;
  budget_tier: BudgetTier;
  built_up_area: number;
  num_floors: number;
  num_basements: number;
}

export interface LineRow {
  id: number;
  wbs_node_id: number;
  assembly_code: string | null;
  description: string;
  unit: string;
  computedQty: number;
  markupPct: number;
}

export interface MeasurementRow {
  id: number;
  lineId: number;
  description: string;
  nos: number;
  length: number | null;
  breadth: number | null;
  depth: number | null;
  quantity: number;
  isDeduction: number;
}

export interface WorkspaceData {
  meta: ProjectMetaRow;
  nodes: FlatNode[];
  lines: LineRow[];
  measurements: MeasurementRow[];
  rollup: ProjectRollup;
}
