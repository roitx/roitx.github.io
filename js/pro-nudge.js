// Chat me AI limit poori hone par (jawab me "Bahut zyada requests ho gayi") free user ko Roitx Pro ka sujhav deta hai.
// Sirf tab dikhta hai jab: plans live ho, user login ho, aur uska plan free ho. Pro users ko kabhi nahi.
(function () {
  var TRIGGER = 'Bahut zyada requests ho gayi';
  var state = { ready: false, show: false };

  function makeLink() {
    var a = document.createElement('a');
    a.href = 'plans.html';
    a.className = 'pro-nudge-link';
    a.innerHTML = '<svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor" aria-hidden="true" style="vertical-align:-0.14em"><path d="M3.2 8.2l4.3 3.9L12 4.8l4.5 7.3 4.3-3.9-1.6 9.4c-.1.5-.5.8-1 .8H5.8c-.5 0-.9-.3-1-.8L3.2 8.2z"/><rect x="5.2" y="19.8" width="13.6" height="1.9" rx=".95"/></svg> Zyada AI chahiye? Roitx Pro me limit kai guna zyada';
    a.style.cssText = 'display:flex;align-items:center;justify-content:center;gap:7px;margin-top:10px;padding:9px 12px;border-radius:12px;text-decoration:none;font-weight:700;font-size:13px;' +
      'color:#2b1d00;background:linear-gradient(135deg,#ffe08a,#f5c451 50%,#ff9f43);text-align:center';
    return a;
  }

  function scan(node) {
    if (!state.show || !node || node.nodeType !== 1) return;
    var msgs = node.matches && node.matches('.msg') ? [node] : Array.prototype.slice.call(node.querySelectorAll ? node.querySelectorAll('.msg') : []);
    msgs.forEach(function (m) {
      if (m.getAttribute('data-pro-nudge')) return;
      if ((m.textContent || '').indexOf(TRIGGER) === -1) return;
      m.setAttribute('data-pro-nudge', '1');
      var body = m.querySelector('.msg-content-body') || m;
      body.appendChild(makeLink());
    });
  }

  async function init() {
    var win = document.getElementById('chatWindow');
    var db = window.supabaseClient;
    if (!win || !db || !window.RoitxPlans) return;

    var s = await db.auth.getSession();
    if (!(s && s.data && s.data.session)) return;           // guest ko login ka sujhav server ke message me hai
    if (!(await window.RoitxPlans.live())) return;           // plans abhi live nahi
    var p = await db.rpc('my_plan');
    if (p && p.data && p.data.plan && p.data.plan !== 'free') return;   // Pro user ko nahi

    state.show = true;
    new MutationObserver(function (list) {
      list.forEach(function (rec) { rec.addedNodes.forEach(scan); });
    }).observe(win, { childList: true, subtree: true });
    scan(win);
  }

  window.addEventListener('load', function () { init().catch(function (e) { console.warn('pro-nudge:', e); }); });
})();
