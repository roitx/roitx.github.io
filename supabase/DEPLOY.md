# Ask AI — streaming + rate limit: deploy steps (ek baar, is order me)

Har `index.ts` self-contained hai (rate-limit code andar hi hai), isliye Dashboard me seedha paste karke bhi deploy ho jata hai.

## 1. SQL (sabse pehle)
Supabase Dashboard -> SQL Editor -> `supabase/migrations/20261209_api_rate_limits.sql` poora paste karo -> Run.
(Isse pehle functions deploy kiye to bhi site chalegi: DB na mile to limit "fail-open" ho jati hai, bas limit kaam nahi karegi.)

## 2. Functions deploy (4)
| Function | Kya hai |
|---|---|
| `smart-task-stream` | NAYA. Streaming jawab (ask-chat). Naya function banao, naam bilkul yahi. |
| `smart-task-fast` | Purana, ab rate limit ke saath. Poora `index.ts` replace karo. |
| `smart-task-solver` | Purana, ab rate limit ke saath. Poora `index.ts` replace karo. |
| `smart-task` | Purana generator, ab rate limit ke saath. Poora `index.ts` replace karo. |

CLI se: `supabase functions deploy smart-task-stream smart-task-fast smart-task-solver smart-task`
Naye secret ki zarurat nahi: wahi `GROQ_API_KEY*` / `GEMINI_API_KEY*` use hote hain. `SUPABASE_URL` aur `SUPABASE_SERVICE_ROLE_KEY` Supabase khud deta hai.

## 3. Website
Repo me zip ki files upar se copy karke push karo (ask-chat.html, ask-chat.js, ask-chat-ui.css, sw.js, ask-*.js naye modules, tools/).

## 4. Rate limit kisko lagti hai (automatic)
Koi secret nahi chahiye. Function login token se `profiles.role` dekhta hai (manage-team.html me jo role set hota hai):
- `teammate`, `admin`, `superadmin`: **unlimited** (test / generate bina rok-tok), IP kuch bhi ho.
- Login student (bina teammate permission): **fixed user limit** (jaise ask-chat 40/min, 800/din; `RL_*_USER_*` se badal sakte ho).
- Bina login guest: fixed guest limit, IP ke hisaab se.
Role badalte hi (max 60 second me) limit badal jaati hai. Admin pages (PYQ / flashcard generator / AI test) login token bhejte hain, isliye unhe login rakhna.

## Limits (default) — secrets se badal sakte ho
| Scope | Guest (per IP) | Login user (per user) | Secret prefix |
|---|---|---|---|
| ask-chat / fast / groq fallback | 30/min, 600/din | 40/min, 800/din | `RL_AI`, `RL_AI_USER` |
| solver | 15/min, 300/din | 25/min, 500/din | `RL_SOLVER`, `RL_SOLVER_USER` |
| generator (smart-task Gemini) | 8/min, 150/din | 15/min, 400/din | `RL_GEN`, `RL_GEN_USER` |
Suffix `_PER_MIN` / `_PER_DAY`, jaise `RL_AI_PER_MIN=60`.
Dhyan: Jio / Airtel par kai students ek IP share karte hain, isliye guest limit udaar hai. Agar log shikayat karein "limit lag gayi" to ye numbers badhao.

## Test
ask-chat.html me sawal poochho: jawab tukdon me aana chahiye (blinking cursor). Phir refresh karo: chat wapas aani chahiye.
Supabase -> Edge Functions -> `smart-task-stream` -> Logs me `[stream] ok ...` dikhna chahiye.
Agar `smart-task-stream` deploy nahi hai to bhi chat chalegi (purane route par, bina streaming).


---

# Natural awaaz (tts-edge) — ek baar deploy

1. Supabase Dashboard -> Edge Functions -> **New function** -> naam bilkul `tts-edge`.
2. `supabase/functions/tts-edge/index.ts` poora paste karo -> Deploy. (CLI: `supabase functions deploy tts-edge --no-verify-jwt`)
   Naya secret ya SQL nahi chahiye (rate limit wahi `check_rate_limit` use karta hai).
3. Test: ask-chat me sawal poochho -> jawab insaan jaisi awaaz me bolna chahiye. Logs me `[tts-edge] fail` aaye to function ki dikkat hai,
   tab site khud browser wali awaaz par chali jati hai (kuch toot'ta nahi).
- Greeting hamesha browser (Web Speech) awaaz se bolti hai.
- Awaaz badalni ho: console me `localStorage.roitx_neural_voice='male'` (ya `'female'`). Sirf browser wali awaaz: `'off'`.
- Limit (default): guest 30/min, 500/din; login 60/min, 1500/din. Badalne ke liye secrets `RL_TTS_PER_MIN`, `RL_TTS_PER_DAY`, `RL_TTS_USER_PER_MIN`, `RL_TTS_USER_PER_DAY`.


---

# Reports aur usage dashboard — SQL ek baar run karo

Supabase -> SQL Editor me is order me:
1. `supabase/migrations/20261209_api_rate_limits.sql` (pehle se chalaya ho to chhod do)
2. `supabase/migrations/20261214_ai_feedback_reports.sql`
3. `supabase/migrations/20261214_ai_usage_admin.sql`

Phir admin panel me do naye button: galat jawab reports (`admin-ai-reports.html`) aur usage (`admin-usage.html`).


---

# Study reminders (band app par bhi) — Web Push

Pehle se tumhare paas hai: VAPID public key (`js/script.js`), push subscription, aur broadcast ke liye `web-push` function.
Ye naya hissa sirf *personal* reminders ke liye hai (har device ke apne reminders):

1. SQL Editor me `supabase/migrations/20261215_study_reminders_push.sql` run karo.
2. Edge Functions -> New function -> naam `send-reminders` -> `supabase/functions/send-reminders/index.ts` paste -> Deploy (JWT verify OFF).
3. Edge Functions -> Secrets me daalo:
   - `VAPID_PUBLIC_KEY`  = wahi jo `js/script.js` me hai
   - `VAPID_PRIVATE_KEY` = us key-pair ki private key (wahi jo tumhare `web-push` function me lagi hai)
   - `VAPID_SUBJECT`     = `mailto:tumhari-email@example.com`
   - `CRON_SECRET`       = koi lamba random text
4. Database -> Extensions me `pg_cron` aur `pg_net` ON karo, phir SQL Editor me migration ke neeche wala `cron.schedule(...)` snippet chalao
   (`YOUR_CRON_SECRET` ki jagah wahi CRON_SECRET).
5. Test: ask-chat -> Tools -> Padhai reminder -> Allow karo -> "Roz" ka reminder 2 minute aage ka lagao -> app band karo ->
   notification aani chahiye. Na aaye to Edge Functions -> send-reminders -> Logs dekho.

Agar `VAPID_PRIVATE_KEY` pata na ho (web-push function me dekho ya key-pair dobara banao: `npx web-push generate-vapid-keys`),
to nayi key banane par `js/script.js` ki public key bhi badalni padegi aur sabko dobara notification allow karna padega.
