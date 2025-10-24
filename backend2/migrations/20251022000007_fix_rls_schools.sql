-- Fix RLS policies for schools table
ALTER TABLE schools ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow authenticated access" ON schools;
DROP POLICY IF EXISTS "Allow authenticated insert" ON schools;
DROP POLICY IF EXISTS "Allow authenticated update" ON schools;
DROP POLICY IF EXISTS "Allow authenticated delete" ON schools;

-- Read policy
CREATE POLICY "Allow authenticated access"
  ON schools
  FOR SELECT
  USING (auth.role() = 'authenticated');

-- Insert policy
CREATE POLICY "Allow authenticated insert"
  ON schools
  FOR INSERT
  WITH CHECK (auth.role() = 'authenticated');

-- Update policy  
CREATE POLICY "Allow authenticated update"
  ON schools
  FOR UPDATE
  USING (auth.role() = 'authenticated');

-- Delete policy
CREATE POLICY "Allow authenticated delete"
  ON schools
  FOR DELETE
  USING (auth.role() = 'authenticated');