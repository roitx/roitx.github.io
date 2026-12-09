// smart-task-stream: ask-chat.html ke liye STREAMING jawab (Groq, SSE) + rate limit.
// POST { prompt, language?, prefer?: 'big', temperature?, max_tokens? }  ->  text/event-stream (OpenAI/Groq SSE format)
// smart-task-fast jaise hi keys (GROQ_API_KEY, _1.._5) aur models (GROQ_MODELS, default gpt-oss-20b -> 120b) use hota hai; naya secret nahi chahiye.
// Ye function deploy na ho / fail ho to ask-chat.js apne aap smart-task-fast par chala jata hai.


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
const DEFAULT_MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']
const CONNECT_BUDGET_MS = 14000   // stream shuru hone (pehla response) tak ka max time
const MAX_PROMPT_CHARS = 60000
const noReasoningCfg = new Set<string>()

const json = (obj: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json', ...extra } })

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const started = Date.now()
  const left = () => CONNECT_BUDGET_MS - (Date.now() - started)

  try {
    const body = await req.json()
    const userPrompt: string = String(body.prompt || body.query || '')
    if (!userPrompt.trim()) return json({ error: 'prompt khali hai' }, 400)
    if (userPrompt.length > MAX_PROMPT_CHARS) return json({ error: 'prompt bahut bada hai' }, 413)

    // Rate limit Groq call se PEHLE (quota yahin bachta hai)
    const rl = await enforceRateLimit(req, corsHeaders, {
      scope: 'ai',
      guest: envLimits('RL_AI', { perMinute: 30, perDay: 600 }),
      user: envLimits('RL_AI_USER', { perMinute: 40, perDay: 800 }),
    })
    if (!rl.ok) return rl.res

    const langMap: Record<string, string> = { hinglish: 'Hinglish (Roman Hindi + English)', hi: 'Hindi (Devanagari script)', en: 'English' }
    const language = langMap[body.language] || body.language || 'English'
    const len = userPrompt.length
    let maxTokens = len < 150 ? 1024 : len < 500 ? 1536 : len < 2000 ? 3072 : 4096
    if (typeof body.max_tokens === 'number') maxTokens = Math.min(8192, Math.max(256, body.max_tokens))
    const temperature = typeof body.temperature === 'number' ? Math.min(1.2, Math.max(0, body.temperature)) : 0.4

    const keys = [
      Deno.env.get('GROQ_API_KEY'), Deno.env.get('GROQ_API_KEY_1'), Deno.env.get('GROQ_API_KEY_2'),
      Deno.env.get('GROQ_API_KEY_3'), Deno.env.get('GROQ_API_KEY_4'), Deno.env.get('GROQ_API_KEY_5'),
    ].filter(Boolean) as string[]
    if (keys.length === 0) return json({ error: 'GROQ API Keys missing in Environment Variables!' }, 500)
    const shuffled = [...keys].sort(() => Math.random() - 0.5)

    let models = (Deno.env.get('GROQ_MODELS') || '').split(',').map((s) => s.trim()).filter(Boolean)
    if (models.length === 0) models = DEFAULT_MODELS
    if (body.prefer === 'big') models = [...models].reverse()

    const systemInstruction = `Direct & Fast Tutor. Answer precisely in (${language}). No extra intro, no chatter. Use LaTeX ($...$) for Math.`
    const failures = new Set<string>()
    let upstreamRetry = ''

    // Connection phase ka timeout alag controller se: stream shuru hone ke baad body ko timeout se mat kaato.
    // User "Roko" dabaye / tab band kare (req.signal) to Groq request bhi band.
    async function open(model: string, key: string, reasoningLow: boolean): Promise<Response> {
      const ac = new AbortController()
      const onAbort = () => ac.abort()
      req.signal.addEventListener('abort', onAbort)
      const t = setTimeout(() => ac.abort(), Math.max(1000, Math.min(10000, left())))
      try {
        const payload: any = {
          model, stream: true, temperature, max_tokens: maxTokens,
          messages: [{ role: 'system', content: systemInstruction }, { role: 'user', content: userPrompt }],
        }
        if (reasoningLow) payload.reasoning_effort = 'low'
        return await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify(payload),
          signal: ac.signal,
        })
      } finally {
        clearTimeout(t)
        req.signal.removeEventListener('abort', onAbort)
      }
    }

    for (const model of models) {
      for (const key of shuffled) {
        if (left() < 1500) break
        try {
          let res = await open(model, key, !noReasoningCfg.has(model))
          if (res.status === 400 && !noReasoningCfg.has(model)) {   // reasoning_effort support nahi: bina uske ek baar aur
            noReasoningCfg.add(model)
            res = await open(model, key, false)
          }
          if (res.ok && res.body) {
            console.log('[stream] ok', model, Date.now() - started, 'ms')
            return new Response(res.body, {
              status: 200,
              headers: {
                ...corsHeaders,
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache, no-transform',
                'X-Accel-Buffering': 'no',
                'X-RateLimit-Remaining': String(rl.remaining),
              },
            })
          }
          const detail = (await res.text().catch(() => '')).slice(0, 120)
          failures.add(`${model}: ${res.status} ${detail}`)
          if (res.status === 429) upstreamRetry = res.headers.get('retry-after') || upstreamRetry
          if (res.status === 404) break          // model hi nahi hai: agla model
          // 429 / 401 / 5xx: agli key
        } catch (e: any) {
          if (req.signal.aborted) return new Response(null, { status: 499 })
          failures.add(`${model}: ${e?.message || e}`)
          if (e?.name === 'AbortError') break    // model dheema: agla model
        }
      }
    }

    console.log('[stream] failed', Date.now() - started, 'ms', [...failures].join(' | '))
    // Sab keys ka quota khatam (429) to client ko 429 mat do (wo purane route par nahi jayega); 503 par smart-task-fast try karega
    return json({ error: `Stream AI failed: ${[...failures].slice(0, 3).join(' | ') || 'no response'}` }, 503, upstreamRetry ? { 'Retry-After': upstreamRetry } : {})
  } catch (err: any) {
    return json({ error: err?.message || 'Internal Server Error' }, 500)
  }
})
