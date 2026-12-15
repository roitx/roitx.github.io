// send-reminders: study_reminders table ke jo reminders ka time aa gaya unhe Web Push se bhejta hai (app band ho tab bhi).
// Cron har minute isse bulata hai (supabase/migrations/20261215_study_reminders_push.sql ke neeche wala snippet).
//
// Secrets (Edge Functions -> Secrets):
//   VAPID_PUBLIC_KEY   wahi jo js/script.js me VAPID_PUBLIC_KEY hai
//   VAPID_PRIVATE_KEY  us key-pair ki private key (jo tumhare `web-push` function me bhi lagi hai)
//   VAPID_SUBJECT      mailto:tumhari-email@example.com
//   CRON_SECRET        koi lamba random text; cron wale snippet me bhi wahi
// Supabase khud deta hai: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY
//
// Deploy: Dashboard -> Edge Functions -> New function -> naam: send-reminders -> ye file paste -> Deploy
//         (CLI: supabase functions deploy send-reminders --no-verify-jwt)
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const DAY = 86400000;
const GRACE_MS = 12 * 3600 * 1000;   // itna purana reminder bhi bhej do (cron ruka ho to); usse purana chhod do
const BATCH = 200;

function pad(n: number) { return n < 10 ? "0" + n : String(n); }
// tag ka din: device ke local din ke hisaab se (client ka dayKey jaisa), taaki local aur push notification ek ho jayein
function dayKeyAt(ms: number, tzMin: number) {
  const d = new Date(ms + tzMin * 60000);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
}

Deno.serve(async (req) => {
  const secret = Deno.env.get("CRON_SECRET") || "";
  if (!secret || req.headers.get("x-cron-secret") !== secret) {
    return new Response("forbidden", { status: 403 });
  }
  const pub = Deno.env.get("VAPID_PUBLIC_KEY"), priv = Deno.env.get("VAPID_PRIVATE_KEY");
  if (!pub || !priv) return new Response("VAPID keys missing", { status: 500 });
  webpush.setVapidDetails(Deno.env.get("VAPID_SUBJECT") || "mailto:admin@roitx.dpdns.org", pub, priv);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const { data: rows, error } = await db
    .from("study_reminders").select("*").lte("due_at", nowIso).order("due_at").limit(BATCH);
  if (error) return new Response("db: " + error.message, { status: 500 });

  let sent = 0, dropped = 0, failed = 0;
  const deadEndpoints = new Set<string>();

  for (const r of rows || []) {
    const dueMs = new Date(r.due_at).getTime();
    const fresh = now - dueMs <= GRACE_MS;
    if (fresh && !deadEndpoints.has(r.endpoint)) {
      const tag = r.repeat_daily ? String(r.tag).replace(/:.*$/, "") + ":" + dayKeyAt(dueMs, r.tz_min) : r.tag;
      try {
        await webpush.sendNotification(
          r.sub,
          JSON.stringify({ title: r.title, body: r.body, url: r.url, tag }),
          { TTL: 6 * 3600, urgency: "high" },
        );
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) deadEndpoints.add(r.endpoint);   // subscription khatam
        else failed++;
      }
    }
    // Aage badhao: daily -> agla din, baaki -> hata do
    if (r.repeat_daily && !deadEndpoints.has(r.endpoint)) {
      let next = dueMs + DAY;
      while (next <= now) next += DAY;
      await db.from("study_reminders").update({ due_at: new Date(next).toISOString() }).eq("id", r.id);
    } else {
      await db.from("study_reminders").delete().eq("id", r.id);
      dropped++;
    }
  }
  for (const ep of deadEndpoints) await db.from("study_reminders").delete().eq("endpoint", ep);

  return Response.json({ checked: rows?.length || 0, sent, dropped, failed, dead: deadEndpoints.size });
});
