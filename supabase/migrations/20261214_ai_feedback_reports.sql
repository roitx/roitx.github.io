-- Roitx AI: 👎 "galat jawab" reports (structured) + admin helper
-- Supabase Dashboard -> SQL Editor me ek baar run karo. Pehle yeh, phir 20261214_ai_usage_admin.sql.
--
-- Kaun kya kar sakta hai:
--   INSERT : koi bhi (guest + logged-in) -- sirf apna report bhej sakta hai, padh nahi sakta
--   SELECT / UPDATE / DELETE : sirf admin (profiles.role = admin/superadmin ya superadmin email)

-- Admin pehchaan (js/guard.js jaisi hi rule). SECURITY DEFINER taaki RLS ke andar profiles padh sake.
create or replace function public.is_roitx_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    lower(coalesce(auth.jwt() ->> 'email', '')) = 'rohitrajgoh91@gmail.com'
    or exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and lower(coalesce(p.role, '')) in ('admin', 'superadmin')
    );
$$;
grant execute on function public.is_roitx_admin() to anon, authenticated;

create table if not exists public.ai_feedback_reports (
  id          bigint generated always as identity primary key,
  created_at  timestamptz not null default now(),
  user_id     uuid,
  user_email  text,
  session_id  text,
  reasons     text[]  not null default '{}',
  details     text,
  question    text,
  answer      text,
  lang        text,
  page        text,
  status      text    not null default 'new',      -- new | resolved
  admin_note  text,
  constraint ai_feedback_reasons_len  check (coalesce(array_length(reasons, 1), 0) between 1 and 8),
  constraint ai_feedback_details_len  check (char_length(coalesce(details, ''))  <= 300),
  constraint ai_feedback_question_len check (char_length(coalesce(question, '')) <= 1500),
  constraint ai_feedback_answer_len   check (char_length(coalesce(answer, ''))   <= 4000),
  constraint ai_feedback_status_ok    check (status in ('new', 'resolved'))
);

create index if not exists ai_feedback_reports_created_idx on public.ai_feedback_reports (created_at desc);
create index if not exists ai_feedback_reports_status_idx  on public.ai_feedback_reports (status);

alter table public.ai_feedback_reports enable row level security;

drop policy if exists "ai_feedback insert any"  on public.ai_feedback_reports;
drop policy if exists "ai_feedback admin read"   on public.ai_feedback_reports;
drop policy if exists "ai_feedback admin update" on public.ai_feedback_reports;
drop policy if exists "ai_feedback admin delete" on public.ai_feedback_reports;

-- user_id: ya to null (guest) ya apni hi id -- kisi aur ke naam se report nahi
create policy "ai_feedback insert any" on public.ai_feedback_reports
  for insert to anon, authenticated
  with check (status = 'new' and (user_id is null or user_id = auth.uid()));

create policy "ai_feedback admin read" on public.ai_feedback_reports
  for select to authenticated using (public.is_roitx_admin());

create policy "ai_feedback admin update" on public.ai_feedback_reports
  for update to authenticated using (public.is_roitx_admin()) with check (public.is_roitx_admin());

create policy "ai_feedback admin delete" on public.ai_feedback_reports
  for delete to authenticated using (public.is_roitx_admin());

grant insert on public.ai_feedback_reports to anon, authenticated;
grant select, update, delete on public.ai_feedback_reports to authenticated;
