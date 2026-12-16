-- Eco Steps admin dashboard support (STAGING first)
-- Adds a reliable review timestamp and an admin-only RPC to clear evidence paths.
-- Existing reviewed rows are backfilled with created_at as a best-effort historical date.

alter table public.submissions
  add column if not exists reviewed_at timestamptz;

update public.submissions
set reviewed_at = created_at
where status in ('approved', 'rejected')
  and reviewed_at is null;

create or replace function public.set_submission_reviewed_at()
returns trigger
language plpgsql
as $$
begin
  if old.status = 'pending' and new.status in ('approved', 'rejected') then
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists submissions_set_reviewed_at on public.submissions;
create trigger submissions_set_reviewed_at
before update of status on public.submissions
for each row
execute function public.set_submission_reviewed_at();

create or replace function public.admin_clear_submission_evidence(submission_ids uuid[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  changed_count integer;
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  update public.submissions
  set before_image = null,
      after_image = null
  where id = any(submission_ids)
    and status in ('approved', 'rejected');

  get diagnostics changed_count = row_count;
  return jsonb_build_object('success', true, 'updated', changed_count);
end;
$$;

revoke all on function public.admin_clear_submission_evidence(uuid[]) from public;
grant execute on function public.admin_clear_submission_evidence(uuid[]) to authenticated;


-- Clear only the exact Storage paths that were successfully deleted.
-- This avoids clearing references for newer evidence or unrelated reviewed missions.
create or replace function public.admin_clear_evidence_paths(evidence_paths text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  changed_count integer;
begin
  if not public.is_admin() then
    raise exception 'admin access required' using errcode = '42501';
  end if;

  update public.submissions
  set before_image = case when before_image = any(evidence_paths) then null else before_image end,
      after_image = case when after_image = any(evidence_paths) then null else after_image end
  where before_image = any(evidence_paths)
     or after_image = any(evidence_paths);

  get diagnostics changed_count = row_count;
  return jsonb_build_object('success', true, 'updated', changed_count);
end;
$$;

revoke all on function public.admin_clear_evidence_paths(text[]) from public;
grant execute on function public.admin_clear_evidence_paths(text[]) to authenticated;
