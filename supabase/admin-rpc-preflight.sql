-- Read-only preflight for every privileged RPC and direct Admin table operation.
-- Safe to run in STAGING or Production SQL Editor; this script does not mutate data.
--
-- Review every returned function definition. Each Admin RPC must:
--   1) exist with the expected signature,
--   2) be SECURITY DEFINER (where it must bypass student RLS),
--   3) grant EXECUTE only to authenticated (not anon/public), and
--   4) check public.is_admin() before any privileged read/write or Storage cleanup.
-- Stop if any function is missing or its body does not enforce server-side admin authorization.

select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  pg_get_functiondef(p.oid) as function_definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'approve_submission',
    'reject_submission',
    'admin_clear_submission_evidence',
    'admin_clear_evidence_paths',
    'admin_submit_mission_for_student',
    'review_team_submission'
  )
order by p.proname, arguments;

-- Direct table access used by the Admin team-activity screens.
-- Expected: authenticated users must not be able to read or mutate these tables
-- unless an RLS policy explicitly checks public.is_admin().
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('team_activities', 'team_submissions', 'team_submission_members')
order by tablename, policyname;

select
  table_name,
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('team_activities', 'team_submissions', 'team_submission_members')
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;

-- Storage policies for the mission-evidence bucket. Admin UI lists/removes evidence;
-- student uploads must remain scoped to the authenticated user's own folder.
select
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'storage'
  and tablename = 'objects'
order by policyname;

-- Expected: all six RPCs exist and enforce public.is_admin() before privileged
-- operations. team_activities/team_submissions policies must be admin-restricted
-- for Admin operations, while student-facing policies remain narrowly scoped.
-- Storage policies must not allow anon access or cross-user writes/deletes.
