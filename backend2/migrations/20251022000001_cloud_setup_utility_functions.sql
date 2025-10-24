CREATE TRIGGER IF NOT EXISTS update_updated_at
AFTER UPDATE ON schools
FOR EACH ROW
BEGIN
    UPDATE schools SET updated_at = DATETIME('now') WHERE id = NEW.id;
END;
CREATE TRIGGER IF NOT EXISTS update_server_updated_at
AFTER UPDATE ON attendance
FOR EACH ROW
BEGIN
    UPDATE attendance SET server_updated_at = DATETIME('now') WHERE id = NEW.id;
END;
