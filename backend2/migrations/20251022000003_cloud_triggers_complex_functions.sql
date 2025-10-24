-- 20251022000003_cloud_triggers_complex_functions.sql

-- 3. TRIGGERS AND COMPLEX FUNCTIONS

-- Apply updated_at triggers
DROP TRIGGER IF EXISTS trg_schools_updated_at;
CREATE TRIGGER trg_schools_updated_at BEFORE UPDATE ON schools FOR EACH ROW BEGIN UPDATE schools SET updated_at = DATETIME('now') WHERE id = NEW.id; END;;
-- Apply to other tables...
DROP TRIGGER IF EXISTS trg_classes_updated_at;
CREATE TRIGGER trg_classes_updated_at BEFORE UPDATE ON classes FOR EACH ROW BEGIN UPDATE classes SET updated_at = DATETIME('now') WHERE id = NEW.id; END;;
DROP TRIGGER IF EXISTS trg_teachers_updated_at;
CREATE TRIGGER trg_teachers_updated_at BEFORE UPDATE ON teachers_cloud FOR EACH ROW BEGIN UPDATE teachers_cloud SET updated_at = DATETIME('now') WHERE id = NEW.id; END;;
DROP TRIGGER IF EXISTS trg_students_updated_at;
CREATE TRIGGER trg_students_updated_at BEFORE UPDATE ON students_cloud FOR EACH ROW BEGIN UPDATE students_cloud SET updated_at = DATETIME('now') WHERE id = NEW.id; END;;
DROP TRIGGER IF EXISTS trg_usage_updated_at;
CREATE TRIGGER trg_usage_updated_at BEFORE UPDATE ON usage_counters FOR EACH ROW BEGIN UPDATE usage_counters SET updated_at = DATETIME('now') WHERE id = NEW.id; END;;
DROP TRIGGER IF EXISTS trg_attendance_queue_updated_at;
CREATE TRIGGER trg_attendance_queue_updated_at BEFORE UPDATE ON attendance_queue FOR EACH ROW BEGIN UPDATE attendance_queue SET updated_at = DATETIME('now') WHERE id = NEW.id; END;;

-- Apply server_updated_at trigger for sync
DROP TRIGGER IF EXISTS trg_attendance_updated_at;
CREATE TRIGGER trg_attendance_updated_at BEFORE UPDATE ON attendance FOR EACH ROW BEGIN UPDATE attendance SET server_updated_at = DATETIME('now') WHERE id = NEW.id; END;;

-- Atomic upsert function for usage counters

