// =====================================================================
// electron/db.ts   (MAIN PROCESS ONLY)
// better-sqlite3 is a native module -> it must live in the main process,
// never the renderer. All DB access is reached from the UI via IPC.
// =====================================================================
import Database from 'better-sqlite3';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';

import { generateBaseline } from '../src/services/wbsGenerator';
import { buildIndex, rollupProject } from '../src/services/costEngine';
import type {
  ResourceDef, AssemblyDef, EstimateLineInput, ProjectRollup, BudgetTier,
} from '../src/services/engine.types';
import type { WizardPayload } from '../src/services/wbsGenerator';

type DB = Database.Database;

// ---- resolve bundled SQL whether running in dev or packaged ----------
function sqlDir(): string {
  const base = app.isPackaged ? process.resourcesPath : app.getAppPath();
  return join(base, 'db');
}
const readSql = (f: string) => readFileSync(join(sqlDir(), f), 'utf8');

// ---- MASTER DB: create at first run from schema + seed --------------
export function getMasterDb(): DB {
  const path = join(app.getPath('userData'), 'master.db');
  const fresh = !existsSync(path);
  const db = new Database(path);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  if (fresh) {
    db.exec(readSql('schema.master.sql'));
    db.exec(readSql('seed.categories.sql'));
  }
  return db;
}

// ---- PROJECT (.est): create new ------------------------------------
export interface ProjectMeta {
  projectName: string; clientName?: string;
  constructionType: string; budgetTier: BudgetTier;
  builtUpArea?: number; plotArea?: number;
  numFloors?: number; numBasements?: number;
}

export function createProjectDb(filePath: string, meta: ProjectMeta): DB {
  const db = new Database(filePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  db.exec(readSql('schema.project.sql'));
  db.prepare(`
    INSERT INTO project_meta
      (id, project_name, client_name, construction_type, budget_tier,
       built_up_area, plot_area, num_floors, num_basements)
    VALUES (1, @projectName, @clientName, @constructionType, @budgetTier,
       @builtUpArea, @plotArea, @numFloors, @numBasements)
  `).run({
    clientName: null, builtUpArea: 0, plotArea: 0, numFloors: 0, numBasements: 0,
    ...meta,
  });
  return db;
}

export function openProjectDb(filePath: string): DB {
  const db = new Database(filePath);
  db.pragma('foreign_keys = ON');
  db.pragma('journal_mode = WAL');
  return db;
}

// ---- tier resolver backed by master.tier_matrix --------------------
function makeResolver(master: DB) {
  const stmt = master.prepare(`
    SELECT a.code AS code, a.unit AS unit
    FROM tier_matrix t
    JOIN categories cat ON cat.id = t.category_id
    JOIN assemblies a   ON a.id  = t.assembly_id
    WHERE cat.code = ? AND t.tier = ?
    ORDER BY t.is_default DESC
    LIMIT 1
  `);
  return (categoryCode: string, tier: BudgetTier) =>
    (stmt.get(categoryCode, tier) as { code: string; unit: string } | undefined) ?? null;
}

// ---- freeze the master rows an assembly depends on into the .est ----
function freezeAssembly(project: DB, master: DB, code: string) {
  const exists = project.prepare('SELECT 1 FROM frozen_assemblies WHERE code = ?').get(code);
  if (exists) return;
  const a = master.prepare(`
    SELECT code, name, unit, internal_description, client_facing_description, overhead_pct
    FROM assemblies WHERE code = ?`).get(code) as any;
  if (!a) throw new Error(`Assembly not found in master: ${code}`);
  project.prepare(`
    INSERT INTO frozen_assemblies
      (code, name, unit, internal_description, client_facing_description, overhead_pct)
    VALUES (@code,@name,@unit,@internal_description,@client_facing_description,@overhead_pct)
  `).run(a);

  const items = master.prepare(`
    SELECT r.code AS rc, ai.coefficient AS coeff,
           r.name, r.resource_type, r.unit, r.base_rate, r.wastage_pct,
           r.procurement_lead_time_days, r.daily_productivity_constant, r.trade
    FROM assembly_items ai
    JOIN assemblies a ON a.id = ai.assembly_id
    JOIN resources  r ON r.id = ai.resource_id
    WHERE a.code = ?`).all(code) as any[];

  const freezeRes = project.prepare(`
    INSERT OR IGNORE INTO frozen_resources
      (code, name, resource_type, unit, base_rate, trade, wastage_pct,
       procurement_lead_time_days, daily_productivity_constant)
    VALUES (@code,@name,@resource_type,@unit,@base_rate,@trade,@wastage_pct,
       @lead,@prod)`);
  const freezeItem = project.prepare(`
    INSERT INTO frozen_assembly_items (assembly_code, resource_code, coefficient)
    VALUES (?,?,?)`);

  for (const it of items) {
    freezeRes.run({
      code: it.rc, name: it.name, resource_type: it.resource_type, unit: it.unit,
      base_rate: it.base_rate, trade: it.trade, wastage_pct: it.wastage_pct,
      lead: it.procurement_lead_time_days, prod: it.daily_productivity_constant,
    });
    freezeItem.run(code, it.rc, it.coeff);
  }
}

// ---- generate the 80% baseline AND persist it ----------------------
export function generateAndPersist(
  project: DB, master: DB, payload: WizardPayload,
): { nodes: number; lines: number; unresolved: string[] } {
  const gen = generateBaseline(payload, makeResolver(master));

  const tx = project.transaction(() => {
    // 1. floors (wizard string id -> int id)
    const floorId = new Map<string, number>();
    const insFloor = project.prepare(
      'INSERT INTO floors (floor_name, floor_area, floor_height, sort_order) VALUES (?,?,?,?)');
    payload.floors.forEach((f, i) => {
      const info = insFloor.run(f.floorName, f.floorArea, f.floorHeight, i);
      floorId.set(f.id, Number(info.lastInsertRowid));
    });

    // 2. openings (string id -> int id)
    const openingId = new Map<string, number>();
    const insOpening = project.prepare(`
      INSERT INTO openings (opening_type, mark, width, height, count, floor_id, deduct_enabled)
      VALUES (?,?,?,?,?,?,?)`);
    for (const o of payload.openings) {
      const info = insOpening.run(
        o.openingType, o.mark, o.width, o.height, o.count,
        o.floorId ? floorId.get(o.floorId) ?? null : null, o.deductEnabled ? 1 : 0);
      openingId.set(o.id, Number(info.lastInsertRowid));
    }

    // 3. wbs nodes (temp id -> int id); parents precede children in gen.nodes
    const nodeId = new Map<string, number>();
    const insNode = project.prepare(`
      INSERT INTO wbs_nodes (parent_id, node_type, name, floor_id, sort_order)
      VALUES (?,?,?,?,?)`);
    gen.nodes.forEach((n, i) => {
      const info = insNode.run(
        n.parentTempId ? nodeId.get(n.parentTempId) ?? null : null,
        n.nodeType, n.name,
        n.floorId ? floorId.get(n.floorId) ?? null : null, i);
      nodeId.set(n.tempId, Number(info.lastInsertRowid));
    });

    // 4. lines + measurements + freeze the assemblies they use
    const insLine = project.prepare(`
      INSERT INTO estimate_lines
        (wbs_node_id, assembly_code, description, unit, markup_pct, computed_qty, sort_order)
      VALUES (?,?,?,?,?,?,?)`);
    const insMeas = project.prepare(`
      INSERT INTO estimate_measurements
        (line_id, description, nos, length, breadth, depth, quantity, is_deduction, source_opening_id, sort_order)
      VALUES (?,?,?,?,?,?,?,?,?,?)`);

    gen.lines.forEach((l, li) => {
      freezeAssembly(project, master, l.assemblyCode);
      const info = insLine.run(
        nodeId.get(l.wbsTempId)!, l.assemblyCode, l.description, l.unit,
        l.markupPct, l.computedQty, li);
      const lineId = Number(info.lastInsertRowid);
      l.measurements.forEach((m, mi) => insMeas.run(
        lineId, m.description, m.nos, m.length, m.breadth, m.depth,
        m.quantity, m.isDeduction ? 1 : 0,
        m.sourceOpeningId ? openingId.get(m.sourceOpeningId) ?? null : null, mi));
    });
  });
  tx();

  return { nodes: gen.nodes.length, lines: gen.lines.length, unresolved: gen.unresolved };
}

// ---- compute the project rollup from FROZEN rates (audit-stable) ----
export function computeRollup(project: DB): ProjectRollup {
  const resources = (project.prepare(`
    SELECT code, name, resource_type AS resourceType, unit, base_rate AS baseRate,
           trade, wastage_pct AS wastagePct, procurement_lead_time_days AS procurementLeadTimeDays,
           daily_productivity_constant AS dailyProductivityConstant
    FROM frozen_resources`).all() as ResourceDef[]);

  const heads = project.prepare(
    'SELECT code, name, unit, overhead_pct AS overheadPct FROM frozen_assemblies').all() as any[];
  const itemStmt = project.prepare(
    'SELECT resource_code AS resourceCode, coefficient FROM frozen_assembly_items WHERE assembly_code = ?');
  const assemblies: AssemblyDef[] = heads.map((h) => ({
    code: h.code, name: h.name, unit: h.unit, overheadPct: h.overheadPct,
    items: itemStmt.all(h.code) as { resourceCode: string; coefficient: number }[],
  }));

  const lines = (project.prepare(`
    SELECT id, assembly_code AS assemblyCode, description, unit,
           computed_qty AS computedQty, markup_pct AS markupPct
    FROM estimate_lines`).all() as any[]).map((l) => ({
      id: String(l.id), assemblyCode: l.assemblyCode, description: l.description,
      unit: l.unit, computedQty: l.computedQty, markupPct: l.markupPct,
    } as EstimateLineInput));

  return rollupProject(lines, buildIndex(resources, assemblies));
}

// ---- everything the workspace screen needs in one round-trip --------
export function getWorkspace(project: DB) {
  const meta = project.prepare('SELECT * FROM project_meta WHERE id = 1').get();
  const nodes = project.prepare(
    'SELECT id, parent_id, node_type, name FROM wbs_nodes ORDER BY sort_order').all();
  const lines = project.prepare(`
    SELECT id, wbs_node_id, assembly_code, description, unit,
           computed_qty AS computedQty, markup_pct AS markupPct
    FROM estimate_lines ORDER BY sort_order`).all();
  const measurements = project.prepare(`
    SELECT id, line_id AS lineId, description, nos, length, breadth, depth,
           quantity, is_deduction AS isDeduction
    FROM estimate_measurements ORDER BY line_id, sort_order`).all();
  return { meta, nodes, lines, measurements, rollup: computeRollup(project) };
}
