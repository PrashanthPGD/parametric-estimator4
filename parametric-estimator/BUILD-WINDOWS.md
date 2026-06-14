# Building the Parametric Estimator for Windows

This is an Electron desktop app. `better-sqlite3` is a **native module**, so the
build machine needs a C++ toolchain. Everything below runs on Windows 10/11 x64.

## 1. Prerequisites (one time)

- **Node.js 20 LTS or 22 LTS** (x64) — https://nodejs.org
- **Visual Studio Build Tools 2022** with the *Desktop development with C++*
  workload (provides MSVC + Windows SDK). This is what compiles `better-sqlite3`.
- **Python 3.x** on PATH (node-gyp dependency).

Verify:
```
node -v
npm  -v
python --version
```

## 2. Install & rebuild native modules against Electron

```
npm install
```

`postinstall` runs `electron-builder install-app-deps`, which recompiles
`better-sqlite3` against Electron's V8 ABI (not your system Node's). If you ever
see `NODE_MODULE_VERSION` mismatch errors at launch, re-run:

```
npm run rebuild
```

## 3. Run in development

```
npm run dev
```

electron-vite starts the Vite dev server for the renderer and launches Electron
with hot reload for main/preload.

## 4. Produce the Windows installer

```
npm run package:win
```

Output lands in `release/` as `Parametric Estimator-Setup-0.1.0.exe` — an NSIS
installer that lets the user choose the install directory and creates a desktop
shortcut.

## How the two-file database works at runtime

- On first launch the app creates `master.db` in
  `%APPDATA%/parametric-estimator/` from the bundled `db/*.sql` (schema + the
  18-category seed). It is writable, so you can extend the rate library.
- **New Estimate** (Ctrl+N) opens a Save dialog and writes a standalone
  `[ProjectName].est` file wherever the user chooses. The wizard payload is
  turned into the baseline WBS + priced lines, and the rates used are **frozen**
  into the `.est` (the `frozen_*` tables) so the estimate is audit-stable even if
  `master.db` rates change later.
- **Open Estimate** (Ctrl+O) reopens any `.est`; all reporting reads the frozen
  rates inside that file.

## Architecture note (security)

`better-sqlite3` runs **only in the main process**. The renderer has
`contextIsolation: true` / `nodeIntegration: false` and reaches the database
exclusively through the `window.api` bridge defined in `electron/preload.ts`.
Never import `better-sqlite3` from renderer code.

## Code signing (optional, for distribution)

Unsigned installers trigger SmartScreen warnings. To sign, add to `build.win`:
```jsonc
"win": {
  "certificateFile": "path\\to\\cert.pfx",
  "certificatePassword": "${env.CSC_KEY_PASSWORD}"
}
```
or use an EV/Azure Trusted Signing setup in CI.
