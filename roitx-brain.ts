// Supabase Edge Function: roitx-brain (user ki baat ka matlab samajhta hai)
// Secrets: GROQ_API_KEY, GROQ_API_KEY_1 ... GROQ_API_KEY_5 (jo hon)
// Limit: guest ko IP ke hisaab se, login student ko user-id ke hisaab se. Teammate/admin/superadmin par koi limit nahi.
// Paid plan (subscriptions table) wale ki limit plans.limit_multiplier guna ho jati hai.
// Optional secrets: RL_BRAIN_PER_MIN, RL_BRAIN_PER_DAY, RL_BRAIN_USER_PER_MIN, RL_BRAIN_USER_PER_DAY
import { createClient } from "npm:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-user-jwt",
};

const SYSTEM = `Tum PM Roitx study app (class 9-12) ke router ho. User ki Hindi/Hinglish/English baat ka matlab samjho.
Sirf JSON do: {"command": "..."}. command inme se ek:
"open pdf <class> <physics|chemistry|biology|maths> ch<number>"  (chapter PDF chahiye, ya poochha ki upload hai ya nahi)
"formula class <class> <subject>"  (formula chahiye)
"<page> kholo"  page: pyq, library, calculator, calendar, study timer, flashcards, test, downloads, board updates
"<minute> minute focus", "focus band", "task: <kaam>", "mere task", "exam YYYY-MM-DD", "exam me kitne din"
"reminder kholo"  (user reminder / yaad dilana / alarm lagana chahe, jaise "ek reminder lagao", "mujhe 7 baje yaad dilao". Ye task nahi hai)
"chat"  (padhai ka sawal, samjhana, baat-cheet, ya kuch bhi jo upar saaf na ho)
Class, subject ya chapter pata na ho to andaza mat lagao, "chat" do.`;

// ---- limit ----
const num = (name: string, fallback: number) => {
  const v = Number(Deno.env.get(name));
  return Number.isFinite(v) && v > 0 ? v : fallback;
};
// Mobile network par kai students ek hi IP share karte hain, isliye guest limit thodi khuli rakhi hai.
const LIMITS = {
  guest: { perMin: num("RL_BRAIN_PER_MIN", 20), perDay: num("RL_BRAIN_PER_DAY", 300) },
  user: { perMin: num("RL_BRAIN_USER_PER_MIN", 30), perDay: num("RL_BRAIN_USER_PER_DAY", 500) },
};

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Cloudflare ke peeche hai, isliye cf-connecting-ip par bharosa kar sakte hain.
function clientIp(req: Request) {
  const h = req.headers;
  return h.get("cf-connecting-ip") || h.get("x-real-ip") || (h.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

async function userFromJwt(jwt: string) {
  if (!jwt) return null;
  try {
    const { data, error } = await admin.auth.getUser(jwt);
    return error || !data?.user ? null : data.user.id;
  } catch (_) {
    return null;
  }
}

// Role aur plan baar-baar DB se na uthana pade, isliye 1 minute yaad rakhte hain.
const teamCache = new Map<string, { yes: boolean; at: number }>();
async function isTeam(uid: string) {
  const old = teamCache.get(uid);
  if (old && Date.now() - old.at < 60000) return old.yes;
  let yes = false;
  try {
    const { data } = await admin.from("profiles").select("role").eq("id", uid).maybeSingle();
    yes = ["teammate", "admin", "superadmin"].includes(String(data?.role || "").toLowerCase());
  } catch (_) { /* role na mile to student maan lo */ }
  if (teamCache.size > 500) teamCache.clear();
  teamCache.set(uid, { yes, at: Date.now() });
  return yes;
}

const planCache = new Map<string, { x: number; at: number }>();
async function multiplierFor(uid: string) {
  const old = planCache.get(uid);
  if (old && Date.now() - old.at < 60000) return old.x;
  let x = 1;
  try {
    const { data } = await admin.rpc("plan_multiplier", { p_user: uid });
    x = Number(data) >= 1 ? Number(data) : 1;
  } catch (_) { /* plan na mile to free maan lo */ }
  if (planCache.size > 500) planCache.clear();
  planCache.set(uid, { x, at: Date.now() });
  return x;
}

async function hit(bucket: string, limit: number, seconds: number) {
  const { data, error } = await admin.rpc("check_rate_limit", { p_bucket: bucket, p_limit: limit, p_window_seconds: seconds });
  if (error) throw error;
  return Array.isArray(data) ? data[0] : data;
}

// true = nikal sakta hai, false = limit poori
async function allowed(req: Request) {
  try {
    const uid = await userFromJwt(req.headers.get("x-user-jwt") || "");
    if (uid && await isTeam(uid)) return true;
    const who = uid ? `u:${uid}` : `ip:${clientIp(req)}`;
    const lim = uid ? LIMITS.user : LIMITS.guest;
    const x = uid ? await multiplierFor(uid) : 1;
    const m = await hit(`brain:${who}:m`, Math.round(lim.perMin * x), 60);
    if (!m.allowed) return false;
    const d = await hit(`brain:${who}:d`, Math.round(lim.perDay * x), 86400);
    return d.allowed;
  } catch (e) {
    console.error("rate-limit error:", e);
    return true; // DB atka to site na ruke
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  const reply = (command: string) => Response.json({ command }, { headers: CORS });

  if (!(await allowed(req))) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { ...CORS, "Retry-After": "60" } });
  }

  try {
    const { text, history, today } = await req.json();
    // Saari keys me se shuruaat har baar alag, taaki load bante.
    const keys = ["", "_1", "_2", "_3", "_4", "_5"]
      .map((n) => Deno.env.get("GROQ_API_KEY" + n))
      .filter(Boolean);
    const start = Math.floor(Math.random() * keys.length);
    let res;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[(start + i) % keys.length];
      res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "openai/gpt-oss-20b",
          reasoning_effort: "low",
          temperature: 0,
          max_completion_tokens: 600,
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: `${SYSTEM}\nAaj: ${String(today).slice(0, 10)}` },
            { role: "user", content: `Pichhli baat:\n${String(history || "").slice(-600)}\n\nAb: ${String(text).slice(0, 300)}` },
          ],
        }),
      });
      // Limit khatam (429) ya kharab key (401/403) ho to agli key.
      if (![401, 403, 429].includes(res.status)) break;
    }
    if (!res || !res.ok) return reply("chat");
    const data = await res.json();
    return reply(String(JSON.parse(data.choices[0].message.content).command || "chat").slice(0, 120));
  } catch (_) {
    return reply("chat");
  }
});
