/* AI Face — ask-chat.html
   js/ask-chat.js ko chhue bina sync hota hai. Chehra 3 jagah dikhta hai:
   1) header (bada), 2) greeting card ka avatar (user ke initial ki jagah),
   3) har "sochne" wale bubble me (message aate hi bubble ke saath chala jata hai).
   Ye in cheezon ko dekhta hai:
   - bolna  : .msg-speaker-btn.speaking (+ speechSynthesis.speaking, + word boundary)
   - sochna : .typing-indicator bubble
   - sunna  : #micBtn.listening
   - likhna : #chatInput me text -> aankhein neeche                                   */
(function () {
  'use strict';
  var head = document.getElementById('aiFace');
  var status = document.getElementById('aiStatus');
  var statusText = document.getElementById('aiStatusText');
  var chat = document.getElementById('chatWindow');
  var mic = document.getElementById('micBtn');
  var input = document.getElementById('chatInput');
  if (!head || !chat) return;

  function svgMarkup() { return window.aiFaceMarkup ? window.aiFaceMarkup() : head.innerHTML; }   // chehra js/ai-face-anim.js banata hai
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var LABEL = {
    idle: 'Online · kuch bhi poochho',
    thinking: 'Soch raha hu…',
    listening: 'Sun raha hu…',
    speaking: 'Bol raha hu…'
  };
  var state = '';
  var boundaryAt = 0;

  function followers() { return document.querySelectorAll('.ai-face:not(.fixed)'); }
  function allFaces() { return document.querySelectorAll('.ai-face'); }
  function eachFollower(fn) { var l = followers(); for (var i = 0; i < l.length; i++) fn(l[i]); }

  /* ---------- extra chehre banana ---------- */
  function makeFace(cls, st) {
    var d = document.createElement('div');
    d.className = 'ai-face ' + cls;
    d.setAttribute('aria-hidden', 'true');
    d.setAttribute('data-state', st || state || 'idle');
    d.innerHTML = svgMarkup();
    return d;
  }
  window.aiFaceMake = makeFace;              // js/ask-chat.js sochne wale bubble ke liye
  var greetAt = 0;                           // greeting ke chehre ka khushi wala mood kuch der hi chalta hai
  function decorate() {
    // greeting card: user ke initial ("N") ki jagah AI ka chehra
    var av = chat.querySelectorAll('.hello-avatar:not(.has-face)');
    for (var i = 0; i < av.length; i++) {
      av[i].classList.add('has-face');
      av[i].textContent = '';
      var gf = makeFace('sm', state);
      if (!greetAt) greetAt = Date.now();
      var left = 4200 - (Date.now() - greetAt);
      if (left > 0) {                        // khush hokar greet: uchhalna + muskurana
        gf.setAttribute('data-mood', 'happy');
        (function (g) { setTimeout(function () { g.removeAttribute('data-mood'); }, left); })(gf);
      }
      av[i].appendChild(gf);
    }
    // har sochte waqt wala bubble: chehra dikhao (bubble hatte hi chehra bhi chala jata hai)
    var ty = chat.querySelectorAll('.typing-indicator:not(.has-face)');
    for (var j = 0; j < ty.length; j++) {
      ty[j].classList.add('has-face');
      var f = makeFace('sm fixed', 'thinking');
      f.style.setProperty('--px', '2.4');
      f.style.setProperty('--py', '-2.4');
      // naya think-bubble flex hai: chehra bubble ke bayein, stage row uske baad (stage badalne par chehra bana rehta hai)
      var row = ty[j].classList.contains('think') ? ty[j] : (ty[j].firstElementChild || ty[j]);
      row.insertBefore(f, row.firstChild);
    }
  }

  /* ---------- state ---------- */
  function compute() {
    if (mic && mic.classList.contains('listening')) return 'listening';
    var ss = window.speechSynthesis;
    if (chat.querySelector('.msg-speaker-btn.speaking') || (ss && ss.speaking && !ss.paused)) return 'speaking';
    if (chat.querySelector('.typing-indicator')) return 'thinking';
    return 'idle';
  }
  /* nod / thumbs: chhoti si pratikriya (kuch der baad pichhla state laut aata hai) */
  var reactT = 0;
  window.aiFaceReact = function (kind, ms) {
    if (kind !== 'nod' && kind !== 'thumbs') return;
    if (state === 'listening' || state === 'thinking' || state === 'speaking') return;
    clearTimeout(reactT);
    eachFollower(function (f) { f.setAttribute('data-state', kind); });
    reactT = setTimeout(function () { eachFollower(function (f) { f.setAttribute('data-state', state); }); }, ms || 1800);
  };
  function setState(s) {
    if (s === state) return;
    var prev = state;
    state = s;
    eachFollower(function (f) { f.setAttribute('data-state', s); });
    if (status) status.setAttribute('data-state', s);
    if (statusText) statusText.textContent = LABEL[s];
    if (s === 'speaking') startTalk(); else stopTalk();
    look();
    if (prev === 'speaking' && s === 'idle') setTimeout(function () { window.aiFaceReact('thumbs', 1800); }, 250);   // jawab poora: thumbs-up
  }
  function refresh() { decorate(); setState(compute()); }

  new MutationObserver(refresh).observe(chat, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['class']
  });
  if (mic) new MutationObserver(refresh).observe(mic, { attributes: true, attributeFilter: ['class'] });
  setInterval(refresh, 400); // safety net (jaise bina button wali speech)

  /* ---------- mouth ---------- */
  var talkTimer = null;
  function setOpen(v) { eachFollower(function (f) { f.style.setProperty('--open', v); }); }
  function startTalk() {
    stopTalk();
    if (reduce) { setOpen('.6'); return; }
    talkTimer = setInterval(function () {
      var justWord = Date.now() - boundaryAt < 140;
      setOpen((justWord ? 0.95 : 0.2 + Math.random() * 0.7).toFixed(2));
    }, 110);
  }
  function stopTalk() {
    if (talkTimer) clearInterval(talkTimer);
    talkTimer = null;
    setOpen('.25');
  }
  // har bole gaye word par mooh ek baar poora khulta hai (jin voices me boundary event aata hai)
  var ss = window.speechSynthesis;
  if (ss && typeof ss.speak === 'function') {
    var origSpeak = ss.speak.bind(ss);
    ss.speak = function (u) {
      try {
        u.addEventListener('boundary', function (e) {
          if (!e.name || e.name === 'word') boundaryAt = Date.now();
        });
      } catch (err) {}
      return origSpeak(u);
    };
  }

  /* ---------- eyes: pointer / thinking / input ---------- */
  var rafId = 0, mx = null, my = null;
  function apply(x, y) {
    eachFollower(function (f) {
      f.style.setProperty('--px', x.toFixed(2));
      f.style.setProperty('--py', y.toFixed(2));
    });
  }
  function look() {
    if (state === 'thinking') return apply(2.4, -2.4);   // upar-side dekhna = soch raha hai
    if (state === 'listening') return apply(0, 0);
    if (input && document.activeElement === input && input.value) return apply(0, 2.4); // user likh raha hai
    if (mx === null) return apply(0, 0);
    var vis = null, fl = followers();
    for (var q = 0; q < fl.length; q++) { var bb = fl[q].getBoundingClientRect(); if (bb.width) { vis = bb; break; } }
    if (!vis) return apply(0, 0);
    var r = vis;
    var dx = mx - (r.left + r.width / 2), dy = my - (r.top + r.height / 2);
    var d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160) * 2.6;
    apply(dx / d * k, dy / d * k);
  }
  function onMove(e) {
    var p = e.touches ? e.touches[0] : e;
    mx = p.clientX; my = p.clientY;
    if (rafId) return;
    rafId = requestAnimationFrame(function () { rafId = 0; look(); });
  }
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('touchstart', onMove, { passive: true });
  if (input) {
    ['input', 'focus', 'blur'].forEach(function (ev) { input.addEventListener(ev, look); });
  }

  /* ---------- blink (sab chehre ek saath) ---------- */
  function blinkOnce(done) {
    var l = allFaces(), i;
    for (i = 0; i < l.length; i++) l[i].classList.add('blink');
    setTimeout(function () {
      var m = allFaces();
      for (var k = 0; k < m.length; k++) m[k].classList.remove('blink');
      if (done) done();
    }, 130);
  }
  (function loop() {
    setTimeout(function () {
      blinkOnce(function () {
        if (Math.random() < 0.22) setTimeout(blinkOnce, 170); // kabhi double blink
      });
      loop();
    }, 2200 + Math.random() * 3200);
  })();

  refresh();
})();
