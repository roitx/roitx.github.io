/* =====================================================================
   VERSION GUIDE  ->  v MAJOR . MINOR . PATCH . BUILD   (abhi: 3.9.5.1)

   Koi bhi file badlo (index.html, js/calendar.js, css/calendar.css, ...) to
   neeche CACHE_NAME me version badhana ZAROORI hai, warna purane users
   ko purani cached files hi dikhti rahengi.

   Kab kya badhao (jo hissa badhao, uske baad wale ko reset karo):

   - Chhota fix kiya            ->  3.1.1.1   (PATCH badhao)
   - Naya feature joda          ->  3.2.0.1   (MINOR badhao)
   - Poora naya design aaya     ->  4.0.0.1   (MAJOR badhao)
   - Sirf dobara deploy kiya,
     koi badlav nahi            ->  3.1.0.2   (sirf BUILD badhao)

   Format hamesha 'roitx-study-cache-v' ke baad sirf numbers aur dots
   rakho. Index ke menu me "App Version" yahi se apne aap dikhta hai.
   ===================================================================== */
const CACHE_NAME = 'roitx-study-cache-v3.9.5.1';

/* "Update Available" banner ke "What's new" me yahi list dikhti hai.
   Har release me CACHE_NAME ke saath is list ko bhi badlo. Har entry = ek page jisme badlav hua:
     page : page ka naam (user ko ye dikhta hai)
     path : page ka address, jaise '/calculator.html'  ('' rakho to sirf text dikhega, link nahi)
     icon : wifi-off | calc | calendar | image | home | zap | file | book | timer | sigma | spark | star | cap | test | history | download | refresh | message | info
     note : kya badla (1 chhoti line, Hinglish, user ke fayde ki baat)  */
const WHATS_NEW = [
  { page: 'Study Timer', path: '/study-timer.html', icon: 'timer', note: 'Naya Analog design: gol ghadi aur chhote tik-tik dial ke saath Clock, Stopwatch aur Timer teeno me, aur Timer me scroll wheel se time set karo' },
  { page: 'Study Timer', path: '/study-timer.html', icon: 'spark', note: 'Stopwatch ab asli ghadi jaise dial ke saath: ghoomta second hand, chhota 30-minute dial aur centisecond' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: '"Ek reminder lagao" bolne par ab reminder panel khulta hai, aur task list ka checkbox saaf dikhta hai' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Natural awaaz ab chalti hai, Female / Male voice picker, aur 👎 reports admin tak pahunchte hain' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'wifi-off', note: 'Ask AI ab internet ke bina bhi khulta hai (purani chat dikhti hai), aur study reminders mil sakte hain' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Naya Tools button (chapter test, focus + quiz, chat search), awaaz ki speed aur voice chuno, Baat mode, aur jawab se flashcard banao (1, 3, 7 din me revision), aur ek tap me Hindi, English, 2 marks ya 5 marks jawab' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Ab jawab natural, insaan jaisi awaaz me bolta hai (Hindi + English), aur mic wapas sahi jagah dikhta hai' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Chat me jode task ab Study Timer me bhi dikhte hain, aur "aaj kitna padha" Study Timer ke hisaab se batata hai' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Ab photo se sawaal poochho: photo jodo, likho aur step-by-step jawab pao' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Jawab ab turant dikhne lagta hai, chat refresh par bhi bachi rehti hai, aur formal / informal letter sahi format me' },
  { page: 'Ask AI', path: '/ask-chat.html', icon: 'spark', note: 'Mind map, flowchart, biology/engine ke labelled diagrams, Focus Mode aur event/deadline calendar me jodna' },
  { page: 'Study Timer', path: '/study-timer.html', icon: 'timer', note: 'AI plan ke tasks aur Focus Mode seedha timer me khulte hain' }
];
// Runtime cache alag hai: precache (zaroori files) kabhi trim nahi hota, sirf runtime wala chhota rakha jata hai
const RUNTIME_CACHE = CACHE_NAME + '-runtime';
const RUNTIME_MAX_ENTRIES = 50;          // runtime cache me max itni files
const RUNTIME_MAX_FILE_BYTES = 250 * 1024; // isse badi file cache nahi hogi
const NEVER_CACHE = /(\/(mobile|desktop)-\d+\.(png|webp)|\/admin-[^/]*\.html|\.mp4|\.webm|\.mp3|\.zip|\.apk)(\?|$)/i;

const ASSETS = [
  './',
  './index.html',
  './css/style.css',
  './js/script.js',
  './assets/img/profile.jpg',
  './assets/img/1profile.jpg',
  './assets/img/notif.png',
  './classes.html',
  './css/site.css',
  './js/site.js',
  './tests.html',
  './library.html',
  './js/library.js',
  './js/activity-log.js',
  './js/activity-ui.js',
  './js/continue.js',
  './downloads.html',
  './js/downloads.js',
  './refbook.html',
  './css/refbook.css',
  './js/refbook.js',
  './notes-viewer.html',
  './css/viewer-style.css',
  './js/viewer-main.js',
  './offline.html'
];

// Quick Tools offline khulein isliye: Calculator + Calendar (HTML ke saath unki CSS/JS bhi).
// Inme se koi file na mile to install fail nahi hoga (alag-alag cache hoti hain).
const OPTIONAL_ASSETS = [
  './calculator.html', './css/calculator.css', './css/calc-tools.css', './js/calculator.js', './js/calc-ext.js', './js/calc-graph.js',
  './js/calc-more.js', './js/calc-plus.js', './js/calc-polish.js', './js/calc-tools.js', './js/calc-wow.js',
  './calendar.html', './css/calendar.css', './js/calendar.js', './js/mini-state.js', './calendar.png',
  './js/auth.js', './js/supabase.js',
  // Ask AI offline: page + uski saari local CSS/JS (?v= badla ho to fetch handler ignoreSearch se purani copy dikhata hai)
  './ask-chat.html', './css/ask-chat-ui.css', './css/ask-polish.css', './js/ask-ui.js', './css/ai-face.css', './js/activity-log.js', './js/roitx-agent.js', './js/ask-sanitize.js', './js/ask-stream.js', './js/ask-history.js', './js/ask-letters.js', './js/ask-widgets.js', './js/ask-diagrams.js', './js/ask-voice.js', './js/ask-chat.js', './js/ask-tutor.js', './js/ask-extra.js', './js/ask-voice-extra.js', './js/ask-more.js', './js/ask-last.js', './js/ask-tidy.js', './js/ask-report.js', './js/ask-remind.js', './js/ask-vision.js', './js/ask-chat-ui.js', './js/ai-face-anim.js', './js/ai-face.js', './assets/icons/pwa-192.png',
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'   // ask-chat ka client offline load ho sake (MathJax / mathjs offline nahi hote)
];

// 1. Install Event: Assets ko cache mein save karna
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))
        .then(() => Promise.allSettled(OPTIONAL_ASSETS.map(u => cache.add(new Request(u, { cache: 'reload' }))))))
      .then(() => self.skipWaiting())
  );
});

// 2. Activate Event: Purane caches ko saaf karna
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.map(key => {
          // Sirf app ke purane caches hatao. Offline PDF downloads (roitx-pyq-pdf-*) jaise baaki caches ko haath nahi lagate.
          if (key.startsWith('roitx-study-cache-') && key !== CACHE_NAME && key !== RUNTIME_CACHE) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => (self.registration.navigationPreload ? self.registration.navigationPreload.enable() : null)).then(() => self.clients.claim())
  );
});

// Runtime cache limiter: sabse purani files pehle hatti hain (precache ko haath nahi lagata)
async function cleanUpCache() {
  const cache = await caches.open(RUNTIME_CACHE);
  const keys = await cache.keys();
  if (keys.length > RUNTIME_MAX_ENTRIES) {
    for (let i = 0; i < keys.length - RUNTIME_MAX_ENTRIES; i++) {
      await cache.delete(keys[i]);
    }
  }
}

// Sirf chhoti aur kaam ki files cache karo
function shouldCache(req, res) {
  if (NEVER_CACHE.test(req.url)) return false;
  const len = parseInt(res.headers.get('content-length') || '0', 10);
  return !(len && len > RUNTIME_MAX_FILE_BYTES);
}

function putRuntime(req, res) {
  if (!shouldCache(req, res)) return;
  const copy = res.clone();
  caches.open(RUNTIME_CACHE).then(cache => { cache.put(req, copy); cleanUpCache(); });
}

// 3. Fetch Event: HTML = network-first (hamesha fresh), baaki files = cache-first + background update (fast)
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = req.url;

  if (
    url.endsWith('.pdf') ||
    url.includes('.supabase.co') ||
    url.includes('googleusercontent.com') ||
    url.includes('/avatars/') ||
    url.includes('analytics.digitalplat.org') ||
    url.includes('__ping=')
  ) {
    return;
  }

  const isPage = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');

  if (isPage) {
    // Pages: pehle network (navigation preload se tez), na mile to cache, phir offline page
    event.respondWith((async () => {
      try {
        const preloaded = await event.preloadResponse;
        const networkResponse = preloaded || await fetch(req);
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          putRuntime(req, networkResponse);
        }
        return networkResponse;
      } catch (err) {
        // ?v= / ?query badli ho to bhi purani saved copy dikha do (offline me kuch na dikhne se behtar)
        const cached = (await caches.match(req)) || (await caches.match(req, { ignoreSearch: true }));
        return cached || caches.match('./offline.html');
      }
    })());
    return;
  }

  // CSS / JS / images / fonts: cache se turant, peeche se naya download karke cache update
  event.respondWith(
    caches.match(req).then(cached => {
      const refresh = fetch(req).then(networkResponse => {
        const ok = networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque');
        const sameOrigin = networkResponse && networkResponse.type === 'basic';
        const cdn = url.startsWith('https://cdn.jsdelivr.net/');
        if (ok && (sameOrigin || cdn)) {
          putRuntime(req, networkResponse);
        }
        return networkResponse;
      }).catch(() => cached || caches.match(req, { ignoreSearch: true }));   // offline + ?v= badla: purani version chalao
      return cached || refresh;
    })
  );
});

// --- VERSION: page poochhe to CACHE_NAME bata do (index ke App Version label ke liye) ---
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'GET_VERSION' && event.ports && event.ports[0]) {
    event.ports[0].postMessage({ version: CACHE_NAME, whatsNew: WHATS_NEW });
  }
});

// --- PUSH NOTIFICATION & BADGE HANDLER ---

self.addEventListener('push', function(event) {
  let data = {
    title: 'PM Roitx Notification',
    body: 'Naya update ya study material uplabdh hai!',
    url: '/index.html',
    badgeCount: 1
  };

  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const finalBody = data.body || data.message || 'Naya update uplabdh hai!';
  const finalUrl = data.url || data.link || '/index.html';
  const badgeVal = data.badgeCount || 1;

  const options = {
    body: finalBody,
    icon: '/profile.png', // Aapke assets ke mutabiq assets/img/profile.jpg rakha hai
    badge: '/assets/img/notif.png',
    data: { url: finalUrl },
    vibrate: [200, 100, 200]
  };
  if (data.tag) options.tag = String(data.tag);   // same tag = dobara nahi dikhti (study reminder local + push)

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || 'PM Roitx Study Hub', options),
      (async () => {
        // Service worker level par safe badge setting
        if ('setAppBadge' in self.registration) {
          try {
            await self.registration.setAppBadge(badgeVal);
          } catch (err) {
            console.error('Badge error:', err);
          }
        }
      })()
    ])
  );
});

// 4. Notification Click Event: Click hone par app kholna aur badge clear karna
// (push ya js/ask-remind.js ki local reminder dono yahin aati hain; data.url relative bhi ho sakta hai)
self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  const raw = event.notification.data && event.notification.data.url ? event.notification.data.url : '/index.html';
  let target;
  try { target = new URL(raw, self.registration.scope).href; } catch (e) { target = new URL('/index.html', self.location.origin).href; }
  const samePage = (a, b) => { try { const x = new URL(a), y = new URL(b); return x.origin === y.origin && x.pathname === y.pathname; } catch (e) { return false; } };

  event.waitUntil(
    Promise.all([
      (async () => {
        // Service worker level par safe badge clearing
        if ('clearAppBadge' in self.registration) {
          try {
            await self.registration.clearAppBadge();
          } catch (err) {
            console.error('Clear badge error:', err);
          }
        }
      })(),
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
        for (let i = 0; i < windowClients.length; i++) {
          const client = windowClients[i];
          if (samePage(client.url, target) && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(target);
        }
      })
    ])
  );
});
