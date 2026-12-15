/* ask-voice.js — ask-chat ki NATURAL awaaz (free, Microsoft Edge neural voice) + Web Speech fallback.

   Kaise kaam karta hai
   - ask-chat.js ka bolne wala function (ce) pehle yahan RoitxVoice.speak(...) ko poochta hai.
   - Ye text ko tukdon me tod kar Supabase function `tts-edge` se mp3 mangta hai aur ek hi <audio> se chalata hai.
     Phone par koi model download / heavy kaam nahi: bas chhoti mp3 chalti hai, isliye sasta phone bhi smooth.
   - Server na mile / dheema ho / limit lage / koi bhi dikkat ho to speak() fail batata hai aur ask-chat.js
     apni purani browser wali awaaz (Web Speech) se bol deta hai. Greeting hamesha Web Speech se hi bolti hai.
   - Screen par text bolne ke saath-saath khulta hai (onReveal), pehle jaisa.

   Settings (localStorage, optional)
     roitx_neural_voice = 'male' | 'female' | 'off'   ('off' = sirf browser wali awaaz)
     roitx_tts_rate     = 0.6 .. 1.6  (pehle se sidebar wali speed; yahan bhi use hoti hai)
*/
(function (root) {
  'use strict';
  if (root.RoitxVoice) return;

  var URL_TTS = 'https://ktastwehnnqicriknewr.supabase.co/functions/v1/tts-edge';
  var ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0YXN0d2Vobm5xaWNyaWtuZXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNTk5NTEsImV4cCI6MjA4MDgzNTk1MX0.5_UvwaG0X8k_Emj-cMC0KjEqlvU6hgAt5IsHJdgARvk';

  var FIRST_TIMEOUT = 8000;     // pehla tukda itne ms me na aaye to browser wali awaaz
  var CHUNK_FIRST = 60;         // pehla tukda chhota (jaldi bolna shuru)
  var CHUNK_FIRST_MAX = 170;
  var CHUNK_NEXT = 380;
  var CHUNK_MAX = 560;          // server max 700 hai
  var AHEAD = 2;                // itne tukde pehle se mangwa lo
  var CACHE_MAX = 14;

  var audio = null;
  var unlocked = false;
  var downUntil = 0;            // kuch der ke liye band (server dikkat / limit)
  var failStreak = 0;
  var jwtCache = { t: 0, v: '' };
  var blobCache = new Map();    // key -> objectURL (replay par dobara network nahi)
  var current = null;

  function pref() { try { return localStorage.getItem('roitx_neural_voice') || 'female'; } catch (e) { return 'female'; } }
  function userRate() {
    var r = 0.95;
    try { var v = parseFloat(localStorage.getItem('roitx_tts_rate')); if (v >= 0.6 && v <= 1.6) r = v; } catch (e) {}
    // "Awaaz" panel (ask-voice-extra.js) ki Speed bhi lagao
    try { var x = JSON.parse(localStorage.getItem('roitx_voice_extra')); if (x && x.rate >= 0.5 && x.rate <= 2) r *= x.rate; } catch (e) {}
    return Math.max(0.6, Math.min(1.6, r));
  }
  // ask-chat ka default 0.95 hai; neural voice ki apni natural speed hoti hai, isliye 0.95 => 0%
  function ratePct() { return Math.max(-40, Math.min(40, Math.round((userRate() / 0.95 - 1) * 100))); }

  function ok() {
    if (pref() === 'off') return false;
    if (typeof fetch !== 'function' || typeof Audio === 'undefined') return false;
    if (navigator.onLine === false) return false;
    return Date.now() >= downUntil;
  }

  /* ---------- <audio> ko pehle tap par unlock (mobile autoplay rule) ---------- */
  function getAudio() {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    return audio;
  }
  function unlock() {
    if (unlocked) return;
    unlocked = true;
    try {
      var a = getAudio();
      a.src = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
      var p = a.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
    // server ko pehle se jaga do (cold start ka intezaar kam)
    try { fetch(URL_TTS, { method: 'OPTIONS', mode: 'cors' }).catch(function () {}); } catch (e) {}
  }
  ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (ev) {
    document.addEventListener(ev, unlock, { capture: true, passive: true, once: true });
  });

  function getJwt() {
    if (jwtCache.v && Date.now() - jwtCache.t < 240000) return Promise.resolve(jwtCache.v);
    return Promise.race([
      (async function () {
        try {
          var sb = root.supabaseClient;
          if (!sb || !sb.auth) return '';
          var r = await sb.auth.getSession();
          var t = (r && r.data && r.data.session && r.data.session.access_token) || '';
          jwtCache = { t: Date.now(), v: t };
          return t;
        } catch (e) { return ''; }
      })(),
      new Promise(function (res) { setTimeout(res, 1200, ''); })
    ]);
  }

  /* ---------- text ko tukdon me todna ---------- */
  function devaRatio(s) {
    var letters = s.match(/[A-Za-z\u0900-\u097F]/g) || [];
    if (!letters.length) return 0;
    var d = s.match(/[\u0900-\u097F]/g) || [];
    return d.length / letters.length;
  }
  function pickVoice(text) {
    var male = pref() === 'male';
    if (devaRatio(text) > 0.4) return male ? 'hi-IN-MadhurNeural' : 'hi-IN-SwaraNeural';
    return male ? 'en-IN-PrabhatNeural' : 'en-IN-NeerjaNeural';
  }
  function makeChunks(words) {
    var chunks = [], cur = { from: 0, text: '' };
    words.forEach(function (w, i) {
      cur.text += (cur.text ? ' ' : '') + w.sp;
      var sentEnd = /[.!?।…]$/.test(w.sp), comma = /[,;:]$/.test(w.sp);
      var first = chunks.length === 0;
      var target = first ? CHUNK_FIRST : CHUNK_NEXT;
      var hard = first ? CHUNK_FIRST_MAX : CHUNK_MAX;
      if ((sentEnd && cur.text.length >= target) || (comma && cur.text.length >= hard * 0.7) || cur.text.length >= hard) {
        cur.to = i + 1; chunks.push(cur); cur = { from: i + 1, text: '' };
      }
    });
    if (cur.text) { cur.to = words.length; chunks.push(cur); }
    return chunks;
  }

  /* ---------- server se mp3 ---------- */
  function fetchChunk(text, voice, signal) {
    var key = voice + '|' + ratePct() + '|' + text;
    if (blobCache.has(key)) {
      var u = blobCache.get(key);
      blobCache.delete(key); blobCache.set(key, u);   // taaza rakho
      return Promise.resolve(u);
    }
    return getJwt().then(function (jwt) {
      var h = { 'Content-Type': 'application/json', apikey: ANON, Authorization: 'Bearer ' + ANON };
      if (jwt) h['x-user-jwt'] = jwt;
      return fetch(URL_TTS, { method: 'POST', headers: h, body: JSON.stringify({ text: text, voice: voice, rate: ratePct() }), signal: signal });
    }).then(function (res) {
      if (res.status === 429) {
        var wait = parseInt(res.headers.get('Retry-After') || '60', 10);
        downUntil = Date.now() + Math.min(Math.max(wait, 10), 600) * 1000;
        throw new Error('rate');
      }
      var type = res.headers.get('Content-Type') || '';
      if (!res.ok || type.indexOf('audio') === -1) throw new Error('http ' + res.status);
      return res.blob();
    }).then(function (blob) {
      if (!blob || blob.size < 200) throw new Error('empty');
      var url = URL.createObjectURL(blob);
      blobCache.set(key, url);
      while (blobCache.size > CACHE_MAX) {
        var oldest = blobCache.keys().next().value;
        try { URL.revokeObjectURL(blobCache.get(oldest)); } catch (e) {}
        blobCache.delete(oldest);
      }
      failStreak = 0;
      return url;
    });
  }

  /* ---------- bolna ----------
     o = { words:[{sp,vEnd}], weights:[...], btn, reveal(i), done(), fail() }
     return: session { abort() }  (ya null agar neural abhi use nahi karna) */
  function speak(o) {
    if (!ok() || !o || !o.words || !o.words.length) return null;
    var words = o.words, f = o.weights || [], btn = o.btn || null;
    var fullText = words.map(function (w) { return w.sp; }).join(' ');
    if (fullText.replace(/[^\w\u0900-\u097F]/g, '').length < 2) return null;

    var voice = pickVoice(fullText);
    var chunks = makeChunks(words);
    var ac = new AbortController();
    var a = getAudio();
    var finished = false, started = false, raf = null, firstTimer = null;
    var urls = new Array(chunks.length), pending = new Array(chunks.length);
    var revealed = -1;

    function revealTo(i) { if (i > revealed && i < words.length) { revealed = i; try { o.reveal(i); } catch (e) {} } }
    function btnOn(on) {
      if (!btn) return;
      if (on) {
        if (root.activeSpeakerBtn && root.activeSpeakerBtn !== btn) root.activeSpeakerBtn.classList.remove('speaking');
        btn.classList.add('speaking'); btn.style.animation = ''; root.activeSpeakerBtn = btn;
      } else {
        btn.classList.remove('speaking');
        if (root.activeSpeakerBtn === btn) root.activeSpeakerBtn = null;
      }
    }
    function cleanup() {
      if (raf) cancelAnimationFrame(raf); raf = null;
      if (firstTimer) clearTimeout(firstTimer); firstTimer = null;
      a.onended = a.onerror = a.onloadedmetadata = null;
      try { a.pause(); } catch (e) {}
      btnOn(false);
      if (current === session) current = null;
    }
    function finish() {                       // poora khatam ya beech me roka gaya
      if (finished) return; finished = true;
      cleanup(); try { ac.abort(); } catch (e) {}
      revealTo(words.length - 1);
      try { o.done(); } catch (e) {}
    }
    function failNow(why) {                   // shuru hi nahi ho payi -> browser wali awaaz
      if (finished) return; finished = true;
      cleanup(); try { ac.abort(); } catch (e) {}
      if (why !== 'rate') { failStreak++; if (failStreak >= 2) { downUntil = Date.now() + 5 * 60 * 1000; failStreak = 0; } }
      try { o.fail(why); } catch (e) {}
    }

    function load(i) {
      if (i >= chunks.length) return null;
      if (!pending[i]) {
        pending[i] = fetchChunk(chunks[i].text, voice, ac.signal).then(function (u) { urls[i] = u; return u; });
        pending[i].catch(function () {});
      }
      return pending[i];
    }

    function playChunk(i) {
      if (finished) return;
      if (i >= chunks.length) { finish(); return; }
      for (var k = 1; k <= AHEAD; k++) load(i + k);
      load(i).then(function (url) {
        if (finished) return;
        var c = chunks[i];
        a.onloadedmetadata = null;
        a.onended = function () { revealTo(c.to - 1); playChunk(i + 1); };
        a.onerror = function () { if (started) { finish(); } else { failNow('audio'); } };
        a.src = url;
        var t0 = f[c.from] || 0, span = (f[c.to] || 0) - t0;
        function tick() {
          if (finished) return;
          var d = a.duration;
          if (d && isFinite(d) && span > 0) {
            var target = t0 + span * Math.min(1, a.currentTime / d);
            var idx = Math.max(revealed, c.from - 1);
            while (idx + 1 < c.to && (f[idx + 1] || 0) <= target) idx++;
            if (idx >= c.from) revealTo(idx);
          }
          raf = requestAnimationFrame(tick);
        }
        var p = a.play();
        var onPlaying = function () {
          if (finished) return;
          if (!started) { started = true; if (firstTimer) { clearTimeout(firstTimer); firstTimer = null; } btnOn(true); }
          revealTo(c.from);
          if (raf) cancelAnimationFrame(raf);
          raf = requestAnimationFrame(tick);
        };
        if (p && p.then) {
          p.then(onPlaying, function (err) {
            if (finished) return;
            if (started) finish(); else failNow(err && err.name === 'NotAllowedError' ? 'blocked' : 'play');
          });
        } else { onPlaying(); }
      }, function (err) {
        if (finished) return;
        if (started) finish(); else failNow(err && err.message === 'rate' ? 'rate' : 'net');
      });
    }

    var session = {
      abort: function () { if (!finished) finish(); }
    };
    current = session;
    firstTimer = setTimeout(function () { if (!started) failNow('slow'); }, FIRST_TIMEOUT);
    playChunk(0);
    return session;
  }

  // tab chhupte hi awaaz band (background me bolti na rahe)
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && current) current.abort();
  });

  root.RoitxVoice = { speak: speak, ok: ok, unlock: unlock, speaking: function () { return !!current; }, version: 2 };
})(window);
