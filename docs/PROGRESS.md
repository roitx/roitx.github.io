# PM Roitx: kaam ki progress (14 Dec 2026)

## Ho chuka
- (15 Dec, raat) Ask AI saaf: tairte buttons hata kar jawab ke neeche ek ⋮ menu; sab panels ek jaisi bottom sheet (ask-ui.js + css/ask-polish.css); flashcard due hone par Tools button par laal bindi; study reminders ab Web Push se band app par bhi (send-reminders function + cron, DEPLOY.md). Asli phone par push test BAAKI
- (15 Dec) Ask AI polish: natural awaaz (ask-voice.js) ab sach me ask-chat se juri hai (fail ho to browser awaaz); picker ka Female/Male natural awaaz par bhi lagta hai; speed/pitch/Baat mode ek jagah jude; 👎 report -> ask-report.js + admin-ai-reports.html; admin-usage.html; study reminders (ask-remind.js, sirf app khula ho tab); offline Ask AI. DEPLOY BAAKI: tts-edge function + supabase/migrations/20261214_*.sql run karo
- ask-vision.js (naya): ask-chat me photo se sawaal. Photo Gemini (smart-task-solver) ko jati hai, text Groq par hi rehta hai. Photo wale sawaal-jawab ask-history me bhi save hote hain, aur photo ke baad 15 min tak text follow-up me photo ka sawaal + jawab prompt me judta hai. Cache version: 3.9.0.1. Asli phone par test BAAKI
- supabase/functions/roitx-brain (naya): agent ka 'matlab samjho' function, ab repo me hai. Output ek whitelist se guzarta hai (agent ke detect() se test kiya). DEPLOY BAAKI
- roitx-agent.js: chat ke task ab study-timer ke 'studio_tasks' me (ek hi list), focus poora hone par 'study_stats' me jodta hai, 'aaj/hafte kitna padha' aur streak study_stats se, AI context me calendar events + pichhle test results (Supabase, 5 min cache). Purane 'roitx_agent_tasks' ek baar migrate hote hain
- roitx-agent.js bug fix: agent ka context ab smart-task-stream par bhi jata hai (pehle sirf smart-task / -fast par jata tha)
- Homepage: heading "PM Roitx", tagline "Smart padho, aage badho, Roitx ke saath", SEO text
- Admin/upload pages par noindex, favicon fix, image alt text, kuch images chhoti
- Database: role protection, write rules, notification permission, public_profiles view
  (view ki "Security Definer" warning jaan-boojh kar hai)
- Is update me: push subscription ab save_push_subscription function se save hoti hai
- Cache version pehle 3.8.3.5 tha, ab 3.9.0.1
- tools me SVG icons; naye: stopwatch, unit converter, aaj kya padhu, aankh aaram
- chat ke suggestions command sheet me alag hisse me
- ask-chat tools ka naya UI: icon grid, neeche se khulne wali sheet, progress bar, timer ring
- ask-chat: saare study tools command button wali sheet me; naye: focus timer, percentage, exam countdown, chat download
- ask-chat: aaj ke kaam, jawab aur quiz score share, saved me search, bada text
- ask-chat: 5 sawaal, mera progress, jawab ke baad follow-up buttons, alag icons
- bug fix: exam countdown, AI error message, saved jawab har account ka alag
- ask-tutor: upar wali bar hatayi; star sirf AI jawab ki action row me; revise aur saved ab suggestions me
- ask-chat: naya ask-tutor.js (test results se revise button, ⭐ save jawab, device par). Real login/AI se test baaki
- menu button final: do lines (style A)
- menu button ab simple teen lines; refbook.html par books.png
- 5 pages ke title/share (og) tags theek, board-updates sitemap me
- study timer, notes (view.html), calendar pages par apne icon; in images ka EXIF/location data hataya
- menu button: ghoomti rangeen ring wala naya design
- Board Updates page par 2027 exam countdown (dates news reports se, official date sheet se milani hai)
- home page ka naya menu button
- bell aur theme button chhote, gol, ek jaisa style
- marks.sql (score database me ginta hai) diya gaya
- index header compact (theme button gol), streak 1 din par adhjali lakdiyan
- ask-chat.js minify ho gayi. BADLAV ask-chat.src.js me karo, phir dobara minify (esbuild --minify --charset=utf8)

## Baaki
- Asli phone par test: ask-vision.js (camera / gallery) aur agent ke naye data (events, test results). Code level par fake DOM se test ho chuka hai
- roitx-brain deploy karna: supabase functions deploy roitx-brain (Dashboard me naya function bhi chalega). Pehle se deploy ho to ye naya index.ts usse replace karega, pehle purana dekh lo
- push.sql ka doosra hissa chalana aur check karna
- Test scoring server par le jaana
- Minified ask-chat.js ko browser me check karna

## Note
- Splash screen ko bina kahe mat badlo
