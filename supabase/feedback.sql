create table public.timefolio_feedback(id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references auth.users on delete cascade, kind text check(kind in ('bug','idea')), message text not null check(length(message) between 2 and 2000), created_at timestamptz not null default now());
alter table public.timefolio_feedback enable row level security;
create index feedback_owner on public.timefolio_feedback(owner_id,created_at);
revoke all on public.timefolio_feedback from anon,authenticated,public;
grant insert(kind,message) on public.timefolio_feedback to authenticated;
create policy own_feedback on public.timefolio_feedback for insert to authenticated with check((select auth.uid())=owner_id and (select timefolio_internal.verified()));
create function timefolio_internal.limit_feedback() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.owner_id is distinct from auth.uid() or (select count(*) from public.timefolio_feedback where owner_id=new.owner_id and created_at>now()-interval '1 hour')>=5 then raise exception 'limit';end if;
 return new;
end $$;
revoke all on function timefolio_internal.limit_feedback() from public,anon,authenticated;
create trigger feedback_limit before insert on public.timefolio_feedback for each row execute function timefolio_internal.limit_feedback();
