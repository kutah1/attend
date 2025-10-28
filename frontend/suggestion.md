  ---

  Step 1: Create the SQL Function in Supabase.

  Go to your Supabase Project Dashboard, then:
   * "Database" -> "SQL Editor"
   * Click "+ New Query"
   * Copy and paste the following SQL code and click "Run":

   1 CREATE OR REPLACE FUNCTION public.get_user_school_id()
   2 RETURNS uuid AS $$
   3   SELECT school_id
   4   FROM public.teachers_cloud
   5   WHERE user_id = auth.uid()
   6   AND role = 'headteacher'
   7 $$ LANGUAGE sql STABLE SECURITY DEFINER;
   * Explanation: This function is SECURITY DEFINER, meaning it runs with the privileges of the user who
     defined it (e.g., your database owner), not the user who invokes it. This allows it to query
     public.teachers_cloud to find the Headteacher's school_id without running into RLS recursion. It's
     STABLE because it doesn't modify data.

  ---

  Step 2: Modify the RLS Policy for `public.teachers_cloud`.

  Go to your Supabase Project Dashboard, then:
   * "Authentication" -> "Policies"
   * Select the `public.teachers_cloud` table.
   * Delete any existing policies on public.teachers_cloud.
   * Click "New Policy" and choose "Create a new policy from scratch".
   * Copy and paste the following SQL code into the SQL editor for the USING expression:

   1 (auth.uid() = user_id) -- A user can always see their own profile
   2 OR
   3 (
   4   public.get_user_school_id() IS NOT NULL AND -- If the current user is a Headteacher
   5   public.get_user_school_id() = public.teachers_cloud.school_id -- And the teacher profile is in 
     their school
   6 )
   * Explanation: This policy now correctly and non-recursively checks if:
       1. The authenticated user is the owner of the row (auth.uid() = user_id).
       2. OR, if the authenticated user is a Headteacher (checked by get_user_school_id() IS NOT NULL),
          and the school_id of the row matches the Headteacher's school_id (retrieved by
          get_user_school_id()).