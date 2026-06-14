-- =====================================================================
-- schema.project.sql
-- [ProjectName].est  --  one isolated SQLite file per estimate.
-- Freezes historical rates; links to master.db only on intentional sync.
--   At runtime:  ATTACH DATABASE 'master.db' AS master;
-- =====================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- ---------------------------------------------------------------------
-- PROJECT_META  (single row; output of Wizard Step 1 + 2 macros)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS project_meta;
CREATE TABLE project_meta (
    id                  INTEGER PRIMARY KEY CHECK (id = 1),
    project_name        TEXT NOT NULL,
    client_name         TEXT,
    construction_type   TEXT
        CHECK (construction_type IN
              ('NEW','RENOVATION','INFRASTRUCTURE','INTERIOR','PUBLIC_WORKS')),
    budget_tier         TEXT
        CHECK (budget_tier IN ('LOW','MID','PREMIUM','LUXURY')),
    built_up_area       REAL DEFAULT 0,
    plot_area           REAL DEFAULT 0,
    num_floors          INTEGER DEFAULT 0,
    num_basements       INTEGER DEFAULT 0,
    currency            TEXT DEFAULT 'INR',
    master_rate_revision TEXT,                 -- which master snapshot was frozen
    created_at          TEXT DEFAULT (datetime('now')),
    updated_at          TEXT DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------------
-- FLOORS  (Wizard Step 2 dynamic grid)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS floors;
CREATE TABLE floors (
    id          INTEGER PRIMARY KEY,
    floor_name  TEXT NOT NULL,        -- 'Basement 1','Ground','Typical L3'
    floor_area  REAL NOT NULL DEFAULT 0,
    floor_height REAL NOT NULL DEFAULT 0,   -- floor-to-floor (m)
    sort_order  INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------
-- ZONES  (Wizard Step 3: rooms / occupancy per floor)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS zones;
CREATE TABLE zones (
    id            INTEGER PRIMARY KEY,
    floor_id      INTEGER REFERENCES floors(id) ON DELETE CASCADE,
    zone_type     TEXT NOT NULL,      -- 'Bedroom','Lobby','Parking'
    count         INTEGER NOT NULL DEFAULT 1,
    average_area  REAL NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------
-- OPENINGS  (Wizard Step 4: door & window schedules -> deduction engine)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS openings;
CREATE TABLE openings (
    id            INTEGER PRIMARY KEY,
    opening_type  TEXT NOT NULL CHECK (opening_type IN ('DOOR','WINDOW')),
    mark          TEXT NOT NULL,      -- 'D1','W2'
    width         REAL NOT NULL DEFAULT 0,
    height        REAL NOT NULL DEFAULT 0,
    count         INTEGER NOT NULL DEFAULT 1,
    floor_id      INTEGER REFERENCES floors(id) ON DELETE SET NULL,
    -- where the area is deducted from (wall masonry/plaster assemblies)
    deduct_enabled INTEGER NOT NULL DEFAULT 1
);

-- ---------------------------------------------------------------------
-- WBS_NODES  (self-referencing project tree)
--   Project -> Phase -> Building -> Floor -> Room -> Stage
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS wbs_nodes;
CREATE TABLE wbs_nodes (
    id          INTEGER PRIMARY KEY,
    parent_id   INTEGER REFERENCES wbs_nodes(id) ON DELETE CASCADE,
    node_type   TEXT NOT NULL
        CHECK (node_type IN
              ('PROJECT','PHASE','BUILDING','FLOOR','ROOM','STAGE')),
    name        TEXT NOT NULL,
    -- optional links back to dimensional sources
    floor_id    INTEGER REFERENCES floors(id) ON DELETE SET NULL,
    zone_id     INTEGER REFERENCES zones(id)  ON DELETE SET NULL,
    category_id INTEGER,            -- mirrors master.categories.id (loose link)
    tier_override TEXT
        CHECK (tier_override IN ('LOW','MID','PREMIUM','LUXURY')),
    sort_order  INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_wbs_parent ON wbs_nodes(parent_id);

-- ---------------------------------------------------------------------
-- ESTIMATE_LINES  (one BOQ item under a WBS stage)
--   Rates are FROZEN here (copied from master at insert time).
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS estimate_lines;
CREATE TABLE estimate_lines (
    id                  INTEGER PRIMARY KEY,
    wbs_node_id         INTEGER NOT NULL REFERENCES wbs_nodes(id) ON DELETE CASCADE,
    assembly_code       TEXT,        -- snapshot ref to frozen_assemblies.code
    description         TEXT NOT NULL,
    unit                TEXT NOT NULL,
    frozen_rate         REAL NOT NULL DEFAULT 0,  -- internal cost rate / unit
    tier_override       TEXT
        CHECK (tier_override IN ('LOW','MID','PREMIUM','LUXURY')),
    markup_pct          REAL NOT NULL DEFAULT 0,  -- -> client_rate (P&L engine)
    -- computed_qty is the SUM of estimate_measurements (incl. deductions)
    computed_qty        REAL NOT NULL DEFAULT 0,
    sort_order          INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_lines_node ON estimate_lines(wbs_node_id);

-- ---------------------------------------------------------------------
-- ESTIMATE_MEASUREMENTS  (PWD "Detailed Measurement Sheet": N x L x B x D)
--   is_deduction rows are auto-generated by the openings engine.
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS estimate_measurements;
CREATE TABLE estimate_measurements (
    id            INTEGER PRIMARY KEY,
    line_id       INTEGER NOT NULL REFERENCES estimate_lines(id) ON DELETE CASCADE,
    description   TEXT,
    nos           REAL NOT NULL DEFAULT 1,    -- N
    length        REAL,                       -- L
    breadth       REAL,                       -- B / W
    depth         REAL,                       -- D / H
    quantity      REAL NOT NULL DEFAULT 0,    -- N*L*B*D (or manual)
    is_deduction  INTEGER NOT NULL DEFAULT 0, -- 1 = subtract (openings)
    source_opening_id INTEGER REFERENCES openings(id) ON DELETE SET NULL,
    sort_order    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_meas_line ON estimate_measurements(line_id);

-- ---------------------------------------------------------------------
-- FROZEN SNAPSHOTS  (make the .est self-contained / audit-proof)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS frozen_resources;
CREATE TABLE frozen_resources (
    code                        TEXT PRIMARY KEY,
    name                        TEXT NOT NULL,
    resource_type              TEXT NOT NULL,
    unit                        TEXT NOT NULL,
    base_rate                   REAL NOT NULL,
    trade                       TEXT,
    wastage_pct                 REAL NOT NULL DEFAULT 0,
    procurement_lead_time_days  INTEGER DEFAULT 0,
    daily_productivity_constant REAL,
    frozen_at                   TEXT DEFAULT (datetime('now'))
);

DROP TABLE IF EXISTS frozen_assemblies;
CREATE TABLE frozen_assemblies (
    code                      TEXT PRIMARY KEY,
    name                      TEXT NOT NULL,
    unit                      TEXT NOT NULL,
    internal_description      TEXT,
    client_facing_description TEXT,
    overhead_pct              REAL NOT NULL DEFAULT 0,
    frozen_at                 TEXT DEFAULT (datetime('now'))
);

-- recipe lines as frozen at the moment of use
DROP TABLE IF EXISTS frozen_assembly_items;
CREATE TABLE frozen_assembly_items (
    id            INTEGER PRIMARY KEY,
    assembly_code TEXT NOT NULL REFERENCES frozen_assemblies(code) ON DELETE CASCADE,
    resource_code TEXT NOT NULL REFERENCES frozen_resources(code),
    coefficient   REAL NOT NULL
);

-- project-specific overrides of clauses (editable copies of master text)
DROP TABLE IF EXISTS project_clauses;
CREATE TABLE project_clauses (
    id           INTEGER PRIMARY KEY,
    clause_type  TEXT NOT NULL,
    title        TEXT,
    body         TEXT NOT NULL,
    included     INTEGER NOT NULL DEFAULT 1,
    sort_order   INTEGER NOT NULL DEFAULT 0
);
