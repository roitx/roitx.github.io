/* Roitx AI — streaming client (ask-chat.html)
   Edge function (smart-task-stream) se jawab tukdon me aata hai (SSE, OpenAI/Groq format), isliye
   pehla shabd 1-2 second me dikh jaata hai — poora jawab aane ka intezaar nahi.

   AskStream.run({ url, headers, body, signal, onText, onFirst }) -> Promise<{ text }>
     onText(fullTextSoFar)  : ~60ms me ek baar (jitna jawab ab tak aaya)
     onFirst()              : pehla shabd aate hi ek baar (typing indicator hatane ke liye)
   Error par `err.fallback = true` ho to caller purana (bina-streaming) route try kare:
     function deploy nahi (404), server error (5xx), ya stream nahi mila.
   429 / abort par fallback = false (rate limit ko bypass nahi karna). */
(function () {
  'use strict';
  if (window.AskStream) return;

  var supported = typeof fetch === 'function' && typeof TextDecoder === 'function' &&
    typeof ReadableStream === 'function' && typeof Response !== 'undefined' && 'body' in Response.prototype;

  function fail(msg, fallback, status) {
    var e = new Error(msg);
    e.fallback = !!fallback;
    if (status) e.status = status;
    return e;
  }

  async function run(opts) {
    if (!supported) throw fail('stream unsupported', true);
    var res = await fetch(opts.url, {
      method: 'POST',
      signal: opts.signal,
      headers: Object.assign({ 'Content-Type': 'application/json', 'Accept': 'text/event-stream' }, opts.headers || {}),
      body: JSON.stringify(opts.body || {})
    });

    if (res.status === 429) {
      var wait = parseInt(res.headers.get('Retry-After') || '0', 10);
      throw fail(wait > 0 && wait < 3600
        ? 'Bahut zyada requests ho gayi — ' + (wait > 90 ? Math.ceil(wait / 60) + ' minute' : wait + ' second') + ' baad try karo.'
        : 'Bahut zyada requests ho gayi — 1 minute baad try karo.', false, 429);
    }
    var ctype = res.headers.get('Content-Type') || '';
    if (!res.ok || !res.body || ctype.indexOf('text/event-stream') === -1) throw fail('stream not available (' + res.status + ')', true, res.status);

    var reader = res.body.getReader();
    var dec = new TextDecoder('utf-8');
    var buf = '', full = '', started = false, pending = false, lastPaint = 0, finished = false;

    function paint(force) {
      var now = Date.now();
      if (!force && now - lastPaint < 60) {
        if (!pending) { pending = true; setTimeout(function () { pending = false; if (!finished) paint(true); }, 60); }
        return;
      }
      lastPaint = now;
      if (opts.onText) opts.onText(full);
    }

    function handleLine(line) {
      line = line.replace(/\r$/, '');
      if (line.indexOf('data:') !== 0) return;
      var payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return;
      var j;
      try { j = JSON.parse(payload); } catch (e) { return; }
      if (j && j.error) throw fail(typeof j.error === 'string' ? j.error : (j.error.message || 'AI error'), started ? false : true);
      var ch = j && j.choices && j.choices[0];
      var piece = ch && ((ch.delta && ch.delta.content) || (ch.message && ch.message.content)) || '';
      if (!piece) return;
      full += piece;
      if (!started) { started = true; if (opts.onFirst) opts.onFirst(); paint(true); }
      else paint(false);
    }

    try {
      for (;;) {
        var r = await reader.read();
        if (r.done) break;
        buf += dec.decode(r.value, { stream: true });
        var nl;
        while ((nl = buf.indexOf('\n')) >= 0) {
          handleLine(buf.slice(0, nl));
          buf = buf.slice(nl + 1);
        }
      }
      buf += dec.decode();
      if (buf) handleLine(buf);
    } catch (e) {
      finished = true;
      if (e && e.name === 'AbortError') { e.partial = full; throw e; }
      if (started) { e.partial = full; e.fallback = false; }   // beech me toota: jo aaya wo dikhao
      else if (e && e.fallback === undefined) e.fallback = true;
      throw e;
    }
    finished = true;
    if (opts.onText) opts.onText(full);
    if (!full) throw fail('empty stream', true);
    return { text: full };
  }

  window.AskStream = { supported: supported, run: run };
})();
