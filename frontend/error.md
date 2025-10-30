-- 2. SCHEMA ALTERATION: Add the secret_key column to schools table
ALTER TABLE public.schools
ADD COLUMN secret_key TEXT NOT NULL DEFAULT 'initial_dummy_key'; -- Set a temporary default for NOT NULL constraint

-- 3. TRIGGER APPLICATION: Apply the encoding function
DROP TRIGGER IF EXISTS trg_schools_encode_secret_key ON public.schools;
CREATE TRIGGER trg_schools_encode_secret_key
BEFORE INSERT OR UPDATE OF secret_key ON public.schools
FOR EACH ROW
EXECUTE FUNCTION public.encode_secret_key();

-- 4. RLS Check Confirmation
-- RLS (Row-Level Security) is inherited from the existing policy (Group 4, schools_read_policy).
-- The key will be securely fetched by any authenticated user on their school's ID, which is necessary for sync.