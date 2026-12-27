create schema if not exists timefolio_internal;
revoke all on schema timefolio_internal from public, anon, authenticated;
create table public.timefolio_history (
 owner_id uuid not null references auth.users on delete cascade,
 revision uuid not null, saved_at timestamptz not null default clock_timestamp(),
 projects jsonb not null, primary key(owner_id,revision));
create index timefolio_history_date on public.timefolio_history(owner_id,saved_at desc);
alter table public.timefolio_history enable row level security;
revoke all on public.timefolio_history from public,anon,authenticated;
grant select on public.timefolio_history to authenticated;
create policy own_history on public.timefolio_history for select to authenticated using (owner_id=(select auth.uid()));
create function timefolio_internal.capture_board() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.owner_id is distinct from old.owner_id or old.owner_id is distinct from auth.uid() then raise exception 'Unexpected owner'; end if;
 insert into public.timefolio_history(owner_id,revision,projects) values(old.owner_id,old.revision,old.projects) on conflict do nothing;
 delete from public.timefolio_history where owner_id=old.owner_id and revision in
 (select revision from public.timefolio_history where owner_id=old.owner_id order by saved_at desc offset 50);
 return new;
end $$;
revoke execute on function timefolio_internal.capture_board() from public,anon,authenticated;
create trigger timefolio_capture before update on public.lifetrack_boards for each row execute function timefolio_internal.capture_board();
create table public.timefolio_files(
 id uuid default gen_random_uuid() primary key,
 owner_id uuid not null default auth.uid() references auth.users on delete cascade,
 project_id text not null check(length(project_id)=36),
 name text not null check(length(name) between 1 and 255),
 content text not null check(octet_length(content)<=4194304),
 created_at timestamptz not null default now());
create index timefolio_files_project on public.timefolio_files(owner_id,project_id);
alter table public.timefolio_files enable row level security;
revoke all on public.timefolio_files from public,anon,authenticated;
grant select,insert,delete on public.timefolio_files to authenticated;
create policy own_files on public.timefolio_files for all to authenticated using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));
