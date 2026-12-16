-- ECO-STEPS: Contact form messages (run in STAGING Supabase SQL Editor first)
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  subject text not null check (char_length(subject) between 1 and 120),
  message text not null check (char_length(message) between 1 and 2000),
  status text not null default 'new' check (status in ('new','read')),
  created_at timestamptz not null default now()
);
alter table public.contact_messages enable row level security;
drop policy if exists "Users can submit contact messages" on public.contact_messages;
create policy "Users can submit contact messages" on public.contact_messages
for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "Admins can read contact messages" on public.contact_messages;
create policy "Admins can read contact messages" on public.contact_messages
for select to authenticated using (public.is_admin());
drop policy if exists "Admins can update contact messages" on public.contact_messages;
create policy "Admins can update contact messages" on public.contact_messages
for update to authenticated using (public.is_admin()) with check (public.is_admin());
grant insert on public.contact_messages to authenticated;
grant select, update on public.contact_messages to authenticated;
