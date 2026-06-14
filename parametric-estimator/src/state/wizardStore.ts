// =====================================================================
// src/state/wizardStore.ts
// Zustand store driving the dynamic 4-step Project Setup Wizard.
// Plain Zustand (no Immer) so it works in Electron renderer with zero
// extra config. Swap to immer middleware if mutation syntax is preferred.
// =====================================================================
import { create } from 'zustand';
import type {
  WizardData, WizardStep, StepValidation,
  MetaData, SpatialParams, Floor, Zone, Opening,
} from './wizard.types';

// crypto.randomUUID is available in Electron/Chromium renderers.
const uid = () => crypto.randomUUID();

const emptyData = (): WizardData => ({
  meta: { projectName: '', clientName: '', constructionType: null, budgetTier: null },
  spatial: { builtUpArea: 0, plotArea: 0, numFloors: 0, numBasements: 0, floors: [] },
  zones: [],
  openings: [],
});

interface WizardState {
  step: WizardStep;
  data: WizardData;
  isGenerating: boolean;

  // navigation
  goTo: (s: WizardStep) => void;
  next: () => void;
  prev: () => void;

  // step 1
  setMeta: (patch: Partial<MetaData>) => void;

  // step 2
  setSpatial: (patch: Partial<Omit<SpatialParams, 'floors'>>) => void;
  addFloor: (floor?: Partial<Floor>) => void;
  updateFloor: (id: string, patch: Partial<Floor>) => void;
  removeFloor: (id: string) => void;
  syncFloorsFromCount: () => void;   // auto-build rows from numFloors/numBasements

  // step 3
  addZone: (zone?: Partial<Zone>) => void;
  updateZone: (id: string, patch: Partial<Zone>) => void;
  removeZone: (id: string) => void;

  // step 4
  addOpening: (o?: Partial<Opening>) => void;
  updateOpening: (id: string, patch: Partial<Opening>) => void;
  removeOpening: (id: string) => void;

  // derived / lifecycle
  validateStep: (s: WizardStep) => StepValidation;
  totalDeductionArea: () => number;
  reset: () => void;
  generateWBS: () => Promise<unknown>; // -> { canceled } | { filePath, summary, rollup }
}

export const useWizardStore = create<WizardState>((set, get) => ({
  step: 1,
  data: emptyData(),
  isGenerating: false,

  // ---- navigation --------------------------------------------------
  goTo: (s) => set({ step: s }),
  next: () => set((st) => ({ step: Math.min(4, st.step + 1) as WizardStep })),
  prev: () => set((st) => ({ step: Math.max(1, st.step - 1) as WizardStep })),

  // ---- step 1 ------------------------------------------------------
  setMeta: (patch) =>
    set((st) => ({ data: { ...st.data, meta: { ...st.data.meta, ...patch } } })),

  // ---- step 2 ------------------------------------------------------
  setSpatial: (patch) =>
    set((st) => ({ data: { ...st.data, spatial: { ...st.data.spatial, ...patch } } })),

  addFloor: (floor) =>
    set((st) => ({
      data: {
        ...st.data,
        spatial: {
          ...st.data.spatial,
          floors: [
            ...st.data.spatial.floors,
            { id: uid(), floorName: '', floorArea: 0, floorHeight: 3, ...floor },
          ],
        },
      },
    })),

  updateFloor: (id, patch) =>
    set((st) => ({
      data: {
        ...st.data,
        spatial: {
          ...st.data.spatial,
          floors: st.data.spatial.floors.map((f) =>
            f.id === id ? { ...f, ...patch } : f),
        },
      },
    })),

  removeFloor: (id) =>
    set((st) => ({
      data: {
        ...st.data,
        spatial: {
          ...st.data.spatial,
          floors: st.data.spatial.floors.filter((f) => f.id !== id),
        },
      },
    })),

  // Build floor rows to match the numeric counts (keeps existing edits).
  syncFloorsFromCount: () =>
    set((st) => {
      const { numFloors, numBasements, floors } = st.data.spatial;
      const wanted: Floor[] = [];
      for (let b = numBasements; b >= 1; b--)
        wanted.push({ id: uid(), floorName: `Basement ${b}`, floorArea: 0, floorHeight: 3 });
      wanted.push({ id: uid(), floorName: 'Ground', floorArea: 0, floorHeight: 3.5 });
      for (let i = 1; i < numFloors; i++)
        wanted.push({ id: uid(), floorName: `Level ${i}`, floorArea: 0, floorHeight: 3 });
      // preserve any matching prior edits by name
      const merged = wanted.map((w) => {
        const prev = floors.find((f) => f.floorName === w.floorName);
        return prev ? { ...w, floorArea: prev.floorArea, floorHeight: prev.floorHeight } : w;
      });
      return { data: { ...st.data, spatial: { ...st.data.spatial, floors: merged } } };
    }),

  // ---- step 3 ------------------------------------------------------
  addZone: (zone) =>
    set((st) => ({
      data: {
        ...st.data,
        zones: [
          ...st.data.zones,
          { id: uid(), floorId: null, zoneType: '', count: 1, averageArea: 0, ...zone },
        ],
      },
    })),

  updateZone: (id, patch) =>
    set((st) => ({
      data: {
        ...st.data,
        zones: st.data.zones.map((z) => (z.id === id ? { ...z, ...patch } : z)),
      },
    })),

  removeZone: (id) =>
    set((st) => ({ data: { ...st.data, zones: st.data.zones.filter((z) => z.id !== id) } })),

  // ---- step 4 ------------------------------------------------------
  addOpening: (o) =>
    set((st) => ({
      data: {
        ...st.data,
        openings: [
          ...st.data.openings,
          {
            id: uid(), openingType: 'DOOR', mark: '', width: 0, height: 0,
            count: 1, floorId: null, deductEnabled: true, ...o,
          },
        ],
      },
    })),

  updateOpening: (id, patch) =>
    set((st) => ({
      data: {
        ...st.data,
        openings: st.data.openings.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      },
    })),

  removeOpening: (id) =>
    set((st) => ({
      data: { ...st.data, openings: st.data.openings.filter((o) => o.id !== id) },
    })),

  // ---- derived -----------------------------------------------------
  validateStep: (s) => {
    const { meta, spatial, zones, openings } = get().data;
    const errors: string[] = [];
    if (s === 1) {
      if (!meta.projectName.trim()) errors.push('Project name is required.');
      if (!meta.constructionType) errors.push('Select a construction type.');
      if (!meta.budgetTier) errors.push('Select a budget tier.');
    }
    if (s === 2) {
      if (spatial.builtUpArea <= 0) errors.push('Built-up area must be greater than 0.');
      if (spatial.floors.length === 0) errors.push('Add at least one floor.');
      if (spatial.floors.some((f) => !f.floorName.trim()))
        errors.push('Every floor needs a name.');
    }
    if (s === 3) {
      if (zones.some((z) => !z.zoneType.trim()))
        errors.push('Every zone needs a type.');
    }
    if (s === 4) {
      if (openings.some((o) => !o.mark.trim()))
        errors.push('Every opening needs a mark (e.g. D1, W2).');
    }
    return { valid: errors.length === 0, errors };
  },

  // Total opening area to subtract from wall masonry/plaster (m^2).
  totalDeductionArea: () =>
    get().data.openings
      .filter((o) => o.deductEnabled)
      .reduce((sum, o) => sum + o.width * o.height * o.count, 0),

  reset: () => set({ step: 1, data: emptyData(), isGenerating: false }),

  // Hand the completed payload to the main process, which opens a save
  // dialog, creates the [ProjectName].est file, and persists the baseline
  // WBS + estimate lines (see electron/ipc.ts -> project:createFromWizard).
  generateWBS: async () => {
    set({ isGenerating: true });
    try {
      const result = await window.api.createFromWizard(get().data);
      return result; // { canceled } | { filePath, summary, rollup }
    } finally {
      set({ isGenerating: false });
    }
  },
}));
