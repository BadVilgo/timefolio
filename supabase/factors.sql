grant usage on schema timefolio_internal to authenticated;
create function timefolio_internal.verified() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (auth.jwt()->>'aal'='aal2' or not exists(select 1 from auth.mfa_factors where user_id=auth.uid() and status='verified'))
$$;
create function timefolio_internal.sessions() returns table(device text,last_used timestamptz,is_current boolean) language sql stable security definer set search_path='' as $$
 select left(user_agent,180),coalesce(refreshed_at,created_at),id::text=(auth.jwt()->>'session_id') from auth.sessions where user_id=auth.uid() and timefolio_internal.verified() and (not_after is null or not_after>now()) order by created_at desc
$$;
create function public.timefolio_sessions() returns table(device text,last_used timestamptz,is_current boolean) language sql stable security invoker set search_path='' as $$select * from timefolio_internal.sessions()$$;
revoke all on function timefolio_internal.sessions(),timefolio_internal.verified(),public.timefolio_sessions() from public,anon;
grant execute on function timefolio_internal.sessions(),timefolio_internal.verified(),public.timefolio_sessions() to authenticated;
create policy enforce_factors on public.lifetrack_boards as restrictive for all to authenticated using ((select timefolio_internal.verified())) with check ((select timefolio_internal.verified()));
create policy enforce_factors on public.timefolio_history as restrictive for all to authenticated using ((select timefolio_internal.verified())) with check ((select timefolio_internal.verified()));
create policy enforce_factors on public.timefolio_files as restrictive for all to authenticated using ((select timefolio_internal.verified())) with check ((select timefolio_internal.verified()));
