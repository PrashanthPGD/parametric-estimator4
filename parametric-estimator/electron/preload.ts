// =====================================================================
// electron/preload.ts   (runs in an isolated context with require())
// Exposes a minimal, typed window.api. No DB or native code reaches the
// renderer directly — everything is an ipcRenderer.invoke round-trip.
// =====================================================================
import { contextBridge, ipcRenderer } from 'electron';

const api = {
  createFromWizard: (data: unknown) => ipcRenderer.invoke('project:createFromWizard', data),
  openProject: () => ipcRenderer.invoke('project:open'),
  getWorkspace: () => ipcRenderer.invoke('project:workspace'),
  getRollup: () => ipcRenderer.invoke('project:rollup'),
  getCategories: () => ipcRenderer.invoke('master:categories'),
  closeProject: () => ipcRenderer.invoke('app:closeProject'),

  // menu -> renderer events
  onNewProject: (cb: () => void) => {
    const h = () => cb();
    ipcRenderer.on('menu:newProject', h);
    return () => ipcRenderer.removeListener('menu:newProject', h);
  },
  onOpenProject: (cb: () => void) => {
    const h = () => cb();
    ipcRenderer.on('menu:openProject', h);
    return () => ipcRenderer.removeListener('menu:openProject', h);
  },
};

contextBridge.exposeInMainWorld('api', api);
export type EstimatorApi = typeof api;
