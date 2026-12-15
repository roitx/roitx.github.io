# Progress notes (agle AI ke liye)

Last updated: 2026-12-15

## Supabase (project Roitx) - Claude ne connector se deploy kiya
- DONE: study_reminders table + sync_study_reminders / clear_study_reminders (migration study_reminders_push)
- DONE: edge function send-reminders deployed (verify_jwt=false, x-cron-secret header se guarded)
- DONE: pg_cron job `send-study-reminders` har minute; secret CRON_SECRET user ne dashboard me daala; last check HTTP 200
- DONE: view public.public_profiles_basic (id, full_name, avatar_url) bana
- NOT DONE: 20261214_ai_usage_admin.sql abhi Supabase me nahi chali
- PENDING (zip GitHub par live hone ke baad): `revoke select on public.public_profiles from anon;`
  Wajah: purana view RLS bypass karke city/pincode sabko (logged-out ko bhi) dikhata tha.

## Site code
- index.html (reviews) aur js/scriptgame.js ab `public_profiles_basic` use karte hain.
- js/tests.js abhi bhi `public_profiles` use karta hai (pincode/city chahiye) - logged-in users ke liye.
- ⋮ menu, reminders sync (js/ask-remind.js) is zip me hain; GitHub upload user khud karta hai (GitHub connector nahi hai).

## Dhyan rakho
- Secrets (VAPID private key, CRON_SECRET) kabhi repo ya chat me mat daalo.
