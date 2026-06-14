// =====================================================================
// electron/main.ts   (MAIN PROCESS ENTRY)
// =====================================================================
import { app, BrowserWindow, Menu, shell } from 'electron';
import { join } from 'node:path';
import { registerIpc, closeAllDbs } from './ipc';

const isDev = !app.isPackaged;

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#1e1e1e',
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/preload.js'),
      contextIsolation: true,   // renderer cannot touch Node/native modules
      nodeIntegration: false,   // all DB access flows through IPC
      sandbox: false,           // preload needs require() for contextBridge
    },
  });

  win.once('ready-to-show', () => win.show());

  if (isDev && process.env.ELECTRON_RENDERER_URL) {
    win.loadURL(process.env.ELECTRON_RENDERER_URL);
    win.webContents.openDevTools({ mode: 'detach' });
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'));
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

function buildMenu() {
  const template: Electron.MenuItemConstructorOptions[] = [
    {
      label: 'File',
      submenu: [
        { label: 'New Estimate…', accelerator: 'CmdOrCtrl+N',
          click: (_i, w) => w?.webContents.send('menu:newProject') },
        { label: 'Open Estimate…', accelerator: 'CmdOrCtrl+O',
          click: (_i, w) => w?.webContents.send('menu:openProject') },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' },
      { role: 'cut' }, { role: 'copy' }, { role: 'paste' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' },
      { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.whenReady().then(() => {
  registerIpc();
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  closeAllDbs();
  if (process.platform !== 'darwin') app.quit();
});
