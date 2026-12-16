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

## 15 Dec (baad me)
- js/roitx-agent.js: "ek reminder lagao" ab reminder panel kholta hai (pehle roitx-brain use `task: reminder` bana deta tha). Task list ka checkbox bhi saaf kiya.
- Supabase roitx-brain (v3) me naya command "reminder kholo" joda. roitx-brain.ts ab live version jaisa hai (multi-key rotation).
- Reminder push live test: user ke phone par notification aayi (3:02 baje) - kaam kar raha hai.

## 15 Dec (limit)
- roitx-brain me rate limit joda (scope `brain`): guest 20/min 300/din (IP), login student 30/min 500/din (user), teammate/admin/superadmin par koi limit nahi. Limit par 429, aur agent usse seedha normal chat par bhej deta hai.
- roitx-agent.js ab `x-user-jwt` bhejta hai (pehle sirf IP se limit lagti thi). CORS me `x-user-jwt` allow hai.
- Subscription plan ke liye: profiles me `plan` column jod kar `LIMITS` ko plan ke hisaab se badalna hai (abhi nahi kiya).

## 15 Dec (subscription)
- DB: `plans` (free x1, pro x4; Rs199/mahina, Rs1999/saal) aur `subscriptions` bane. Plan profiles me nahi rakha (user khud edit na kare).
- `my_plan()` app ke liye, `plan_multiplier(uuid)` sirf service_role, `grant_subscription()` sirf admin.
- roitx-brain v5 plan multiplier use karta hai. smart-task family (smart-task, -fast, -stream, -solver) abhi plan nahi dekhti - agla kaam.
- Payment: user ne bahari gateway (Razorpay) mana kiya. Premium notes jaisa UPI + 12 ank UTR + admin approve flow bana: plan_orders table, submit/approve/reject_plan_order functions, plans.html, admin-plan-orders.html.
- Plan ka guna ab DB ke check_rate_limit() me lagta hai (migration rate_limit_plan_aware): saari edge functions (smart-task family, tts-edge, roitx-brain) apne aap plan-aware. Edge function me alag se guna MAT lagana (double ho jayega). roitx-brain v6 me code wala guna hata diya.
- Test (rollback ke saath): limit 2 par free=2, guest=2, pro=8 calls.
- plans.html par "Niyam" wala hissa joda. Refund niyam (user ne chuna): verify ke baad refund nahi; sirf galat amount ya double payment par poora refund. Support: legal@roitx.dpdns.org.
- plans.html abhi bhi kisi menu/link se nahi joda (noindex). Public karne se pehle: zip upload + dost se Rs 1 ka test (plan ka daam temporarily 1 karke wapas 199).
- Supabase me chal rahe functions zip se naye hain (roitx-brain). Upar likhne se pehle live version get_edge_function se padho.

## 16 Dec (premium look + profile)
- plans.html poora premium look (sunehri design, Monthly/Yearly toggle, Free vs Pro table, sticky "Pro lein" button). Noindex hamesha rahega (user ka faisla).
- profile.html: "Mera Plan" card (plan, expiry, aaj ka AI use) + PRO badge + sunehri avatar ring.
- LAUNCH SWITCH: Supabase `app_flags` table, key `plans_live` (abhi false). false ho to "Pro lo" ke sujhav sirf staff/Pro ko dikhte hain; true karte hi free logged-in users ko dikhte hain (profile card + chat me limit-hit par button). Site dobara upload NAHI karni.
    on:  update public.app_flags set bool_value = true,  updated_at = now() where key = 'plans_live';
    off: update public.app_flags set bool_value = false, updated_at = now() where key = 'plans_live';
- js/plans-flag.js (switch padhta hai, 5 min cache), js/pro-nudge.js (ask-chat me "Bahut zyada requests ho gayi" aane par free login user ko plans.html ka button).
- DB: my_ai_usage() (aaj ke 'ai' + 'gen' bucket ka sum, sirf apna). 'brain' aur 'tts' ginti me nahi.
- Pro perks abhi: 4x AI limit, PRO badge + ring, naye features pehle. Premium notes Pro me shamil NAHI (alag kharide jate hain).

## 16 Dec (icons, stopwatch, about)
- Emoji hataye: plans.html, profile.html (PRO badge, plan card) aur js/pro-nudge.js me 👑/⚡/🚀 ki jagah apne inline SVG (taj, bijli, sitara). Naye UI me emoji mat lagana, SVG use karna.
- study-timer.html (user ne dusre se banwaya, Analog): naya style 'Analog' (Flip Design / Minimal Wall ke saath teesra button). Clock, Stopwatch, Timer teeno me gol ghadi + chhota tik-tik sub-dial; `buildAnalog()` face banata hai, `renderAnalog()` `mainRenderLoop` se har frame update karta hai. Timer me 'Custom' chip: HH:MM:SS scroll wheels (`buildWheel`, `applyPicker`, `togglePicker`). Minimal Wall ka stopwatch maine wapas ORIGINAL kar diya (dashed ring + dot + HH:MM:SS, `sw-dot`), kyunki user ne kaha tha ki purane design jaise the waise hi rahein. Mera pehle wala 'Dial' design is zip me NAHI hai (Analog ne uski jagah li). sw.js cache v3.9.5.2.
- about.html: "Zaroori suchna" card + FAQ (teesre vyakti me likha: "site ke creator ... vyast hain", pehle vyakti me "main" nahi): creator 12th (Inter) boards ki taiyari me; updates dheere; site May-June 2027 se poori tarah dobara active. Saal user ne 2026 likha tha par aaj Dec 2026 hai, isliye 2027 rakha (user se confirm karna).
- Dhyan: boards ke dauran plan payments ka approval 1-2 din se zyada ho sakta hai; plans.html ke niyam me samay badalna ho to wahin badlo.

## 16 Dec (ask-chat thinking)
- js/roitx-agent.js: brain ke intezaar me ab sada "Samajh raha hu" text nahi, balki chat ka wahi sochne wala bubble (AI ka chehra + "Thinking", `thinkBubble()`). Sirf pehla stage, taaki chat ka apna bubble aate hi bina jhatke ke aage badhe.

## 16 Dec (aakhri bug-hunt)
- BUG THEEK: sync_study_reminders (anon bhi chala sakta hai) kisi bhi https endpoint ko maan leta tha, jisse cron us site par har minute request bhejta. Ab sirf fcm.googleapis.com, Mozilla, Apple, Windows push hosts + keys zaroori. Test pass (galat/lookalike host roke gaye).
- Static jaanch (JS syntax, HTML tags, duplicate ids, toote links, sw precache, RPC naam) saaf. Asli phone par test baaki: Dial design, thinking bubble, profile plan card, plans.html, reminder push.

## Dhyan rakho
- Secrets (VAPID private key, CRON_SECRET) kabhi repo ya chat me mat daalo.
