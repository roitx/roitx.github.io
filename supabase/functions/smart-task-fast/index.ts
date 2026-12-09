// smart-task-fast: ask-chat.html aur solver.html ke "chhote AI" (Groq) ke liye.
// smart-task jaisa hi request/response (prompt, language, max_tokens; optional temperature, prefer:'big') -> {choices:[{message:{content}}], text}.
// Purane smart-task ko ye bilkul nahi chhuta. Wahi GROQ_API_KEY* secrets use hote hain, naya secret nahi chahiye.
//
// Kya alag hai:
//  - Har request par models ki list nahi maangta (ek network round trip bachta hai)
//  - Seedha fixed chat models; tts / whisper / guard jaise models try nahi hote
//  - gpt-oss me "reasoning" low rakhta hai, taaki jawab jaldi aaye aur tokens sochne me kharch na hon
//  - 429 (rate limit) par agli key, model na mile (404 / decommissioned) to agla model
//  - fail hone par proper error (HTTP 500) + kaunsa model kyu fail hua
//
// Chahe to Supabase > Edge Functions > Secrets me GROQ_MODELS daal kar models badal sakte ho,
// jaise:  openai/gpt-oss-20b,openai/gpt-oss-120b

// ===================== RATE LIMIT + CORS (har function me same copy; Dashboard deploy ke liye self-contained) =====================
// Guest -> IP ke hisaab se | Login user -> user-id ke hisaab se (client `x-user-jwt` header me session access_token bhejta hai).
// Setup: supabase/migrations/20261209_api_rate_limits.sql ek baar run karo.
// Optional secrets: ALLOWED_ORIGINS, RATE_LIMIT_FAIL_CLOSED=1, Teammate/admin/superadmin: profiles.role se automatic limit-free,
//                   RL_AI_PER_MIN / RL_AI_PER_DAY / RL_AI_USER_PER_MIN / RL_AI_USER_PER_DAY  (aur RL_GEN_*, RL_SOLVER_* isi tarah)
import { createClient } from "npm:@supabase/supabase-js@2";

type Limits = { perMinute: number; perDay: number };

// Dhyan: Jio / Airtel jaise mobile networks me bahut se students ek hi IP share karte hain (CGNAT), isliye guest limit thodi udaar rakhi hai.
function envLimits(prefix: string, def: Limits): Limits {
  const n = (k: string, d: number) => { const v = Number(Deno.env.get(prefix + k)); return Number.isFinite(v) && v > 0 ? v : d; };
  return { perMinute: n("_PER_MIN", def.perMinute), perDay: n("_PER_DAY", def.perDay) };
}

// deno-lint-ignore no-explicit-any
let _admin: any = null;
// deno-lint-ignore no-explicit-any
function db(): any {
  if (!_admin) {
    _admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return _admin;
}

// Supabase gateway Cloudflare ke peeche hai: cf-connecting-ip bharosemand hai. x-forwarded-for ka pehla hissa
// client khud bhi bhej sakta hai, isliye wo sabse aakhir ka fallback hai.
function clientIp(req: Request): string {
  const h = req.headers;
  return h.get("cf-connecting-ip") || h.get("x-real-ip") || (h.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
}

// Teammate / admin pehchaan: sirf profiles.role = teammate / admin / superadmin (manage-team.html wale roles). Student ko hamesha fixed limit. Result 60s cache.
const _teamCache = new Map<string, { v: boolean; t: number }>();
async function isTeamUser(uid: string): Promise<boolean> {
  const hit = _teamCache.get(uid);
  if (hit && Date.now() - hit.t < 60000) return hit.v;
  let v = false;
  try {
    const { data } = await db().from("profiles").select("role").eq("id", uid).maybeSingle();
    const role = String(data?.role || "").toLowerCase();
    v = ["teammate", "admin", "superadmin"].includes(role);
  } catch (_) { v = false; }
  if (_teamCache.size > 500) _teamCache.clear();
  _teamCache.set(uid, { v, t: Date.now() });
  return v;
}

async function userFromJwt(jwt: string): Promise<{ id: string; email: string } | null> {
  if (!jwt) return null;
  try {
    const { data, error } = await db().auth.getUser(jwt);   // Auth server se verify (sirf decode nahi)
    return error || !data?.user ? null : { id: data.user.id, email: String(data.user.email || "").toLowerCase() };
  } catch {
    return null;
  }
}

function tooMany(cors: Record<string, string>, retryAfter: number, msg: string): Response {
  return new Response(JSON.stringify({ error: "rate_limited", message: msg, retry_after: retryAfter }), {
    status: 429,
    headers: { ...cors, "Access-Control-Expose-Headers": "Retry-After, X-RateLimit-Remaining", "Content-Type": "application/json", "Retry-After": String(retryAfter) },
  });
}

type RateResult = { ok: true; who: string; remaining: number } | { ok: false; res: Response };

async function enforceRateLimit(
  req: Request,
  cors: Record<string, string>,
  opts: { scope: string; guest: Limits; user: Limits },
): Promise<RateResult> {
  try {
    const ip = clientIp(req);

    const usr = await userFromJwt(req.headers.get("x-user-jwt") || "");
    const uid = usr ? usr.id : null;
    // Team / admin (profiles.role): login ke baad limit-free. Login student ko fixed user-limit lagti hai. IP badalne se fark nahi padta.
    if (usr && await isTeamUser(usr.id)) {
      return { ok: true, who: "team-user", remaining: -1 };
    }
    const who = uid ? `u:${uid}` : `ip:${ip}`;
    const lim = uid ? opts.user : opts.guest;

    const m = await db().rpc("check_rate_limit", { p_bucket: `${opts.scope}:${who}:m`, p_limit: lim.perMinute, p_window_seconds: 60 });
    if (m.error) throw m.error;
    const mr = Array.isArray(m.data) ? m.data[0] : m.data;
    if (!mr.allowed) return { ok: false, res: tooMany(cors, mr.retry_after, "Bahut zyada requests ho gayi — thodi der baad try karo.") };

    const d = await db().rpc("check_rate_limit", { p_bucket: `${opts.scope}:${who}:d`, p_limit: lim.perDay, p_window_seconds: 86400 });
    if (d.error) throw d.error;
    const dr = Array.isArray(d.data) ? d.data[0] : d.data;
    if (!dr.allowed) return { ok: false, res: tooMany(cors, dr.retry_after, "Aaj ki AI limit poori ho gayi. Kal phir try karo.") };

    return { ok: true, who, remaining: Math.min(mr.remaining, dr.remaining) };
  } catch (e) {
    console.error("rate-limit error:", e);
    if (Deno.env.get("RATE_LIMIT_FAIL_CLOSED") === "1") return { ok: false, res: tooMany(cors, 30, "Server abhi busy hai, thodi der baad try karo.") };
    return { ok: true, who: "unchecked", remaining: -1 };   // DB atka to site na ruke (fail-open)
  }
}
// ===================== /RATE LIMIT =====================

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-user-jwt',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const DEFAULT_MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']   // pehle sabse tez, phir bada
const TOTAL_BUDGET_MS = 16000   // poore function ka max time
const PER_CALL_MS = 12000       // ek model call ka max time

const noReasoningCfg = new Set<string>()   // jin models ne reasoning_effort reject kiya (isolate me yaad rahega)

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const started = Date.now()
  const left = () => TOTAL_BUDGET_MS - (Date.now() - started)

  try {
    const body = await req.json()

    // Rate limit (guest = per-IP, login = per-user) AI call se pehle
    const rl = await enforceRateLimit(req, corsHeaders, { scope: 'ai', guest: envLimits('RL_AI', { perMinute: 30, perDay: 600 }), user: envLimits('RL_AI_USER', { perMinute: 40, perDay: 800 }) })
    if (!rl.ok) return rl.res

    let userPrompt: string = body.prompt || body.query || ''
    if (!userPrompt && Array.isArray(body.contents)) {
      userPrompt = body.contents
        .map((c: any) => c.parts?.map((p: any) => p.text).join('\n'))
        .filter(Boolean)
        .join('\n')
    }
    const langMap: Record<string, string> = {
      hinglish: 'Hinglish (Roman Hindi + English)',
      hi: 'Hindi (Devanagari script)',
      en: 'English',
    }
    const language = langMap[body.language] || body.language || 'English'

    // Prompt ki lambai se max tokens (reasoning ke liye thoda extra jagah)
    const len = userPrompt.length
    let maxTokens = len < 150 ? 1024 : len < 500 ? 1536 : len < 2000 ? 3072 : 4096
    if (typeof body.max_tokens === 'number') maxTokens = body.max_tokens

    const keys = [
      Deno.env.get('GROQ_API_KEY'),
      Deno.env.get('GROQ_API_KEY_1'),
      Deno.env.get('GROQ_API_KEY_2'),
      Deno.env.get('GROQ_API_KEY_3'),
      Deno.env.get('GROQ_API_KEY_4'),
      Deno.env.get('GROQ_API_KEY_5'),
    ].filter(Boolean) as string[]
    if (keys.length === 0) return json({ error: 'GROQ API Keys missing in Environment Variables!' }, 500)
    const shuffled = [...keys].sort(() => Math.random() - 0.5)

    const systemInstruction =
      `Direct & Fast Tutor. Answer precisely in (${language}). No extra intro, no chatter. Use LaTeX ($...$) for Math.`

    let models = (Deno.env.get('GROQ_MODELS') || '').split(',').map((s) => s.trim()).filter(Boolean)
    if (models.length === 0) models = DEFAULT_MODELS
    // Client "prefer: big" bheje (jaise jawab me repetition aane par dobara try) to bada model pehle
    if (body.prefer === 'big') models = [...models].reverse()
    const temperature = typeof body.temperature === 'number' ? Math.min(1.2, Math.max(0, body.temperature)) : 0.4

    const failures = new Set<string>()

    async function callModel(model: string, key: string, reasoningLow: boolean) {
      const payload: any = {
        model,
        messages: [
          { role: 'system', content: systemInstruction },
          { role: 'user', content: userPrompt || 'Hello' },
        ],
        temperature,
        max_tokens: maxTokens,
      }
      if (reasoningLow) payload.reasoning_effort = 'low'
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(Math.max(1000, Math.min(PER_CALL_MS, left()))),
      })
      const data = await res.json().catch(() => ({}))
      if (data.error) {
        return { status: res.status, code: String(data.error.code || ''), err: String(data.error.message || 'error') }
      }
      let text: string = data.choices?.[0]?.message?.content || ''
      text = text.replace(/<think>[\s\S]*?<\/think>/g, '').trim()   // kuch models <think> bhi bhejte hain
      if (!text) return { status: res.status, code: '', err: `empty (${data.choices?.[0]?.finish_reason || 'no text'})` }
      return { status: res.status, code: '', text }
    }

    let gone = 0
    async function tryModels(list: string[]) {
      for (const model of list) {
        for (const key of shuffled) {
          if (left() < 1500) return null
          try {
            let r: any = await callModel(model, key, !noReasoningCfg.has(model))
            // reasoning_effort ye model support na kare to bina uske ek baar aur (aur yaad rakho)
            if (!r.text && r.status === 400 && !/decommission|not_found/i.test(r.code) && !noReasoningCfg.has(model)) {
              noReasoningCfg.add(model)
              r = await callModel(model, key, false)
            }
            if (r.text) return { text: r.text as string, model }
            failures.add(`${model}: ${r.status} ${r.code} ${r.err.slice(0, 90)}`)
            if (r.status === 404 || /decommission|model_not_found/i.test(r.code)) { gone++; break }   // model hi nahi hai
          } catch (e: any) {
            failures.add(`${model}: ${e?.message || e}`)
            if (e?.name === 'TimeoutError') break   // model dheema hai, agle model par jao
          }
        }
      }
      return null
    }

    let result = await tryModels(models)

    // Sab fixed models gayab (naam badal gaye ho) to ek baar chat models khoj lo
    if (!result && gone >= models.length && left() > 4000) {
      try {
        const r = await fetch('https://api.groq.com/openai/v1/models', {
          headers: { Authorization: `Bearer ${shuffled[0]}` },
          signal: AbortSignal.timeout(4000),
        })
        const d = await r.json()
        const found = (d.data || [])
          .map((m: any) => String(m.id))
          .filter((id: string) => !/whisper|guard|tts|orpheus|playai|compound|embed|safeguard/i.test(id))
          .sort((a: string, b: string) => Number(/120b|70b|large/.test(a)) - Number(/120b|70b|large/.test(b)))   // chhote pehle
          .slice(0, 3)
        if (found.length) result = await tryModels(found)
      } catch (e: any) {
        failures.add(`discovery: ${e?.message || e}`)
      }
    }

    if (!result) {
      console.log('[fast] failed', Date.now() - started, 'ms', [...failures].join(' | '))
      return json({ error: `Fast AI failed: ${[...failures].slice(0, 4).join(' | ') || 'no response'}` }, 500)
    }

    console.log('[fast] ok', result.model, Date.now() - started, 'ms')
    return json({
      choices: [{ message: { content: result.text } }],
      text: result.text,
      model: result.model,
    })
  } catch (err: any) {
    return json({ error: err?.message || 'Internal Server Error' }, 500)
  }
})
