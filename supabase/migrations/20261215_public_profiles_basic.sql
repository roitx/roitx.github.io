-- Naya view: sirf id, full_name, avatar_url (logged-out visitors ke liye bhi safe).
-- Reviews (index.html) aur game leaderboard (js/scriptgame.js) ab isse padhte hain.
create or replace view public.public_profiles_basic
with (security_invoker = false)
as select id, full_name, avatar_url from public.profiles;
revoke all on public.public_profiles_basic from public;
grant select on public.public_profiles_basic to anon, authenticated;

-- PENDING (naya code GitHub par live hone ke BAAD chalana):
-- revoke select on public.public_profiles from anon;
-- (city/pincode wala public_profiles ab sirf logged-in users ke liye; js/tests.js leaderboard isi se chalta hai)
