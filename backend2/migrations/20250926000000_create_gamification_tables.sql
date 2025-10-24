-- Migration to create gamification_leaderboards and gamification_charts tables

CREATE TABLE IF NOT EXISTS gamification_leaderboards (
    id TEXT PRIMARY KEY,
    school_id TEXT NOT NULL,
    leaderboard TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS gamification_charts (
    id TEXT PRIMARY KEY,
    class_id TEXT NOT NULL,
    chart_data TEXT,
    period TEXT DEFAULT 'month',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);
