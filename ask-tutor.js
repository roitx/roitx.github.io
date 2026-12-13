/* Tutor: performance (test_results) se kamzori + saved jawab */
(function () {
  const win = document.getElementById('chatWindow');
  if (!win) return;
  let KEY = 'roitx_saved_answers';
  let all = [], rows = [];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const store = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, 50))); return true; } catch (e) { return false; } };
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };

  const css = el('style');
  css.textContent = `
.msg-act-star.done svg{fill:#facc15;stroke:#facc15}.tt-next{margin-top:8px}.msg.suggest-row{display:none!important}#toolsSheet .card[hidden]{display:none!important}.tt-big .msg-content-body{font-size:18px!important;line-height:1.7!important}
.tt-veil{position:fixed;inset:0;z-index:99999;display:flex;align-items:flex-end;justify-content:center;background:rgba(2,6,23,.65);backdrop-filter:blur(6px);animation:ttFade .2s}
.tt-sheet{width:100%;max-width:520px;max-height:88dvh;display:flex;flex-direction:column;border-radius:24px 24px 0 0;border:1px solid rgba(129,140,248,.35);background:linear-gradient(170deg,#172554,#0b1120 45%);color:#e2e8f0;font:14px/1.5 system-ui,sans-serif;animation:ttUp .35s cubic-bezier(.2,.9,.3,1.1)}
.tt-head{display:flex;align-items:center;justify-content:space-between;padding:16px 18px 8px}.tt-head h3{margin:0;font-size:18px;color:#fff}
.tt-box{overflow:auto;padding:6px 18px calc(22px + env(safe-area-inset-bottom,0px))}
.tt-sheet button{border:1px solid rgba(129,140,248,.45);background:rgba(99,102,241,.12);color:inherit;border-radius:12px;padding:9px 14px;cursor:pointer;font:600 14px system-ui,sans-serif}
.tt-sheet button:active{transform:scale(.97)}
.tt-sheet .tt-x{width:36px;height:36px;padding:0;border-radius:50%}
.tt-sheet .tt-main{display:block;width:100%;margin:10px 0;border:0;background:linear-gradient(135deg,#2563eb,#7c3aed);color:#fff}
.tt-item{white-space:pre-wrap;border:1px solid rgba(148,163,184,.2);background:rgba(15,23,42,.7);border-radius:16px;padding:14px;margin:10px 0}
.tt-sheet .tt-opt{display:block;width:100%;text-align:left;margin-top:8px}.tt-sheet .tt-opt.ok{background:#166534;border-color:#22c55e}.tt-sheet .tt-opt.no{background:#991b1b;border-color:#ef4444}
.tt-input{box-sizing:border-box;width:100%;margin:6px 0;padding:12px;border-radius:12px;border:1px solid rgba(148,163,184,.3);background:#0f172a;color:inherit;font:inherit}
.tt-bar{height:8px;margin-top:8px;border-radius:9px;background:rgba(148,163,184,.2);overflow:hidden}.tt-bar b{display:block;height:100%;border-radius:9px;background:linear-gradient(90deg,#22d3ee,#8b5cf6);transition:width .4s}
.tt-ring{width:190px;height:190px;margin:10px auto;border-radius:50%;display:grid;place-items:center;background:conic-gradient(#8b5cf6 var(--p,0%),rgba(148,163,184,.18) 0)}
.tt-ring h2{margin:0;width:166px;height:166px;border-radius:50%;display:grid;place-items:center;text-align:center;background:#0f172a;color:#fff;font-size:36px}
.tt-big-num{display:block;text-align:center;font-size:34px;font-weight:800;color:#a5b4fc;min-height:44px}
#toolsSheet .tt-grid{display:grid!important;grid-template-columns:repeat(3,1fr);gap:8px}
#toolsSheet .tt-grid .toolBtn{display:flex;flex-direction:column;align-items:center;gap:6px;width:100%;padding:12px 4px;border-radius:16px;font-size:12px;text-align:center}
#toolsSheet .tt-grid .toolBtn span{width:40px;height:40px;border-radius:13px;display:grid;place-items:center;font-size:20px;background:linear-gradient(135deg,rgba(37,99,235,.45),rgba(124,58,237,.45))}
@keyframes ttFade{from{opacity:0}}@keyframes ttUp{from{transform:translateY(60px);opacity:0}}`;
  document.head.appendChild(css);

  const STAR = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/></svg>';
  let weak = null;
  let sugGrid = null, lastRow = null;
  const svg = (p) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const I = {
    revise: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>'),
    saved: svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
    goal: svg('<path d="M9 11l3 3 8-8"/><path d="M20 12v8H4V4h12"/>'),
    size: svg('<path d="M3 19l6-14 6 14M5 14h8M19 9v8M15 13h8"/>'),
    five: svg('<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>'),
    stats: svg('<path d="M5 20v-7M12 20V4M19 20v-11"/>')
  };

  function share(text) {
    const t = `${text}\n\n- PM Roitx https://roitx.dpdns.org/`;
    if (navigator.share) navigator.share({ text: t }).catch(() => {});
    else window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener');
  }

  // Aaj ke kaam: phone me hi, har din nayi list
  function goals() {
    const gKey = KEY + ':goals', day = new Date().toDateString();
    let data;
    try { data = JSON.parse(localStorage.getItem(gKey)); } catch (e) {}
    if (!data || data.day !== day) data = { day, list: [] };
    const save = () => { try { localStorage.setItem(gKey, JSON.stringify(data)); } catch (e) {} };
    const box = panel('Aaj ke kaam');
    const count = el('p'), meter = bar(0);
    const input = el('input', '', 'tt-input');
    input.placeholder = 'Jaise: Optics ke 10 sawaal';
    const add = el('button', 'Jodo');
    const list = el('div');
    const draw = () => {
      list.textContent = '';
      data.list.forEach((g, i) => {
        const row = el('div', '', 'tt-item');
        const tick = el('button', (g.done ? '✓ ' : '○ ') + g.text, 'tt-opt' + (g.done ? ' ok' : ''));
        tick.onclick = () => { g.done = !g.done; save(); draw(); };
        const del = el('button', 'Hatao');
        del.onclick = () => { data.list.splice(i, 1); save(); draw(); };
        row.append(tick, del);
        list.appendChild(row);
      });
      count.textContent = `${data.list.filter((g) => g.done).length} / ${data.list.length} poore`;
      meter.firstChild.style.width = `${data.list.length ? data.list.filter((g) => g.done).length * 100 / data.list.length : 0}%`;
    };
    add.onclick = () => {
      const text = input.value.trim();
      if (!text) return;
      data.list.push({ text, done: false });
      input.value = '';
      save(); draw();
    };
    input.onkeydown = (e) => { if (e.key === 'Enter') add.onclick(); };
    add.className = 'tt-main';
    box.append(input, add, count, meter, list);
    draw();
  }

  function textSize() {
    const big = document.body.classList.toggle('tt-big');
    try { localStorage.setItem('roitx_big_text', big ? '1' : ''); } catch (e) {}
  }
  try { if (localStorage.getItem('roitx_big_text')) document.body.classList.add('tt-big'); } catch (e) {}

  function openSaved() {
    const box = panel('Saved jawab');
    const list = load();
    if (!list.length) box.append(el('p', 'Abhi kuch save nahi. Kisi AI jawab ke neeche ☆ dabao.'));
    if (list.length) {
      const find = el('input', '', 'tt-input');
      find.placeholder = 'Saved me dhoondo';
      find.oninput = () => box.querySelectorAll('.tt-item').forEach((n) => { n.hidden = !n.textContent.toLowerCase().includes(find.value.toLowerCase()); });
      box.append(find);
    }
    list.forEach((t) => {
      const item = el('div', t, 'tt-item');
      const del = el('button', 'Hatao');
      del.onclick = () => { store(load().filter((x) => x !== t)); item.remove(); };
      const send = el('button', 'Bhejo');
      send.onclick = () => share(t);
      item.append(el('br'), del, send);
      box.append(item);
    });
  }

  function decorate() {
    // sirf AI jawab ki action row (copy, speaker wali) me star
    win.querySelectorAll('.msg-act').forEach((row) => {
      if (row.querySelector('.msg-act-star')) return;
      const body = row.closest('.msg') && row.closest('.msg').querySelector('.msg-content-body');
      if (!body) return;
      const b = el('button', '', 'msg-act-btn msg-act-star');
      b.type = 'button';
      b.title = 'Save';
      b.setAttribute('aria-label', 'Jawab save karo');
      b.innerHTML = STAR;
      b.onclick = (e) => {
        e.stopPropagation();
        const t = body.innerText.trim();
        if (t && store([t, ...load().filter((x) => x !== t)])) b.classList.add('done');
      };
      const copy = row.querySelector('.msg-act-copy');
      if (copy) copy.after(b); else row.appendChild(b);
      const s = el('button', '', 'msg-act-btn msg-act-share');
      s.type = 'button';
      s.title = 'Share';
      s.setAttribute('aria-label', 'Jawab share karo');
      s.innerHTML = svg('<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/>');
      s.onclick = (e) => { e.stopPropagation(); share(body.innerText.trim()); };
      b.after(s);
    });
    followUps();
    moveSuggestions();
  }

  function ask(text) {
    const input = document.getElementById('chatInput');
    const send = document.getElementById('sendBtn');
    if (!input || !send) return;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    send.click();
  }

  // aakhri AI jawab ke neeche agle kadam
  function followUps() {
    const acts = win.querySelectorAll('.msg-act');
    const last = acts.length && acts[acts.length - 1].closest('.msg');
    if (!last || last.querySelector('.tt-next')) return;
    win.querySelectorAll('.tt-next').forEach((n) => n.remove());
    const body = last.querySelector('.msg-content-body');
    if (!body) return;
    const wrap = el('div', '', 'suggest-chips tt-next');
    [['Aur aasaan', 'Ise aur aasaan bhasha me samjhao'], ['Example do', 'Iska ek real life example do'], ['3 sawaal poochho', 'Is par 3 MCQ poochho']].forEach(([label, q]) => {
      const b = el('button', label, 'suggest-chip');
      b.type = 'button';
      b.onclick = () => ask(`${q}: ${body.innerText.trim().slice(0, 600)}`);
      wrap.appendChild(b);
    });
    last.appendChild(wrap);
  }

  const bar = (pct) => { const w = el('div', '', 'tt-bar'), f = el('b'); f.style.width = `${Math.max(0, Math.min(100, pct || 0))}%`; w.append(f); return w; };
  function panel(title) {
    document.querySelectorAll('.tt-veil').forEach((n) => n.remove());
    const veil = el('div', '', 'tt-veil'), sheet = el('div', '', 'tt-sheet'), head = el('div', '', 'tt-head');
    const close = el('button', '✕', 'tt-x'), box = el('div', '', 'tt-box');
    close.setAttribute('aria-label', 'Band karo');
    const esc = (e) => { if (e.key === 'Escape') shut(); };
    const shut = () => { veil.remove(); document.removeEventListener('keydown', esc); };
    close.onclick = shut;
    veil.onclick = (e) => { if (e.target === veil) shut(); };
    document.addEventListener('keydown', esc);
    head.append(el('h3', title), close);
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', title);
    sheet.append(head, box);
    veil.append(sheet);
    document.body.appendChild(veil);
    return box;
  }
  const math = (n) => { if (window.MathJax && window.MathJax.typesetPromise) window.MathJax.typesetPromise([n]).catch(() => {}); };

  // Bina AI: apne diye hue tests se 5 sawaal, galat wale pehle
  function quizFive() {
    const mix = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
    const picked = [...new Set([...mix(weak ? weak.wrong : []), ...mix(all)])].slice(0, 5);
    const box = panel('5 sawaal');
    const score = el('p', `Score: 0 / ${picked.length}`);
    let right = 0;
    box.append(score);
    picked.forEach((q, i) => {
      const item = el('div', `${i + 1}) ${q.question || q.q || q.text || ''}`, 'tt-item');
      const opts = (q.options || [q.option1, q.option2, q.option3, q.option4]).filter((o) => o !== undefined && o !== null);
      const buttons = opts.map((o, k) => {
        const b = el('button', typeof o === 'object' ? o.text || '' : String(o), 'tt-opt');
        b.onclick = () => {
          buttons.forEach((x) => { x.disabled = true; });
          const key = answerKey(q);
          if (buttons[key]) buttons[key].classList.add('ok');
          if (k === key) right += 1; else b.classList.add('no');
          score.textContent = `Score: ${right} / ${picked.length}`;
          if ([...box.querySelectorAll('.tt-item')].every((n) => n.querySelector('.tt-opt:disabled'))) {
            const sb = el('button', 'Score share karo');
            sb.onclick = () => share(`Maine PM Roitx par 5 sawaal me ${right}/${picked.length} banaye. Tum kitne banaoge?`);
            box.append(sb);
          }
        };
        item.appendChild(b);
        return b;
      });
      box.append(item);
    });
    math(box);
  }

  function progress() {
    const box = panel('Mera progress (pichhle tests)');
    rows.forEach((r) => {
      const item = el('div', `${r.title}\n${r.score} / ${r.total} · accuracy ${r.accuracy}%`, 'tt-item');
      item.append(bar(Number(r.accuracy)));
      box.append(item);
    });
    math(box);
  }

  const note = (title, text) => panel(title).append(el('p', text));
  const needData = (fn) => () => (all.length ? fn() : note('Abhi data nahi', 'Login karke ek test do, phir ye chalega.'));

  function focusTimer() {
    const box = panel('Focus timer');
    const face = el('h2', '25:00');
    let id = null, end = 0, left = 1500;
    const ring = el('div', '', 'tt-ring');
    ring.append(face);
    const show = () => { ring.style.setProperty('--p', `${(1500 - left) / 15}%`); face.textContent = `${String(Math.floor(left / 60)).padStart(2, '0')}:${String(left % 60).padStart(2, '0')}`; };
    const stop = () => { clearInterval(id); id = null; };
    const go = el('button', 'Shuru / Roko');
    go.onclick = () => {
      if (id) { stop(); return; }
      if (!left) left = 1500;
      end = Date.now() + left * 1000;
      id = setInterval(() => {
        if (!box.isConnected) { stop(); return; }
        left = Math.max(0, Math.round((end - Date.now()) / 1000));
        show();
        if (!left) { stop(); face.textContent = '🎉'; if (navigator.vibrate) navigator.vibrate(400); }
      }, 500);
    };
    go.className = 'tt-main';
    box.append(ring, go);
  }

  function marks() {
    const box = panel('Percentage nikalo');
    const field = (hint) => { const i = el('input', '', 'tt-input'); i.type = 'number'; i.inputMode = 'decimal'; i.placeholder = hint; box.append(i); return i; };
    const got = field('Mile hue marks'), total = field('Poore marks'), aim = field('Target % (marzi ho to)');
    const out = el('p', '', 'tt-big-num');
    box.append(out);
    box.oninput = () => {
      const g = Number(got.value), t = Number(total.value), a = Number(aim.value);
      if (got.value === '' || !(t > 0) || g < 0 || g > t) { out.textContent = ''; return; }
      let text = `${(g * 100 / t).toFixed(2)}%`;
      if (a > 0 && a <= 100) {
        const more = Math.ceil(a * t / 100 - g);
        text += more > 0 ? ` · ${a}% ke liye ${more} marks aur chahiye` : ` · ${a}% target poora`;
      }
      out.textContent = text;
    };
  }

  function countdown() {
    const box = panel('Board exam 2027');
    const d = new Date(), today = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
    [['BSEB 12th', 1], ['CBSE 10-12', 16], ['BSEB 10th', 17]].forEach(([name, day]) => {
      const n = Math.round((Date.UTC(2027, 1, day) - today) / 864e5);
      box.append(el('div', `${name} (${day} Feb): ${n > 0 ? n + ' din baaki' : 'shuru ho chuka'}`, 'tt-item'));
    });
    box.append(el('p', 'Apne subject ki date official date sheet me dekho.'));
  }

  function saveChat() {
    const text = [...win.querySelectorAll('.msg.user, .msg.bot .msg-content-body')].map((n) => (n.classList.contains('user') ? 'Tum: ' : 'AI: ') + n.innerText.trim()).join('\n\n');
    const a = el('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    a.download = 'roitx-chat.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // saare tools command button wali sheet me
  const ICONS = {'Galti revise': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', '5 sawaal': '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>', 'Mera progress': '<path d="M5 20v-7M12 20V4M19 20v-11"/>', 'Saved jawab': '<path d="M6 3h12v18l-6-4-6 4z"/>', 'Aaj ke kaam': '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M8 12l3 3 5-6"/>', 'Focus timer': '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>', 'Stopwatch': '<circle cx="12" cy="13" r="8"/><path d="M12 13l4-4M10 2h4M19 6l1.5-1.5"/>', 'Percentage': '<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>', 'Unit converter': '<path d="M4 8h15l-4-4M20 16H5l4 4"/>', 'Aaj kya padhu': '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01"/>', 'Aankh aaram': '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', 'Exam countdown': '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/>', 'Chat download': '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>', 'Bada text': '<path d="M3 19l6-14 6 14M5 14h8M19 9v8M15 13h8"/>'};
  (function addTools() {
    const sheet = document.getElementById('toolsSheet');
    if (!sheet) return;
    const card = el('div', '', 'card'), grid = el('div', '', 'tools tt-grid');
    card.append(el('h2', 'Study Tools'), grid);
    [
      ['Galti revise', needData(() => (weak ? revise() : note('Shabash', 'Pichhle tests me koi galti nahi mili.')))],
      ['5 sawaal', needData(quizFive)],
      ['Mera progress', needData(progress)],
      ['Saved jawab', openSaved],
      ['Aaj ke kaam', goals],
      ['Focus timer', focusTimer],
      ['Stopwatch', stopwatch],
      ['Unit converter', units],
      ['Aaj kya padhu', whatNow],
      ['Aankh aaram', eyes],
      ['Percentage', marks],
      ['Exam countdown', countdown],
      ['Chat download', saveChat],
      ['Bada text', textSize]
    ].forEach(([label, fn]) => {
      const b = el('button', '', 'toolBtn');
      const ic = el('span');
      ic.innerHTML = svg(ICONS[label]).replace('width="14" height="14"', 'width="22" height="22"');
      b.append(ic, label);
      b.type = 'button';
      b.onclick = fn;
      grid.appendChild(b);
    });
    const first = sheet.querySelector('.card');
    sheet.insertBefore(card, first);
    const sug = el('div', '', 'card');
    sug.hidden = true;
    sugGrid = el('div', '', 'tools tt-grid');
    sug.append(el('h2', 'Aapke liye suggestions'), sugGrid);
    sheet.insertBefore(sug, card);
    moveSuggestions();
  })();

  function stopwatch() {
    const box = panel('Stopwatch');
    const face = el('span', '00:00.0', 'tt-big-num');
    let id = null, start = 0, past = 0;
    const show = (ms) => { face.textContent = `${String(Math.floor(ms / 60000)).padStart(2, '0')}:${((ms % 60000) / 1000).toFixed(1).padStart(4, '0')}`; };
    const go = el('button', 'Shuru / Roko', 'tt-main'), reset = el('button', 'Reset', 'tt-main');
    go.onclick = () => {
      if (id) { clearInterval(id); id = null; past += Date.now() - start; show(past); return; }
      start = Date.now();
      id = setInterval(() => { if (!box.isConnected) { clearInterval(id); return; } show(past + Date.now() - start); }, 100);
    };
    reset.onclick = () => { clearInterval(id); id = null; past = 0; show(0); };
    box.append(face, go, reset);
  }

  function units() {
    const box = panel('Unit converter');
    const list = [['km/h → m/s', (v) => v / 3.6], ['m/s → km/h', (v) => v * 3.6], ['°C → K', (v) => v + 273.15], ['K → °C', (v) => v - 273.15], ['eV → J', (v) => v * 1.602176634e-19], ['cm → m', (v) => v / 100], ['L → m³', (v) => v / 1000], ['degree → radian', (v) => v * Math.PI / 180]];
    const pick = el('select', '', 'tt-input'), input = el('input', '', 'tt-input'), out = el('span', '', 'tt-big-num');
    list.forEach(([name], i) => { const o = el('option', name); o.value = i; pick.append(o); });
    input.type = 'number';
    input.placeholder = 'Value likho';
    box.oninput = box.onchange = () => { out.textContent = input.value === '' ? '' : String(Number(list[pick.value][1](Number(input.value)).toPrecision(6))); };
    box.append(pick, input, out);
  }

  function whatNow() {
    const box = panel('Aaj kya padhu?');
    const out = el('span', '?', 'tt-big-num'), field = el('input', '', 'tt-input');
    field.value = 'Physics, Chemistry, Maths, English, Hindi';
    const go = el('button', 'Chuno', 'tt-main');
    go.onclick = () => {
      const subs = field.value.split(',').map((x) => x.trim()).filter(Boolean);
      if (subs.length) out.textContent = subs[Math.floor(Math.random() * subs.length)];
    };
    box.append(el('p', 'Apne subjects comma se likho, phir ek chunwa lo.'), field, out, go);
  }

  function eyes() {
    const box = panel('Aankh aaram');
    const face = el('span', '20', 'tt-big-num'), go = el('button', 'Shuru', 'tt-main');
    let id = null;
    go.onclick = () => {
      if (id) return;
      let n = 20;
      face.textContent = n;
      id = setInterval(() => {
        n -= 1;
        face.textContent = n || '✓';
        if (!n || !box.isConnected) { clearInterval(id); id = null; }
      }, 1000);
    };
    box.append(el('p', '20 second ke liye kisi door ki cheez (lagbhag 20 feet) ko dekho.'), face, go);
  }

  // chat ke suggestions ab command sheet ke alag hisse me
  function moveSuggestions() {
    if (!sugGrid) return;
    const found = win.querySelectorAll('.msg.suggest-row');
    const row = found[found.length - 1];
    if (!row || row === lastRow) return;
    lastRow = row;
    sugGrid.textContent = '';
    row.querySelectorAll('.suggest-chip').forEach((orig) => {
      const b = el('button', '', 'toolBtn');
      b.type = 'button';
      const ic = el('span'), source = orig.querySelector('.suggest-ico');
      ic.innerHTML = source ? source.innerHTML : STAR;
      b.append(ic, orig.textContent.trim());
      b.onclick = () => orig.click();
      sugGrid.appendChild(b);
    });
    sugGrid.parentNode.hidden = !sugGrid.children.length;
  }

  function revise() {
    const input = document.getElementById('chatInput');
    const send = document.getElementById('sendBtn');
    if (!input || !send || !weak) return;
    const qs = weak.wrong.slice(0, 3).map((q, i) => `${i + 1}) ${String(q.question || q.q || q.text || '').replace(/[$\\]/g, '')}`).join(' ');
    input.value = `In sawaalon me meri galti hui thi, concept aasaan Hinglish me samjhao aur phir 3 naye sawaal poochho: ${qs}`;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    send.click();
  }

  // "saved" likhne par bhi list khule
  document.addEventListener('keydown', (e) => {
    const t = e.target;
    if (e.key === 'Enter' && t && t.id === 'chatInput' && /^(mere )?saved( jawab| notes)?$/i.test(t.value.trim())) {
      e.preventDefault(); e.stopImmediatePropagation(); t.value = ''; openSaved();
    }
  }, true);

  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate();

  const answerKey = (q) => {
    const v = String(q.correct ?? q.correct_option ?? q.ans ?? q.correctAnswer ?? 0).trim().toUpperCase();
    return /^[A-D]$/.test(v) ? v.charCodeAt(0) - 65 : parseInt(v, 10) || 0;
  };

  async function weakest() {
    const sb = window.supabaseClient;
    if (!sb) return;
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return;
    KEY = 'roitx_saved_answers:' + session.user.id;
    const { data: res } = await sb.from('test_results').select('*')
      .eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(10);
    if (!res || !res.length) return;
    const { data: tests } = await sb.from('tests').select('*').in('id', res.map((r) => r.test_id).filter(Boolean));
    let worst = null;
    res.forEach((r) => {
      const t = (tests || []).find((x) => x.id === r.test_id);
      if (!t || !Array.isArray(t.questions_data)) return;
      all.push(...t.questions_data);
      rows.push({ title: t.title || t.subject || 'Test', score: r.score, total: r.total_marks, accuracy: r.accuracy });
      const wrong = (Array.isArray(r.user_answers) ? r.user_answers : []).filter((a) => {
        const q = t.questions_data[a.qIndex];
        return q && a.userAnsIndex !== null && a.userAnsIndex !== undefined && Number(a.userAnsIndex) !== answerKey(q);
      }).map((a) => t.questions_data[a.qIndex]);
      if (wrong.length && (!worst || wrong.length > worst.wrong.length)) worst = { title: t.title || t.subject || 'Test', wrong };
    });
    weak = worst;
    decorate();
  }
  setTimeout(() => weakest().catch((e) => console.warn('tutor:', e)), 1500);
})();
