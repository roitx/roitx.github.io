/* Awaaz extra: speed + pitch, Hindi/English ki alag voice, Short sunao, Baat mode (jawab ke baad mic khud on) */
(function () {
  const ss = window.speechSynthesis, win = document.getElementById('chatWindow');
  if (!ss || !win) return;
  const KEY = 'roitx_voice_extra';
  let cfg = { rate: 1, pitch: 1, hi: '', en: '' };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };

  const speak = ss.speak.bind(ss);
  ss.speak = function (u) {
    if (u.text && !u.__raw) {
      const picked = (() => { try { return localStorage.getItem('roitx_voice_name'); } catch (e) { return ''; } })();   // 'voice' picker ki chuni awaaz sabse upar
      const want = !picked && cfg[String(u.lang).slice(0, 2)];
      let v = want && ss.getVoices().find((x) => x.name === want);
      if (!navigator.onLine && (!v || !v.localService)) v = ss.getVoices().find((x) => x.localService && x.lang.startsWith(String(u.lang).slice(0, 2))) || v;   // net nahi: phone ki awaaz
      if (v) { u.voice = v; u.lang = v.lang; }
      u.rate = Math.min(2, (u.rate || 1) * cfg.rate);
      u.pitch = Math.max(0.2, Math.min(2, (u.pitch || 1) * cfg.pitch));   // gender wale pitch ke upar
    }
    speak(u);
  };

  const el = (tag, text, css) => { const n = document.createElement(tag); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };
  const BTN = 'border:0;border-radius:18px;padding:9px 13px;background:#334155;color:#fff;font:600 13px system-ui;';
  const fab = el('button', '🎚️ Awaaz', BTN + 'position:fixed;left:12px;bottom:calc(92px + env(safe-area-inset-bottom,0px));z-index:900');
  const panel = el('div', '', 'position:fixed;left:12px;right:12px;bottom:calc(140px + env(safe-area-inset-bottom,0px));max-width:380px;z-index:9999;background:#0f172a;color:#e2e8f0;border:1px solid #475569;border-radius:16px;padding:14px;font:14px system-ui');
  panel.hidden = true;

  function select(label, items, value, onPick) {
    const wrap = el('label', label, 'display:block;margin-bottom:10px'), s = el('select', '', 'width:100%;margin-top:4px;padding:8px;border-radius:8px;background:#1e293b;color:#fff');
    items.forEach(([text, val]) => { const o = el('option', text); o.value = val; s.appendChild(o); });
    s.value = value; s.onchange = () => { onPick(s.value); save(); };
    wrap.appendChild(s); return wrap;
  }

  let talk = false, spoke = false, quiet = 0;
  function build() {
    panel.textContent = '';
    const voices = (p) => [['Auto', '']].concat(ss.getVoices().filter((v) => v.lang.startsWith(p)).map((v) => [v.name, v.name]));
    panel.append(
      select('Speed', [['Dheemi', 0.8], ['Normal', 1], ['Tez', 1.3]], cfg.rate, (v) => { cfg.rate = +v; }),
      select('Pitch', [['Bhaari', 0.8], ['Normal', 1], ['Patli', 1.2]], cfg.pitch, (v) => { cfg.pitch = +v; }),
      select('Hindi ki voice', voices('hi'), cfg.hi, (v) => { cfg.hi = v; }),
      select('English ki voice', voices('en'), cfg.en, (v) => { cfg.en = v; })
    );
    const t = el('button', 'Baat mode: ' + (talk ? 'ON' : 'OFF'), BTN);
    t.type = 'button';
    t.onclick = () => {
      talk = !talk; spoke = false; build();
      const mic = document.getElementById('micBtn');
      if (talk && mic) { panel.hidden = true; mic.click(); }
    };
    panel.appendChild(t);
  }
  fab.type = 'button';
  fab.dataset.fab = 'voice';
  fab.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) build(); };
  document.body.append(fab, panel);

  // Baat mode: AI bolna khatam kare aur 2 second chup rahe, to mic dobara on
  setInterval(() => {
    if (!talk || document.hidden) return;
    if (ss.speaking || (window.RoitxVoice && window.RoitxVoice.speaking())) { spoke = true; quiet = 0; return; }
    if (!spoke || ++quiet < 4) return;
    const mic = document.getElementById('micBtn');
    if (mic && mic.offsetParent && !mic.classList.contains('listening')) { spoke = false; quiet = 0; mic.click(); }
  }, 500);

  function decorate() {
    win.querySelectorAll('.msg.bot .msg-act').forEach((row) => {
      if (row.querySelector('.ax-short')) return;
      const body = row.closest('.msg').querySelector('.msg-content-body');
      if (!body) return;
      const b = el('button', '▶ Short', BTN + 'padding:3px 9px;font-size:12px');
      b.type = 'button'; b.className = 'ax-short';
      b.onclick = (e) => {
        e.stopPropagation();
        if (ss.speaking || (window.RoitxVoice && window.RoitxVoice.speaking())) { b.textContent = 'Pehle awaaz band karo'; setTimeout(() => { b.textContent = '▶ Short'; }, 2000); return; }
        const text = body.innerText.replace(/\s+/g, ' ').trim();
        const short = (text.match(/[^.!?।]+[.!?।]*(\s|$)/g) || [text]).slice(0, 2).join('').slice(0, 300);
        if (window.__askSpeakText) return window.__askSpeakText(short);   // wahi awaaz jo baaki jawab me chal rahi hai
        const u = new SpeechSynthesisUtterance(short);
        u.lang = /[\u0900-\u097F]/.test(short) ? 'hi-IN' : 'en-IN';
        ss.speak(u);
      };
      row.appendChild(b);
    });
  }
  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate();
})();
