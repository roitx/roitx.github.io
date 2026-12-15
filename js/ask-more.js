/* Padhai tools (Tools -> "Test, timer, search"): chat me khojo, chapter test, aaj ke 5 sawaal, focus + quiz, 10 min timer,
   streak + badge, Light / Dark, reminder. Jawab ke ⋮ menu me "NCERT reference". */
(function () {
  'use strict';
  const UI = window.RoitxUI, win = document.getElementById('chatWindow');
  if (!UI || !win) return;
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const FK = 'roitx_focus_quiz';

  // ---- focus + quiz: 25 min baad quiz khud shuru (end time phone me, refresh ke baad bhi; page khula ho) ----
  setInterval(() => {
    const f = get(FK);
    if (f && Date.now() >= f.end && UI.ask('Maine abhi ' + f.topic + ' padha. Mera 5 sawaal ka quiz lo, ek baar me ek sawaal.')) localStorage.removeItem(FK);
  }, 5000);

  // ---- streak + badge ----
  const day = (d) => new Date(Date.now() - d * 864e5).toDateString();
  function streak() {
    const s = get('roitx_streak') || { n: 0 };
    const n = s.last === day(0) || s.last === day(1) ? s.n : 0;
    return '🔥 ' + n + ' din ki streak' + (n >= 30 ? ' · 🏆 Gold' : n >= 7 ? ' · 🥈 Silver' : n >= 3 ? ' · 🥉 Bronze' : '');
  }
  new MutationObserver((list) => {
    if (!list.some((m) => [...m.addedNodes].some((x) => x.classList && x.classList.contains('user')))) return;
    const s = get('roitx_streak') || { n: 0 };
    if (s.last !== day(0)) put('roitx_streak', { n: s.last === day(1) ? s.n + 1 : 1, last: day(0) });
  }).observe(win, { childList: true });

  // ---- Light / Dark (poore page par) ----
  const light = UI.el('style', 'html{filter:invert(.92) hue-rotate(180deg)}img,video,canvas,.ai-face{filter:invert(1) hue-rotate(180deg)}');
  if (get('roitx_light')) document.head.appendChild(light);
  function toggleLight() {
    if (light.isConnected) { light.remove(); put('roitx_light', false); } else { document.head.appendChild(light); put('roitx_light', true); }
  }

  // ---- 10 min timer ----
  let clockOn = false;
  function tenMin() {
    if (clockOn) return UI.toast('Timer pehle se chal raha hai');
    clockOn = true;
    const end = Date.now() + 6e5, clock = UI.el('div', '', 'rk-timer');
    document.body.appendChild(clock);
    const t = setInterval(() => {
      const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      clock.textContent = s ? '⏱ ' + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Time khatam! Jawab bhejo';
      if (!s) { clearInterval(t); clockOn = false; setTimeout(() => clock.remove(), 8000); }
    }, 500);
  }

  function open() {
    const { box, close } = UI.sheet('Padhai tools');
    const label = (t) => UI.el('span', t, 'rk-label');
    box.append(UI.el('div', streak(), 'rk-stat'));

    // chat me khojo
    const find = UI.input('Is chat me khojo (Enter dabao)'), found = UI.el('div', '', 'rk-note');
    let at = -1;
    find.oninput = () => { at = -1; found.textContent = ''; };
    find.onkeydown = (e) => {
      const q = find.value.trim().toLowerCase();
      if (e.key !== 'Enter' || !q) return;
      const hits = [...win.querySelectorAll('.msg')].filter((m) => m.innerText.toLowerCase().includes(q));
      if (!hits.length) { found.textContent = 'Kuch nahi mila'; return; }
      at = (at + 1) % hits.length;
      found.textContent = (at + 1) + ' / ' + hits.length;
      close();
      hits[at].scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    box.append(label('Chat me khojo'), find, found);

    // chapter wale kaam
    const topic = UI.input('Class, subject, chapter likho');
    const need = (fn) => () => { const t = topic.value.trim(); if (!t) { topic.focus(); UI.toast('Pehle chapter likho'); return; } fn(t); };
    const row = UI.el('div', '', 'rk-row');
    row.append(
      UI.btn('📝 10 sawaal test', need((t) => { if (UI.ask(t + ' ke exam pattern ke 10 sawaal ka test lo. Jawab tabhi batao jab main apne jawab bhej doon.')) close(); })),
      UI.btn('🎯 25 min focus + quiz', need((t) => { put(FK, { end: Date.now() + 15e5, topic: t }); close(); UI.toast('25 min baad quiz aayega — page khula rakhna'); }))
    );
    box.append(label('Chapter ke hisaab se'), topic, row);

    const quick = UI.el('div', '', 'rk-row');
    quick.append(
      UI.btn('🧠 Aaj ke 5 sawaal', () => { if (UI.ask('Is chat me jin topics par maine galti ki ya doubt poochha, un par 5 practice sawaal do.')) close(); }),
      UI.btn('⏱ 10 min timer', () => { close(); tenMin(); })
    );
    box.append(label('Jaldi kaam'), quick);

    const more = UI.el('div', '', 'rk-row');
    more.append(
      UI.btn('⏰ Reminder lagao', () => { close(); if (window.RoitxRemind) window.RoitxRemind.openPanel(); }),
      UI.btn('🌗 Light / Dark', () => toggleLight())
    );
    box.append(label('Aur'), more);
  }

  UI.addAction({
    id: 'ncert', group: 'Jaanch', icon: '📖', label: 'NCERT reference', hint: 'Kaunsi class aur chapter',
    run(ctx) { if (ctx.q) UI.ask('"' + ctx.q + '" NCERT ki kis class aur chapter me hai? Pakka na ho to saaf bolo.'); }
  });

  window.RoitxStudy = { open };
})();
