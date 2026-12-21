-- Read-only preflight for the individual mission review RPCs used by admin.html.
-- Safe to run in Staging or Production SQL Editor; this script does not mutate data.

select
  n.nspname as schema_name,
  p.proname as function_name,
  pg_get_function_identity_arguments(p.oid) as arguments,
  p.prosecdef as security_definer,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  pg_get_functiondef(p.oid) as function_definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('approve_submission', 'reject_submission')
order by p.proname, arguments;

-- Expected: both functions exist, are SECURITY DEFINER, and explicitly call
-- public.is_admin() before changing submission status or points.
-- If either function is missing or does not enforce admin authorization, stop.
