/* Roitx AI — interactive widgets (ask-chat.html)
   AI jawab me ye blocks bhej sakta hai; yahan unhe parse karke chat me asli interface bana diya jata hai:
     [[QUIZ]]{json}[[/QUIZ]]    MCQ quiz   (timer, score, galat jawab ka review, retry)
     [[FLASH]]{json}[[/FLASH]]  flashcards (flip, yaad hai / phir dekhna)
     [[TOOL]]{json}[[/TOOL]]    live calculator / converter (inputs -> formula -> outputs, eval() nahi)
     [[PLAN]]{json}[[/PLAN]]    checklist / study plan (tick, progress, apne task jodo — yaad rehta hai)
     [[EVENT]]{json}[[/EVENT]]  event / deadline card — Confirm dabate hi calendar page me jud jata hai
     [[APP]]<html>[[/APP]]      poora mini interface (game, planner, simulator...) — sandboxed iframe me, network band
   Public: AskWidgets.extract(text) -> {text, widgets} | .strip(text) | .mount(widget) */
(function () {
  'use strict';
  if (window.AskWidgets) return;

  var TAG_RE = /\[\[(QUIZ|FLASH|TOOL|APP|PLAN|EVENT|MAP|FLOW|DIAG)\]\]([\s\S]*?)(?:\[\[\/\1\]\]|$)/g;
  var uid = 0;

  /* ---------------------------------------------------------------- parsing */
  // LaTeX ke backslash (\( \frac \theta ...) JSON me invalid/ulte-seedhe escape hote hain: unhe literal backslash bana do
  function fixSlashes(s) { return s.replace(/\\(["\\\/]|u[0-9a-fA-F]{4})?/g, function (m, g) { return g ? m : '\\\\'; }); }
  function repairJSON(raw) {
    var s = String(raw || '').replace(/```(?:json|html)?/gi, '').replace(/```/g, '')
      .replace(/[\u201C\u201D]/g, '"').replace(/[\u2018\u2019]/g, "'");
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    s = fixSlashes(s.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1'));
    try { return JSON.parse(s); } catch (e) { return null; }
  }
  // adhura (truncated) JSON me se poore objects bacha lo
  function salvage(raw, arrKey) {
    var s = String(raw || '').replace(/```(?:json)?/gi, '').replace(/```/g, '').replace(/[\u201C\u201D]/g, '"');
    var k = s.indexOf('"' + arrKey + '"'); if (k < 0) return null;
    var st = s.indexOf('[', k); if (st < 0) return null;
    var out = [], depth = 0, from = -1, inStr = false, esc = false;
    for (var i = st + 1; i < s.length; i++) {
      var c = s[i];
      if (inStr) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true;
      else if (c === '{') { if (!depth) from = i; depth++; }
      else if (c === '}') { depth--; if (!depth && from >= 0) { try { out.push(JSON.parse(fixSlashes(s.slice(from, i + 1).replace(/,\s*([}\]])/g, '$1')))); } catch (e) {} from = -1; } }
      else if (c === ']' && !depth) break;
    }
    var t = /"title"\s*:\s*"([^"]{1,80})"/.exec(s);
    var o = { title: t ? t[1] : '' }; o[arrKey] = out;
    return out.length ? o : null;
  }

  function normQuiz(d) {
    if (!d || !Array.isArray(d.questions)) return null;
    var qs = [];
    d.questions.slice(0, 15).forEach(function (q) {
      if (!q || !q.q || !Array.isArray(q.options) || q.options.length < 2) return;
      var opts = q.options.slice(0, 6).map(function (o) { return String(o).replace(/^\s*[A-Fa-f][\).:]\s+/, ''); });
      var ans = q.answer;
      if (typeof ans === 'string') {
        if (/^[A-Fa-f]$/.test(ans.trim())) ans = ans.trim().toUpperCase().charCodeAt(0) - 65;
        else if (/^\d+$/.test(ans.trim())) ans = parseInt(ans, 10);
        else {
          var lm = /^\s*([A-Fa-f])[\).:]/.exec(ans), ix = opts.indexOf(ans);
          if (ix < 0) ix = opts.findIndex(function (o) { return o.trim().toLowerCase() === ans.trim().toLowerCase(); });
          ans = ix >= 0 ? ix : (lm ? lm[1].toUpperCase().charCodeAt(0) - 65 : -1);
        }
      }
      if (typeof ans !== 'number' || ans < 0 || ans >= opts.length) return;
      qs.push({ q: String(q.q), opts: opts, ans: ans, explain: q.explain ? String(q.explain) : '', hint: q.hint ? String(q.hint) : '' });
    });
    if (!qs.length) return null;
    var tm = parseInt(d.timer, 10);
    return { title: String(d.title || 'Quiz').slice(0, 80), timer: (tm >= 5 && tm <= 180) ? tm : 0, qs: qs };
  }
  function normFlash(d) {
    if (!d || !Array.isArray(d.cards)) return null;
    var cs = d.cards.slice(0, 30).filter(function (c) { return c && c.front && c.back; })
      .map(function (c) { return { f: String(c.front), b: String(c.back) }; });
    return cs.length ? { title: String(d.title || 'Flashcards').slice(0, 80), cards: cs } : null;
  }
  function normPlan(d) {
    if (!d || !Array.isArray(d.items)) return null;
    var its = d.items.slice(0, 30).map(function (i) { return typeof i === 'string' ? { t: i } : i; })
      .filter(function (i) { return i && i.t; }).map(function (i) { return { t: String(i.t).slice(0, 120), sub: i.sub ? String(i.sub).slice(0, 80) : '' }; });
    return its.length ? { title: String(d.title || 'Checklist').slice(0, 80), items: its } : null;
  }
  var EV_CATS = { personal: 'Personal', study: 'Study', exam: 'Exam', work: 'Work', birthday: 'Birthday', health: 'Health' };
  function normEvent(d) {
    if (!d) return null;
    var title = String(d.title || d.name || '').trim().slice(0, 80);
    var date = String(d.date || '').trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(date);
    if (!title || !m) return null;
    date = m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    var tm = /^(\d{1,2}):(\d{2})/.exec(String(d.time || '').trim());
    var time = tm && +tm[1] < 24 && +tm[2] < 60 ? ('0' + tm[1]).slice(-2) + ':' + tm[2] : '';
    var cat = EV_CATS[d.cat] ? d.cat : (EV_CATS[d.category] ? d.category : 'personal');
    var rep = ['none', 'weekly', 'monthly', 'yearly'].indexOf(d.repeat) >= 0 ? d.repeat : 'none';
    var rm = (d.remind === '' || d.remind == null) ? '' : String(parseInt(d.remind, 10));
    if (['0', '10', '30', '60', '1440'].indexOf(rm) < 0) rm = '';
    if (rm !== '' && !time) rm = '';
    return { title: title, date: date, time: time, cat: cat, repeat: rep, remind: rm, notes: d.notes ? String(d.notes).trim().slice(0, 300) : '' };
  }
  function normTool(d) {
    if (!d || !Array.isArray(d.inputs) || !Array.isArray(d.outputs)) return null;
    var ins = d.inputs.slice(0, 8).filter(function (i) { return i && /^[a-zA-Z_]\w*$/.test(i.id || ''); });
    var outs = d.outputs.slice(0, 8).filter(function (o) { return o && o.formula; });
    return (ins.length && outs.length) ? { title: String(d.title || 'Calculator').slice(0, 80), note: d.note ? String(d.note) : '', inputs: ins, outputs: outs } : null;
  }

  function extract(text) {
    var widgets = [];
    var rest = String(text || '').replace(TAG_RE, function (all, tag, body) {
      var w = { kind: tag.toLowerCase(), data: null, title: '' };
      if (tag === 'APP') {
        var html = String(body).replace(/^\s*```(?:html)?\s*/i, '').replace(/\s*```\s*$/, '').trim();
        if (html.length > 20) { w.data = { html: html.slice(0, 60000) }; w.title = (/<title>([^<]{1,60})<\/title>/i.exec(html) || [])[1] || 'Mini App'; }
      } else {
        var j = repairJSON(body);
        var norm = tag === 'QUIZ' ? normQuiz : tag === 'FLASH' ? normFlash : tag === 'PLAN' ? normPlan : tag === 'EVENT' ? normEvent : (tag === 'MAP' || tag === 'FLOW' || tag === 'DIAG') ? ((window.AskDiagrams && window.AskDiagrams.norm[tag]) || function () { return null; }) : normTool;
        w.data = norm(j) || (tag === 'QUIZ' ? normQuiz(salvage(body, 'questions')) : tag === 'FLASH' ? normFlash(salvage(body, 'cards')) : tag === 'PLAN' ? normPlan(salvage(body, 'items')) : null);
        w.title = w.data ? w.data.title : '';
      }
      if (!w.data) { try { console.warn('[AskWidgets] ' + tag + ' parse fail, raw:', String(body).slice(0, 600)); } catch (e) {} }
      widgets.push(w);
      return '';
    });
    return { text: rest.replace(/\n{3,}/g, '\n\n').trim(), widgets: widgets };
  }
  function strip(text) { return String(text || '').replace(TAG_RE, ' '); }

  /* ------------------------------------------------- safe formula evaluator */
  var FN = {
    sqrt: Math.sqrt, cbrt: Math.cbrt, sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan,
    sind: function (x) { return Math.sin(x * Math.PI / 180); }, cosd: function (x) { return Math.cos(x * Math.PI / 180); }, tand: function (x) { return Math.tan(x * Math.PI / 180); },
    log: Math.log10, ln: Math.log, exp: Math.exp, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil,
    min: Math.min, max: Math.max, pow: Math.pow,
    fact: function (n) { n = Math.round(n); if (n < 0 || n > 170) return NaN; var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
  };
  function evalExpr(src, vars) {
    var s = String(src).replace(/\s+/g, '').replace(/\u00d7/g, '*').replace(/\u00f7/g, '/').replace(/\u03c0/g, 'pi').replace(/\*\*/g, '^'), i = 0, depth = 0;
    if (!s || s.length > 240) throw new Error('bad');
    function expr() {
      var v = term();
      while (s[i] === '+' || s[i] === '-') { var op = s[i++]; var r = term(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    function term() {
      var v = power();
      while (s[i] === '*' || s[i] === '/' || s[i] === '%') { var op = s[i++]; var r = power(); v = op === '*' ? v * r : op === '/' ? v / r : v % r; }
      return v;
    }
    function power() { var b = unary(); if (s[i] === '^') { i++; return Math.pow(b, power()); } return b; }
    function unary() {
      if (s[i] === '-') { i++; return -unary(); }
      if (s[i] === '+') { i++; return unary(); }
      return atom();
    }
    function atom() {
      if (++depth > 40) throw new Error('deep');
      var v, m;
      if (s[i] === '(') { i++; v = expr(); if (s[i++] !== ')') throw new Error('paren'); }
      else if ((m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/i.exec(s.slice(i)))) { i += m[0].length; v = parseFloat(m[0]); }
      else if ((m = /^[a-zA-Z_]\w*/.exec(s.slice(i)))) {
        var id = m[0]; i += id.length;
        if (s[i] === '(') {
          i++; var args = [];
          if (s[i] !== ')') { args.push(expr()); while (s[i] === ',') { i++; args.push(expr()); } }
          if (s[i++] !== ')') throw new Error('paren');
          if (!Object.prototype.hasOwnProperty.call(FN, id)) throw new Error('fn');
          v = FN[id].apply(null, args);
        } else if (id === 'pi') v = Math.PI;
        else if (id === 'e') v = Math.E;
        else if (vars && Object.prototype.hasOwnProperty.call(vars, id)) v = vars[id];
        else throw new Error('var');
      } else throw new Error('tok');
      depth--;
      return v;
    }
    var out = expr();
    if (i !== s.length) throw new Error('tail');
    return out;
  }

  /* ------------------------------------------------------------------- DOM */
  var ICONS = {
    quiz: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4"/><path d="M12 17h.01"/>',
    cards: '<rect x="3" y="6" width="14" height="14" rx="2"/><path d="M7 3h12a2 2 0 0 1 2 2v12"/>',
    calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 10h.01M12 10h.01M16 10h.01M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01"/>',
    app: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    plan: '<path d="M9 6h12M9 12h12M9 18h12"/><path d="m3 6 1 1 2-2M3 12l1 1 2-2M3 18l1 1 2-2"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    mind: '<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8 15.8 6.2M8.2 13.2l7.6 4.6"/>',
    flow: '<rect x="9" y="3" width="6" height="5" rx="1"/><rect x="3" y="16" width="6" height="5" rx="1"/><rect x="15" y="16" width="6" height="5" rx="1"/><path d="M12 8v4M6 16v-4h12v4"/>',
    bio: '<path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12"/><path d="M9 7h6M9 17h6"/>',
    cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
    timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>',
    pen: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    ext: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
    full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    code: '<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>',
    copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    flame: '<path d="M12 2c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-1.7.6-2.8 1.5-3.9C9 9.5 10 10.5 10.5 11.5 11.5 9 12.5 5.5 12 2z"/>',
    next: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    bulb: '<path d="M9 18h6M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z"/>',
    half: '<circle cx="12" cy="12" r="10"/><path d="M12 2v20"/><path d="M12 2a10 10 0 0 1 0 20z" fill="currentColor"/>',
    down: '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/>',
    vol: '<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
    shuffle: '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01"/>',
    zap: '<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9L12 17.8 5.8 21l1.2-6.9-5-4.9 6.9-1z"/>',
    help: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
    flip: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>'
  };
  function ic(name, size) {
    var s = el('span', 'aw-ic'), z = size || 16;
    s.innerHTML = '<svg viewBox="0 0 24 24" width="' + z + '" height="' + z + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
    return s;
  }
  function btn(cls, icon, label, onclick) {
    var b = el('button', cls); b.type = 'button';
    if (icon) b.appendChild(ic(icon, 15));
    if (label) b.appendChild(el('span', '', label));
    if (onclick) b.onclick = onclick;
    return b;
  }
  function line(icon, text, cls, color) {
    var d = el('div', cls || ''); if (color) d.style.color = color;
    d.appendChild(ic(icon, 15)); d.appendChild(document.createTextNode(' ' + text)); return d;
  }

  function css() {
    if (document.getElementById('aw-css')) return;
    var st = document.createElement('style'); st.id = 'aw-css';
    st.textContent =
      '.msg.bot.aw-msg{width:100%;max-width:560px;box-sizing:border-box;padding:10px !important;background:transparent !important;border:0 !important;box-shadow:none !important}' +
      '.msg.bot.aw-msg.aw-wide{max-width:100%}' +
      '.aw-ic{display:inline-flex;vertical-align:-3px;flex:0 0 auto}' +
      '.aw-card{background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(255,255,255,.025));border:1px solid rgba(34,211,238,.28);border-radius:14px;padding:12px;color:#e6eef6;font-size:14.5px;line-height:1.45}' +
      '.aw-h{display:flex;align-items:center;gap:8px;margin-bottom:10px}.aw-h>.aw-ic{color:#22d3ee}' +
      '.aw-h b{flex:1;font-size:14.5px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
      '.aw-pill{display:inline-flex;align-items:center;gap:4px;font-size:11.5px;padding:2px 8px;border-radius:99px;background:rgba(6,182,212,.16);color:#67e8f9;white-space:nowrap}' +
      '.aw-pill.hot{background:rgba(251,146,60,.18);color:#fdba74}' +
      '.aw-bar{height:5px;border-radius:9px;background:rgba(255,255,255,.08);overflow:hidden;margin-bottom:10px}' +
      '.aw-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22d3ee,#3b82f6);transition:width .3s}' +
      '.aw-q{font-weight:600;margin:2px 0 10px;white-space:pre-wrap}' +
      '.aw-opt{display:flex;gap:9px;align-items:flex-start;width:100%;text-align:left;margin:0 0 7px;padding:10px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);color:inherit;font:inherit;cursor:pointer;transition:background .15s,border-color .15s,transform .1s,opacity .2s}' +
      '.aw-opt:hover:not([disabled]){background:rgba(6,182,212,.12);border-color:rgba(6,182,212,.5)}.aw-opt:active:not([disabled]){transform:scale(.99)}' +
      '.aw-opt .k{flex:0 0 22px;height:22px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;background:rgba(255,255,255,.1)}' +
      '.aw-opt.ok{background:rgba(34,197,94,.18);border-color:#22c55e}.aw-opt.ok .k{background:#22c55e;color:#04210f}' +
      '.aw-opt.bad{background:rgba(239,68,68,.18);border-color:#ef4444}.aw-opt.bad .k{background:#ef4444;color:#2a0707}' +
      '.aw-opt.fade{opacity:.28}.aw-opt[disabled]{cursor:default}' +
      '.aw-exp{margin:4px 0 10px;padding:8px 10px;border-radius:9px;background:rgba(251,191,36,.1);border-left:3px solid #fbbf24;font-size:13.5px}' +
      '.aw-exp.good{background:rgba(34,197,94,.1);border-color:#22c55e}.aw-exp.badx{background:rgba(239,68,68,.1);border-color:#ef4444}' +
      '.aw-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:6px}' +
      '.aw-btn{flex:1 1 auto;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:9px 12px;border-radius:10px;border:0;background:#06b6d4;color:#021018;font:inherit;font-weight:700;cursor:pointer}' +
      '.aw-btn.ghost{background:rgba(255,255,255,.08);color:#e6eef6;font-weight:600}.aw-btn.sm{flex:0 0 auto;padding:5px 8px;font-size:12.5px}' +
      '.aw-btn:disabled{opacity:.4;cursor:default}.aw-btn:active:not(:disabled){transform:scale(.98)}' +
      '.aw-life{flex:0 0 auto;display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border-radius:99px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#cbd5e1;font:inherit;font-size:12.5px;cursor:pointer}.aw-life:disabled{opacity:.35;cursor:default}' +
      '.aw-score{text-align:center;padding:6px 0 4px}.aw-score .n{font-size:38px;font-weight:800;background:linear-gradient(90deg,#22d3ee,#a78bfa);-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent}' +
      '.aw-stats{display:flex;gap:8px;margin:8px 0}.aw-stat{flex:1;text-align:center;padding:7px 4px;border-radius:10px;background:rgba(255,255,255,.05);font-size:12px;opacity:.95}.aw-stat b{display:block;font-size:16px}' +
      '.aw-rev{margin-top:8px;padding:8px 10px;border-radius:9px;background:rgba(255,255,255,.04);font-size:13px}.aw-rev .c{color:#4ade80;margin-top:2px}' +
      '.aw-timer{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:12px;font-weight:700;border:2px solid #22d3ee}.aw-timer.low{border-color:#ef4444;color:#fca5a5}' +
      '.aw-flip{margin-bottom:10px}.aw-face{min-height:130px;display:grid;place-items:center;text-align:center;padding:16px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);font-size:16px;font-weight:600;cursor:pointer;white-space:pre-wrap;animation:awPop .22s ease}' +
      '@keyframes awPop{from{transform:scale(.97);opacity:.5}to{transform:none;opacity:1}}' +
      '.aw-face.back{background:rgba(6,182,212,.12);border-color:rgba(6,182,212,.45);font-weight:500}.aw-face small{display:block;font-size:11px;opacity:.6;margin-top:8px;font-weight:400}' +
      '.aw-in{margin:0 0 9px}.aw-in label{display:flex;justify-content:space-between;font-size:12.5px;opacity:.85;margin-bottom:4px}' +
      '.aw-in input,.aw-in select{width:100%;box-sizing:border-box;padding:9px 10px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25);color:inherit;font:inherit}.aw-in input[type=range]{padding:0}' +
      '.aw-out{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:9px 11px;margin-top:6px;border-radius:10px;background:rgba(6,182,212,.1);border:1px solid rgba(6,182,212,.3)}.aw-out b{font-size:18px;color:#67e8f9}' +
      '.aw-note{font-size:12px;opacity:.7;margin-top:8px}' +
      '.aw-pl{display:flex;align-items:center;gap:10px;padding:8px 6px;border-bottom:1px solid rgba(255,255,255,.06)}' +
      '.aw-chk{flex:0 0 24px;height:24px;border-radius:7px;border:2px solid rgba(255,255,255,.28);background:transparent;color:#021018;display:grid;place-items:center;cursor:pointer;padding:0}.aw-chk.on{background:#22c55e;border-color:#22c55e}' +
      '.aw-pt{flex:1;min-width:0}.aw-pt.done{text-decoration:line-through;opacity:.5}.aw-pt small{display:block;opacity:.65;font-size:12px}' +
      '.aw-del{background:none;border:0;color:#94a3b8;cursor:pointer;padding:4px}' +
      '.aw-add{display:flex;gap:8px;margin-top:10px}.aw-add input{flex:1;min-width:0;padding:9px 10px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25);color:inherit;font:inherit}' +
      '.aw-ev{border-color:var(--ec,#a48aff);border-left-width:4px}.aw-evbox{padding:10px 12px;border-radius:12px;background:rgba(255,255,255,.05);margin-bottom:8px}' +
      '.aw-evt{font-size:16px;font-weight:700;margin-bottom:6px;word-break:break-word}.aw-evm{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:13px;opacity:.95}' +
      '.aw-evc{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.aw-chip{display:inline-flex;align-items:center;gap:4px;font-size:12px;padding:3px 9px;border-radius:99px;background:rgba(255,255,255,.08)}' +
      '.aw-chip.cat{background:var(--ec,#a48aff);color:#0b1220;font-weight:700}.aw-warn{color:#fca5a5;font-size:13px;margin:6px 0}.aw-ok{color:#4ade80;font-weight:600;margin-top:6px}.aw-evmsg{font-size:13px;margin-top:4px}' +
      '.aw-evform input,.aw-evform select{width:100%;box-sizing:border-box;padding:9px 10px;margin-bottom:7px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25);color:inherit;font:inherit}.aw-row2{display:flex;gap:7px}.aw-row2>*{flex:1;min-width:0}' +
      '.aw-sum{font-size:12.5px;opacity:.8;margin:-4px 0 6px}.aw-fb{color:#22d3ee}.aw-calbox{margin-top:8px;padding:10px;border-radius:12px;background:rgba(255,255,255,.05)}.aw-calbox input{width:100%;box-sizing:border-box;padding:9px 10px;margin-bottom:8px;border-radius:9px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.25);color:inherit;font:inherit}' +
      '.aw-frame{width:100%;height:340px;border:0;border-radius:10px;background:#0b1220;display:block}' +
      '.aw-card.aw-full{position:fixed;inset:0;z-index:99999;border-radius:0;display:flex;flex-direction:column;background:#0b1220;margin:0;width:auto;max-width:none;box-sizing:border-box;padding-top:max(14px,env(safe-area-inset-top));padding-bottom:max(14px,env(safe-area-inset-bottom))}.aw-card.aw-full .aw-frame{flex:1;height:auto !important;max-height:none}';
    document.head.appendChild(st);
  }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
  function math(node) { try { if (window.renderMathSafely) window.renderMathSafely(node); } catch (e) {} }
  function react(kind, ms) { try { if (window.aiFaceReact) window.aiFaceReact(kind, ms); } catch (e) {} }
  function ask(prompt) {
    var inp = document.getElementById('chatInput') || document.getElementById('question');   // ask-chat / solver
    var send = window.askChatSend || window.solve;
    if (!inp || !send) return;
    inp.value = prompt; send();
  }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function head(card, icon, title, pill) {
    var h = el('div', 'aw-h'); h.appendChild(ic(icon, 18)); h.appendChild(el('b', '', title));
    var p = null; if (pill != null) { p = el('span', 'aw-pill', pill); h.appendChild(p); }
    card.appendChild(h); return { h: h, pill: p };
  }
  function progress(card, frac) { var bar = el('div', 'aw-bar'), bi = el('i'); bar.appendChild(bi); card.appendChild(bar); bi.style.width = Math.round(frac * 100) + '%'; return bi; }
  function bestKey(t) { return 'roitx_quiz_best_' + String(t).toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, '_').slice(0, 40); }
  function copyText(txt, b, label) {
    function ok() { if (!b) return; var old = b.innerHTML; b.innerHTML = ''; b.appendChild(ic('check', 15)); b.appendChild(el('span', '', 'Copied')); setTimeout(function () { b.innerHTML = old; }, 1300); }
    try { navigator.clipboard.writeText(txt).then(ok, function () {}); } catch (e) {}
  }
  function shareText(txt, b) {
    if (navigator.share) { navigator.share({ text: txt }).catch(function () {}); } else copyText(txt, b);
  }

  // keyboard: sirf sabse naye quiz / flashcards par (chat input me type karte waqt kuch nahi hota)
  var kb = null;
  document.addEventListener('keydown', function (e) {
    if (!kb || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target; if (t && /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    if (!document.body.contains(kb.card)) { kb = null; return; }
    if (kb.fn(e.key)) e.preventDefault();
  });

  /* ------------------------------------------------------------------ QUIZ */
  function buildQuiz(d, root) {
    var card = el('div', 'aw-card'); root.appendChild(card);
    var items, idx, score, wrong, timerId, left, locked, streak, bestStreak, used50, t0;
    function start(list) {
      items = shuffle(list).map(function (q) { return { q: q.q, explain: q.explain, hint: q.hint, opts: shuffle(q.opts.map(function (t, i) { return { t: t, ok: i === q.ans }; })), src: q }; });
      idx = 0; score = 0; wrong = []; streak = 0; bestStreak = 0; used50 = false; t0 = Date.now(); show();
    }
    function stopTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }
    function show() {
      stopTimer(); locked = false; card.innerHTML = '';
      var it = items[idx];
      var hd = head(card, 'quiz', d.title, (idx + 1) + ' / ' + items.length);
      if (streak >= 2) { var sp = el('span', 'aw-pill hot'); sp.appendChild(ic('flame', 12)); sp.appendChild(document.createTextNode(' ' + streak)); hd.h.insertBefore(sp, hd.pill); }
      var tm = null;
      if (d.timer) { tm = el('span', 'aw-timer', String(d.timer)); hd.h.insertBefore(tm, hd.pill); }
      progress(card, idx / items.length);
      card.appendChild(el('div', 'aw-q', it.q));
      var btns = it.opts.map(function (o, i) {
        var b = el('button', 'aw-opt'); b.type = 'button';
        b.appendChild(el('span', 'k', String.fromCharCode(65 + i))); b.appendChild(el('span', '', o.t));
        b.onclick = function () { pick(i, false); }; card.appendChild(b); return b;
      });
      var lives = el('div', 'aw-row'), b50 = null, bH = null, hintBox = el('div');
      if (!used50 && it.opts.length > 2) {
        b50 = btn('aw-life', 'half', '50:50', function () {
          if (locked || used50) return; used50 = true; b50.disabled = true;
          var cand = []; it.opts.forEach(function (o, k) { if (!o.ok) cand.push(k); });
          shuffle(cand).slice(0, Math.min(2, it.opts.length - 2)).forEach(function (k) { btns[k].classList.add('fade'); btns[k].disabled = true; });
        });
        lives.appendChild(b50);
      }
      if (it.hint) {
        bH = btn('aw-life', 'bulb', 'Hint', function () {
          if (locked) return; bH.disabled = true; hintBox.innerHTML = '';
          hintBox.appendChild(line('bulb', it.hint, 'aw-exp')); math(hintBox);
        });
        lives.appendChild(bH);
      }
      if (lives.children.length) card.appendChild(lives);
      card.appendChild(hintBox);
      var after = el('div'); card.appendChild(after);
      math(card);

      function next() { if (idx === items.length - 1) result(); else { idx++; show(); } }
      function pick(i, timeout) {
        if (locked) return; locked = true; stopTimer();
        if (b50) b50.disabled = true; if (bH) bH.disabled = true;
        var o = it.opts[i], good = !!(o && o.ok);
        btns.forEach(function (b, k) { b.disabled = true; if (it.opts[k].ok) b.classList.add('ok'); });
        if (good) { score++; streak++; if (streak > bestStreak) bestStreak = streak; react('nod', 900); }
        else { if (i >= 0) btns[i].classList.add('bad'); wrong.push(it.src); streak = 0; }
        var ex = line(timeout ? 'clock' : good ? 'check' : 'x', (timeout ? 'Time khatam! ' : good ? 'Sahi! ' : 'Galat. ') + (it.explain || ''), 'aw-exp ' + (good ? 'good' : 'badx'));
        after.appendChild(ex);
        var row = el('div', 'aw-row');
        if (!good) {
          var correct = it.opts.filter(function (x) { return x.ok; })[0].t;
          row.appendChild(btn('aw-btn ghost', 'help', 'Samjhao', function () { ask('Is sawal ko step-by-step samjhao: ' + it.q + ' (sahi jawab: ' + correct + ')'); }));
        }
        row.appendChild(btn('aw-btn', idx === items.length - 1 ? 'trophy' : 'next', idx === items.length - 1 ? 'Result dekho' : 'Agla sawal', next));
        after.appendChild(row); math(after);
        try { row.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {}
      }
      kb = { card: card, fn: function (k) {
        if (!locked) {
          var n = /^[1-9]$/.test(k) ? parseInt(k, 10) - 1 : /^[a-fA-F]$/.test(k) ? k.toUpperCase().charCodeAt(0) - 65 : -1;
          if (n >= 0 && n < it.opts.length && !btns[n].disabled) { pick(n, false); return true; }
          return false;
        }
        if (k === 'Enter' || k === ' ' || k === 'ArrowRight') { next(); return true; }
        return false;
      } };
      if (tm) {
        left = d.timer;
        timerId = setInterval(function () {
          left--; tm.textContent = String(Math.max(0, left)); if (left <= 5) tm.classList.add('low');
          if (left <= 0) pick(-1, true);
        }, 1000);
      }
    }
    function result() {
      stopTimer(); card.innerHTML = ''; kb = null;
      var n = items.length, pct = Math.round(score / n * 100), secs = Math.round((Date.now() - t0) / 1000);
      head(card, 'trophy', d.title, 'Result');
      var sc = el('div', 'aw-score'); sc.appendChild(el('div', 'n', score + ' / ' + n));
      sc.appendChild(line(pct >= 80 ? 'flame' : pct >= 50 ? 'check' : 'zap', pct >= 80 ? 'Zabardast!' : pct >= 50 ? 'Achha, thodi aur practice se perfect!' : 'Koi baat nahi, dobara try karo!'));
      card.appendChild(sc);
      var best = 0, prev = null;
      try {
        best = parseInt(localStorage.getItem(bestKey(d.title)) || '0', 10) || 0; if (pct > best) localStorage.setItem(bestKey(d.title), String(pct));
        var h = JSON.parse(localStorage.getItem('roitx_quiz_hist') || '[]'); var lastH = h.filter(function (x) { return x.t === d.title; }).pop(); prev = lastH ? lastH.p : null;
        h.push({ t: d.title, p: pct, a: Date.now() }); localStorage.setItem('roitx_quiz_hist', JSON.stringify(h.slice(-40)));
      } catch (e) {}
      var stats = el('div', 'aw-stats');
      [[pct + '%', 'Accuracy'], [(secs >= 60 ? Math.floor(secs / 60) + 'm ' : '') + (secs % 60) + 's', 'Time'], [String(bestStreak), 'Best streak']].forEach(function (s) {
        var c = el('div', 'aw-stat'); c.appendChild(el('b', '', s[0])); c.appendChild(document.createTextNode(s[1])); stats.appendChild(c);
      });
      card.appendChild(stats);
      if (pct > best && best) card.appendChild(line('star', 'Naya best! (pehle ' + best + '%)', 'aw-note', '#fbbf24'));
      else if (prev != null) card.appendChild(line(pct >= prev ? 'check' : 'x', 'Pichhli baar: ' + prev + '%  |  Best: ' + Math.max(best, pct) + '%', 'aw-note'));
      react(pct >= 60 ? 'thumbs' : 'nod', 2200);
      if (wrong.length) {
        var rv = el('div'); rv.appendChild(el('div', 'aw-note', 'Galat jawab ka review:'));
        wrong.slice(0, 8).forEach(function (q) {
          var r = el('div', 'aw-rev'); r.appendChild(el('div', '', q.q));
          r.appendChild(line('check', q.opts[q.ans] + (q.explain ? ' — ' + q.explain : ''), 'c'));
          var sm = btn('aw-btn ghost sm', 'help', 'Samjhao', function () { ask('Is sawal ko step-by-step samjhao: ' + q.q + ' (sahi jawab: ' + q.opts[q.ans] + ')'); }); sm.style.marginTop = '6px'; r.appendChild(sm);
          rv.appendChild(r);
        });
        card.appendChild(rv); math(rv);
      }
      var row = el('div', 'aw-row');
      if (wrong.length) row.appendChild(btn('aw-btn', 'refresh', 'Galat wale dobara', function () { start(wrong.slice()); }));
      row.appendChild(btn('aw-btn ghost', 'shuffle', 'Poora dobara', function () { start(d.qs); }));
      row.appendChild(btn('aw-btn ghost', 'zap', 'Aur mushkil', function () { ask('"' + d.title + '" par aur mushkil level ke 5 naye sawal ka quiz banao'); }));
      var shareBtn = btn('aw-btn ghost', 'share', 'Share', function () { shareText('Maine "' + d.title + '" quiz me ' + score + '/' + n + ' (' + pct + '%) score kiya — Roitx AI', shareBtn); });
      row.appendChild(shareBtn);
      card.appendChild(row);
    }
    start(d.qs);
  }

  /* ------------------------------------------------------------- FLASHCARDS */
  function buildFlash(d, root) {
    var card = el('div', 'aw-card'); root.appendChild(card);
    var deck, i, known, showBack;
    function start(list) { deck = list.slice(); i = 0; known = 0; showBack = false; draw(); }
    function speak(txt) {
      try {
        var ss = window.speechSynthesis; if (!ss) return; ss.cancel();
        var u = new SpeechSynthesisUtterance(txt); u.lang = /[\u0900-\u097f]/.test(txt) ? 'hi-IN' : 'en-IN'; ss.speak(u);
      } catch (e) {}
    }
    function draw() {
      card.innerHTML = '';
      if (i >= deck.length) return done();
      var hd = head(card, 'cards', d.title, (i + 1) + ' / ' + deck.length);
      var c = deck[i], cur = showBack ? c.b : c.f;
      hd.h.insertBefore(btn('aw-btn ghost sm', 'vol', '', function () { speak(cur); }), hd.pill);
      hd.h.insertBefore(btn('aw-btn ghost sm', 'shuffle', '', function () { deck = deck.slice(0, i).concat(shuffle(deck.slice(i))); showBack = false; draw(); }), hd.pill);
      progress(card, i / deck.length);
      var wrap = el('div', 'aw-flip'), f = el('div', 'aw-face' + (showBack ? ' back' : ''));
      f.appendChild(document.createTextNode(cur));
      f.appendChild(el('small', '', showBack ? 'Jawab' : 'Tap karke palto'));
      wrap.appendChild(f); card.appendChild(wrap);
      var flip = function () { showBack = !showBack; draw(); };
      f.onclick = flip;
      math(card);
      function no() { deck.push(deck[i]); i++; showBack = false; draw(); }
      function yes() { known++; i++; showBack = false; draw(); }
      var row = el('div', 'aw-row');
      row.appendChild(btn('aw-btn ghost', 'refresh', 'Phir dekhna', no)); row.appendChild(btn('aw-btn', 'check', 'Yaad hai', yes));
      card.appendChild(row);
      kb = { card: card, fn: function (k) {
        if (k === ' ' || k === 'Enter') { flip(); return true; }
        if (k === 'ArrowLeft') { no(); return true; }
        if (k === 'ArrowRight') { yes(); return true; }
        return false;
      } };
    }
    function done() {
      kb = null;
      head(card, 'trophy', d.title, 'Done');
      var sc = el('div', 'aw-score'); sc.appendChild(el('div', 'n', known + ' / ' + d.cards.length));
      sc.appendChild(el('div', '', 'Cards pehli baar me yaad kiye')); card.appendChild(sc);
      react('thumbs', 2000);
      var row = el('div', 'aw-row');
      row.appendChild(btn('aw-btn', 'refresh', 'Shuru se', function () { start(d.cards); }));
      row.appendChild(btn('aw-btn ghost', 'quiz', 'Isi ka quiz', function () { ask('"' + d.title + '" par 5 sawal ka quiz banao'); }));
      card.appendChild(row);
    }
    start(d.cards);
  }

  /* ------------------------------------------------------------------ TOOL */
  function fmt(v, dec, unit) {
    if (typeof v !== 'number' || !isFinite(v)) return '—';
    var n = parseInt(dec, 10); if (isNaN(n) || n < 0 || n > 8) n = 2;
    var r = Math.abs(v) >= 1e9 || (v !== 0 && Math.abs(v) < 1e-4) ? v.toExponential(3) : String(parseFloat(v.toFixed(n)));
    return r + (unit ? ' ' + unit : '');
  }
  function buildTool(d, root) {
    var card = el('div', 'aw-card'); root.appendChild(card);
    var hd = head(card, 'calc', d.title);
    var vals = {}, outEls = [], ctls = [];
    function calc() {
      d.outputs.forEach(function (o, k) {
        var v; try { v = evalExpr(o.formula, vals); } catch (e) { v = NaN; }
        outEls[k].textContent = fmt(v, o.decimals, o.unit);
      });
    }
    hd.h.appendChild(btn('aw-btn ghost sm', 'refresh', '', function () { ctls.forEach(function (c) { c.reset(); }); calc(); }));
    d.inputs.forEach(function (inp) {
      var w = el('div', 'aw-in'), lab = el('label'), vv = el('span', '');
      lab.appendChild(el('span', '', String(inp.label || inp.id))); lab.appendChild(vv); w.appendChild(lab);
      var def = parseFloat(inp['default']); if (isNaN(def)) def = 0;
      var ctl, rst;
      if (Array.isArray(inp.options) && inp.options.length) {
        ctl = el('select');
        inp.options.slice(0, 12).forEach(function (op) { var o = el('option', '', String(op.label != null ? op.label : op.value)); o.value = String(op.value); ctl.appendChild(o); });
        vals[inp.id] = parseFloat(ctl.value) || 0;
        ctl.onchange = function () { vals[inp.id] = parseFloat(ctl.value) || 0; calc(); };
        rst = function () { ctl.selectedIndex = 0; vals[inp.id] = parseFloat(ctl.value) || 0; };
      } else {
        var rng = inp.type === 'range' && isFinite(inp.min) && isFinite(inp.max);
        ctl = el('input'); ctl.type = rng ? 'range' : 'number'; ctl.inputMode = 'decimal'; ctl.step = inp.step || 'any';
        if (rng) { ctl.min = inp.min; ctl.max = inp.max; }
        ctl.value = def; vals[inp.id] = def; if (rng) vv.textContent = def;
        ctl.oninput = function () { var x = parseFloat(ctl.value); vals[inp.id] = isNaN(x) ? 0 : x; if (rng) vv.textContent = ctl.value; calc(); };
        rst = function () { ctl.value = def; vals[inp.id] = def; if (rng) vv.textContent = def; };
      }
      ctls.push({ reset: rst }); w.appendChild(ctl); card.appendChild(w);
    });
    d.outputs.forEach(function (o) {
      var r = el('div', 'aw-out'); r.appendChild(el('span', '', String(o.label || 'Result')));
      var b = el('b', '', '—'); r.appendChild(b); outEls.push(b); card.appendChild(r);
    });
    var row = el('div', 'aw-row'), cp = btn('aw-btn ghost', 'copy', 'Result copy', function () {
      copyText(d.outputs.map(function (o, k) { return (o.label || 'Result') + ': ' + outEls[k].textContent; }).join('\n'), cp);
    });
    row.appendChild(cp); card.appendChild(row);
    if (d.note) card.appendChild(el('div', 'aw-note', d.note));
    calc();
  }

  /* ------------------------------------------------------------------ PLAN */
  function planKey(d) {
    var h = 0, s = d.title + '|' + d.items.map(function (i) { return i.t; }).join('|');
    for (var k = 0; k < s.length; k++) h = (h * 31 + s.charCodeAt(k)) | 0;
    return 'roitx_plan_' + (h >>> 0).toString(36);
  }
  function parseMin(sub) {
    var s = String(sub || '').toLowerCase(), m = 0;
    var h = /(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours|ghanta|ghante)\b/.exec(s), mi = /(\d+)\s*(?:m|min|mins|minute|minutes)\b/.exec(s);
    if (h) m += parseFloat(h[1]) * 60; if (mi) m += parseInt(mi[1], 10);
    return Math.round(m);
  }
  function fmtMin(m) { var h = Math.floor(m / 60), r = m % 60; return h ? (h + 'h' + (r ? ' ' + r + 'm' : '')) : (r + 'm'); }
  function goTimer(list, focus) {
    var r = sendToTimer(list);
    if (!r) { alert('Study Timer me task nahi jud paaye (browser storage band hai).'); return; }
    try { sessionStorage.setItem('roitx_timer_added', String(r.n)); } catch (e) {}
    if (focus && r.ids.length) { try { localStorage.setItem('active_task', JSON.stringify(r.ids[0])); } catch (e) {} }
    location.href = 'study-timer.html#' + (focus ? 'focus' : 'tasks');
  }
  function buildPlan(d, root) {
    var card = el('div', 'aw-card'); root.appendChild(card);
    var key = planKey(d), st = { done: {}, extra: [], hid: {} }, calOpen = false, calMsg = null;
    try { var sv = JSON.parse(localStorage.getItem(key) || 'null'); if (sv && sv.done) st = { done: sv.done, extra: Array.isArray(sv.extra) ? sv.extra.slice(0, 30) : [], hid: sv.hid || {} }; } catch (e) {}
    function save() { try { localStorage.setItem(key, JSON.stringify(st)); } catch (e) {} }
    var wasAll = false;
    function all() {
      var a = [];
      d.items.forEach(function (it, k) { if (!st.hid['i' + k]) a.push({ t: it.t, sub: it.sub, id: 'i' + k, ex: false }); });
      st.extra.forEach(function (e, k) { a.push({ t: e.t, sub: '', id: 'x' + k, ex: true, k: k }); });
      return a;
    }
    function draw() {
      card.innerHTML = '';
      var list = all(), done = list.filter(function (x) { return st.done[x.id]; }).length;
      var left = list.filter(function (x) { return !st.done[x.id]; });
      head(card, 'plan', d.title, done + ' / ' + list.length);
      progress(card, list.length ? done / list.length : 0);
      var totM = list.reduce(function (a, x) { return a + parseMin(x.sub); }, 0), leftM = left.reduce(function (a, x) { return a + parseMin(x.sub); }, 0);
      if (totM) card.appendChild(el('div', 'aw-sum', 'Kul ' + fmtMin(totM) + ' · Baaki ' + fmtMin(leftM) + (leftM === 0 ? ' 🎉' : '')));
      list.forEach(function (x) {
        var r = el('div', 'aw-pl'), on = !!st.done[x.id];
        var c = el('button', 'aw-chk' + (on ? ' on' : '')); c.type = 'button'; if (on) c.appendChild(ic('check', 15));
        c.onclick = function () { if (st.done[x.id]) delete st.done[x.id]; else st.done[x.id] = 1; save(); draw(); };
        r.appendChild(c);
        var t = el('div', 'aw-pt' + (on ? ' done' : '')); t.appendChild(document.createTextNode(x.t)); if (x.sub) t.appendChild(el('small', '', x.sub)); r.appendChild(t);
        if (!on) { var fb = el('button', 'aw-del aw-fb'); fb.type = 'button'; fb.title = 'Is task par focus karo'; fb.appendChild(ic('timer', 17)); fb.onclick = function () { goTimer([x], true); }; r.appendChild(fb); }
        var del = el('button', 'aw-del'); del.type = 'button'; del.title = 'Hatao'; del.appendChild(ic('trash', 15));
        del.onclick = function () { if (x.ex) { st.extra.splice(x.k, 1); st.done = {}; } else { st.hid[x.id] = 1; delete st.done[x.id]; } save(); draw(); };
        r.appendChild(del);
        card.appendChild(r);
      });
      var add = el('div', 'aw-add'), inp = el('input'); inp.type = 'text'; inp.placeholder = 'Apna task jodo... (jaise: Chem notes - 30 min)'; inp.maxLength = 80;
      function addIt() { var v = inp.value.trim(); if (!v || st.extra.length >= 30) return; st.extra.push({ t: v }); save(); draw(); }
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addIt(); } });
      add.appendChild(inp); add.appendChild(btn('aw-btn sm', 'plus', '', addIt)); card.appendChild(add);

      var rowF = el('div', 'aw-row');
      var fm = btn('aw-btn', 'timer', 'Open Focus Mode', function () { if (left.length) goTimer(left, true); });
      if (!left.length) fm.disabled = true;
      rowF.appendChild(fm); card.appendChild(rowF);

      var row2 = el('div', 'aw-row');
      row2.appendChild(btn('aw-btn ghost', 'plan', 'Timer me jodo', function () { if (left.length) goTimer(left, false); }));
      row2.appendChild(btn('aw-btn ghost', 'cal', 'Calendar me', function () { calOpen = !calOpen; calMsg = null; draw(); }));
      var cp = btn('aw-btn ghost', 'copy', 'Copy', function () {
        copyText(d.title + '\n' + list.map(function (x) { return (st.done[x.id] ? '[x] ' : '[ ] ') + x.t + (x.sub ? ' (' + x.sub + ')' : ''); }).join('\n'), cp);
      });
      row2.appendChild(cp); card.appendChild(row2);

      if (calOpen) {
        var cbox = el('div', 'aw-calbox');
        cbox.appendChild(el('div', 'aw-note', 'Is plan ko kis din ke liye calendar me jodna hai?'));
        var rr = el('div', 'aw-row2'), di = el('input'), ti = el('input');
        di.type = 'date'; di.value = todayKey(); ti.type = 'time';
        rr.appendChild(di); rr.appendChild(ti); cbox.appendChild(rr);
        var go = btn('aw-btn', 'check', 'Calendar me jodo', async function () {
          if (!di.value) return; go.disabled = true;
          var res = await calInsert({ title: d.title, date: di.value, time: ti.value || '', cat: 'study', repeat: 'none', remind: ti.value ? '10' : '', notes: left.map(function (x) { return x.t + (x.sub ? ' (' + x.sub + ')' : ''); }).join(', ').slice(0, 300) });
          calMsg = res; if (res.ok) calOpen = false; draw();
        });
        cbox.appendChild(go); card.appendChild(cbox);
      }
      if (calMsg) {
        var mm = el('div', 'aw-evmsg');
        if (calMsg.ok) { mm.appendChild(line('check', 'Plan calendar me add ho gaya.', 'aw-ok')); var al = el('a', 'aw-btn ghost', 'Calendar kholo'); al.href = 'calendar.html'; al.style.textDecoration = 'none'; mm.appendChild(al); }
        else if (calMsg.login) { mm.appendChild(line('alert', 'Pehle login karo.', 'aw-warn')); var lg = el('a', 'aw-btn', 'Login karo'); lg.href = 'login.html'; lg.style.textDecoration = 'none'; mm.appendChild(lg); }
        else mm.appendChild(line('alert', calMsg.err || 'Nahi jud paaya', 'aw-warn'));
        card.appendChild(mm);
      }
      var rowR = el('div', 'aw-row');
      rowR.appendChild(btn('aw-btn ghost', 'refresh', 'Reset', function () { st.done = {}; st.hid = {}; save(); draw(); }));
      rowR.appendChild(btn('aw-btn ghost', 'zap', 'Chhote steps me', function () { ask('\"' + d.title + '\" plan ko aur chhote aur aasan steps me todo kar do'); }));
      card.appendChild(rowR);
      var isAll = list.length > 0 && done === list.length;
      if (isAll && !wasAll) react('thumbs', 2200);
      wasAll = isAll;
    }
    draw();
  }

  // plan ke baaki (untick) tasks ko study-timer ke 'studio_tasks' me jodta hai (same key, same format). Duplicate nahi jodta.
  function sendToTimer(list) {
    try {
      var tasks = JSON.parse(localStorage.getItem('studio_tasks') || '[]');
      if (!Array.isArray(tasks)) tasks = [];
      var have = {}; tasks.forEach(function (t) { if (t && !t.completed) have[String(t.text).toLowerCase()] = t.id; });
      var added = 0, base = Date.now(), ids = [];
      list.forEach(function (x, k) {
        var txt = (x.t + (x.sub ? ' (' + x.sub + ')' : '')).slice(0, 120), lk = txt.toLowerCase();
        if (have[lk] != null) { ids.push(have[lk]); return; }
        tasks.push({ id: base + k, text: txt, completed: false, time: 0 });
        have[lk] = base + k; ids.push(base + k); added++;
      });
      localStorage.setItem('studio_tasks', JSON.stringify(tasks));
      return { n: added, ids: ids };
    } catch (e) { return null; }
  }

  // event ko calendar ke 'events' table me daalta hai (js/calendar.js saveEvent jaisa). -> {ok} | {login} | {err}
  async function calInsert(ev) {
    var sb = window.supabaseClient;
    if (!sb) return { err: 'Calendar abhi connect nahi hai. Page refresh karke dobara try karo.' };
    try {
      if (ev.remind !== '' && 'Notification' in window && Notification.permission === 'default') { try { Notification.requestPermission(); } catch (e) {} }
      var got = await sb.auth.getSession();
      var user = got && got.data && got.data.session && got.data.session.user;
      if (!user) { try { sessionStorage.setItem('redirect_after_login', location.href); } catch (e) {} return { login: true }; }
      var full = { event_date: ev.date, event_name: ev.title, event_time: ev.time || null, category: ev.cat, repeat: ev.repeat, notes: ev.notes || null, remind_min: ev.remind === '' ? null : Number(ev.remind) };
      var run = function (payload) { return sb.from('events').insert([Object.assign({ user_id: user.id, is_global: false }, payload)]); };
      var res = await run(full);
      if (res.error && /column|schema cache/i.test(res.error.message || '')) res = await run({ event_date: ev.date, event_name: ev.title });
      if (res.error) return { err: res.error.message };
      return { ok: true };
    } catch (e) { return { err: e && e.message ? e.message : 'error' }; }
  }

  /* ----------------------------------------------------------------- EVENT */
  var CAT_COL = { personal: '#a48aff', study: '#3aa0ff', exam: '#ff5c7a', work: '#ffa94d', birthday: '#ff7ac8', health: '#34d399' };
  var REM_LBL = { '0': 'Time par', '10': '10 min pehle', '30': '30 min pehle', '60': '1 ghanta pehle', '1440': '1 din pehle' };
  var REP_LBL = { none: 'Repeat nahi', weekly: 'Har hafte', monthly: 'Har mahine', yearly: 'Har saal' };
  function todayKey() { var t = new Date(); return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-' + ('0' + t.getDate()).slice(-2); }
  function prettyDate(k) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); if (!m) return k;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    var txt = d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    var diff = Math.round((d - new Date(new Date().getFullYear(), new Date().getMonth(), new Date().getDate())) / 86400000);
    var rel = diff === 0 ? 'Aaj' : diff === 1 ? 'Kal' : diff > 1 ? diff + ' din baaki' : Math.abs(diff) + ' din pehle (beet chuka)';
    return { txt: txt, rel: rel, diff: diff };
  }
  function buildEvent(d, root) {
    var card = el('div', 'aw-card aw-ev'); root.appendChild(card);
    var ev = { title: d.title, date: d.date, time: d.time, cat: d.cat, repeat: d.repeat, remind: d.remind, notes: d.notes };
    var saved = false, busy = false, editing = false;
    function draw() {
      card.innerHTML = '';
      card.style.setProperty('--ec', CAT_COL[ev.cat] || '#a48aff');
      var pd = prettyDate(ev.date);
      head(card, 'cal', 'Calendar me jodna hai?', saved ? 'Jud gaya' : 'Confirm karo');
      var box = el('div', 'aw-evbox');
      box.appendChild(el('div', 'aw-evt', ev.title));
      var meta = el('div', 'aw-evm');
      meta.appendChild(line('cal', pd.txt || ev.date));
      meta.appendChild(el('span', 'aw-pill' + (pd.diff != null && pd.diff <= 1 && pd.diff >= 0 ? ' hot' : ''), pd.rel || ''));
      box.appendChild(meta);
      var chips = el('div', 'aw-evc');
      if (ev.time) chips.appendChild(line('clock', ev.time, 'aw-chip'));
      chips.appendChild(el('span', 'aw-chip cat', EV_CATS[ev.cat]));
      if (ev.repeat !== 'none') chips.appendChild(line('refresh', REP_LBL[ev.repeat], 'aw-chip'));
      if (ev.remind !== '') chips.appendChild(line('zap', 'Yaad: ' + REM_LBL[ev.remind], 'aw-chip'));
      box.appendChild(chips);
      if (ev.notes) box.appendChild(el('div', 'aw-note', ev.notes));
      card.appendChild(box);
      if (pd.diff != null && pd.diff < 0 && !saved) card.appendChild(line('alert', 'Ye date beet chuki hai. "Badlo" se sahi date chuno.', 'aw-warn'));
      var msg = el('div', 'aw-evmsg'); card.appendChild(msg);
      if (editing && !saved) {
        var f = el('div', 'aw-evform');
        function inp(type, val, ph) { var i = el('input'); i.type = type; i.value = val || ''; if (ph) i.placeholder = ph; return i; }
        var iN = inp('text', ev.title, 'Event ka naam'); iN.maxLength = 80;
        var iD = inp('date', ev.date), iT = inp('time', ev.time);
        var sc = el('select'); Object.keys(EV_CATS).forEach(function (k) { var o = el('option', '', EV_CATS[k]); o.value = k; if (k === ev.cat) o.selected = true; sc.appendChild(o); });
        var sr = el('select'); Object.keys(REM_LBL).forEach(function (k) { var o = el('option', '', 'Yaad: ' + REM_LBL[k]); o.value = k; sr.appendChild(o); });
        var o0 = el('option', '', 'Yaad nahi'); o0.value = ''; sr.insertBefore(o0, sr.firstChild); sr.value = ev.remind;
        var r1 = el('div', 'aw-row2'); r1.appendChild(iD); r1.appendChild(iT);
        var r2 = el('div', 'aw-row2'); r2.appendChild(sc); r2.appendChild(sr);
        f.appendChild(iN); f.appendChild(r1); f.appendChild(r2); card.appendChild(f);
        var r = el('div', 'aw-row');
        r.appendChild(btn('aw-btn', 'check', 'Theek hai', function () {
          if (!iN.value.trim() || !iD.value) { msg.textContent = 'Naam aur date zaroori hai.'; return; }
          ev.title = iN.value.trim(); ev.date = iD.value; ev.time = iT.value || ''; ev.cat = sc.value;
          ev.remind = (sr.value !== '' && !ev.time) ? '' : sr.value; editing = false; draw();
        }));
        r.appendChild(btn('aw-btn ghost', 'x', 'Cancel', function () { editing = false; draw(); }));
        card.appendChild(r); return;
      }
      var row = el('div', 'aw-row');
      if (!saved) {
        var cb = btn('aw-btn', 'check', 'Confirm — Calendar me jodo', function () { confirmIt(cb, msg); });
        row.appendChild(cb);
        row.appendChild(btn('aw-btn ghost', 'pen', 'Badlo', function () { editing = true; draw(); }));
      } else {
        row.appendChild(btn('aw-btn', 'ext', 'Calendar kholo', function () { location.href = 'calendar.html'; }));
        row.appendChild(btn('aw-btn ghost', 'timer', 'Study Timer', function () { location.href = 'study-timer.html'; }));
        msg.appendChild(line('check', 'Event calendar me add ho gaya.', 'aw-ok'));
      }
      card.appendChild(row);
    }
    async function confirmIt(b, msg) {
      if (busy || saved) return;
      busy = true; b.disabled = true; msg.textContent = 'Jod raha hu...';
      var res = await calInsert(ev);
      busy = false;
      if (res.ok) { saved = true; draw(); react('thumbs', 1800); return; }
      b.disabled = false;
      if (res.login) {
        msg.innerHTML = ''; msg.appendChild(line('alert', 'Event jodne ke liye pehle login karo.', 'aw-warn'));
        var a = el('a', 'aw-btn', 'Login karo'); a.href = 'login.html'; a.style.textDecoration = 'none'; msg.appendChild(a);
      } else msg.textContent = 'Nahi jud paaya: ' + res.err;
    }
    draw();
  }

  /* ------------------------------------------------------------------- APP */
  var CSP = "default-src 'none'; img-src data: blob:; media-src data: blob:; font-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'";
  function buildApp(d, root, title) {
    root.classList.add('aw-wide');
    var id = 'awapp' + (++uid), card = el('div', 'aw-card');
    var hd = head(card, 'app', title || 'Mini App');
    var bR = btn('aw-btn ghost sm', 'refresh', ''), bC = btn('aw-btn ghost sm', 'copy', ''), bD = btn('aw-btn ghost sm', 'down', ''), bF = btn('aw-btn ghost sm', 'full', '');
    bR.title = 'Reload'; bC.title = 'Code copy'; bD.title = 'Download .html'; bF.title = 'Fullscreen';
    [bR, bC, bD, bF].forEach(function (b) { hd.h.appendChild(b); });
    var fr = el('iframe', 'aw-frame');
    fr.setAttribute('sandbox', 'allow-scripts');            // allow-same-origin nahi: parent page / storage / cookies tak pahunch nahi
    fr.setAttribute('referrerpolicy', 'no-referrer'); fr.setAttribute('loading', 'lazy'); fr.title = title || 'Mini App';
    var report = '<script>(function(){function h(){var d=document.documentElement,b=document.body;parent.postMessage({awH:Math.max(d.scrollHeight,b?b.scrollHeight:0),id:"' + id + '"},"*")}' +
      'addEventListener("load",h);try{new ResizeObserver(h).observe(document.body)}catch(e){}setInterval(h,800)})();<\/script>';
    var doc = '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<meta http-equiv="Content-Security-Policy" content="' + CSP + '">' +
      '<style>*{box-sizing:border-box}html,body{margin:0}body{padding:12px;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#e6eef6;background:#0b1220;line-height:1.45}' +
      'button{font:inherit;cursor:pointer}input,select,textarea{font:inherit}</style></head><body>' + d.html + report + '</body></html>';
    function load() { fr.srcdoc = doc; }
    load(); card.appendChild(fr);
    var onMsg = function (ev) {
      if (!document.body.contains(card)) { window.removeEventListener('message', onMsg); return; }
      if (ev.source !== fr.contentWindow || !ev.data || ev.data.id !== id || typeof ev.data.awH !== 'number') return;
      if (!card.classList.contains('aw-full')) fr.style.height = Math.max(200, Math.min(620, Math.ceil(ev.data.awH) + 4)) + 'px';
    };
    window.addEventListener('message', onMsg);
    bR.onclick = load;
    bC.onclick = function () { copyText(d.html, bC); };
    bD.onclick = function () {
      try {
        var blob = new Blob([doc.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, '')], { type: 'text/html' }), a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = String(title || 'mini-app').replace(/[^\w\-]+/g, '_').slice(0, 40) + '.html';
        document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      } catch (e) {}
    };
    function toggleFull(on) {
      var f = on == null ? !card.classList.contains('aw-full') : on;
      fsPlace(card, f); card.classList.toggle('aw-full', f);
      bF.innerHTML = ''; bF.appendChild(ic(f ? 'x' : 'full', 15));
      if (!f) fr.style.height = '340px';
    }
    bF.onclick = function () { toggleFull(); };
    document.addEventListener('keydown', function esc(e) {
      if (!document.body.contains(card)) return document.removeEventListener('keydown', esc);
      if (e.key === 'Escape' && card.classList.contains('aw-full')) toggleFull(false);
    });
    root.appendChild(card);
    card.appendChild(el('div', 'aw-note', 'AI ne ye interface banaya hai — sandbox me chalta hai (internet / site data tak access nahi).'));
  }

  /* ----------------------------------------------------------------- mount */
  // Fullscreen: card ko <body> me le jao (chat ke andar position:fixed kat jata hai), band hone par wapas usi jagah
  function fsPlace(card, on) {
    if (on) {
      if (!card._fsPh && card.parentNode) { var ph = document.createComment('aw-fs'); card.parentNode.insertBefore(ph, card); card._fsPh = ph; document.body.appendChild(card); }
    } else if (card._fsPh) {
      var p = card._fsPh; card._fsPh = null;
      if (p.parentNode) { p.parentNode.insertBefore(card, p); p.remove(); } else card.remove();
    }
  }

  function mount(w, host) {
    var chat = host || document.getElementById('chatWindow') || document.getElementById('answerHistory'); if (!chat || !w) return null;
    css();
    var m = el('div', 'msg bot aw-msg'); chat.appendChild(m);
    try {
      if (!w.data) throw new Error('parse');
      if (w.kind === 'quiz') buildQuiz(w.data, m);
      else if (w.kind === 'flash') buildFlash(w.data, m);
      else if (w.kind === 'tool') buildTool(w.data, m);
      else if (w.kind === 'plan') buildPlan(w.data, m);
      else if (w.kind === 'event') buildEvent(w.data, m);
      else if (w.kind === 'map' || w.kind === 'flow' || w.kind === 'diag') window.AskDiagrams.build(w.kind, w.data, m);
      else buildApp(w.data, m, w.title);
    } catch (e) {
      m.innerHTML = '';
      var c = el('div', 'aw-card'); c.appendChild(line('alert', 'Ye card nahi ban paya.'));
      var row = el('div', 'aw-row');
      row.appendChild(btn('aw-btn', 'refresh', 'Dobara banao', function () { ask((window.__askLastUserQuery || 'Quiz banao') + ' (dobara, sahi format me)'); }));
      // Fallback: card na bane to bhi student ko text me jawab mil sake ("sirf text me" -> AI koi block nahi deta)
      var tq = String(window.__askLastUserQuery || '').replace(/\s*\(dobara, sahi format me\)\s*$/i, '').replace(/"/g, '').trim();
      if (tq) row.appendChild(btn('aw-btn ghost', 'bulb', 'Text me samjhao', function () { ask('"' + tq + '" ko aasan bhasha me samjhao, sirf text me.'); }));
      c.appendChild(row); m.appendChild(c);
    }
    chat.scrollTop = chat.scrollHeight;
    return m;
  }

  // user ne kuch "banane" ko kaha hai (quiz / flashcards / calculator / plan / mini app...)?  -> AI ko do, local shortcut nahi
  var WANT_OBJ = /(quiz|mcq|flash\s*-?\s*cards?|\btest\b|calculator|converter|planner|timetable|time\s*table|tracker|simulator|simulation|interface|mini\s*-?\s*app|widget|\bgame\b|\btimer\b|\bsawal\b|questions?|study\s*plan|revision\s*plan|check\s*-?\s*list|to\s*-?\s*do)/i;
  var WANT_VERB = /(bana|create|make|generate|build|design|chahiye|de\s*do|dedo|\bdo\b|\blo\b|khel|practice|puch|poochh|le\s*lo|dikha|show)/i;
  // event / deadline / reminder jodne ki maang -> AI [[EVENT]] card banata hai (local calendar shortcut nahi)
  var EVENT_RE = /(dead\s*line|reminder|remind\s*me|yaad\s*dila|\bschedule\b|(add|jod|set|save|rakh|bana).{0,30}(event|exam|test|deadline|reminder)|(event|exam|test|deadline|reminder).{0,30}(add|jod|set|save|rakh|bana)|calendar\s*(me|mein|par|pe).{0,30}(add|jod|set|event))/i;
  function wantsEvent(q) { return EVENT_RE.test(String(q || '')); }
  // "<plan> ko aur chhote ... steps me todo" (plan card ka button) -> seedha AI, local shortcut nahi
  function planStep(q) { return /plan\s+ko\s+aur\s+chhote/i.test(String(q || '')); }
  // mind map / flowchart / diagram / engine ... -> AI [[MAP]] / [[FLOW]] / [[DIAG]]
  var DIAG_RE = /(mind\s*-?\s*map|mindmap|concept\s*map|flow\s*-?\s*chart|flowchart|diagram|chitra|\bengine\b|\bcell\b.{0,12}(bana|dikha|draw)|\bheart\b.{0,12}(bana|dikha|draw)|\bneuron\b.{0,12}(bana|dikha|draw)|\bdna\b.{0,12}(bana|dikha|draw))/i;
  var DIAG_VERB = /(bana|create|make|draw|dikha|show|chahiye|de\s*do|dedo|\bdo\b|samjha|explain)/i;
  function wantsDiagram(q) { q = String(q || ''); return DIAG_RE.test(q) && DIAG_VERB.test(q); }
  // library me jo diagram hai (heart, eye, DNA...) use AI ke bina turant dikhao
  var SHOW_VERB = /(dikha|dikhao|show|draw|bana|banao|diagram|chitra|image|picture|tasveer|photo|figure|labell?ed|parts?\b|structure)/i;
  var TEST_VERB = /((parts|label|diagram|chitra).*\btest\b|\btest\b.*(parts|label|diagram|chitra))/i;
  function localDiagram(q) {
    q = String(q || '');
    if (!window.AskDiagrams || !SHOW_VERB.test(q) || /(mind\s*-?\s*map|mindmap|flow\s*-?\s*chart|flowchart|quiz|mcq|notes|formula)/i.test(q)) return null;
    var id = window.AskDiagrams.match(q); if (!id) return null;
    var lib = window.AskDiagrams._lib[id];
    return { kind: 'diag', data: { id: id, title: lib.title, focus: 0, mode: TEST_VERB.test(q) ? 'test' : '' }, title: lib.title };
  }
  function routesToAI(q) { return wantsEvent(q) || planStep(q) || wantsDiagram(q); }
  function wants(q) { q = String(q || ''); return (WANT_OBJ.test(q) && WANT_VERB.test(q)) || wantsEvent(q) || planStep(q) || wantsDiagram(q); }

  window.AskWidgets = { _h: { el: el, btn: btn, head: head, ic: ic, line: line, ask: ask, copyText: copyText, react: react, mount: function (w, host) { return mount(w, host); }, fs: fsPlace }, extract: extract, strip: strip, mount: mount, wants: wants, wantsEvent: wantsEvent, routesToAI: routesToAI, localDiagram: localDiagram, _evalExpr: evalExpr };
})();
