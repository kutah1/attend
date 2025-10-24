-- Create a temporary table to hold existing data
CREATE TABLE IF NOT EXISTS gamification_charts_temp AS SELECT * FROM gamification_charts;

-- Drop the existing table
DROP TABLE IF EXISTS gamification_charts;

-- Recreate the table with the new column
CREATE TABLE IF NOT EXISTS gamification_charts (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL,
    chart_data TEXT,
    period TEXT DEFAULT 'month',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);

-- Copy data back from temp table
INSERT INTO gamification_charts (id, class_id, chart_data, created_at, updated_at)
SELECT id, class_id, chart_data, created_at, updated_at
FROM gamification_charts_temp;

-- Drop the temporary table
DROP TABLE IF EXISTS gamification_charts_temp;

-- Create index on period column
CREATE INDEX IF NOT EXISTS idx_gamification_charts_period ON gamification_charts(period);