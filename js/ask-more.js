/* Aur tools: voice sab suno, chat search, chapter test, aaj ke 5 sawaal, focus + quiz, NCERT reference, galat jawab report */
(function () {
  const win = document.getElementById('chatWindow'), ss = window.speechSynthesis;
  if (!win) return;
  const el = (tag, text, css) => { const n = document.createElement(tag); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };
  const BTN = 'border:0;border-radius:18px;padding:9px 13px;background:#334155;color:#fff;font:600 13px system-ui;margin:4px;';
  const btn = (text, fn, css) => { const b = el('button', text, BTN + (css || '')); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };
  const panel = el('div', '', 'position:fixed;left:12px;right:12px;bottom:calc(140px + env(safe-area-inset-bottom,0px));max-width:380px;margin:auto;z-index:9999;background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:16px;padding:10px');
  panel.hidden = true;

  function ask(text) {
    const input = document.getElementById('chatInput'), send = document.getElementById('sendBtn');
    if (!input || !send || input.value.trim()) return false;
    panel.hidden = true;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    send.click();
    return true;
  }
  const chapter = () => { const i = el('input', '', 'width:100%;box-sizing:border-box;padding:10px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#fff'); i.placeholder = 'Class, subject, chapter likho'; return i; };
  const topic = chapter(), find = chapter();
  find.placeholder = 'Is chat me khojo';
  let at = -1;
  find.oninput = () => { at = -1; };
  find.onkeydown = (e) => {
    const q = find.value.trim().toLowerCase();
    if (e.key !== 'Enter' || !q) return;
    const hits = [...win.querySelectorAll('.msg')].filter((m) => m.innerText.toLowerCase().includes(q));
    if (!hits.length) { find.value = ''; find.placeholder = 'Kuch nahi mila'; return; }
    at = (at + 1) % hits.length;
    hits[at].scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Focus timer: end time phone me, refresh ke baad bhi chalta hai (page khula hona chahiye)
  const FK = 'roitx_focus_quiz';
  setInterval(() => {
    let f; try { f = JSON.parse(localStorage.getItem(FK)); } catch (e) {}
    if (f && Date.now() >= f.end && ask('Maine abhi ' + f.topic + ' padha. Mera 5 sawaal ka quiz lo, ek baar me ek sawaal.')) localStorage.removeItem(FK);
  }, 5000);

  const need = (fn) => () => { const t = topic.value.trim(); if (!t) { topic.focus(); return; } fn(t); };
  panel.append(find, topic,
    btn('10 sawaal test', need((t) => ask(t + ' ke exam pattern ke 10 sawaal ka test lo. Jawab tabhi batao jab main apne jawab bhej doon.'))),
    btn('25 min focus + quiz', need((t) => { localStorage.setItem(FK, JSON.stringify({ end: Date.now() + 15e5, topic: t })); panel.hidden = true; })),
    btn('Aaj ke 5 sawaal', () => ask('Is chat me jin topics par maine galti ki ya doubt poochha, un par 5 practice sawaal do.')),
    btn('Sab voice suno', () => {
      if (!ss) return;
      ss.cancel();
      ss.getVoices().filter((v) => /^(hi|en-IN)/.test(v.lang)).forEach((v) => {
        const u = new SpeechSynthesisUtterance(v.name); u.voice = v; u.lang = v.lang; ss.speak(u);
      });
    }),
    btn('Band karo', () => { panel.hidden = true; }));
  document.body.append(panel, btn('✨ Tools', () => { panel.hidden = !panel.hidden; },
    'position:fixed;left:50%;transform:translateX(-50%);bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:900;margin:0'));

  // Streak + badge, light theme, roz ka reminder, 10 min test timer
  const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
  const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const day = (d) => new Date(Date.now() - d * 864e5).toDateString();
  const info = el('div', '', 'padding:6px 4px;font:600 13px system-ui');
  function showStreak() {
    const s = get('roitx_streak') || { n: 0 };
    const n = s.last === day(0) || s.last === day(1) ? s.n : 0;
    info.textContent = '🔥 ' + n + ' din ki streak' + (n >= 30 ? ' · 🏆 Gold' : n >= 7 ? ' · 🥈 Silver' : n >= 3 ? ' · 🥉 Bronze' : '');
  }
  new MutationObserver((list) => {
    if (!list.some((m) => [...m.addedNodes].some((x) => x.classList && x.classList.contains('user')))) return;
    const s = get('roitx_streak') || { n: 0 };
    if (s.last !== day(0)) put('roitx_streak', { n: s.last === day(1) ? s.n + 1 : 1, last: day(0) });
    showStreak();
  }).observe(win, { childList: true });

  const light = el('style', '#chatWindow{filter:invert(.92) hue-rotate(180deg)}#chatWindow img,#chatWindow svg{filter:invert(1) hue-rotate(180deg)}');
  if (get('roitx_light')) document.head.appendChild(light);

  panel.prepend(info);
  showStreak();
  panel.append(
    btn('Light / Dark', () => { if (light.isConnected) { light.remove(); put('roitx_light', false); } else { document.head.appendChild(light); put('roitx_light', true); } }),
    btn('Roz 7 baje yaad dilao', () => {
      const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PM Roitx//Study//EN', 'BEGIN:VEVENT', 'UID:roitx-daily@roitx.dpdns.org', 'DTSTAMP:' + d + 'T000000Z', 'DTSTART:' + d + 'T190000', 'DURATION:PT30M', 'RRULE:FREQ=DAILY', 'SUMMARY:PM Roitx par padhai', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Padhai ka time', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const a = el('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = 'padhai-reminder.ics'; a.click();
    }),
    btn('10 min timer', (b) => {
      if (b.dataset.on) return;
      b.dataset.on = '1';
      const end = Date.now() + 6e5, clock = el('div', '', 'position:fixed;top:calc(64px + env(safe-area-inset-top,0px));right:12px;z-index:9999;background:#6d28d9;color:#fff;border-radius:14px;padding:6px 12px;font:700 14px system-ui');
      document.body.appendChild(clock);
      panel.hidden = true;
      const t = setInterval(() => {
        const s = Math.max(0, Math.ceil((end - Date.now()) / 1000));
        clock.textContent = s ? Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') : 'Time khatam! Jawab bhejo';
        if (!s) { clearInterval(t); delete b.dataset.on; setTimeout(() => clock.remove(), 8000); }
      }, 500);
    }));

  function decorate() {
    win.querySelectorAll('.msg.bot .msg-act').forEach((row) => {
      if (row.querySelector('.am-ref')) return;
      const msg = row.closest('.msg'), body = msg.querySelector('.msg-content-body');
      if (!body) return;
      let p = msg.previousElementSibling;
      while (p && !p.classList.contains('user')) p = p.previousElementSibling;
      if (!p) return;
      const q = p.innerText.trim().slice(0, 300), small = 'padding:3px 9px;font-size:12px;margin:0';
      const ref = btn('NCERT ref', () => ask('"' + q + '" NCERT ki kis class aur chapter me hai? Pakka na ho to saaf bolo.'), small);
      ref.className = 'am-ref';
      row.append(ref, btn('Galat hai?', () => {
        const why = 'Galat jawab report\nSawaal: ' + q + '\nJawab: ' + body.innerText.trim().slice(0, 600) + '\nKya galat hai: ';
        if (navigator.share) navigator.share({ text: why }).catch(() => {});
        else window.open('https://wa.me/?text=' + encodeURIComponent(why), '_blank', 'noopener');
      }, small));
    });
  }
  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate();
})();
