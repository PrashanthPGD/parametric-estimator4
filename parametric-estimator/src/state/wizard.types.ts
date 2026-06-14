// =====================================================================
// src/state/wizard.types.ts
// Domain types for the 4-step Project Setup Wizard.
// =====================================================================

export type ConstructionType =
  | 'NEW' | 'RENOVATION' | 'INFRASTRUCTURE' | 'INTERIOR' | 'PUBLIC_WORKS';

export type BudgetTier = 'LOW' | 'MID' | 'PREMIUM' | 'LUXURY';

export type OpeningType = 'DOOR' | 'WINDOW';

// ---- Step 1: Meta-data ---------------------------------------------
export interface MetaData {
  projectName: string;
  clientName: string;
  constructionType: ConstructionType | null;
  budgetTier: BudgetTier | null;
}

// ---- Step 2: Spatial parameters ------------------------------------
export interface Floor {
  id: string;            // client-side uuid until persisted
  floorName: string;
  floorArea: number;     // sqm
  floorHeight: number;   // m (floor-to-floor)
}

export interface SpatialParams {
  builtUpArea: number;
  plotArea: number;
  numFloors: number;
  numBasements: number;
  floors: Floor[];       // dynamic grid
}

// ---- Step 3: Zones / occupancy -------------------------------------
export interface Zone {
  id: string;
  floorId: string | null;   // optional link to a Floor.id
  zoneType: string;         // 'Bedroom', 'Lobby'...
  count: number;
  averageArea: number;      // sqm
}

// ---- Step 4: Openings (deduction engine) ---------------------------
export interface Opening {
  id: string;
  openingType: OpeningType;
  mark: string;             // 'D1', 'W2'
  width: number;            // m
  height: number;           // m
  count: number;
  floorId: string | null;
  deductEnabled: boolean;
}

// ---- Aggregate wizard payload --------------------------------------
export interface WizardData {
  meta: MetaData;
  spatial: SpatialParams;
  zones: Zone[];
  openings: Opening[];
}

export type WizardStep = 1 | 2 | 3 | 4;

export interface StepValidation {
  valid: boolean;
  errors: string[];
}
