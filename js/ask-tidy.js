/* Screen saaf: jawab ke extra button "Aur" ke andar, tairte button Tools sheet ke andar */
(function () {
  const win = document.getElementById('chatWindow'), sheet = document.getElementById('toolsSheet');
  if (!win || !sheet) return;
  const css = document.createElement('style');
  css.textContent = '[data-fab]:not([data-fab=revise]){display:none!important}[data-fab=revise][hidden]{display:none!important}'
    + '.msg-act:not(.ax-open) button:not(.msg-act-btn):not(.msg-speaker-btn):not(.ax-more){display:none!important}'
    + '.ax-more{border:1px solid rgba(148,163,184,.35);background:transparent;color:inherit;border-radius:14px;padding:4px 10px;font:600 12px system-ui}';
  document.head.appendChild(css);

  const card = document.createElement('div');
  card.className = 'card';
  card.innerHTML = '<h2>Padhai aur Awaaz</h2><div class="tools"></div>';
  [['voicepick', 'Awaaz chuno (Male / Female)'], ['voice', 'Speed, pitch, Baat mode'], ['study', 'Test, timer, search'], ['folders', 'Folders'], ['revise', 'Flashcard revise'], ['remind', 'Padhai reminder']].forEach(([key, label]) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'toolBtn'; b.textContent = label;
    b.onclick = () => {
      const close = document.getElementById('toolsClose'), target = document.querySelector('[data-fab="' + key + '"]');
      if (close) close.click();
      if (key === 'voicepick') { if (window.__askShowVoicePicker) window.__askShowVoicePicker(); return; }
      if (key === 'remind') { if (window.RoitxRemind) window.RoitxRemind.openPanel(); else alert('Reminder abhi load nahi hua, page refresh karo.'); return; }
      if (!target) return;
      if (key === 'revise' && target.hidden) { alert('Abhi revise karne ko koi card nahi hai.'); return; }
      target.click();
    };
    card.querySelector('.tools').appendChild(b);
  });
  const head = sheet.querySelector('.sheet-head');
  if (head) head.after(card); else sheet.prepend(card);

  function decorate() {
    win.querySelectorAll('.msg.bot .msg-act').forEach((row) => {
      if (row.querySelector('.ax-more')) return;
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ax-more'; b.textContent = 'Aur ▾';
      b.onclick = (e) => { e.stopPropagation(); b.textContent = row.classList.toggle('ax-open') ? 'Kam ▴' : 'Aur ▾'; };
      row.appendChild(b);
    });
  }
  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate();
})();
