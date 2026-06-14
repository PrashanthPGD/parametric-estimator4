-- =====================================================================
-- seed.categories.sql   (run against master.db after schema.master.sql)
-- Section 4 hierarchy.  Master categories use id 1..18; sub-categories
-- reference parent_id explicitly so the file is deterministic & re-runnable.
-- =====================================================================

PRAGMA foreign_keys = ON;
DELETE FROM categories;

-- ---- MASTER CATEGORIES (level 0) -----------------------------------
INSERT INTO categories (id, parent_id, code, name, level, sort_order) VALUES
 (1 , NULL,'01','Pre-Construction, Demolition & Safety',0, 1),
 (2 , NULL,'02','Earthworks & Deep Excavation',         0, 2),
 (3 , NULL,'03','Deep Foundations & Substructure',       0, 3),
 (4 , NULL,'04','Superstructure & Concrete Works',       0, 4),
 (5 , NULL,'05','Structural Steel & Space Frames',       0, 5),
 (6 , NULL,'06','Masonry & Blockwork',                   0, 6),
 (7 , NULL,'07','Advanced Roofing & Waterproofing',      0, 7),
 (8 , NULL,'08','Facades & Exterior Envelope',           0, 8),
 (9 , NULL,'09','Interior Architecture & Carpentry',     0, 9),
 (10, NULL,'10','Fenestration (Doors & Windows)',        0,10),
 (11, NULL,'11','Finishes (Internal & External)',        0,11),
 (12, NULL,'12','Vertical Transportation',               0,12),
 (13, NULL,'13','Plumbing & Fire Suppression',           0,13),
 (14, NULL,'14','Electrical, HVAC & BMS',                0,14),
 (15, NULL,'15','Civil Infrastructure & Public Works',   0,15),
 (16, NULL,'16','Landscaping, Hardscaping & Garden',     0,16),
 (17, NULL,'17','Irrigation Systems',                    0,17),
 (18, NULL,'18','Special Equipment & Furnishings',       0,18);

-- ---- SUB-CATEGORIES (level 1) --------------------------------------
INSERT INTO categories (parent_id, code, name, level, sort_order) VALUES
-- 01 Pre-Construction, Demolition & Safety
 (1,'01.01','Site Mobilization',1,1),
 (1,'01.02','Hoarding / Fencing',1,2),
 (1,'01.03','Temporary Utilities',1,3),
 (1,'01.04','Scaffolding',1,4),
 (1,'01.05','Demolition',1,5),
 (1,'01.06','Hazardous Material Abatement (Asbestos/Lead)',1,6),
 (1,'01.07','Salvage & Asset Recovery',1,7),
 (1,'01.08','Traffic Management',1,8),
 (1,'01.09','Tower Cranes',1,9),
-- 02 Earthworks & Deep Excavation
 (2,'02.01','Clearing & Grubbing',1,1),
 (2,'02.02','Mass Excavation',1,2),
 (2,'02.03','Trenching',1,3),
 (2,'02.04','Backfilling',1,4),
 (2,'02.05','Dewatering',1,5),
 (2,'02.06','Shoring & Strutting',1,6),
 (2,'02.07','Soil Stabilization',1,7),
 (2,'02.08','Termite Treatment',1,8),
-- 03 Deep Foundations & Substructure
 (3,'03.01','Bored / Driven Piles',1,1),
 (3,'03.02','Diaphragm Walls',1,2),
 (3,'03.03','Caissons',1,3),
 (3,'03.04','Raft Foundations',1,4),
 (3,'03.05','Plinth Beams',1,5),
 (3,'03.06','Retaining Walls',1,6),
 (3,'03.07','Damp Proof Course (DPC)',1,7),
 (3,'03.08','Basement Waterproofing',1,8),
-- 04 Superstructure & Concrete Works
 (4,'04.01','Plain Cement Concrete (PCC)',1,1),
 (4,'04.02','RCC Columns',1,2),
 (4,'04.03','RCC Slabs',1,3),
 (4,'04.04','RCC Beams',1,4),
 (4,'04.05','Pre-cast Concrete Elements',1,5),
 (4,'04.06','Slip-form Core Walls',1,6),
 (4,'04.07','Formwork / Shuttering',1,7),
 (4,'04.08','Curing',1,8),
-- 05 Structural Steel & Space Frames
 (5,'05.01','TMT Rebar (Cutting/Bending/Fixing)',1,1),
 (5,'05.02','Heavy Structural Steel (I-Beams, Channels, Trusses)',1,2),
 (5,'05.03','Metal Decking',1,3),
 (5,'05.04','Welding',1,4),
 (5,'05.05','Space Frames',1,5),
 (5,'05.06','Intumescent (Fireproof) Painting',1,6),
-- 06 Masonry & Blockwork
 (6,'06.01','Red Brickwork',1,1),
 (6,'06.02','Fly Ash / AAC Blockwork',1,2),
 (6,'06.03','Stone Masonry',1,3),
 (6,'06.04','Glass Block Walls',1,4),
-- 07 Advanced Roofing & Waterproofing
 (7,'07.01','Flat RCC Slab Roofing',1,1),
 (7,'07.02','Sloped Terracotta Tiling',1,2),
 (7,'07.03','Metal Standing Seam Roofs',1,3),
 (7,'07.04','Tensile Fabric Structures',1,4),
 (7,'07.05','Green / Vegetated Roofs',1,5),
 (7,'07.06','Polycarbonate Canopies',1,6),
 (7,'07.07','Terrace / Sunken Slab Waterproofing',1,7),
 (7,'07.08','Rainwater Gutters',1,8),
-- 08 Facades & Exterior Envelope
 (8,'08.01','Unitized / Stick Curtain Walls',1,1),
 (8,'08.02','Spider Glazing',1,2),
 (8,'08.03','ACP (Aluminum Composite Panel) Cladding',1,3),
 (8,'08.04','GFRC (Glass Fiber Reinforced Concrete)',1,4),
 (8,'08.05','Terracotta Louvers',1,5),
 (8,'08.06','Building Maintenance Units (BMUs/Gondolas)',1,6),
-- 09 Interior Architecture & Carpentry
 (9,'09.01','Door / Window Frames',1,1),
 (9,'09.02','Built-in Wardrobes',1,2),
 (9,'09.03','Custom Millwork',1,3),
 (9,'09.04','Raised Access Flooring',1,4),
 (9,'09.05','Acoustic Wall Paneling',1,5),
 (9,'09.06','Soundproofing / Vibration Control',1,6),
 (9,'09.07','Toilet Cubicle Partitions',1,7),
-- 10 Fenestration
 (10,'10.01','High-Performance UPVC / Aluminum Glazing',1,1),
 (10,'10.02','Flush Doors',1,2),
 (10,'10.03','Teakwood Doors',1,3),
 (10,'10.04','Fire-Rated Doors',1,4),
 (10,'10.05','Automatic Sliding Doors',1,5),
 (10,'10.06','Revolving Doors',1,6),
 (10,'10.07','Hardware & Ironmongery',1,7),
-- 11 Finishes
 (11,'11.01','Plastering',1,1),
 (11,'11.02','Painting (Primer, Putty, Emulsion, Weather-coat, Stucco)',1,2),
 (11,'11.03','Tiling (Ceramic, Vitrified, Mosaic)',1,3),
 (11,'11.04','Marble / Granite Cladding',1,4),
 (11,'11.05','Epoxy Flooring',1,5),
 (11,'11.06','False Ceilings (Gypsum, Mineral Fiber, Metal Grid)',1,6),
-- 12 Vertical Transportation
 (12,'12.01','Passenger Elevators',1,1),
 (12,'12.02','Freight Elevators',1,2),
 (12,'12.03','Escalators',1,3),
 (12,'12.04','Moving Walkways',1,4),
 (12,'12.05','Dumbwaiters',1,5),
-- 13 Plumbing & Fire Suppression
 (13,'13.01','Water Supply (CPVC/UPVC)',1,1),
 (13,'13.02','Drainage (PVC/SWR/Cast Iron)',1,2),
 (13,'13.03','Sanitary Fixtures',1,3),
 (13,'13.04','Water Treatment Plants (WTP)',1,4),
 (13,'13.05','Sewage Treatment Plants (STP)',1,5),
 (13,'13.06','Fire Sprinklers',1,6),
 (13,'13.07','Hydrant Networks',1,7),
 (13,'13.08','Gas Suppression (FM200)',1,8),
-- 14 Electrical, HVAC & BMS
 (14,'14.01','Cabling / Conduit',1,1),
 (14,'14.02','Distribution Boards',1,2),
 (14,'14.03','Lighting Fixtures',1,3),
 (14,'14.04','Centralized Chillers',1,4),
 (14,'14.05','AHUs',1,5),
 (14,'14.06','Ducting',1,6),
 (14,'14.07','VRV / VRF Systems',1,7),
 (14,'14.08','Building Management Systems (BMS)',1,8),
 (14,'14.09','CCTV / Access Control',1,9),
 (14,'14.10','Solar PV Panels',1,10),
 (14,'14.11','Diesel Generators',1,11),
-- 15 Civil Infrastructure & Public Works
 (15,'15.01','Asphalt Macadam Paving',1,1),
 (15,'15.02','Concrete Paving',1,2),
 (15,'15.03','Curbstones',1,3),
 (15,'15.04','Road Marking & Signage',1,4),
 (15,'15.05','Box Culverts',1,5),
 (15,'15.06','Street Lighting',1,6),
 (15,'15.07','Underground Telecom / Gas Trenches',1,7),
 (15,'15.08','Bridges / Flyover Components',1,8),
-- 16 Landscaping, Hardscaping & Garden
 (16,'16.01','Topsoil Preparation',1,1),
 (16,'16.02','Turf / Lawn Installation',1,2),
 (16,'16.03','Tree & Shrub Planting',1,3),
 (16,'16.04','Retaining / Feature Walls',1,4),
 (16,'16.05','Paver Blocks',1,5),
 (16,'16.06','Water Features / Fountains',1,6),
 (16,'16.07','Outdoor Furniture',1,7),
-- 17 Irrigation Systems
 (17,'17.01','Pop-up Sprinkler Networks',1,1),
 (17,'17.02','Drip Irrigation Lines',1,2),
 (17,'17.03','Automated Controllers',1,3),
 (17,'17.04','Solenoid Valves',1,4),
 (17,'17.05','Booster Pumps',1,5),
-- 18 Special Equipment & Furnishings
 (18,'18.01','Medical Gas Pipeline Systems (MGPS)',1,1),
 (18,'18.02','Auditorium / Stadium Seating',1,2),
 (18,'18.03','Commercial Kitchen / Laundry Equipment',1,3),
 (18,'18.04','Architectural Signage',1,4),
 (18,'18.05','Wayfinding',1,5);

-- =====================================================================
-- ILLUSTRATIVE SAMPLE DATA  (shows how resources->assemblies->tier wire
-- together).  Replace/extend with your real rate library.
-- =====================================================================

-- Resources -----------------------------------------------------------
INSERT INTO resources
  (code,name,resource_type,unit,base_rate,trade,wastage_pct,
   procurement_lead_time_days,daily_productivity_constant) VALUES
 ('MAT-CEM','OPC 53 Grade Cement','MATERIAL','bag', 400, NULL, 2, 3, NULL),
 ('MAT-SND','River Sand',         'MATERIAL','cum', 1800,NULL, 5, 2, NULL),
 ('MAT-AGG','20mm Coarse Aggregate','MATERIAL','cum',1600,NULL,3, 2, NULL),
 ('MAT-STL','TMT Steel Fe500',    'MATERIAL','kg',  68,  NULL, 1, 7, NULL),
 ('MAT-BRK','Red Clay Brick',     'MATERIAL','nos', 9,   NULL, 5, 4, NULL),
 ('MAT-AAC','AAC Block 600x200x200','MATERIAL','nos',55, NULL, 3, 5, NULL),
 ('LAB-MAS','Mason (Skilled)',    'LABOR',   'day', 950,'Mason',0,0, 1.25),
 ('LAB-HLP','Helper (Unskilled)', 'LABOR',   'day', 650,'Helper',0,0,2.50),
 ('LAB-BAR','Bar Bender',         'LABOR',   'day', 900,'Steel',0, 0, 120),
 ('EQP-MIX','Concrete Mixer',     'EQUIPMENT','day',1200,NULL,0,  1, 8.0);

-- Assemblies (recipe headers) ----------------------------------------
INSERT INTO assemblies
  (code,name,category_id,unit,internal_description,client_facing_description,
   default_tier,overhead_pct) VALUES
 ('ASM-RCC-M25',
  'RCC M25 in columns incl. shuttering & curing',
  (SELECT id FROM categories WHERE code='04.02'),
  'cum',
  'M25 design mix 1:1:2, 8 bags/cum, incl. vibration & 14-day curing.',
  'Reinforced concrete columns in M25 grade as per structural drawings.',
  'MID', 10),
 ('ASM-BRK-230',
  '230mm thick red brick masonry in CM 1:6',
  (SELECT id FROM categories WHERE code='06.01'),
  'cum',
  'Class-A bricks, 1:6 cement mortar, raking & curing included.',
  'Solid brick masonry walls (230mm) including mortar and finishing prep.',
  'MID', 8),
 ('ASM-AAC-200',
  '200mm AAC block masonry in thin-bed mortar',
  (SELECT id FROM categories WHERE code='06.02'),
  'cum',
  'AAC blocks with proprietary adhesive, lighter dead load.',
  'Lightweight AAC block walls (200mm) for faster, thermally efficient builds.',
  'LOW', 8);

-- Assembly items (recipe lines: coefficient per output unit) ----------
INSERT INTO assembly_items (assembly_id, resource_id, coefficient)
SELECT a.id, r.id, x.coeff FROM (
  SELECT 'ASM-RCC-M25' acode,'MAT-CEM' rcode, 8.00 coeff UNION ALL
  SELECT 'ASM-RCC-M25','MAT-SND',0.45 UNION ALL
  SELECT 'ASM-RCC-M25','MAT-AGG',0.85 UNION ALL
  SELECT 'ASM-RCC-M25','LAB-MAS',0.80 UNION ALL
  SELECT 'ASM-RCC-M25','LAB-HLP',1.60 UNION ALL
  SELECT 'ASM-RCC-M25','EQP-MIX',0.15 UNION ALL
  SELECT 'ASM-BRK-230','MAT-BRK',460  UNION ALL
  SELECT 'ASM-BRK-230','MAT-CEM',1.30 UNION ALL
  SELECT 'ASM-BRK-230','MAT-SND',0.30 UNION ALL
  SELECT 'ASM-BRK-230','LAB-MAS',0.90 UNION ALL
  SELECT 'ASM-BRK-230','LAB-HLP',1.20 UNION ALL
  SELECT 'ASM-AAC-200','MAT-AAC',83   UNION ALL
  SELECT 'ASM-AAC-200','MAT-CEM',0.40 UNION ALL
  SELECT 'ASM-AAC-200','LAB-MAS',0.55 UNION ALL
  SELECT 'ASM-AAC-200','LAB-HLP',0.70
) x
JOIN assemblies a ON a.code = x.acode
JOIN resources  r ON r.code = x.rcode;

-- Tier matrix (category -> assembly by budget tier) -------------------
INSERT INTO tier_matrix (category_id, tier, assembly_id, is_default)
SELECT c.id, t.tier, a.id, 1 FROM (
  SELECT '06.01' ccode,'MID'    tier,'ASM-BRK-230' acode UNION ALL
  SELECT '06.02','LOW',  'ASM-AAC-200'   UNION ALL
  SELECT '04.02','MID',  'ASM-RCC-M25'
) t
JOIN categories c ON c.code = t.ccode
JOIN assemblies a ON a.code = t.acode;

-- Standard clauses ----------------------------------------------------
INSERT INTO standard_clauses (clause_type,category_id,title,body,sort_order) VALUES
 ('INCLUSION',NULL,'Scope','All materials, labour, T&P and supervision to complete the works as specified.',1),
 ('EXCLUSION',NULL,'Statutory Approvals','Government approvals, sanction fees and statutory deposits are excluded.',1),
 ('EXCLUSION',NULL,'Soil Investigation','Geotechnical survey and soil testing are excluded unless separately ordered.',2),
 ('EXCLUSION',NULL,'Price Escalation','Quote is firm for 30 days; steel & cement subject to escalation thereafter.',3),
 ('TERM',NULL,'Payment','30% advance, balance against monthly running-account bills certified by the consultant.',1),
 ('ASSUMPTION',NULL,'Water & Power','Owner to provide water and 3-phase power at site free of cost.',1);
