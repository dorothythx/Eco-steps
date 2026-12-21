-- ECO-STEPS: Admin authorization and least-privilege access hardening
-- Additive migration. Run on STAGING first, inspect results, and test all app flows.
-- This script does NOT create/promote an admin account and does NOT delete or rewrite app data.

begin;

-- A SECURITY DEFINER helper avoids recursive RLS evaluation when admin policies
-- need to inspect profiles.role. The function owner should be the trusted
-- migration owner (normally postgres), not an application role.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_admin() from anon;
grant execute on function public.is_admin() to authenticated;

-- Admins may read the directory and submission queue. Students retain the
-- existing own-row policies; this migration does not grant students broader reads.
alter table public.profiles enable row level security;
alter table public.submissions enable row level security;

drop policy if exists profiles_select_admin on public.profiles;
create policy profiles_select_admin
on public.profiles
for select
to authenticated
using (public.is_admin());

drop policy if exists submissions_select_admin on public.submissions;
create policy submissions_select_admin
on public.submissions
for select
to authenticated
using (public.is_admin());

-- Remove table-level privileges and any pre-existing column-level privileges.
-- PostgreSQL does not support REVOKE ALL with a column list, so revoke each
-- column privilege explicitly for every existing column (schema-safe).
revoke all privileges on table public.profiles from anon, authenticated;
revoke all privileges on table public.submissions from anon, authenticated;

do $$
declare
  target_table text;
  target_column text;
begin
  foreach target_table in array array['profiles', 'submissions']
  loop
    for target_column in
      select column_name
      from information_schema.columns
      where table_schema = 'public'
        and table_name = target_table
    loop
      execute format(
        'revoke select (%1$I), insert (%1$I), update (%1$I), references (%1$I) on table public.%2$I from anon, authenticated',
        target_column,
        target_table
      );
    end loop;
  end loop;
end;
$$;

grant select on table public.profiles to authenticated;
grant insert (id, full_name, class_name, student_code)
  on table public.profiles to authenticated;
grant update (avatar) on table public.profiles to authenticated;

grant select on table public.submissions to authenticated;
grant insert (user_id, mission_id, before_image, after_image, description, status)
  on table public.submissions to authenticated;

-- eco_missions is not used by the current app (which reads public.missions).
-- Remove legacy broad writes and keep authenticated read access only.
revoke all privileges on table public.eco_missions from anon, authenticated;
grant select on table public.eco_missions to authenticated;

-- Refresh PostgREST's schema cache after the function and grants change.
notify pgrst, 'reload schema';

commit;
