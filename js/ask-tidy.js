/* Screen saaf: jawab ke neeche sirf ek ⋮ button (baaki sab uske menu me), aur Tools sheet me "Padhai aur Awaaz" card.
   Menu ke actions alag-alag files jodti hain (js/ask-ui.js: RoitxUI.addAction). */
(function () {
  'use strict';
  const UI = window.RoitxUI, win = document.getElementById('chatWindow'), sheet = document.getElementById('toolsSheet');
  if (!UI || !win) return;

  // ---- ⋮ menu ----
  const DOTS = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="12" cy="19" r="1.8"/></svg>';
  function menu(msg) {
    const ctx = UI.ctxOf(msg);
    const { box, close } = UI.sheet('Aur options');
    const list = UI.el('div', '', 'rk-menu');
    let group = '';
    UI.actions.forEach((a) => {
      if (a.group !== group) { group = a.group; list.append(UI.el('div', group, 'rk-menu-h')); }
      const b = UI.el('button', '', 'rk-item'); b.type = 'button';
      const text = UI.el('span');
      text.append(document.createTextNode(a.label));
      if (a.hint) text.append(UI.el('small', a.hint));
      b.append(UI.el('span', a.icon, 'ic'), text);
      b.onclick = () => { close(); a.run(ctx); };
      list.append(b);
    });
    box.append(list);
  }
  function decorate() {
    win.querySelectorAll('.msg.bot .msg-act').forEach((row) => {
      if (row.querySelector('.rk-more')) return;
      const msg = row.closest('.msg');
      if (!msg.querySelector('.msg-content-body')) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'msg-act-btn rk-more'; b.title = 'Aur options'; b.setAttribute('aria-label', 'Aur options');
      b.innerHTML = DOTS;
      b.onclick = (e) => { e.stopPropagation(); menu(msg); };
      row.appendChild(b);
    });
  }
  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate();

  // ---- Tools sheet card ----
  if (!sheet) return;
  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<h2>Padhai aur Awaaz</h2><div class="tools"></div>';
  const call = (obj, fn, missing) => () => { const o = window[obj]; if (o && o[fn]) o[fn](); else UI.toast(missing || 'Abhi load nahi hua, page refresh karo'); };
  const ENTRIES = [
    ['Awaaz chuno (Male / Female)', () => { if (window.__askShowVoicePicker) window.__askShowVoicePicker(); }],
    ['Speed, pitch, Baat mode', call('RoitxVoicePanel', 'open')],
    ['Test, timer, search', call('RoitxStudy', 'open')],
    ['Folders', call('RoitxFolders', 'open')],
    ['Flashcard revise', call('RoitxCards', 'review')],
    ['Padhai reminder', call('RoitxRemind', 'openPanel')]
  ];
  const revise = { btn: null };
  ENTRIES.forEach(([label, fn]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toolBtn'; b.textContent = label;
    b.onclick = () => { const close = document.getElementById('toolsClose'); if (close) close.click(); fn(); };
    card.querySelector('.tools').appendChild(b);
    if (label === 'Flashcard revise') revise.btn = b;
  });
  const paintDue = () => { const n = window.RoitxCards ? window.RoitxCards.count() : 0; if (revise.btn) revise.btn.textContent = n ? 'Flashcard revise (' + n + ')' : 'Flashcard revise'; };
  document.addEventListener('roitx:cards', paintDue); paintDue();
  const head = sheet.querySelector('.sheet-head');
  if (head) head.after(card); else sheet.prepend(card);
})();
