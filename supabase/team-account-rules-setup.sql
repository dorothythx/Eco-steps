-- ECO-STEPS Team Missions account rules and safe team deletion
-- Run on STAGING only after team-missions-setup.sql.

create or replace function public.create_team(team_name text, team_description text default '')
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := auth.uid();
  new_team_id uuid;
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(team_name,''))) not between 2 and 40 then
    raise exception 'team name must be 2-40 characters';
  end if;

  -- Serialize create attempts for this account to prevent double-submit/race duplicates.
  perform pg_advisory_xact_lock(hashtextextended(actor_id::text, 0));

  if exists (
    select 1 from public.team_members
    where user_id = actor_id and member_role = 'leader' and status = 'active'
  ) then
    raise exception 'บัญชีนี้เป็นหัวหน้าทีมอยู่แล้ว ไม่สามารถสร้างทีมเพิ่มได้';
  end if;

  insert into public.teams(name, description, created_by)
  values (trim(team_name), coalesce(team_description,''), actor_id)
  returning id into new_team_id;

  return new_team_id;
end;
$$;

create or replace function public.request_team_join(target_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.teams where id = target_team_id and status = 'active'
  ) then
    raise exception 'team not found or inactive';
  end if;

  insert into public.team_members(team_id, user_id, member_role, status)
  values (target_team_id, actor_id, 'member', 'pending')
  on conflict (team_id, user_id) do update
    set status = 'pending', requested_at = now(), decided_at = null, decided_by = null
    where public.team_members.status = 'rejected';

  if not found then
    raise exception 'คุณเป็นสมาชิกหรือส่งคำขอเข้าทีมนี้แล้ว';
  end if;

  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.delete_team(target_team_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare actor_id uuid := auth.uid();
begin
  if actor_id is null then
    raise exception 'authentication required' using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.teams
    where id = target_team_id and created_by = actor_id
  ) or not exists (
    select 1 from public.team_members
    where team_id = target_team_id and user_id = actor_id
      and member_role = 'leader' and status = 'active'
  ) then
    raise exception 'เฉพาะหัวหน้าทีมเท่านั้นที่ลบทีมได้' using errcode = '42501';
  end if;

  if exists (
    select 1 from public.team_submissions where team_id = target_team_id
  ) then
    raise exception 'ทีมนี้มีประวัติส่งภารกิจแล้ว จึงไม่สามารถลบได้';
  end if;

  delete from public.teams where id = target_team_id;
  return jsonb_build_object('success', true);
end;
$$;

revoke all on function public.create_team(text,text) from public;
revoke all on function public.request_team_join(uuid) from public;
revoke all on function public.delete_team(uuid) from public;

grant execute on function public.create_team(text,text) to authenticated;
grant execute on function public.request_team_join(uuid) to authenticated;
grant execute on function public.delete_team(uuid) to authenticated;

notify pgrst, 'reload schema';
