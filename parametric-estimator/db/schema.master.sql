-- =====================================================================
-- schema.master.sql
-- GLOBAL master.db  --  standard rates, assemblies (recipes), tier rules
-- Engine: SQLite 3.  Open with: PRAGMA foreign_keys = ON;
-- =====================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- ---------------------------------------------------------------------
-- 1. CATEGORIES  (self-referencing 18-point trade hierarchy)
--    level 0 = Master Category, level 1 = Sub-category, deeper allowed.
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS categories;
CREATE TABLE categories (
    id          INTEGER PRIMARY KEY,
    parent_id   INTEGER REFERENCES categories(id) ON DELETE CASCADE,
    code        TEXT    NOT NULL UNIQUE,          -- '04', '04.02'
    name        TEXT    NOT NULL,
    level       INTEGER NOT NULL DEFAULT 0,
    sort_order  INTEGER NOT NULL DEFAULT 0,
    is_active   INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_categories_parent ON categories(parent_id);

-- ---------------------------------------------------------------------
-- 2. RESOURCES  (Materials / Labor / Equipment)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS resources;
CREATE TABLE resources (
    id                          INTEGER PRIMARY KEY,
    code                        TEXT    NOT NULL UNIQUE,
    name                        TEXT    NOT NULL,
    resource_type              TEXT    NOT NULL
        CHECK (resource_type IN ('MATERIAL','LABOR','EQUIPMENT')),
    unit                        TEXT    NOT NULL,           -- bag, cum, kg, nos, day, hr
    base_rate                   REAL    NOT NULL DEFAULT 0, -- per unit
    currency                    TEXT    NOT NULL DEFAULT 'INR',
    trade                       TEXT,                       -- 'Mason','Electrician'...
    wastage_pct                 REAL    NOT NULL DEFAULT 0, -- material spoilage %
    procurement_lead_time_days  INTEGER NOT NULL DEFAULT 0, -- MATERIAL/EQUIPMENT
    daily_productivity_constant REAL,                       -- LABOR/EQUIPMENT output/day
    rate_effective_date         TEXT    DEFAULT (date('now')),
    notes                       TEXT
);
CREATE INDEX idx_resources_type ON resources(resource_type);

-- ---------------------------------------------------------------------
-- 3. ASSEMBLIES  (the "recipe" header; one per BOQ task)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS assemblies;
CREATE TABLE assemblies (
    id                       INTEGER PRIMARY KEY,
    code                     TEXT    NOT NULL UNIQUE,
    name                     TEXT    NOT NULL,
    category_id              INTEGER REFERENCES categories(id),
    unit                     TEXT    NOT NULL,   -- output unit: cum, sqm, rmt, nos
    internal_description     TEXT,               -- estimator-only spec
    client_facing_description TEXT,              -- shown in Quotation / SOW inclusions
    default_tier             TEXT
        CHECK (default_tier IN ('LOW','MID','PREMIUM','LUXURY')),
    overhead_pct             REAL NOT NULL DEFAULT 0,
    is_active                INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_assemblies_category ON assemblies(category_id);

-- ---------------------------------------------------------------------
-- 4. ASSEMBLY_ITEMS  (recipe lines: assembly -> resource @ coefficient)
--    coefficient = qty of resource per 1 output unit of the assembly.
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS assembly_items;
CREATE TABLE assembly_items (
    id           INTEGER PRIMARY KEY,
    assembly_id  INTEGER NOT NULL REFERENCES assemblies(id) ON DELETE CASCADE,
    resource_id  INTEGER NOT NULL REFERENCES resources(id),
    coefficient  REAL    NOT NULL,        -- e.g. 8.0 bags cement per cum
    notes        TEXT,
    UNIQUE (assembly_id, resource_id)
);
CREATE INDEX idx_assembly_items_assembly ON assembly_items(assembly_id);

-- ---------------------------------------------------------------------
-- 5. TIER_MATRIX  (which assembly satisfies a category at each tier)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS tier_matrix;
CREATE TABLE tier_matrix (
    id           INTEGER PRIMARY KEY,
    category_id  INTEGER NOT NULL REFERENCES categories(id),
    tier         TEXT    NOT NULL
        CHECK (tier IN ('LOW','MID','PREMIUM','LUXURY')),
    assembly_id  INTEGER NOT NULL REFERENCES assemblies(id),
    is_default   INTEGER NOT NULL DEFAULT 0,  -- auto-picked by wizard
    UNIQUE (category_id, tier, assembly_id)
);
CREATE INDEX idx_tier_lookup ON tier_matrix(category_id, tier);

-- ---------------------------------------------------------------------
-- 6. STANDARD_CLAUSES  (T&Cs, inclusions, exclusions, assumptions)
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS standard_clauses;
CREATE TABLE standard_clauses (
    id                        INTEGER PRIMARY KEY,
    clause_type              TEXT NOT NULL
        CHECK (clause_type IN ('INCLUSION','EXCLUSION','TERM','ASSUMPTION')),
    category_id              INTEGER REFERENCES categories(id), -- NULL = global
    title                    TEXT,
    body                     TEXT NOT NULL,
    applies_to_construction  TEXT,   -- CSV of types or NULL = all
    sort_order               INTEGER NOT NULL DEFAULT 0
);

-- ---------------------------------------------------------------------
-- master_info: schema version / rate revision stamp for sync control
-- ---------------------------------------------------------------------
DROP TABLE IF EXISTS master_info;
CREATE TABLE master_info (
    key   TEXT PRIMARY KEY,
    value TEXT
);
INSERT INTO master_info(key,value) VALUES
    ('schema_version','1.0.0'),
    ('rate_revision', '2026-Q2');
