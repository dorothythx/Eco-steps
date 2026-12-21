-- ECO-STEPS Team Missions foundation
-- Run on STAGING first. This migration does not modify individual missions.

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 40),
  description text not null default '' check (char_length(description) <= 240),
  created_by uuid not null references public.profiles(id) on delete restrict,
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  member_role text not null default 'member' check (member_role in ('leader','member')),
  status text not null default 'pending' check (status in ('pending','active','rejected')),
  requested_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid references public.profiles(id) on delete set null,
  primary key (team_id, user_id)
);

create index if not exists team_members_user_status_idx on public.team_members(user_id, status);
create index if not exists team_members_team_status_idx on public.team_members(team_id, status);

create table if not exists public.team_activities (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) between 3 and 100),
  description text not null default '' check (char_length(description) <= 1200),
  bonus_points integer not null check (bonus_points between 1 and 100),
  min_members integer not null default 2 check (min_members between 2 and 50),
  max_members integer not null default 20 check (max_members between min_members and 100),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  status text not null default 'active' check (status in ('draft','active','closed')),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);

create index if not exists team_activities_status_dates_idx
  on public.team_activities(status, starts_at, ends_at);

create table if not exists public.team_submissions (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete restrict,
  activity_id uuid not null references public.team_activities(id) on delete restrict,
  submitted_by uuid not null references public.profiles(id) on delete restrict,
  description text not null default '' check (char_length(description) <= 1200),
  evidence_image text not null,
  evidence_images text[] not null default '{}',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (team_id, activity_id)
);

create index if not exists team_submissions_status_created_idx
  on public.team_submissions(status, created_at desc);

create table if not exists public.team_submission_members (
  submission_id uuid not null references public.team_submissions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  decision text not null default 'pending' check (decision in ('pending','approved','rejected')),
  points_awarded integer not null default 0 check (points_awarded >= 0),
  decision_note text,
  decided_at timestamptz,
  primary key (submission_id, user_id)
);

create index if not exists team_submission_members_user_idx
  on public.team_submission_members(user_id, decision);

-- A team creator becomes its first active leader automatically.
create or replace function public.team_add_creator_as_leader()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.team_members(team_id, user_id, member_role, status, decided_at)
  values (new.id, new.created_by, 'leader', 'active', now())
  on conflict (team_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists teams_add_creator_as_leader on public.teams;
create trigger teams_add_creator_as_leader
after insert on public.teams
for each row execute function public.team_add_creator_as_leader();

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_activities enable row level security;
alter table public.team_submissions enable row level security;
alter table public.team_submission_members enable row level security;

drop policy if exists "Teams visible to signed-in students" on public.teams;
create policy "Teams visible to signed-in students" on public.teams
for select to authenticated using (status = 'active' or public.is_admin());

create or replace function public.is_active_team_member(target_team_id uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.team_members
    where team_id = target_team_id and user_id = auth.uid() and status = 'active'
  );
$$;

drop policy if exists "Team members visible to teammates" on public.team_members;
create policy "Team members visible to teammates" on public.team_members
for select to authenticated using (
  user_id = auth.uid()
  or public.is_active_team_member(team_id)
  or public.is_admin()
);

drop policy if exists "Active team activities visible to signed-in students" on public.team_activities;
create policy "Active team activities visible to signed-in students" on public.team_activities
for select to authenticated using (
  (status = 'active' and starts_at <= now() and (ends_at is null or ends_at > now()))
  or public.is_admin()
);

drop policy if exists "Team submissions visible to submitter teammates and admins" on public.team_submissions;
create policy "Team submissions visible to submitter teammates and admins" on public.team_submissions
for select to authenticated using (
  submitted_by = auth.uid()
  or public.is_admin()
  or exists (
    select 1 from public.team_members tm
    where tm.team_id = team_submissions.team_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
  )
);

drop policy if exists "Team submission participants visible to participant teammates and admins" on public.team_submission_members;
create policy "Team submission participants visible to participant teammates and admins" on public.team_submission_members
for select to authenticated using (
  user_id = auth.uid()
  or public.is_admin()
  or exists (
    select 1
    from public.team_submissions ts
    join public.team_members tm on tm.team_id = ts.team_id
    where ts.id = team_submission_members.submission_id
      and tm.user_id = auth.uid()
      and tm.status = 'active'
  )
);

-- Return only teammate display fields to an active teammate or an admin.
-- This avoids depending on broad direct SELECT access to the profiles table.
create or replace function public.get_team_members(target_team_id uuid)
returns table(user_id uuid, full_name text, class_name text, member_role text, status text)
language plpgsql stable security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if not public.is_active_team_member(target_team_id) and not public.is_admin() then
    raise exception 'team membership required' using errcode = '42501';
  end if;
  return query
    select tm.user_id, p.full_name, p.class_name, tm.member_role, tm.status
    from public.team_members tm
    join public.profiles p on p.id = tm.user_id
    where tm.team_id = target_team_id
    order by case when tm.member_role = 'leader' then 0 else 1 end, p.full_name;
end;
$$;

-- Students create a team through this RPC; the trigger registers them as leader.
create or replace function public.create_team(team_name text, team_description text default '')
returns uuid language plpgsql security definer set search_path = public
as $$
declare new_team_id uuid;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if char_length(trim(coalesce(team_name,''))) not between 2 and 40 then
    raise exception 'team name must be 2-40 characters';
  end if;
  insert into public.teams(name, description, created_by)
  values (trim(team_name), coalesce(team_description,''), auth.uid())
  returning id into new_team_id;
  return new_team_id;
end;
$$;

-- Students request membership; the team leader accepts or rejects.
create or replace function public.request_team_join(target_team_id uuid)
returns jsonb language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if not exists (select 1 from public.teams where id = target_team_id and status = 'active') then
    raise exception 'team not found or inactive';
  end if;
  insert into public.team_members(team_id, user_id, member_role, status)
  values (target_team_id, auth.uid(), 'member', 'pending')
  on conflict (team_id, user_id) do update
    set status = 'pending', requested_at = now(), decided_at = null, decided_by = null
    where public.team_members.status = 'rejected';
  return jsonb_build_object('success', true);
end;
$$;

create or replace function public.decide_team_join(target_team_id uuid, target_user_id uuid, accept_request boolean)
returns jsonb language plpgsql security definer set search_path = public
as $$
begin
  if not exists (
    select 1 from public.team_members
    where team_id = target_team_id and user_id = auth.uid()
      and member_role = 'leader' and status = 'active'
  ) and not public.is_admin() then
    raise exception 'team leader or admin access required' using errcode = '42501';
  end if;
  update public.team_members
  set status = case when accept_request then 'active' else 'rejected' end,
      decided_at = now(), decided_by = auth.uid()
  where team_id = target_team_id and user_id = target_user_id
    and member_role = 'member' and status = 'pending';
  if not found then raise exception 'pending membership request not found'; end if;
  return jsonb_build_object('success', true);
end;
$$;

-- Team evidence accepts 1-3 compressed WebP images.
alter table public.team_submissions add column if not exists evidence_images text[] not null default '{}';
drop function if exists public.submit_team_mission(uuid,uuid,text,text,uuid[]);
create or replace function public.submit_team_mission(
  target_team_id uuid, target_activity_id uuid, submission_description text,
  evidence_paths text[], participant_ids uuid[]
)
returns uuid language plpgsql security definer set search_path = public
as $$
declare
  new_submission_id uuid;
  activity_row public.team_activities%rowtype;
  participant_count integer;
  image_count integer;
  image_path text;
begin
  if auth.uid() is null then raise exception 'authentication required' using errcode = '42501'; end if;
  if not exists (select 1 from public.team_members where team_id=target_team_id and user_id=auth.uid() and member_role='leader' and status='active') then
    raise exception 'only the active team leader can submit' using errcode = '42501';
  end if;
  select * into activity_row from public.team_activities where id=target_activity_id and status='active'
    and starts_at<=now() and (ends_at is null or ends_at>now());
  if not found then raise exception 'activity is not open'; end if;
  image_count := coalesce(cardinality(evidence_paths),0);
  if image_count<1 or image_count>3 then raise exception 'please attach between 1 and 3 evidence images'; end if;
  foreach image_path in array evidence_paths loop
    if image_path is null or image_path !~ ('^'||auth.uid()::text||'/team-[0-9a-f-]{36}-[1-3]\.webp$') then
      raise exception 'invalid evidence image path';
    end if;
  end loop;
  select count(*) into participant_count from (
    select distinct unnest(coalesce(participant_ids,array[]::uuid[])) as user_id
  ) p join public.team_members tm on tm.team_id=target_team_id and tm.user_id=p.user_id and tm.status='active';
  if participant_count<activity_row.min_members or participant_count>activity_row.max_members then
    raise exception 'participant count must be between % and %',activity_row.min_members,activity_row.max_members;
  end if;
  if participant_count<>cardinality(coalesce(participant_ids,array[]::uuid[])) then raise exception 'participant list contains duplicates or non-members'; end if;
  if not (auth.uid()=any(participant_ids)) then raise exception 'team leader must be listed as a participant'; end if;
  insert into public.team_submissions(team_id,activity_id,submitted_by,description,evidence_image,evidence_images)
  values(target_team_id,target_activity_id,auth.uid(),coalesce(submission_description,''),evidence_paths[1],evidence_paths)
  returning id into new_submission_id;
  insert into public.team_submission_members(submission_id,user_id) select new_submission_id,unnest(participant_ids);
  return new_submission_id;
end;
$$;

-- One admin review action can approve some participants and reject others.
-- Each approved participant receives the activity bonus once; all changes are atomic.
create or replace function public.review_team_submission(
  target_submission_id uuid,
  member_decisions jsonb,
  admin_note text default null
)
returns jsonb language plpgsql security definer set search_path = public
as $$
declare sub_row public.team_submissions%rowtype; decision_row jsonb;
        approved_count integer := 0; rejected_count integer := 0; bonus integer;
        target_user uuid; target_decision text;
begin
  if not public.is_admin() then raise exception 'admin access required' using errcode = '42501'; end if;

  select * into sub_row from public.team_submissions
  where id = target_submission_id for update;
  if not found then raise exception 'team submission not found'; end if;
  if sub_row.status <> 'pending' then raise exception 'team submission has already been reviewed'; end if;

  select bonus_points into bonus from public.team_activities where id = sub_row.activity_id;
  if bonus is null then raise exception 'activity not found'; end if;
  if jsonb_typeof(member_decisions) <> 'array' or jsonb_array_length(member_decisions) = 0 then
    raise exception 'member decisions are required';
  end if;

  for decision_row in select value from jsonb_array_elements(member_decisions)
  loop
    target_user := (decision_row->>'user_id')::uuid;
    target_decision := decision_row->>'decision';
    if target_decision not in ('approved','rejected') then raise exception 'invalid member decision'; end if;

    update public.team_submission_members
    set decision = target_decision,
        points_awarded = case when target_decision = 'approved' then bonus else 0 end,
        decision_note = nullif(decision_row->>'note',''),
        decided_at = now()
    where submission_id = target_submission_id and user_id = target_user and decision = 'pending';
    if not found then raise exception 'participant not found or already decided'; end if;

    if target_decision = 'approved' then
      update public.profiles set points = coalesce(points,0) + bonus where id = target_user;
      approved_count := approved_count + 1;
    else
      rejected_count := rejected_count + 1;
    end if;
  end loop;

  if exists (select 1 from public.team_submission_members where submission_id = target_submission_id and decision = 'pending') then
    raise exception 'every listed participant must receive a decision';
  end if;

  update public.team_submissions
  set status = case when approved_count > 0 then 'approved' else 'rejected' end,
      review_note = nullif(admin_note,''), reviewed_by = auth.uid(), reviewed_at = now()
  where id = target_submission_id;

  return jsonb_build_object(
    'success', true,
    'approved_members', approved_count,
    'rejected_members', rejected_count,
    'bonus_per_approved_member', bonus
  );
end;
$$;

-- Admins create/close activities directly through authenticated Supabase client.
drop policy if exists "Admins manage team activities" on public.team_activities;
create policy "Admins manage team activities" on public.team_activities
for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on function public.is_active_team_member(uuid) from public;
revoke all on function public.get_team_members(uuid) from public;
revoke all on function public.create_team(text,text) from public;
revoke all on function public.request_team_join(uuid) from public;
revoke all on function public.decide_team_join(uuid,uuid,boolean) from public;
revoke all on function public.submit_team_mission(uuid,uuid,text,text[],uuid[]) from public;
revoke all on function public.review_team_submission(uuid,jsonb,text) from public;

grant execute on function public.is_active_team_member(uuid) to authenticated;
grant execute on function public.get_team_members(uuid) to authenticated;
grant execute on function public.create_team(text,text) to authenticated;
grant execute on function public.request_team_join(uuid) to authenticated;
grant execute on function public.decide_team_join(uuid,uuid,boolean) to authenticated;
grant execute on function public.submit_team_mission(uuid,uuid,text,text[],uuid[]) to authenticated;
grant execute on function public.review_team_submission(uuid,jsonb,text) to authenticated;

-- Table privileges are separate from RLS policies.
-- These grants allow authenticated clients to reach the tables; RLS below remains the access-control boundary.
grant select, insert, update, delete on public.teams to authenticated;
grant select, insert, update, delete on public.team_members to authenticated;
grant select, insert, update, delete on public.team_activities to authenticated;
grant select, insert, update, delete on public.team_submissions to authenticated;
grant select, insert, update, delete on public.team_submission_members to authenticated;

-- Refresh PostgREST so newly created tables and RPC signatures are visible immediately.
notify pgrst, 'reload schema';
