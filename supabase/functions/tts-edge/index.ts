// tts-edge: ask-chat ki NATURAL awaaz (free). Microsoft Edge ki neural voices (hi-IN-SwaraNeural, en-IN-NeerjaNeural ...)
// text -> mp3 bytes. Phone sirf chhoti mp3 chalata hai (koi model download nahi), isliye sasta phone bhi smooth.
// Ye Edge ka unofficial (free) route hai: Microsoft kabhi band kare to client khud browser ki awaaz (Web Speech) par wapas chala jata hai.
//
// Request  : POST { text, voice?, rate? }   (header: apikey/Authorization = anon, x-user-jwt = login token (optional))
// Response : audio/mpeg   |  429 rate limit  |  502 TTS service se nahi bana
// Naya secret nahi chahiye. Optional: RL_TTS_PER_MIN / RL_TTS_PER_DAY / RL_TTS_USER_PER_MIN / RL_TTS_USER_PER_DAY
//
// Deploy: Supabase Dashboard -> Edge Functions -> New function -> naam: tts-edge -> ye poori file paste -> Deploy
//         (CLI:  supabase functions deploy tts-edge --no-verify-jwt)   [JWT verify OFF rakho, jaise baaki functions]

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
  'Access-Control-Expose-Headers': 'X-TTS-Voice',
}

const json = (obj: unknown, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

// ---- Edge TTS ----
const TRUSTED_TOKEN = '6A5AA1D4EAFF4E9FB37E23D68491D6F4'
const CHROMIUM_VER = '130.0.2849.68'
const WSS = 'wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1'
const VOICES = new Set([
  'hi-IN-SwaraNeural', 'hi-IN-MadhurNeural',
  'en-IN-NeerjaNeural', 'en-IN-PrabhatNeural', 'en-IN-NeerjaExpressiveNeural',
])
const DEFAULT_VOICE = 'en-IN-NeerjaNeural'
const MAX_CHARS = 700

async function secMsGec(): Promise<string> {
  // Windows file-time (5 minute ke dabbe me) + token ka SHA-256
  let ticks = Math.floor(Date.now() / 1000) + 11644473600
  ticks -= ticks % 300
  ticks *= 1e7
  const data = new TextEncoder().encode(`${ticks}${TRUSTED_TOKEN}`)
  const hash = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase()
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
// XML ke liye ghalat control characters hatao
const clean = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ' ').replace(/\s+/g, ' ').trim()
const hex32 = () => crypto.randomUUID().replace(/-/g, '')

async function synth(text: string, voice: string, ratePct: number): Promise<Uint8Array> {
  const gec = await secMsGec()
  const url = `${WSS}?TrustedClientToken=${TRUSTED_TOKEN}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=1-${CHROMIUM_VER}&ConnectionId=${hex32()}`
  // deno-lint-ignore no-explicit-any
  const ws: WebSocket = new (WebSocket as any)(url, {
    headers: {
      'Pragma': 'no-cache',
      'Cache-Control': 'no-cache',
      'Origin': 'chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold',
      'User-Agent': `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROMIUM_VER.split('.')[0]}.0.0.0 Safari/537.36 Edg/${CHROMIUM_VER.split('.')[0]}.0.0.0`,
      'Accept-Language': 'en-US,en;q=0.9',
    },
  })
  ws.binaryType = 'arraybuffer'

  return await new Promise<Uint8Array>((resolve, reject) => {
    const parts: Uint8Array[] = []
    let done = false
    const finish = (err?: Error) => {
      if (done) return
      done = true
      clearTimeout(timer)
      try { ws.close() } catch (_) { /* ignore */ }
      if (err) return reject(err)
      const total = parts.reduce((n, p) => n + p.length, 0)
      if (!total) return reject(new Error('empty audio'))
      const out = new Uint8Array(total)
      let o = 0
      for (const p of parts) { out.set(p, o); o += p.length }
      resolve(out)
    }
    const timer = setTimeout(() => finish(new Error('tts timeout')), 12000)
    const stamp = () => new Date().toString()

    ws.onerror = () => finish(new Error('tts socket error'))
    ws.onclose = () => finish(parts.length ? undefined : new Error('tts closed'))
    ws.onopen = () => {
      ws.send(
        `X-Timestamp:${stamp()}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
        `{"context":{"synthesis":{"audio":{"metadataoptions":{"sentenceBoundaryEnabled":"false","wordBoundaryEnabled":"false"},"outputFormat":"audio-24khz-48kbitrate-mono-mp3"}}}}\r\n`,
      )
      const r = `${ratePct >= 0 ? '+' : ''}${Math.round(ratePct)}%`
      const lang = voice.slice(0, 5)
      ws.send(
        `X-RequestId:${hex32()}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${stamp()}Z\r\nPath:ssml\r\n\r\n` +
        `<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='${lang}'>` +
        `<voice name='${voice}'><prosody pitch='+0Hz' rate='${r}' volume='+0%'>${esc(text)}</prosody></voice></speak>`,
      )
    }
    ws.onmessage = (ev: MessageEvent) => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) finish()
        return
      }
      const buf = new Uint8Array(ev.data as ArrayBuffer)
      if (buf.length < 2) return
      const headLen = (buf[0] << 8) | buf[1]            // pehle 2 byte = header ki lambai
      const head = new TextDecoder().decode(buf.slice(2, 2 + headLen))
      if (head.includes('Path:audio')) parts.push(buf.slice(2 + headLen))
    }
  })
}

// Same text dobara aaye to Microsoft ko dobara na bhejo (isolate me chhota cache)
const cache = new Map<string, Uint8Array>()

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  try {
    const rl = await enforceRateLimit(req, corsHeaders, {
      scope: 'tts',
      guest: envLimits('RL_TTS', { perMinute: 30, perDay: 500 }),
      user: envLimits('RL_TTS_USER', { perMinute: 60, perDay: 1500 }),
    })
    if (!rl.ok) return rl.res

    const body = await req.json().catch(() => ({}))
    const text = clean(String(body.text || '')).slice(0, MAX_CHARS)
    if (!text) return json({ error: 'text missing' }, 400)
    const voice = VOICES.has(body.voice) ? body.voice : DEFAULT_VOICE
    const ratePct = Math.max(-40, Math.min(40, Number(body.rate) || 0))

    const key = `${voice}|${ratePct}|${text}`
    let audio = cache.get(key)
    if (!audio) {
      // ek baar dobara try (kabhi kabhi pehla socket atakta hai)
      try { audio = await synth(text, voice, ratePct) } catch (_) { audio = await synth(text, voice, ratePct) }
      if (cache.size > 60) cache.delete(cache.keys().next().value as string)
      cache.set(key, audio)
    }
    return new Response(audio, {
      headers: { ...corsHeaders, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'private, max-age=3600', 'X-TTS-Voice': voice },
    })
  } catch (e) {
    console.error('[tts-edge] fail:', e)
    return json({ error: 'tts_failed', message: String((e as Error)?.message || e) }, 502)
  }
})
