/* Roitx — study reminders (ask-chat.html)

   Kya karta hai: test ki date aur roz ke target ke liye yaad dilata hai.
   Reminders is device ke localStorage me rehte hain, page khulte hi aur phir har 1 minute (jab tak page / app khula hai)
   check hote hain, aur notification service worker se dikhti hai (registration.showNotification), na ho to new Notification().

   Band app par bhi: permission milne par yeh device ka Web Push subscription banata hai aur reminders ko Supabase me
   (RPC sync_study_reminders) bhej deta hai. Cron + Edge Function `send-reminders` unhe time par push karte hain.
   Setup: supabase/migrations/20261215_study_reminders_push.sql + supabase/functions/send-reminders (DEPLOY.md dekho).
   Server setup na ho / fail ho to yeh file pehle jaisa local reminder (app khula ho tab) chalati rehti hai.
   Local aur push ka tag same hota hai, isliye ek hi notification dikhti hai.

   API:
     RoitxRemind.addTest(title, 'YYYY-MM-DD')   -> ek din pehle 6 baje shaam + test wale din 7 baje subah
     RoitxRemind.addDaily(title, 'HH:MM')       -> roz us time par
     RoitxRemind.addOnce(title, dateObjOrISO)   -> ek baar
     RoitxRemind.list() / remove(id) / requestPermission() / openPanel() / closePanel()
   Panel kholne ke liye koi bhi button se: RoitxRemind.openPanel()  (ya document par event 'roitx:open-reminders') */
(function () {
  'use strict';
  if (window.RoitxRemind) return;

  var KEY = 'roitx_reminders_v1';
  var MAX = 30, GRACE = 12 * 3600 * 1000;
  var URL_OPEN = 'ask-chat.html';

  function read() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function write(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-MAX))); return true; } catch (e) { return false; } }
  function uid() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function clip(s, n) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function parseDate(s) {          // 'YYYY-MM-DD' ko local date banao
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ''));
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3], 0, 0, 0, 0);
    return isNaN(d) ? null : d;
  }
  function parseTime(s) {
    var m = /^(\d{1,2}):(\d{2})$/.exec(String(s || ''));
    if (!m || +m[1] > 23 || +m[2] > 59) return null;
    return { h: +m[1], m: +m[2] };
  }

  // ---- add ----
  function push(r) {
    var a = read(); r.id = uid(); r.created = Date.now(); r.fired = {};
    a.push(r);
    if (!write(a)) return null;
    check();
    syncServer();
    return r.id;
  }
  function addTest(title, date) {
    title = clip(title, 80); var d = parseDate(date);
    if (!title || !d) return null;
    return push({ kind: 'test', title: title, date: date });
  }
  function addDaily(title, hhmm) {
    title = clip(title, 80); var t = parseTime(hhmm);
    if (!title || !t) return null;
    return push({ kind: 'daily', title: title, time: pad(t.h) + ':' + pad(t.m) });
  }
  function addOnce(title, when) {
    title = clip(title, 80); var d = new Date(when);
    if (!title || isNaN(d)) return null;
    return push({ kind: 'once', title: title, at: d.toISOString() });
  }
  function remove(id) { write(read().filter(function (r) { return r.id !== id; })); syncServer(); }

  // ---- kab bajna hai: [{key, at(ms), body}] ----
  function occurrences(r, now) {
    var out = [], d, t;
    if (r.kind === 'once') {
      out.push({ key: 'once', at: new Date(r.at).getTime(), body: r.title });
    } else if (r.kind === 'daily') {
      t = parseTime(r.time); if (!t) return out;
      d = new Date(now); d.setHours(t.h, t.m, 0, 0);
      out.push({ key: dayKey(d), at: d.getTime(), body: 'Aaj ka study target: ' + r.title });
    } else if (r.kind === 'test') {
      d = parseDate(r.date); if (!d) return out;
      var eve = new Date(d); eve.setDate(eve.getDate() - 1); eve.setHours(18, 0, 0, 0);
      var morn = new Date(d); morn.setHours(7, 0, 0, 0);
      out.push({ key: 'eve', at: eve.getTime(), body: 'Kal test hai: ' + r.title + ' — aaj revise kar lo 📚' });
      out.push({ key: 'day', at: morn.getTime(), body: 'Aaj test hai: ' + r.title + ' — all the best! 💪' });
    }
    return out;
  }

  // ---- notification dikhana ----
  function show(title, body, tag) {
    if (!('Notification' in window) || Notification.permission !== 'granted') return Promise.resolve(false);
    var opts = { body: body, tag: tag, icon: 'assets/icons/pwa-192.png', badge: 'assets/img/notif.png', data: { url: URL_OPEN }, vibrate: [120, 60, 120] };
    var viaSw = (navigator.serviceWorker && navigator.serviceWorker.getRegistration)
      ? navigator.serviceWorker.getRegistration().then(function (reg) {
          if (reg && reg.showNotification) return reg.showNotification(title, opts).then(function () { return true; });
          return false;
        }).catch(function () { return false; })
      : Promise.resolve(false);
    return viaSw.then(function (ok) {
      if (ok) return true;
      try { new Notification(title, opts); return true; } catch (e) { return false; }
    });
  }

  var checking = false;
  function check() {
    if (checking) return; checking = true;
    try {
      var now = Date.now(), all = read(), changed = false, keep = [];
      all.forEach(function (r) {
        occurrences(r, now).forEach(function (o) {
          if (r.fired && r.fired[o.key]) return;
          if (o.at > now || now - o.at > GRACE) return;          // abhi nahi / bahut purani
          r.fired = r.fired || {}; r.fired[o.key] = now; changed = true;
          show('📚 PM Roitx', o.body, r.id + ':' + o.key);
        });
        // khatam ho chuki reminders hata do
        var done = (r.kind === 'once' && r.fired && r.fired.once) ||
                   (r.kind === 'test' && r.fired && r.fired.day) ||
                   (r.kind === 'test' && parseDate(r.date) && Date.now() - parseDate(r.date).getTime() > 2 * 86400000);
        if (done) changed = true; else keep.push(r);
        // daily ke purane fired keys saaf (sirf aakhri 3)
        if (r.kind === 'daily' && r.fired) { var ks = Object.keys(r.fired).sort(); while (ks.length > 3) delete r.fired[ks.shift()]; }
      });
      if (changed) write(keep);
    } finally { checking = false; }
  }

  // ---- Web Push: reminders server par bhejo (band app par bhi bajein) ----
  var VAPID_PUBLIC_KEY = 'BMYEkoJeS0XfUioxCbOxw74ZpQmow8-OaGLrYiB3Bolh2Fl4U5AXNFA-5QJ16skwIMxlc2ZzsAi9XenHbfyivEs';   // js/script.js wali hi key
  var PUSH_STATE = 'roitx_remind_push';   // 'ok' | 'off' | 'error'
  function pushState() { try { return localStorage.getItem(PUSH_STATE) || ''; } catch (e) { return ''; } }
  function setPushState(v) { try { localStorage.setItem(PUSH_STATE, v); } catch (e) {} }
  function b64ToBytes(b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out;
  }
  function pushSupported() {
    return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
  }
  function getSubscription() {
    if (!pushSupported() || Notification.permission !== 'granted') return Promise.resolve(null);
    return navigator.serviceWorker.ready.then(function (reg) {
      return reg.pushManager.getSubscription().then(function (sub) {
        return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) });
      });
    });
  }
  // Server ko woh reminders do jo abhi aane baaki hain
  function upcoming(now) {
    var out = [];
    read().forEach(function (r) {
      if (r.kind === 'daily') {
        var t = parseTime(r.time); if (!t) return;
        var d = new Date(now); d.setHours(t.h, t.m, 0, 0);
        if (d.getTime() <= now || (r.fired && r.fired[dayKey(d)])) d.setDate(d.getDate() + 1);
        out.push({ title: '📚 PM Roitx', body: 'Aaj ka study target: ' + r.title, tag: r.id + ':daily', due_at: d.toISOString(), repeat_daily: true, url: URL_OPEN });
        return;
      }
      occurrences(r, now).forEach(function (o) {
        if (o.at <= now || (r.fired && r.fired[o.key])) return;
        out.push({ title: '📚 PM Roitx', body: o.body, tag: r.id + ':' + o.key, due_at: new Date(o.at).toISOString(), repeat_daily: false, url: URL_OPEN });
      });
    });
    return out;
  }
  var syncTimer = null;
  function syncServer() {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(function () {
      if (!pushSupported() || Notification.permission !== 'granted' || !window.supabaseClient) { setPushState('off'); return; }
      getSubscription().then(function (sub) {
        if (!sub) { setPushState('off'); return; }
        var items = upcoming(Date.now()), tz = -new Date().getTimezoneOffset();
        var call = items.length
          ? window.supabaseClient.rpc('sync_study_reminders', { p_sub: JSON.parse(JSON.stringify(sub)), p_items: items, p_tz_min: tz })
          : window.supabaseClient.rpc('clear_study_reminders', { p_endpoint: sub.endpoint });
        return call.then(function (res) { setPushState(res && res.error ? 'error' : 'ok'); });
      }).catch(function () { setPushState('error'); }).then(function () {
        var el = document.querySelector('.rr-veil [data-push]'); if (el) paintPush(el);
      });
    }, 600);
  }
  function paintPush(el) {
    var st = pushState();
    if (st === 'ok') { el.className = 'rr-perm ok'; el.textContent = '✅ Band app par bhi reminder aayega.'; }
    else if (st === 'error') { el.className = 'rr-perm'; el.textContent = 'Band app wala reminder abhi on nahi hua (server setup baaki). Tab / app khula ho tab reminder aayega.'; }
    else { el.className = 'rr-perm'; el.textContent = 'Notification allow karoge to band app par bhi reminder aayega.'; }
  }

  function requestPermission() {
    if (!('Notification' in window)) return Promise.resolve('unsupported');
    if (Notification.permission !== 'default') return Promise.resolve(Notification.permission);
    try { return Promise.resolve(Notification.requestPermission()).then(function (p) { if (p === 'granted') syncServer(); return p; }); } catch (e) { return Promise.resolve('denied'); }
  }

  // ---- panel (chhota bottom sheet) ----
  var STYLE_ID = 'roitxRemindStyle';
  function css() {
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style'); s.id = STYLE_ID;
    s.textContent =
      '.rr-veil{position:fixed;inset:0;z-index:100000;background:rgba(2,8,20,.6);display:flex;align-items:flex-end;justify-content:center}' +
      '.rr-sheet{width:100%;max-width:480px;max-height:85vh;overflow:auto;background:#0f1b2d;color:#e6eef6;border:1px solid rgba(56,189,248,.3);border-radius:18px 18px 0 0;padding:16px 16px calc(18px + env(safe-area-inset-bottom));font-family:inherit}' +
      '.rr-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.rr-head h3{margin:0;font-size:16px}' +
      '.rr-x{background:transparent;border:0;color:#9fb3c8;font-size:20px;cursor:pointer;min-width:40px;min-height:40px}' +
      '.rr-perm{font-size:12.5px;line-height:1.45;padding:9px 10px;border-radius:10px;background:rgba(251,191,36,.1);border:1px solid rgba(251,191,36,.35);color:#fde68a;margin-bottom:10px}' +
      '.rr-perm.ok{background:rgba(34,197,94,.1);border-color:rgba(34,197,94,.35);color:#bbf7d0}' +
      '.rr-row{display:flex;gap:8px;margin:8px 0;flex-wrap:wrap}' +
      '.rr-sheet input,.rr-sheet select{flex:1;min-width:0;min-height:44px;padding:8px 10px;border-radius:10px;border:1px solid rgba(56,189,248,.3);background:rgba(255,255,255,.06);color:#e6eef6;font:inherit;font-size:14px}' +
      '.rr-btn{min-height:44px;padding:8px 14px;border-radius:10px;border:0;background:linear-gradient(135deg,#22d3ee,#0ea5e9);color:#04263a;font-weight:700;cursor:pointer;font:inherit;font-weight:700}' +
      '.rr-btn.sec{background:rgba(255,255,255,.08);color:#e6eef6;font-weight:600}' +
      '.rr-item{display:flex;align-items:center;gap:8px;padding:9px 10px;border-radius:10px;background:rgba(255,255,255,.05);margin:6px 0;font-size:13.5px}' +
      '.rr-item span{flex:1;min-width:0;overflow-wrap:anywhere}.rr-item small{display:block;opacity:.65;font-size:11.5px}' +
      '.rr-empty{opacity:.6;font-size:13px;text-align:center;padding:10px}.rr-note{font-size:11.5px;opacity:.6;line-height:1.45;margin-top:10px}';
    document.head.appendChild(s);
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function describe(r) {
    if (r.kind === 'daily') return 'Roz ' + r.time + ' baje';
    if (r.kind === 'test') return 'Test: ' + r.date + ' (ek din pehle 6 PM + subah 7 AM)';
    var d = new Date(r.at); return isNaN(d) ? '' : d.toLocaleString();
  }

  function closePanel() { var v = document.querySelector('.rr-veil'); if (v) v.remove(); }
  function openPanel() {
    css(); closePanel();
    var v = document.createElement('div'); v.className = 'rr-veil';
    v.innerHTML =
      '<div class="rr-sheet" role="dialog" aria-modal="true" aria-label="Reminders">' +
        '<div class="rr-head"><h3>⏰ Study reminders</h3><button class="rr-x" aria-label="Band karo">✕</button></div>' +
        '<div class="rr-perm" data-perm></div>' +
        '<div class="rr-perm" data-push></div>' +
        '<div class="rr-row"><select data-kind><option value="daily">Roz ka target</option><option value="test">Test ki date</option></select></div>' +
        '<div class="rr-row"><input data-title type="text" maxlength="80" placeholder="Jaise: Physics ke 10 sawaal"></div>' +
        '<div class="rr-row"><input data-time type="time" value="19:00"><input data-date type="date" style="display:none"></div>' +
        '<div class="rr-row"><button class="rr-btn" data-add>+ Reminder lagao</button></div>' +
        '<div data-list></div>' +
        '<div class="rr-note">Reminder isi device ke liye hain. Band app par bhi bajne ke liye notification allow karo.</div>' +
      '</div>';
    document.body.appendChild(v);
    var $ = function (s) { return v.querySelector(s); };
    var kind = $('[data-kind]'), time = $('[data-time]'), date = $('[data-date]');
    function sync() { time.style.display = kind.value === 'daily' ? '' : 'none'; date.style.display = kind.value === 'test' ? '' : 'none'; }
    kind.onchange = sync; sync();
    var minD = dayKey(new Date()); date.min = minD;

    function paint() {
      paintPush($('[data-push]'));
      var pm = $('[data-perm]');
      if (!('Notification' in window)) { pm.className = 'rr-perm'; pm.textContent = 'Is browser me notifications support nahi hain.'; }
      else if (Notification.permission === 'granted') { pm.className = 'rr-perm ok'; pm.textContent = '✅ Notifications chalu hain.'; }
      else if (Notification.permission === 'denied') { pm.className = 'rr-perm'; pm.textContent = 'Notifications block hain. Browser ki site settings me "Allow" karo.'; }
      else { pm.className = 'rr-perm'; pm.innerHTML = 'Reminder dikhane ke liye permission chahiye. <button class="rr-btn sec" data-ask style="min-height:36px;margin-left:6px">Allow karo</button>'; }
      var a = read(), l = $('[data-list]');
      l.innerHTML = a.length ? a.map(function (r) {
        return '<div class="rr-item"><span>' + esc(r.title) + '<small>' + esc(describe(r)) + '</small></span><button class="rr-btn sec" data-del="' + esc(r.id) + '" aria-label="Hatao">🗑</button></div>';
      }).join('') : '<div class="rr-empty">Abhi koi reminder nahi.</div>';
    }
    v.addEventListener('click', function (e) {
      var t = e.target;
      if (t === v || (t.closest && t.closest('.rr-x'))) return closePanel();
      var del = t.closest && t.closest('[data-del]'); if (del) { remove(del.getAttribute('data-del')); return paint(); }
      if (t.closest && t.closest('[data-ask]')) { requestPermission().then(paint); return; }
      if (t.closest && t.closest('[data-add]')) {
        var title = $('[data-title]').value, id = null;
        if (!clip(title, 80)) { $('[data-title]').focus(); return; }
        if (kind.value === 'daily') id = addDaily(title, time.value);
        else { if (!date.value) { date.focus(); return; } id = addTest(title, date.value); }
        if (id) { $('[data-title]').value = ''; if (('Notification' in window) && Notification.permission === 'default') requestPermission().then(paint); }
        paint();
      }
    });
    paint();
  }
  document.addEventListener('roitx:open-reminders', openPanel);

  window.RoitxRemind = { addTest: addTest, addDaily: addDaily, addOnce: addOnce, list: read, remove: remove, check: check, requestPermission: requestPermission, openPanel: openPanel, closePanel: closePanel };

  window.addEventListener('load', function () { setTimeout(check, 1500); setTimeout(syncServer, 3000); });
  setInterval(check, 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
})();
