-- Roitx AI: admin usage dashboard (admin-usage.html)
-- Pehle 20261209_api_rate_limits.sql aur 20261214_ai_feedback_reports.sql run ho chuki ho.
--
-- api_rate_limits ki rows 2 din baad saaf ho jati hain, isliye history ke liye daily snapshot table:
-- admin-usage.html khulte hi admin_usage_snapshot() chalta hai aur "aaj/kal" ka count ai_usage_daily me rakh deta hai.
-- (Itihas tabhi banega jab admin page kam se kam har 2 din me ek baar khule.)
--
-- Bucket format (Edge Functions se): "<scope>:<u:USER_ID | ip:ADDRESS>:<m|d>"  -> yahan sirf ':d' (daily) rows use hoti hain.

create table if not exists public.ai_usage_daily (
  day   date    not null,
  scope text    not null,      -- ai / gen (Edge Function ka scope)
  who   text    not null,      -- u:<uuid> ya ip:<addr>
  hits  integer not null default 0,
  primary key (day, scope, who)
);

alter table public.ai_usage_daily enable row level security;
drop policy if exists "ai_usage admin read" on public.ai_usage_daily;
create policy "ai_usage admin read" on public.ai_usage_daily
  for select to authenticated using (public.is_roitx_admin());
grant select on public.ai_usage_daily to authenticated;

create or replace function public.admin_usage_snapshot()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  if not public.is_roitx_admin() then
    raise exception 'admin only' using errcode = '42501';
  end if;

  with parsed as (
    select
      (window_start at time zone 'utc')::date                         as day,
      split_part(bucket, ':', 1)                                      as scope,
      -- "scope:u:uuid:d" / "scope:ip:1.2.3.4:d" -> beech ka hissa (IPv6 me ':' ho sakta hai)
      regexp_replace(regexp_replace(bucket, '^[^:]*:', ''), ':d$', '') as who,
      hits
    from public.api_rate_limits
    where bucket like '%:d'
  ), agg as (
    select day, scope, who, sum(hits)::integer as hits from parsed group by 1, 2, 3
  )
  insert into public.ai_usage_daily as t (day, scope, who, hits)
  select day, scope, who, hits from agg
  on conflict (day, scope, who) do update set hits = greatest(t.hits, excluded.hits);

  get diagnostics n = row_count;
  return n;
end;
$$;

revoke all on function public.admin_usage_snapshot() from public, anon;
grant execute on function public.admin_usage_snapshot() to authenticated;
