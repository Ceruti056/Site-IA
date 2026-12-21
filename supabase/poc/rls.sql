-- Somente fixture de PoC em projeto isolado. Não aplicar em produção.
-- Sem dados reais, triggers de Auth ou esquemas definitivos do MVP.
begin;
create table public.poc_sessions (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);
create index poc_sessions_user_id_idx on public.poc_sessions(user_id);
create table public.poc_records (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 100)
);
create index poc_records_user_id_idx on public.poc_records(user_id);
create table public.poc_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.poc_sessions enable row level security;
alter table public.poc_records enable row level security;
alter table public.poc_admins enable row level security;
revoke all on public.poc_sessions, public.poc_records, public.poc_admins from public, anon, authenticated;
grant select on public.poc_sessions, public.poc_records, public.poc_admins to authenticated;
grant select, insert, delete on public.poc_sessions to service_role;
grant select, insert, delete on public.poc_records, public.poc_admins to service_role;
create policy poc_session_own_active on public.poc_sessions for select to authenticated
  using (user_id = (select auth.uid()) and id::text = (select auth.jwt()->>'session_id') and expires_at > now());
create policy poc_record_own_active on public.poc_records for select to authenticated
  using (user_id = (select auth.uid()) and exists(select 1 from public.poc_sessions));
create policy poc_admin_mfa_active on public.poc_admins for select to authenticated
  using (user_id = (select auth.uid()) and (select auth.jwt()->>'aal') = 'aal2' and exists(select 1 from public.poc_sessions));
commit;
