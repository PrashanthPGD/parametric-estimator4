import { useState } from 'react';
import { useWizardStore } from '../../../state/wizardStore';
import { DataTable, type Column } from '../../components/DataTable';
import { formatQty } from '../../lib/estimating';
import type { WorkspaceData } from '../../lib/types';
import type {
  ConstructionType, BudgetTier, Floor, Zone, Opening,
} from '../../../state/wizard.types';

const STEPS = ['Meta-data', 'Spatial', 'Zones', 'Openings'] as const;

const CONSTRUCTION: { value: ConstructionType; label: string }[] = [
  { value: 'NEW', label: 'New Build' },
  { value: 'RENOVATION', label: 'Renovation' },
  { value: 'INFRASTRUCTURE', label: 'Infrastructure' },
  { value: 'INTERIOR', label: 'Interior' },
  { value: 'PUBLIC_WORKS', label: 'Public Works' },
];
const TIERS: BudgetTier[] = ['LOW', 'MID', 'PREMIUM', 'LUXURY'];

interface Props {
  onComplete: (ws: WorkspaceData) => void;
  onCancel: () => void;
}

export function Wizard({ onComplete, onCancel }: Props) {
  const s = useWizardStore();
  const [errors, setErrors] = useState<string[]>([]);

  const floorOptions = [
    { value: '', label: '—' },
    ...s.data.spatial.floors.map((f) => ({ value: f.id, label: f.floorName || 'Unnamed' })),
  ];

  const advance = async () => {
    const v = s.validateStep(s.step);
    if (!v.valid) { setErrors(v.errors); return; }
    setErrors([]);
    if (s.step < 4) { s.next(); return; }
    const res: any = await s.generateWBS();
    if (res?.canceled) return;          // user dismissed the save dialog
    if (res?.workspace) onComplete(res.workspace);
  };

  const back = () => { setErrors([]); s.step > 1 ? s.prev() : onCancel(); };

  return (
    <div className="wizard">
      <nav className="stepper">
        {STEPS.map((label, i) => {
          const n = i + 1;
          const cls = n === s.step ? 'step step--active' : n < s.step ? 'step step--done' : 'step';
          return (
            <div key={label} className={cls}>
              <span className="step__no">{n < s.step ? '✓' : n}</span>
              <span className="step__label">{label}</span>
            </div>
          );
        })}
      </nav>

      <div className="wizard__body">
        {s.step === 1 && <StepMeta />}
        {s.step === 2 && <StepSpatial floorCols={floorCols} />}
        {s.step === 3 && <StepZones floorOptions={floorOptions} />}
        {s.step === 4 && <StepOpenings floorOptions={floorOptions} />}

        {errors.length > 0 && (
          <ul className="errs">{errors.map((e) => <li key={e}>— {e}</li>)}</ul>
        )}
      </div>

      <footer className="wizard__footer">
        <span className="left">Step {s.step} of 4</span>
        <button className="btn btn--ghost" onClick={back}>{s.step === 1 ? 'Cancel' : 'Back'}</button>
        <button className="btn btn--primary" onClick={advance} disabled={s.isGenerating}>
          {s.step < 4 ? 'Next' : s.isGenerating ? 'Generating…' : 'Generate baseline'}
        </button>
      </footer>
    </div>
  );
}

// ---- Step 1 ---------------------------------------------------------
function StepMeta() {
  const { meta } = useWizardStore((s) => s.data);
  const setMeta = useWizardStore((s) => s.setMeta);
  return (
    <div className="wizard__panel">
      <h2 className="wizard__title">Project meta-data</h2>
      <p className="wizard__hint">These drive the work breakdown and the default assembly tier.</p>

      <div className="grid-2">
        <div className="field">
          <label className="field__label">Project name</label>
          <input className="input" value={meta.projectName}
                 onChange={(e) => setMeta({ projectName: e.target.value })} />
        </div>
        <div className="field">
          <label className="field__label">Client</label>
          <input className="input" value={meta.clientName}
                 onChange={(e) => setMeta({ clientName: e.target.value })} />
        </div>
      </div>

      <div className="field">
        <label className="field__label">Type of construction</label>
        <div className="choices">
          {CONSTRUCTION.map((c) => (
            <div key={c.value}
                 className={'choice' + (meta.constructionType === c.value ? ' choice--on' : '')}
                 onClick={() => setMeta({ constructionType: c.value })}>{c.label}</div>
          ))}
        </div>
      </div>

      <div className="field">
        <label className="field__label">Budget tier</label>
        <div className="choices">
          {TIERS.map((t) => (
            <div key={t}
                 className={'choice choice--tier' + (meta.budgetTier === t ? ' choice--on' : '')}
                 onClick={() => setMeta({ budgetTier: t })}>{t}</div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---- Step 2 ---------------------------------------------------------
const floorCols: Column<Floor>[] = [
  { key: 'floorName', label: 'Floor name', type: 'text' },
  { key: 'floorArea', label: 'Area (m²)', type: 'number', width: 140 },
  { key: 'floorHeight', label: 'Height (m)', type: 'number', width: 140 },
];

function StepSpatial({ floorCols }: { floorCols: Column<Floor>[] }) {
  const sp = useWizardStore((s) => s.data.spatial);
  const setSpatial = useWizardStore((s) => s.setSpatial);
  const sync = useWizardStore((s) => s.syncFloorsFromCount);
  const addFloor = useWizardStore((s) => s.addFloor);
  const updateFloor = useWizardStore((s) => s.updateFloor);
  const removeFloor = useWizardStore((s) => s.removeFloor);

  return (
    <div className="wizard__panel">
      <h2 className="wizard__title">Spatial parameters</h2>
      <p className="wizard__hint">Set the gross numbers, then generate the floor schedule and refine it.</p>

      <div className="grid-4">
        <Num label="Built-up area (m²)" value={sp.builtUpArea} onChange={(v) => setSpatial({ builtUpArea: v })} />
        <Num label="Plot area (m²)" value={sp.plotArea} onChange={(v) => setSpatial({ plotArea: v })} />
        <Num label="Floors (incl. ground)" value={sp.numFloors} onChange={(v) => setSpatial({ numFloors: v })} />
        <Num label="Basements" value={sp.numBasements} onChange={(v) => setSpatial({ numBasements: v })} />
      </div>

      <button className="btn dt__add" onClick={sync} style={{ marginBottom: 14 }}>
        Generate floor rows from counts
      </button>

      <DataTable<Floor>
        columns={floorCols}
        rows={sp.floors}
        onChange={(id, key, value) => updateFloor(id, { [key]: value } as Partial<Floor>)}
        onRemove={removeFloor}
        onAdd={() => addFloor()}
        addLabel="Add floor"
      />
    </div>
  );
}

// ---- Step 3 ---------------------------------------------------------
function StepZones({ floorOptions }: { floorOptions: { value: string; label: string }[] }) {
  const zones = useWizardStore((s) => s.data.zones);
  const addZone = useWizardStore((s) => s.addZone);
  const updateZone = useWizardStore((s) => s.updateZone);
  const removeZone = useWizardStore((s) => s.removeZone);

  const cols: Column<Zone>[] = [
    { key: 'zoneType', label: 'Zone / room type', type: 'text' },
    { key: 'floorId', label: 'Floor', options: floorOptions, width: 180 },
    { key: 'count', label: 'Count', type: 'number', width: 110 },
    { key: 'averageArea', label: 'Avg area (m²)', type: 'number', width: 140 },
  ];
  return (
    <div className="wizard__panel">
      <h2 className="wizard__title">Zones &amp; occupancy</h2>
      <p className="wizard__hint">Optional — rooms or zones per floor. Used for finishes take-off later.</p>
      <DataTable<Zone>
        columns={cols} rows={zones}
        onChange={(id, key, value) => updateZone(id, { [key]: value } as Partial<Zone>)}
        onRemove={removeZone} onAdd={() => addZone()} addLabel="Add zone"
      />
    </div>
  );
}

// ---- Step 4 ---------------------------------------------------------
function StepOpenings({ floorOptions }: { floorOptions: { value: string; label: string }[] }) {
  const openings = useWizardStore((s) => s.data.openings);
  const total = useWizardStore((s) => s.totalDeductionArea());
  const addOpening = useWizardStore((s) => s.addOpening);
  const updateOpening = useWizardStore((s) => s.updateOpening);
  const removeOpening = useWizardStore((s) => s.removeOpening);

  const cols: Column<Opening>[] = [
    { key: 'openingType', label: 'Type', width: 130,
      options: [{ value: 'DOOR', label: 'Door' }, { value: 'WINDOW', label: 'Window' }] },
    { key: 'mark', label: 'Mark', type: 'text', width: 100 },
    { key: 'width', label: 'Width (m)', type: 'number', width: 120 },
    { key: 'height', label: 'Height (m)', type: 'number', width: 120 },
    { key: 'count', label: 'Count', type: 'number', width: 100 },
    { key: 'floorId', label: 'Floor', options: floorOptions, width: 160 },
    { key: 'deductEnabled', label: 'Deduct', type: 'toggle', width: 70 },
  ];
  return (
    <div className="wizard__panel">
      <h2 className="wizard__title">Openings &amp; deductions</h2>
      <p className="wizard__hint">Doors and windows. Flagged openings auto-deduct from wall volume.</p>
      <DataTable<Opening>
        columns={cols} rows={openings}
        onChange={(id, key, value) => updateOpening(id, { [key]: value } as Partial<Opening>)}
        onRemove={removeOpening} onAdd={() => addOpening()} addLabel="Add opening"
        footer={
          <p className="dt__readout">Total deduction area: <b>{formatQty(total, 'm²')}</b></p>
        }
      />
    </div>
  );
}

// ---- small number field --------------------------------------------
function Num({ label, value, onChange }:
  { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div className="field">
      <label className="field__label">{label}</label>
      <input className="input num" type="number" value={value}
             onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}
