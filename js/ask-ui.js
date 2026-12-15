/* Ask AI: shared UI helper (bottom sheet, toast, ⋮ menu ke actions). Baaki ask-*.js isi par bante hain.
   Pehle load hona chahiye (ask-extra / ask-voice-extra / ask-more / ask-last / ask-tidy se pehle). Styles: css/ask-polish.css */
(function () {
  'use strict';
  if (window.RoitxUI) return;

  const el = (tag, text, cls) => { const n = document.createElement(tag); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
  const btn = (text, fn, cls) => { const b = el('button', text, 'rk-btn ' + (cls || '')); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); fn(b, e); }; return b; };

  // ---- bottom sheet ----
  function sheet(title) {
    document.querySelectorAll('.rk-veil').forEach((n) => n.remove());
    const veil = el('div', '', 'rk-veil'), box = el('div', '', 'rk-box'), head = el('div', '', 'rk-head');
    const s = el('div', '', 'rk-sheet'), x = el('button', '✕', 'rk-x');
    x.type = 'button'; x.setAttribute('aria-label', 'Band karo');
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const close = () => { veil.remove(); document.removeEventListener('keydown', onKey); };
    x.onclick = close;
    veil.onclick = (e) => { if (e.target === veil) close(); };
    document.addEventListener('keydown', onKey);
    head.append(el('h3', title), x);
    s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', title);
    s.append(el('div', '', 'rk-grab'), head, box);
    veil.appendChild(s); document.body.appendChild(veil);
    return { box, close, veil };
  }

  function toast(text, ms) {
    document.querySelectorAll('.rk-toast').forEach((n) => n.remove());
    const t = el('div', text, 'rk-toast'); t.setAttribute('role', 'status');
    document.body.appendChild(t); setTimeout(() => t.remove(), ms || 2200);
  }

  // student ka likha hua mat mitao: input khali ho tabhi bhejo
  function ask(text) {
    const input = document.getElementById('chatInput'), send = document.getElementById('sendBtn');
    if (!input || !send) return false;
    if (input.value.trim()) { toast('Pehle jo likha hai wo bhej do ya mita do'); return false; }
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    send.click();
    return true;
  }

  // ---- form helpers ----
  function seg(items, value, onPick) {      // items: [[label, value]]
    const w = el('div', '', 'rk-seg');
    items.forEach(([label, v]) => {
      const b = el('button', label); b.type = 'button';
      if (String(v) === String(value)) b.className = 'on';
      b.onclick = () => { w.querySelectorAll('button').forEach((x) => x.classList.remove('on')); b.classList.add('on'); onPick(v); };
      w.appendChild(b);
    });
    return w;
  }
  function select(items, value, onPick) {
    const s = el('select', '', 'rk-select');
    items.forEach(([label, v]) => { const o = el('option', label); o.value = v; s.appendChild(o); });
    s.value = value; s.onchange = () => onPick(s.value);
    return s;
  }
  const input = (placeholder) => { const i = el('input', '', 'rk-input'); i.placeholder = placeholder || ''; return i; };

  // ---- ⋮ menu ke actions (har script apne actions yahan jodti hai) ----
  const actions = [];
  function addAction(a) { if (!actions.some((x) => x.id === a.id)) actions.push(a); }
  function questionOf(msg) {
    for (let n = msg.previousElementSibling; n; n = n.previousElementSibling) if (n.classList.contains('user')) return n.innerText.trim().slice(0, 300);
    return '';
  }
  function ctxOf(msg) {
    const body = msg.querySelector('.msg-content-body');
    return { msg, body, q: questionOf(msg), answer: () => (body ? body.innerText.trim().slice(0, 1500) : '') };
  }

  window.RoitxUI = { el, btn, sheet, toast, ask, seg, select, input, actions, addAction, ctxOf };
})();
