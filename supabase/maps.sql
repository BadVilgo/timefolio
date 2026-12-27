create table public.timefolio_maps (
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 id uuid not null,
 revision uuid not null,
 content jsonb not null check (jsonb_typeof(content)='object'),
 primary key(owner_id,id)
);
alter table public.timefolio_maps enable row level security;
revoke all on public.timefolio_maps from public,anon,authenticated;
grant select,insert,update,delete on public.timefolio_maps to authenticated;
create policy own_maps on public.timefolio_maps for all to authenticated
 using (owner_id=(select auth.uid()) and (select timefolio_internal.verified()))
 with check (owner_id=(select auth.uid()) and (select timefolio_internal.verified()));
