-- Study reminders (band app par bhi): har device ka push subscription + uske reminders.
-- Table ko koi seedha padh/likh nahi sakta (RLS on, koi policy nahi). Client sirf neeche ke 2 function se kaam karta hai.
-- Bhejne ka kaam supabase/functions/send-reminders (cron se har minute).

create table if not exists public.study_reminders (
  id          uuid primary key default gen_random_uuid(),
  endpoint    text        not null,          -- push subscription ka endpoint (device ki pehchaan)
  sub         jsonb       not null,          -- poora PushSubscription JSON (endpoint + keys)
  user_id     uuid        null default auth.uid(),
  title       text        not null,
  body        text        not null,
  url         text        not null default 'ask-chat.html',
  tag         text        not null,          -- same tag = ek hi notification (local + push dobara nahi dikhte)
  due_at      timestamptz not null,
  repeat_daily boolean    not null default false,
  tz_min      integer     not null default 330,   -- device ka UTC offset (IST = 330), tag ke din ke liye
  created_at  timestamptz not null default now()
);

create index if not exists study_reminders_due_idx on public.study_reminders (due_at);
create index if not exists study_reminders_endpoint_idx on public.study_reminders (endpoint);

alter table public.study_reminders enable row level security;
revoke all on public.study_reminders from anon, authenticated;

-- Device ke saare reminders ek saath badal do (purane hata kar naye). items = [{title, body, tag, due_at, repeat_daily, url}]
create or replace function public.sync_study_reminders(p_sub jsonb, p_items jsonb, p_tz_min integer default 330)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_endpoint text := p_sub ->> 'endpoint';
  v_count integer := 0;
  it jsonb;
begin
  if v_endpoint is null or length(v_endpoint) > 1000 or v_endpoint !~ '^https://' then
    raise exception 'bad subscription';
  end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60 then
    raise exception 'too many reminders';
  end if;

  delete from public.study_reminders where endpoint = v_endpoint;

  for it in select * from jsonb_array_elements(p_items) loop
    insert into public.study_reminders (endpoint, sub, title, body, url, tag, due_at, repeat_daily, tz_min)
    values (
      v_endpoint, p_sub,
      left(coalesce(it ->> 'title', 'PM Roitx'), 80),
      left(coalesce(it ->> 'body', ''), 200),
      left(coalesce(nullif(it ->> 'url', ''), 'ask-chat.html'), 200),
      left(coalesce(it ->> 'tag', gen_random_uuid()::text), 100),
      (it ->> 'due_at')::timestamptz,
      coalesce((it ->> 'repeat_daily')::boolean, false),
      greatest(-720, least(840, coalesce(p_tz_min, 330)))
    );
    v_count := v_count + 1;
  end loop;
  return v_count;
end;
$$;

create or replace function public.clear_study_reminders(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.study_reminders where endpoint = p_endpoint;
$$;

grant execute on function public.sync_study_reminders(jsonb, jsonb, integer) to anon, authenticated;
grant execute on function public.clear_study_reminders(text) to anon, authenticated;

-- ===== Cron (har minute): Supabase Dashboard -> Database -> Extensions me `pg_cron` aur `pg_net` ON karo, phir:
-- (YOUR_CRON_SECRET wahi rakho jo function secret CRON_SECRET me daloge)
--
-- select cron.schedule('send-study-reminders', '* * * * *', $$
--   select net.http_post(
--     url     := 'https://ktastwehnnqicriknewr.supabase.co/functions/v1/send-reminders',
--     headers := jsonb_build_object('Content-Type','application/json','x-cron-secret','YOUR_CRON_SECRET'),
--     body    := '{}'::jsonb
--   );
-- $$);
--
-- Band karna ho:  select cron.unschedule('send-study-reminders');
