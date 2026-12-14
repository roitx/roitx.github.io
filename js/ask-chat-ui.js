/* js/ask-chat-ui.js — tools sheet (mobile) aur keyboard ke saath chat neeche rakhna.
   js/ask-chat.js ko chhue bina kaam karta hai. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var btn = $('toolsBtn'), bd = $('toolsBackdrop'), closeBtn = $('toolsClose');
  var right = document.querySelector('.right');
  var input = $('chatInput'), chat = $('chatWindow');
  var mqDesk = window.matchMedia('(min-width:881px)');

  function setOpen(on) {
    document.body.classList.toggle('tools-open', on);
    if (btn) btn.setAttribute('aria-expanded', on ? 'true' : 'false');
    if (right) right.setAttribute('aria-hidden', on || mqDesk.matches ? 'false' : 'true');
  }
  if (btn) btn.addEventListener('click', function () { setOpen(!document.body.classList.contains('tools-open')); });
  if (bd) bd.addEventListener('click', function () { setOpen(false); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setOpen(false); });
  // koi bhi command dabate hi sheet band (command apna kaam pehle kar leta hai)
  if (right) right.addEventListener('click', function (e) { if (e.target.closest('.toolBtn')) setTimeout(function () { setOpen(false); }, 0); });
  function onMq() { setOpen(false); }
  if (mqDesk.addEventListener) mqDesk.addEventListener('change', onMq); else if (mqDesk.addListener) mqDesk.addListener(onMq);
  setOpen(false);

  // keyboard khulne par chat ka aakhri message dikhta rahe
  function toBottom() { if (chat) chat.scrollTop = chat.scrollHeight; }
  if (input) input.addEventListener('focus', function () { setTimeout(toBottom, 300); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {
    if (document.activeElement === input) toBottom();
  });

})();

/* ---------- Home button + dustbin ----------
   Home icon kheench kar screen ke beech laao -> dustbin aata hai. Usme chhodo to icon gayab.
   "Hata diya" localStorage me yaad rehta hai; browser ka site data / cache clear hone par button wapas aa jata hai. */
(function () {
  'use strict';
  var REMOVED_KEY = 'roitx_home_btn_removed_v1';
  try { if (localStorage.getItem(REMOVED_KEY) === '1') return; } catch (e) {}

  var HOME_HTML =
    '<div id="dragHomeBtn" class="home-btn" role="link" aria-label="Go to Homepage">' +
      '<svg class="home-ico" viewBox="0 0 32 32" aria-hidden="true">' +
        '<defs><linearGradient id="homeDoorGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7c6bff"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>' +
        '<rect x="21" y="6" width="3.4" height="6.5" rx="1" fill="#e0e7ff"/>' +
        '<path d="M6.5 14.8 16 7l9.5 7.8V25a2.5 2.5 0 0 1-2.5 2.5H9A2.5 2.5 0 0 1 6.5 25z" fill="#fff" fill-opacity=".96"/>' +
        '<path d="M3.6 15.6 15 6.1a1.5 1.5 0 0 1 2 0l11.4 9.5" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<rect x="12.6" y="18" width="6.8" height="9.5" rx="2" fill="url(#homeDoorGrad)"/>' +
        '<circle cx="17.6" cy="23" r=".8" fill="#fff"/>' +
      '</svg></div>' +
    '<div id="homeBin" class="home-bin" aria-hidden="true">' +
      '<svg class="bin-svg" viewBox="0 0 64 72">' +
        '<path class="bin-body" d="M14 24l3.4 38a4 4 0 0 0 4 3.6h21.2a4 4 0 0 0 4-3.6L50 24z"/>' +
        '<line class="bin-rib" x1="25" y1="31" x2="26" y2="58"/><line class="bin-rib" x1="32" y1="31" x2="32" y2="58"/><line class="bin-rib" x1="39" y1="31" x2="38" y2="58"/>' +
        '<g class="bin-lid"><rect x="25" y="8" width="14" height="7" rx="3"/><rect x="9" y="14" width="46" height="7" rx="3.5"/></g>' +
      '</svg><span class="bin-label" id="homeBinLabel">Yahan chhodo</span></div>';

  var holder = document.createElement('div');
  holder.innerHTML = HOME_HTML;
  var homeBtn = holder.querySelector('#dragHomeBtn');
  var bin = holder.querySelector('#homeBin');
  document.body.appendChild(homeBtn);
  document.body.appendChild(bin);

  var binSvg = bin.querySelector('.bin-svg');
  var binLabel = bin.querySelector('#homeBinLabel');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isDragging = false, hasDragged = false, dropping = false;
  var startX, startY, initialLeft, initialTop, pointerId = null;
  var binShown = false, isHot = false;

  function vib(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function setHot(v) {
    if (isHot === v) return;
    isHot = v; bin.classList.toggle('hot', v);
    if (v) vib(15);
  }
  function showBin() { if (binShown) return; binShown = true; bin.classList.add('show'); }
  function hideBin() { binShown = false; setHot(false); bin.classList.remove('show'); }
  function binCenter() {
    var r = binSvg.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, top: r.top };
  }

  function onDown(e) {
    if (dropping || (e.pointerType === 'mouse' && e.button !== 0)) return;
    isDragging = true; hasDragged = false; pointerId = e.pointerId;
    try { homeBtn.setPointerCapture(pointerId); } catch (err) {}
    startX = e.clientX; startY = e.clientY;
    var rect = homeBtn.getBoundingClientRect();
    initialLeft = rect.left; initialTop = rect.top;
    homeBtn.style.bottom = 'auto'; homeBtn.style.right = 'auto';
    homeBtn.style.left = initialLeft + 'px'; homeBtn.style.top = initialTop + 'px';
  }

  function onMove(e) {
    if (!isDragging || e.pointerId !== pointerId) return;
    var dx = e.clientX - startX, dy = e.clientY - startY;
    if (!hasDragged && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
    if (!hasDragged) { hasDragged = true; homeBtn.classList.add('dragging'); }

    var nl = Math.max(0, Math.min(initialLeft + dx, window.innerWidth - homeBtn.offsetWidth));
    var nt = Math.max(0, Math.min(initialTop + dy, window.innerHeight - homeBtn.offsetHeight));
    homeBtn.style.left = nl + 'px'; homeBtn.style.top = nt + 'px';

    var cx = nl + homeBtn.offsetWidth / 2, cy = nt + homeBtn.offsetHeight / 2;
    if (Math.abs(cx - window.innerWidth / 2) < window.innerWidth * 0.22) showBin();   // icon beech me aaya
    if (binShown) { var b = binCenter(); setHot(Math.hypot(cx - b.x, cy - b.y) < 62); }
  }

  function onUp(e) {
    if (!isDragging || (e && e.pointerId !== pointerId)) return;
    isDragging = false;
    try { homeBtn.releasePointerCapture(pointerId); } catch (err) {}
    homeBtn.classList.remove('dragging');
    if (hasDragged && isHot) dropIntoBin(); else hideBin();
  }

  function dropIntoBin() {
    dropping = true;
    try { localStorage.setItem(REMOVED_KEY, '1'); } catch (e) {}
    var k = reduce ? 0.35 : 1;
    var from = homeBtn.getBoundingClientRect(), b = binCenter();
    var dx = b.x - (from.left + from.width / 2);
    var dy = (b.top + 22) - (from.top + from.height / 2);       // dustbin ke munh tak

    homeBtn.classList.add('dropping');
    bin.classList.remove('hot'); bin.classList.add('open');
    binLabel.textContent = 'Chhod do…';

    // upar uchhalta hai -> ghoomte hue chhota hokar dustbin me girta hai
    var anim = homeBtn.animate([
      { transform: 'translate(0,0) scale(1.1) rotate(0deg)', opacity: 1, offset: 0, easing: 'cubic-bezier(.3,0,.2,1)' },
      { transform: 'translate(' + dx * 0.55 + 'px,' + (dy * 0.55 - 46) + 'px) scale(.85) rotate(150deg)', opacity: 1, offset: 0.5, easing: 'cubic-bezier(.55,0,.8,.5)' },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(.18) rotate(330deg)', opacity: 0.9, offset: 0.9, easing: 'ease-in' },
      { transform: 'translate(' + dx + 'px,' + (dy + 16) + 'px) scale(.05) rotate(380deg)', opacity: 0, offset: 1 }
    ], { duration: 750 * k, fill: 'forwards' });

    anim.finished.catch(function () {}).then(function () {
      bin.classList.remove('open'); bin.classList.add('done', 'bump');     // dhakkan band + bounce + hara glow
      binLabel.textContent = 'Hata diya ✓';
      vib([12, 40, 12]);
      return wait(800 * k);
    }).then(function () {
      bin.classList.remove('show');                                      // dustbin neeche slide hokar gayab
      return wait(450 * k);
    }).then(function () { homeBtn.remove(); bin.remove(); });
  }

  homeBtn.addEventListener('pointerdown', onDown);
  homeBtn.addEventListener('pointermove', onMove);
  homeBtn.addEventListener('pointerup', onUp);
  homeBtn.addEventListener('pointercancel', onUp);
  homeBtn.addEventListener('click', function () {
    if (!hasDragged && !dropping) window.location.href = 'index.html';
  });
})();
