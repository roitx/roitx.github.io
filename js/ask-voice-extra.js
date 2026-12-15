/* Awaaz settings: speed, pitch, Hindi / English ki voice, Baat mode (jawab ke baad mic khud on), Short sunao.
   Khulta hai: Tools -> "Speed, pitch, Baat mode" ya voice picker ke neeche button se. */
(function () {
  'use strict';
  const UI = window.RoitxUI, ss = window.speechSynthesis, win = document.getElementById('chatWindow');
  if (!UI || !win) return;
  const KEY = 'roitx_voice_extra';
  let cfg = { rate: 1, pitch: 1, hi: '', en: '' };
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  const naturalSpeaking = () => !!(window.RoitxVoice && window.RoitxVoice.speaking && window.RoitxVoice.speaking());

  // Browser wali awaaz par settings lagao (natural awaaz ki speed js/ask-voice.js khud padhti hai)
  if (ss) {
    const speak = ss.speak.bind(ss);
    ss.speak = function (u) {
      if (u.text && !u.__raw) {
        const picked = (() => { try { return localStorage.getItem('roitx_voice_name'); } catch (e) { return ''; } })();   // picker ki chuni awaaz sabse upar
        const want = !picked && cfg[String(u.lang).slice(0, 2)];
        let v = want && ss.getVoices().find((x) => x.name === want);
        if (!navigator.onLine && (!v || !v.localService)) v = ss.getVoices().find((x) => x.localService && x.lang.startsWith(String(u.lang).slice(0, 2))) || v;   // net nahi: phone ki awaaz
        if (v) { u.voice = v; u.lang = v.lang; }
        u.rate = Math.min(2, (u.rate || 1) * cfg.rate);
        u.pitch = Math.max(0.2, Math.min(2, (u.pitch || 1) * cfg.pitch));   // gender wale pitch ke upar
      }
      speak(u);
    };
  }

  // ---- Baat mode: AI bolna khatam kare aur 2 sec chup rahe, to mic dobara on ----
  let talk = false, spoke = false, quiet = 0;
  setInterval(() => {
    if (!talk || document.hidden) return;
    if ((ss && ss.speaking) || naturalSpeaking()) { spoke = true; quiet = 0; return; }
    if (!spoke || ++quiet < 4) return;
    const mic = document.getElementById('micBtn');
    if (mic && mic.offsetParent && !mic.classList.contains('listening')) { spoke = false; quiet = 0; mic.click(); }
  }, 500);

  function open() {
    const { box, close } = UI.sheet('Awaaz settings');
    const voices = (p) => [['Auto', '']].concat((ss ? ss.getVoices() : []).filter((v) => v.lang.startsWith(p)).map((v) => [v.name, v.name]));
    const label = (t) => UI.el('span', t, 'rk-label');
    box.append(
      label('Bolne ki speed'), UI.seg([['Dheemi', 0.8], ['Normal', 1], ['Tez', 1.3]], cfg.rate, (v) => { cfg.rate = +v; save(); }),
      label('Awaaz ka pitch'), UI.seg([['Bhaari', 0.8], ['Normal', 1], ['Patli', 1.2]], cfg.pitch, (v) => { cfg.pitch = +v; save(); }),
      label('Hindi ki voice (browser)'), UI.select(voices('hi'), cfg.hi, (v) => { cfg.hi = v; save(); }),
      label('English ki voice (browser)'), UI.select(voices('en'), cfg.en, (v) => { cfg.en = v; save(); }),
      UI.el('p', 'Natural awaaz chalu ho to uski speed hi badalti hai; pitch aur voice list browser wali awaaz ke liye hain.', 'rk-note')
    );
    const talkBtn = UI.btn('', () => {
      talk = !talk; spoke = false; paint();
      const mic = document.getElementById('micBtn');
      if (talk && mic) { close(); mic.click(); }
    }, 'block');
    const paint = () => { talkBtn.textContent = 'Baat mode: ' + (talk ? 'ON ✓' : 'OFF'); talkBtn.classList.toggle('primary', talk); };
    paint();
    box.append(label('Baat mode'), talkBtn, UI.el('p', 'Jawab bolna khatam hote hi mic khud on ho jata hai.', 'rk-note'));
    const row = UI.el('div', '', 'rk-row');
    row.style.marginTop = '14px';
    row.append(
      UI.btn('👩👨 Male / Female chuno', () => { close(); if (window.__askShowVoicePicker) window.__askShowVoicePicker(); }),
      UI.btn('🔊 Sab voices suno', () => {
        if (!ss) return;
        ss.cancel();
        ss.getVoices().filter((v) => /^(hi|en-IN)/.test(v.lang)).forEach((v) => {
          const u = new SpeechSynthesisUtterance(v.name); u.__raw = true; u.voice = v; u.lang = v.lang; ss.speak(u);
        });
      })
    );
    box.append(row);
  }

  UI.addAction({
    id: 'short', group: 'Suno', icon: '▶', label: 'Short sunao', hint: 'Pehli 2 line',
    run(ctx) {
      if ((ss && ss.speaking) || naturalSpeaking()) { UI.toast('Pehle chal rahi awaaz band karo'); return; }
      const text = ctx.body ? ctx.body.innerText.replace(/\s+/g, ' ').trim() : '';
      const short = (text.match(/[^.!?।]+[.!?।]*(\s|$)/g) || [text]).slice(0, 2).join('').slice(0, 300);
      if (!short) return;
      if (window.__askSpeakText) return window.__askSpeakText(short);    // wahi awaaz jo baaki jawab me chal rahi hai
      if (!ss) return;
      const u = new SpeechSynthesisUtterance(short);
      u.lang = /[ऀ-ॿ]/.test(short) ? 'hi-IN' : 'en-IN';
      ss.speak(u);
    }
  });

  window.RoitxVoicePanel = { open };
})();
