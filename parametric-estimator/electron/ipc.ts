// =====================================================================
// electron/ipc.ts   (MAIN PROCESS)
// Registers ipcMain handlers. Holds the open master + active project DBs.
// =====================================================================
import { ipcMain, dialog, BrowserWindow } from 'electron';
import Database from 'better-sqlite3';
import {
  getMasterDb, createProjectDb, openProjectDb,
  generateAndPersist, computeRollup, getWorkspace, type ProjectMeta,
} from './db';
import type { WizardData } from '../src/state/wizard.types';
import type { WizardPayload } from '../src/services/wbsGenerator';

let master: Database.Database | null = null;
let active: Database.Database | null = null;

const getMaster = () => (master ??= getMasterDb());

// WizardData (UI shape) -> ProjectMeta + WizardPayload (engine shape)
function mapWizard(d: WizardData): { meta: ProjectMeta; payload: WizardPayload } {
  const tier = d.meta.budgetTier ?? 'MID';
  return {
    meta: {
      projectName: d.meta.projectName,
      clientName: d.meta.clientName,
      constructionType: d.meta.constructionType ?? 'NEW',
      budgetTier: tier,
      builtUpArea: d.spatial.builtUpArea,
      plotArea: d.spatial.plotArea,
      numFloors: d.spatial.numFloors,
      numBasements: d.spatial.numBasements,
    },
    payload: {
      projectName: d.meta.projectName,
      budgetTier: tier,
      floors: d.spatial.floors.map((f) => ({
        id: f.id, floorName: f.floorName, floorArea: f.floorArea, floorHeight: f.floorHeight,
      })),
      openings: d.openings.map((o) => ({
        id: o.id, openingType: o.openingType, mark: o.mark,
        width: o.width, height: o.height, count: o.count,
        floorId: o.floorId, deductEnabled: o.deductEnabled,
      })),
    },
  };
}

export function registerIpc() {
  // Finish the wizard: pick a save location, create .est, persist baseline.
  ipcMain.handle('project:createFromWizard', async (_e, data: WizardData) => {
    const win = BrowserWindow.getFocusedWindow() ?? undefined;
    const { canceled, filePath } = await dialog.showSaveDialog(win!, {
      title: 'Create Estimate',
      defaultPath: `${data.meta.projectName || 'Untitled'}.est`,
      filters: [{ name: 'Estimate', extensions: ['est'] }],
    });
    if (canceled || !filePath) return { canceled: true };

    const { meta, payload } = mapWizard(data);
    active?.close();
    active = createProjectDb(filePath, meta);
    const summary = generateAndPersist(active, getMaster(), payload);
    return { canceled: false, filePath, summary, workspace: getWorkspace(active) };
  });

  ipcMain.handle('project:open', async () => {
    const win = BrowserWindow.getFocusedWindow() ?? undefined;
    const { canceled, filePaths } = await dialog.showOpenDialog(win!, {
      title: 'Open Estimate',
      filters: [{ name: 'Estimate', extensions: ['est'] }],
      properties: ['openFile'],
    });
    if (canceled || !filePaths[0]) return { canceled: true };
    active?.close();
    active = openProjectDb(filePaths[0]);
    return { canceled: false, filePath: filePaths[0], workspace: getWorkspace(active) };
  });

  ipcMain.handle('project:workspace', () => {
    if (!active) throw new Error('No project open');
    return getWorkspace(active);
  });

  ipcMain.handle('project:rollup', () => {
    if (!active) throw new Error('No project open');
    return computeRollup(active);
  });

  // category tree for grid autocomplete
  ipcMain.handle('master:categories', () =>
    getMaster().prepare(
      'SELECT id, parent_id, code, name, level FROM categories ORDER BY sort_order').all());

  ipcMain.handle('app:closeProject', () => { active?.close(); active = null; });
}

export function closeAllDbs() { active?.close(); master?.close(); }
