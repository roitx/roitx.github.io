/* Roitx AI — 👎 report ko structured table me bhi save karta hai (ask-chat.html)

   Ask AI me 👎 dabane par pehle se ek "Kya galat laga?" sheet khulti hai (src/ask-chat.src.js) jo `doubts` queue me
   ek row bhejti hai. Doosra picker banane ki jagah yeh file usi sheet ko sun leti hai (document par event delegation)
   aur Send dabate hi wahi reasons + sawaal + jawab `ai_feedback_reports` table me bhi daal deti hai,
   jise admin-ai-reports.html dikhata hai.

   - Supabase client: window.supabaseClient (ask-chat.html me bana hota hai)
   - Network / client na ho to report localStorage queue me rehti hai aur online aate hi dobara bheji jati hai
   - Setup: supabase/migrations/20261214_ai_feedback_reports.sql ek baar run karo
   Manual use: RoitxReport.submit({ reasons:['Incomplete'], details:'', question:'...', answer:'...' })  */
(function () {
  'use strict';
  if (window.RoitxReport) return;

  var QKEY = 'roitx_report_queue_v1';
  var MAX_Q = 30;
  var lastMsg = null;     // jis jawab par 👎 dabaya
  var lastSent = 0;

  function load() { try { var a = JSON.parse(localStorage.getItem(QKEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function save(a) { try { localStorage.setItem(QKEY, JSON.stringify(a.slice(-MAX_Q))); } catch (e) {} }
  function clip(s, n) { s = String(s == null ? '' : s).trim(); return s.length > n ? s.slice(0, n) : s; }

  function sessionId() {
    try { return localStorage.getItem('solver_sid') || ''; } catch (e) { return ''; }
  }

  function enqueue(r) { var q = load(); q.push(r); save(q); }

  var flushing = false;
  function flush() {
    if (flushing) return Promise.resolve();
    var q = load();
    if (!q.length || !window.supabaseClient || navigator.onLine === false) return Promise.resolve();
    flushing = true;
    return (async function () {
      try {
        var user = null;
        try { user = ((await window.supabaseClient.auth.getSession()).data.session || {}).user || null; } catch (e) {}
        var left = [];
        for (var i = 0; i < q.length; i++) {
          var r = Object.assign({}, q[i]);
          // login badla ho to bhi user_id sirf current login ki (RLS: null ya apni id)
          r.user_id = user ? user.id : null;
          r.user_email = user ? user.email : null;
          var res = await window.supabaseClient.from('ai_feedback_reports').insert([r]);
          if (res.error) {
            // table bana hi nahi / permission nahi -> baar baar try na ho, queue me rakho
            console.warn('Report save error:', res.error.message);
            left.push(q[i]);
          }
        }
        save(left);
      } catch (e) { console.warn('Report flush failed', e); }
      finally { flushing = false; }
    })();
  }

  function submit(o) {
    o = o || {};
    var reasons = (o.reasons || []).map(function (x) { return clip(x, 80); }).filter(Boolean).slice(0, 8);
    if (!reasons.length) return false;
    var now = Date.now();
    if (now - lastSent < 3000) return false;            // double-tap spam roko
    lastSent = now;
    enqueue({
      session_id: sessionId() || null,
      reasons: reasons,
      details: clip(o.details, 300) || null,
      question: clip(o.question, 1500) || null,
      answer: clip(o.answer, 4000) || null,
      lang: (document.documentElement.lang || 'hi').slice(0, 8),
      page: (location.pathname || '').slice(-80)
    });
    flush();
    return true;
  }

  // ---- msg se sawaal + jawab nikalo ----
  function textOf(el) { return el ? String(el.innerText || el.textContent || '').trim() : ''; }
  function contextFor(msgEl) {
    var a = textOf(msgEl && msgEl.querySelector('.msg-content-body'));
    var q = '';
    for (var p = msgEl && msgEl.previousElementSibling; p; p = p.previousElementSibling) {
      if (p.classList && p.classList.contains('user')) { q = textOf(p); break; }
    }
    return { q: q, a: a };
  }

  // 👎 button dabte hi yaad rakho kaunsa jawab tha (capture: pehle chale, sheet baad me khulti hai)
  document.addEventListener('click', function (e) {
    var t = e.target;
    var down = t && t.closest && t.closest('.msg-act-down');
    if (down) lastMsg = down.closest('.msg');

    // Existing feedback sheet ka Send
    var send = t && t.closest && t.closest('.fb-send');
    if (send && !send.disabled) {
      var ov = send.closest('.fb-overlay');
      if (!ov) return;
      var reasons = [];
      ov.querySelectorAll('.fb-opt').forEach(function (l) {
        var cb = l.querySelector('input[type=checkbox]');
        var lbl = l.querySelector('.lbl');
        if (cb && cb.checked && lbl) reasons.push(textOf(lbl));
      });
      var ta = ov.querySelector('textarea');
      var ctx = contextFor(lastMsg);
      submit({ reasons: reasons, details: ta && ov.querySelector('.fb-otherwrap') && ov.querySelector('.fb-otherwrap').style.display !== 'none' ? ta.value : '', question: ctx.q, answer: ctx.a });
    }
  }, true);

  window.addEventListener('online', flush);
  window.addEventListener('load', function () { setTimeout(flush, 2500); });

  window.RoitxReport = { submit: submit, flush: flush, pending: function () { return load().length; } };
})();
