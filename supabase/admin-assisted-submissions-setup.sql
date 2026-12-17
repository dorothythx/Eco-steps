-- ECO-STEPS: Admin-assisted individual mission submissions
-- Run on STAGING Supabase SQL Editor first.
-- Admin uploads evidence into their own Storage folder; the beneficiary remains submissions.user_id.

alter table public.submissions
  add column if not exists submitted_by uuid references auth.users(id) on delete set null,
  add column if not exists submission_source text not null default 'student';

alter table public.submissions
  drop constraint if exists submissions_submission_source_check;
alter table public.submissions
  add constraint submissions_submission_source_check
  check (submission_source in ('student','admin_assisted'));

create index if not exists submissions_submitted_by_idx
  on public.submissions(submitted_by)
  where submitted_by is not null;

create or replace function public.admin_submit_mission_for_student(
  target_student_id uuid,
  target_mission_id bigint,
  submission_description text,
  before_evidence_path text,
  after_evidence_path text
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  new_submission_id uuid;
  actor_id uuid := auth.uid();
begin
  if actor_id is null or not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  if not exists (select 1 from public.profiles where id = target_student_id) then
    raise exception 'student profile not found';
  end if;

  if not exists (select 1 from public.missions where id = target_mission_id) then
    raise exception 'mission not found';
  end if;

  if before_evidence_path is null or after_evidence_path is null then
    raise exception 'before and after evidence are required';
  end if;

  -- The admin uploads both files under their own Storage folder.
  if split_part(before_evidence_path, '/', 1) <> actor_id::text
     or split_part(after_evidence_path, '/', 1) <> actor_id::text then
    raise exception 'evidence must be uploaded by the signed-in admin';
  end if;

  insert into public.submissions(
    user_id, mission_id, before_image, after_image, description,
    status, submitted_by, submission_source
  )
  values (
    target_student_id, target_mission_id, before_evidence_path, after_evidence_path,
    coalesce(submission_description, ''), 'pending', actor_id, 'admin_assisted'
  )
  returning id into new_submission_id;

  return new_submission_id;
end;
$$;

revoke all on function public.admin_submit_mission_for_student(uuid,bigint,text,text,text) from public;
grant execute on function public.admin_submit_mission_for_student(uuid,bigint,text,text,text) to authenticated;

notify pgrst, 'reload schema';

-- A different administrator must review an admin-assisted submission.
create or replace function public.prevent_self_approval_of_assisted_submission()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'pending'
     and new.status = 'approved'
     and old.submission_source = 'admin_assisted'
     and old.submitted_by = auth.uid() then
    raise exception 'the administrator who submitted this item cannot approve it'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists submissions_prevent_assisted_self_approval on public.submissions;
create trigger submissions_prevent_assisted_self_approval
before update of status on public.submissions
for each row execute function public.prevent_self_approval_of_assisted_submission();

notify pgrst, 'reload schema';
