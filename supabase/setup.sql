-- LifeTrack v1. Run in the SQL Editor of a dedicated Supabase project.
begin;
create table if not exists public.lifetrack_boards (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  projects jsonb not null default '[]'::jsonb check (jsonb_typeof(projects) = 'array'),
  revision uuid not null default gen_random_uuid()
);
alter table public.lifetrack_boards enable row level security;
revoke all on public.lifetrack_boards from public, anon, authenticated;
grant select, insert, update on public.lifetrack_boards to authenticated;
drop policy if exists own_board on public.lifetrack_boards;
create policy own_board on public.lifetrack_boards for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
commit;
