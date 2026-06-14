import { useEffect, useState, useCallback } from 'react';
import { useWizardStore } from '../state/wizardStore';
import { Wizard } from './features/wizard/Wizard';
import { Workspace } from './features/workspace/Workspace';
import { formatCompactINR, formatPct } from './lib/estimating';
import type { WorkspaceData } from './lib/types';

type View = 'home' | 'wizard' | 'workspace';

export default function App() {
  const [view, setView] = useState<View>('home');
  const [ws, setWs] = useState<WorkspaceData | null>(null);
  const resetWizard = useWizardStore((s) => s.reset);

  const startNew = useCallback(() => { resetWizard(); setView('wizard'); }, [resetWizard]);

  const openExisting = useCallback(async () => {
    const res: any = await window.api.openProject();
    if (res?.canceled) return;
    setWs(res.workspace);
    setView('workspace');
  }, []);

  // native menu (File > New / Open) -> renderer
  useEffect(() => {
    const offNew = window.api.onNewProject(startNew);
    const offOpen = window.api.onOpenProject(openExisting);
    return () => { offNew(); offOpen(); };
  }, [startNew, openExisting]);

  const onWizardComplete = useCallback((workspace: WorkspaceData) => {
    setWs(workspace);
    setView('workspace');
  }, []);

  const rollup = ws?.rollup;

  return (
    <div className="app">
      <header className="appbar">
        <div className="brand">
          <span className="brand__mark">PE</span>
          <span className="brand__sub">Parametric Estimator</span>
        </div>

        {ws && (
          <span className="appbar__project">
            <b>{ws.meta.project_name}</b>{ws.meta.client_name ? ` · ${ws.meta.client_name}` : ''}
          </span>
        )}
        {ws && <span className="tier-badge">{ws.meta.budget_tier}</span>}

        <span className="appbar__spacer" />

        {rollup && (
          <div className="kpis">
            <div className="kpi">
              <span className="kpi__label">Internal cost</span>
              <span className="kpi__value">{formatCompactINR(rollup.internalCost)}</span>
            </div>
            <div className="kpi">
              <span className="kpi__label">Client quote</span>
              <span className="kpi__value">{formatCompactINR(rollup.clientPrice)}</span>
            </div>
            <div className="kpi">
              <span className="kpi__label">Gross margin</span>
              <span className="kpi__value kpi__value--profit">{formatPct(rollup.marginPct)}</span>
            </div>
          </div>
        )}
      </header>

      {view === 'home' && (
        <div className="home">
          <div className="home__card">
            <h1>Start an estimate</h1>
            <p>Capture the macro parameters and generate an 80% baseline in minutes.</p>
            <div className="home__rule" />
            <div className="home__actions">
              <button className="btn btn--primary" onClick={startNew}>New Estimate</button>
              <button className="btn" onClick={openExisting}>Open Estimate…</button>
            </div>
          </div>
        </div>
      )}

      {view === 'wizard' && (
        <Wizard onComplete={onWizardComplete} onCancel={() => setView(ws ? 'workspace' : 'home')} />
      )}

      {view === 'workspace' && ws && <Workspace data={ws} />}
    </div>
  );
}
