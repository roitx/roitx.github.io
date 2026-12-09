-- Roitx AI: per-IP / per-user rate limit (Edge Functions se use hota hai)
-- Supabase Dashboard -> SQL Editor me ek baar run karo (ya `supabase db push`).
--
-- Fixed-window counter: bucket = "<scope>:<ip ya user-id>:<m|d>", window = 60s ya 86400s.
-- Table par RLS on hai aur koi policy nahi => anon/logged-in user ise seedha chhu nahi sakta;
-- sirf Edge Function (service_role) neeche wala function chalata hai.

create table if not exists public.api_rate_limits (
  bucket       text        not null,
  window_start timestamptz not null,
  hits         integer     not null default 0,
  primary key (bucket, window_start)
);

alter table public.api_rate_limits enable row level security;

create or replace function public.check_rate_limit(
  p_bucket         text,
  p_limit          integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, retry_after integer)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_start timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_hits  integer;
begin
  insert into public.api_rate_limits as r (bucket, window_start, hits)
  values (p_bucket, v_start, 1)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning r.hits into v_hits;

  allowed     := v_hits <= p_limit;
  remaining   := greatest(p_limit - v_hits, 0);
  retry_after := greatest(ceil(extract(epoch from (v_start + make_interval(secs => p_window_seconds) - now())))::integer, 1);

  -- kabhi-kabhi (≈1% calls) 2 din purani rows saaf
  if random() < 0.01 then
    delete from public.api_rate_limits where window_start < now() - interval '2 days';
  end if;

  return next;
end;
$$;

revoke all on function public.check_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text, integer, integer) to service_role;
