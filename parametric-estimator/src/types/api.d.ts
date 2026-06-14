// =====================================================================
// src/types/api.d.ts   (renderer ambient types)
// Mirrors the surface exposed by electron/preload.ts.
// =====================================================================
import type { EstimatorApi } from '../../electron/preload';

declare global {
  interface Window {
    api: EstimatorApi;
  }
}

export {};
