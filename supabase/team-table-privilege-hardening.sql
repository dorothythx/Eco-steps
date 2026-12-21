-- Least-privilege grants for team tables.
-- Apply to STAGING first. This does not alter rows or RLS policies.
-- RLS remains responsible for row-level access; this removes unnecessary
-- table privileges that bypass or are unrelated to ordinary PostgREST access.

begin;

-- The anon role has no legitimate direct access to these authenticated team tables.
revoke all privileges on table
  public.team_activities,
  public.team_submissions,
  public.team_submission_members
from anon;

-- Authenticated users retain their existing CRUD grants because the app's
-- exact write paths must continue to be governed by the RLS policies.
-- Remove only privileges not needed by the application.
revoke references, trigger, truncate on table
  public.team_activities,
  public.team_submissions,
  public.team_submission_members
from authenticated;

commit;

-- Read-only verification:
select
  table_name,
  grantee,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in (
    'team_activities',
    'team_submissions',
    'team_submission_members'
  )
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
