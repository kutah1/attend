# Update Supabase Schema: Gamification

This document outlines the proposed schema changes to the Supabase database to support the new gamification features. These changes are designed to be non-breaking and will not affect the existing cloud schema.

## New Tables

### `gamification_leaderboards`

This table will store the teacher leaderboards.

```sql
CREATE TABLE IF NOT EXISTS public.gamification_leaderboards (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  school_id uuid NOT NULL,
  leaderboard jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT gamification_leaderboards_pkey PRIMARY KEY (id),
  CONSTRAINT gamification_leaderboards_school_id_fkey FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
);
```

### `gamification_charts`

This table will store the class charts.

```sql
CREATE TABLE IF NOT EXISTS public.gamification_charts (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  class_id uuid NOT NULL,
  chart_data jsonb NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT gamification_charts_pkey PRIMARY KEY (id),
  CONSTRAINT gamification_charts_class_id_fkey FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE
);
```
