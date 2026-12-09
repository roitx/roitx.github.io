// smart-task (GENERATOR): admin-pyq-generator, admin-flashcard-generator, admin-ai-test ke liye.
// Request: { prompt, image?, max_tokens?, temperature?, json? }  (purane jaisa hi)
// Response: { choices:[{message:{content}}], text, model, finish_reason, truncated? }
//
// Pehle ke muqable kya behtar hai:
//  - Bade output ka support: default 32768 output tokens (pehle 2560-4096 par kat jata tha -> JSON toot-ta tha)
//  - Lamba time: ek call ko 120 sec (pehle 18-30 sec), kul 135 sec (Supabase ki ~150 sec limit ke andar)
//  - JSON mode: prompt me JSON maanga ho to Gemini ko responseMimeType=application/json, yaani valid JSON
//  - Output beech me kat jaye (MAX_TOKENS) to complete questions/cards bacha kar JSON band kar deta hai
//  - JSON kharab nikle to agli key / agle model par khud dobara try
//  - Tutor wala "Answer in English" instruction nahi lagta (wo Hindi/Bilingual prompts se takrata tha)
//  - Models ki list nahi maangta, seedha current flash models
//  - Purane provider:'groq' wale fallback calls bhi chalte rahenge (solver / ask-chat / calculator ke fallback)
//
// Secrets (optional): GEN_MODELS = gemini-3.8-flash,gemini-3.5-flash-lite   |  GROQ_MODELS = openai/gpt-oss-20b,openai/gpt-oss-120b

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

const DEFAULT_GEN_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite']
const DEFAULT_GROQ_MODELS = ['openai/gpt-oss-20b', 'openai/gpt-oss-120b']
const TOTAL_BUDGET_MS = 135000
const PER_CALL_MS = 50000
const DEFAULT_MAX_TOKENS = 32768
const noThinkingCfg = new Set<string>()   // jin models ne thinkingConfig reject kiya (isolate me yaad rahega)

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })

// ---------- JSON helpers ----------
function stripFences(t: string) {
  return t.replace(/^\s*```(?:json)?\s*/i, '').replace(/\s*```\s*$/i, '').trim()
}

// Beech me kate JSON ko: aakhri poore element tak kaat kar bracket band kar do. Na ho sake to null.
function repairJson(text: string): string | null {
  let t = stripFences(text)
  const start = t.search(/[\[{]/)
  if (start < 0) return null
  t = t.slice(start)
  try { JSON.parse(t); return t } catch (_) { /* neeche repair */ }
  const stack: string[] = []
  let inStr = false, esc = false, lastGood = -1
  let lastStack: string[] = []
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (inStr) {
      if (esc) esc = false
      else if (c === '\\') esc = true
      else if (c === '"') inStr = false
      continue
    }
    if (c === '"') { inStr = true; continue }
    if (c === '{' || c === '[') { stack.push(c); continue }
    if (c === '}' || c === ']') {
      stack.pop()
      if (stack.length === 0) {                       // poori value band, aage fuzool text ho sakta hai
        const whole = t.slice(0, i + 1)
        try { JSON.parse(whole); return whole } catch (_) { return null }
      }
      if (stack[stack.length - 1] === '[') { lastGood = i + 1; lastStack = [...stack] }   // array ka ek element poora hua
    }
  }
  if (lastGood < 0) return null
  const closers = [...lastStack].reverse().map((x) => (x === '[' ? ']' : '}')).join('')
  const fixed = t.slice(0, lastGood) + closers
  try { JSON.parse(fixed); return fixed } catch (_) { return null }
}

// ---------- Groq (sirf purane fallback calls ke liye) ----------
async function groqAnswer(userPrompt: string, language: string, maxTokens: number, temperature: number, started: number) {
  const keys = [
    Deno.env.get('GROQ_API_KEY'), Deno.env.get('GROQ_API_KEY_1'), Deno.env.get('GROQ_API_KEY_2'),
    Deno.env.get('GROQ_API_KEY_3'), Deno.env.get('GROQ_API_KEY_4'), Deno.env.get('GROQ_API_KEY_5'),
  ].filter(Boolean) as string[]
  if (!keys.length) throw new Error('GROQ API Keys missing in Environment Variables!')
  const shuffled = [...keys].sort(() => Math.random() - 0.5)
  let models = (Deno.env.get('GROQ_MODELS') || '').split(',').map((s) => s.trim()).filter(Boolean)
  if (!models.length) models = DEFAULT_GROQ_MODELS
  const failures = new Set<string>()
  const left = () => 25000 - (Date.now() - started)
  for (const model of models) {
    for (const key of shuffled) {
      if (left() < 1500) break
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
          body: JSON.stringify({
            model,
            messages: [
              { role: 'system', content: `Direct & Fast Tutor. Answer precisely in (${language}). No extra intro, no chatter. Use LaTeX ($...$) for Math.` },
              { role: 'user', content: userPrompt || 'Hello' },
            ],
            temperature,
            max_tokens: Math.min(maxTokens, 8192),
            reasoning_effort: 'low',
          }),
          signal: AbortSignal.timeout(Math.max(1000, Math.min(12000, left()))),
        })
        const d = await res.json().catch(() => ({}))
        if (d.error) { failures.add(`${model}: ${res.status} ${String(d.error.message || '').slice(0, 80)}`); if (res.status === 404) break; continue }
        const text = String(d.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim()
        if (text) return { text, model }
        failures.add(`${model}: empty`)
      } catch (e: any) {
        failures.add(`${model}: ${e?.message || e}`)
        if (e?.name === 'TimeoutError') break
      }
    }
  }
  throw new Error(`Groq failed: ${[...failures].slice(0, 3).join(' | ') || 'no response'}`)
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  const started = Date.now()
  const left = () => TOTAL_BUDGET_MS - (Date.now() - started)

  try {
    const body = await req.json()

    // Rate limit (guest = per-IP, login = per-user) AI call se pehle
    const rl = await enforceRateLimit(req, corsHeaders, body.provider === 'groq'
      ? { scope: 'ai', guest: envLimits('RL_AI', { perMinute: 30, perDay: 600 }), user: envLimits('RL_AI_USER', { perMinute: 40, perDay: 800 }) }
      : { scope: 'gen', guest: envLimits('RL_GEN', { perMinute: 8, perDay: 150 }), user: envLimits('RL_GEN_USER', { perMinute: 15, perDay: 400 }) })
    if (!rl.ok) return rl.res

    let userPrompt: string = body.prompt || body.query || ''
    if (!userPrompt && Array.isArray(body.contents)) {
      userPrompt = body.contents
        .map((c: any) => c.parts?.map((p: any) => p.text).join('\n'))
        .filter(Boolean)
        .join('\n')
    }
    const imagePayload = body.image || body.file || body.fileData || null
    const langMap: Record<string, string> = {
      hinglish: 'Hinglish (Roman Hindi + English)',
      hi: 'Hindi (Devanagari script)',
      en: 'English',
    }
    const language = body.language ? (langMap[body.language] || body.language) : ''
    const maxTokens = typeof body.max_tokens === 'number' ? Math.min(65000, Math.max(256, body.max_tokens)) : DEFAULT_MAX_TOKENS

    // JSON chahiye? client "json:true/false" bhej sakta hai, nahi to prompt dekh kar pata lagate hain
    const wantsJson: boolean = typeof body.json === 'boolean'
      ? body.json
      : /valid JSON|JSON object|JSON Format Schema|Return ONLY (?:a )?(?:valid )?JSON|pure, valid JSON/i.test(userPrompt)
    const temperature = typeof body.temperature === 'number'
      ? Math.min(1.2, Math.max(0, body.temperature))
      : (wantsJson ? 0.7 : 0.4)

    // ---- Purane fallback calls: provider 'groq' ----
    if (body.provider === 'groq') {
      const r = await groqAnswer(userPrompt, language || 'English', maxTokens, temperature, started)
      return json({ choices: [{ message: { content: r.text } }], text: r.text, model: r.model })
    }

    // ---- Gemini generator ----
    const keys = [
      Deno.env.get('GEMINI_API_KEY'),
      Deno.env.get('GEMINI_API_KEY_1'),
      Deno.env.get('GEMINI_API_KEY_2'),
      Deno.env.get('GEMINI_API_KEY_3'),
      Deno.env.get('GEMINI_API_KEY_4'),
      Deno.env.get('GEMINI_API_KEY_5'),
      Deno.env.get('GEMINI_API_KEY_6'),
    ].filter(Boolean) as string[]
    if (keys.length === 0) return json({ error: 'Gemini API Keys missing in Environment Variables!' }, 500)
    const shuffled = [...keys].sort(() => Math.random() - 0.5)

    const systemInstruction = language && !wantsJson
      ? `Direct & Fast Tutor. Answer precisely in (${language}). No extra intro, no chatter. Use LaTeX ($...$) for Math.`
      : 'You are a precise educational content generator. Follow the user\'s instructions and the requested output format exactly. Output only what is asked, with no extra commentary.'
    const parts: any[] = [{ text: `${systemInstruction}\n\n${userPrompt || 'Explain question'}` }]

    if (imagePayload && typeof imagePayload === 'string') {
      let mimeType = 'image/jpeg'
      let base64Data = imagePayload
      if (imagePayload.includes(';base64,')) {
        const p = imagePayload.split(';base64,')
        mimeType = p[0].replace('data:', '')
        base64Data = p[1]
      }
      parts.push({ inline_data: { mime_type: mimeType, data: base64Data } })
    }

    let models = (Deno.env.get('GEN_MODELS') || '').split(',').map((s) => s.trim()).filter(Boolean)
    if (models.length === 0) models = DEFAULT_GEN_MODELS
    if (body.prefer === 'fast') models = [...models].reverse()

    const failures = new Set<string>()

    async function callModel(model: string, key: string, thinkingOff: boolean) {
      const generationConfig: any = { maxOutputTokens: maxTokens, temperature }
      if (wantsJson) generationConfig.responseMimeType = 'application/json'
      if (thinkingOff) generationConfig.thinkingConfig = { thinkingBudget: 0 }
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-goog-api-key': key },
          body: JSON.stringify({ contents: [{ parts }], generationConfig }),
          signal: AbortSignal.timeout(Math.max(1000, Math.min(PER_CALL_MS, left()))),
        },
      )
      const data = await res.json().catch(() => ({}))
      if (data.error) return { status: res.status, err: String(data.error.message || 'error') }
      const cand = data.candidates?.[0]
      const text = (cand?.content?.parts || [])
        .filter((p: any) => !p.thought && typeof p.text === 'string')
        .map((p: any) => p.text)
        .join('')
      if (!text.trim()) {
        return { status: res.status, err: `empty (${cand?.finishReason || data.promptFeedback?.blockReason || 'no text'})` }
      }
      return { status: res.status, text, finish: String(cand?.finishReason || '') }
    }

    let notFound = 0
    async function tryModels(list: string[]) {
      for (const model of list) {
        for (const key of shuffled) {
          if (left() < 5000) return null
          try {
            let r: any = await callModel(model, key, !noThinkingCfg.has(model))
            if (!r.text && r.status === 400 && !noThinkingCfg.has(model)) {
              noThinkingCfg.add(model)
              r = await callModel(model, key, false)
            }
            if (!r.text) {
              failures.add(`${model}: ${r.status} ${String(r.err).slice(0, 90)}`)
              if (r.status === 404) { notFound++; break }
              continue
            }
            let text: string = r.text
            const truncated = r.finish === 'MAX_TOKENS'
            if (wantsJson) {
              text = stripFences(text)
              let ok = true
              try { JSON.parse(text) } catch (_) { ok = false }
              if (!ok) {
                const fixed = repairJson(text)
                if (fixed) text = fixed
                else { failures.add(`${model}: bad JSON (${r.finish || 'STOP'})`); continue }   // agli key / model par dobara
              }
            }
            return { text, model, finish: r.finish, truncated }
          } catch (e: any) {
            failures.add(`${model}: ${e?.message || e}`)
            if (e?.name === 'TimeoutError') break
          }
        }
      }
      return null
    }

    let result = await tryModels(models)

    // Fixed models 404 (naam badal gaye) to ek baar flash models khoj lo
    if (!result && notFound >= models.length && left() > 8000) {
      try {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models?pageSize=200&key=${shuffled[0]}`,
          { signal: AbortSignal.timeout(4000) },
        )
        const d = await r.json()
        const found = (d.models || [])
          .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m: any) => String(m.name).replace('models/', ''))
          .filter((n: string) => /flash/.test(n) && !/image|tts|live|audio|native|embed|robotics|computer|thinking|exp/.test(n))
          .sort((a: string, b: string) => Number(/lite/.test(a)) - Number(/lite/.test(b)))
          .slice(0, 3)
        if (found.length) result = await tryModels(found)
      } catch (e: any) {
        failures.add(`discovery: ${e?.message || e}`)
      }
    }

    if (!result) {
      console.log('[generator] failed', Date.now() - started, 'ms', [...failures].join(' | '))
      return json({ error: `Generator AI failed: ${[...failures].slice(0, 4).join(' | ') || 'no response'}` }, 500)
    }

    console.log('[generator] ok', result.model, result.finish, result.truncated ? 'TRUNCATED' : '', Date.now() - started, 'ms')
    return json({
      choices: [{ message: { content: result.text } }],
      text: result.text,
      model: result.model,
      finish_reason: result.finish,
      truncated: result.truncated,
    })
  } catch (err: any) {
    return json({ error: err?.message || 'Internal Server Error' }, 500)
  }
})
