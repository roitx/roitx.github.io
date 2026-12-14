/* Ask AI extra: jawab se flashcard (1-3-7 din revision) + Hindi / English / 2 marks / 5 marks button */
(function () {
  const win = document.getElementById('chatWindow');
  if (!win) return;
  const KEY = 'roitx_cards', DAY = 864e5, GAP = [1, 3, 7];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const store = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } };
  const due = () => load().filter((c) => c.due <= Date.now());
  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const btn = (text, fn, cls) => { const b = el('button', text, cls); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };

  const css = el('style');
  css.textContent = '.ax-chip{border:1px solid rgba(129,140,248,.45);background:transparent;color:inherit;border-radius:14px;padding:3px 9px;font:600 12px system-ui;cursor:pointer}'
    + '.ax-due{position:fixed;right:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:900;border:0;border-radius:20px;padding:9px 14px;background:#6d28d9;color:#fff;font:600 13px system-ui}'
    + '.ax-veil{position:fixed;inset:0;z-index:99999;background:rgba(2,6,23,.75);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '.ax-box{width:100%;max-width:440px;max-height:80dvh;overflow:auto;background:#0f172a;color:#e2e8f0;border-radius:18px;padding:18px;white-space:pre-wrap}'
    + '.ax-box button{margin:10px 8px 0 0;padding:10px 14px;font-size:14px}';
  document.head.appendChild(css);

  const pill = btn('', () => review(), 'ax-due');
  pill.dataset.fab = 'revise';
  document.body.appendChild(pill);
  const refresh = () => { const n = due().length; pill.hidden = !n; pill.textContent = 'Revise karo (' + n + ')'; };

  function review() {
    const card = due()[0];
    if (!card) return refresh();
    const veil = el('div', '', 'ax-veil'), box = el('div', '', 'ax-box');
    const done = (ok) => {
      const all = load(), i = all.findIndex((c) => c.id === card.id);
      if (i > -1) {
        const c = all[i];
        c.step = ok ? c.step + 1 : 0;
        if (c.step >= GAP.length) all.splice(i, 1); else c.due = Date.now() + GAP[c.step] * DAY;
        store(all);
      }
      veil.remove(); refresh(); if (due().length) review();
    };
    box.appendChild(el('b', card.q));
    const show = btn('Jawab dikhao', (b) => {
      b.remove();
      box.append(el('div', card.a), btn('Yaad tha', () => done(true), 'ax-chip'), btn('Bhool gaya', () => done(false), 'ax-chip'));
    }, 'ax-chip');
    box.append(el('br'), show, btn('Band karo', () => veil.remove(), 'ax-chip'));
    veil.appendChild(box); document.body.appendChild(veil);
  }

  function ask(text) {
    const input = document.getElementById('chatInput'), send = document.getElementById('sendBtn');
    if (!input || !send || input.value.trim()) return;   // student ka likha hua mat mitao
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    send.click();
  }

  function question(msg) {
    for (let n = msg.previousElementSibling; n; n = n.previousElementSibling)
      if (n.classList.contains('user')) return n.innerText.trim();
    return '';
  }

  function decorate() {
    win.querySelectorAll('.msg.bot .msg-act').forEach((row) => {
      if (row.querySelector('.ax-chip')) return;
      const msg = row.closest('.msg'), body = msg.querySelector('.msg-content-body'), q = question(msg);
      if (!body || !q) return;
      row.style.flexWrap = 'wrap';
      row.append(btn('Flashcard', (b) => {
        const all = load().filter((c) => c.q !== q);
        all.push({ id: Date.now(), q, a: body.innerText.trim().slice(0, 1500), step: 0, due: Date.now() + DAY });
        if (store(all.slice(-100))) b.textContent = 'Kal revise hoga ✓';
      }, 'ax-chip'));
      [['हिंदी', 'Hindi me samjhao'], ['English', 'Explain in simple English'], ['2 marks', 'exam ke 2 marks format me likho'], ['5 marks', 'exam ke 5 marks format me likho']]
        .forEach(([label, how]) => row.append(btn(label, () => ask('"' + q.slice(0, 300) + '" ka jawab ' + how), 'ax-chip')));
    });
  }
  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate(); refresh();
})();
