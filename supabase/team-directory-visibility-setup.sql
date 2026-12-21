-- ECO-STEPS: allow signed-in students to view active members of any team.
-- Exposes active directory fields to signed-in students. Pending requests are visible only to the active leader of that team; rejected requests are never returned.
-- Apply to STAGING first, test, then include in the ordered Production migration rollout.

create or replace function public.get_team_members(target_team_id uuid)
returns table(
  user_id uuid,
  full_name text,
  class_name text,
  member_role text,
  status text
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1
    from public.teams t
    where t.id = target_team_id
      and t.status = 'active'
  ) and not public.is_admin() then
    raise exception 'team not found or inactive' using errcode = '42501';
  end if;

  return query
    select tm.user_id, p.full_name, p.class_name, tm.member_role, tm.status
    from public.team_members tm
    join public.profiles p on p.id = tm.user_id
    where tm.team_id = target_team_id
      and (
        tm.status = 'active'
        or (
          tm.status = 'pending'
          and exists (
            select 1
            from public.team_members leader
            where leader.team_id = target_team_id
              and leader.user_id = auth.uid()
              and leader.member_role = 'leader'
              and leader.status = 'active'
          )
        )
      )
    order by
      case when tm.member_role = 'leader' then 0 else 1 end,
      case when tm.status = 'pending' then 1 else 0 end,
      p.full_name;
end;
$$;

revoke all on function public.get_team_members(uuid) from public;
grant execute on function public.get_team_members(uuid) to authenticated;

notify pgrst, 'reload schema';
