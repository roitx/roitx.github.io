/* =====================================================================
   VERSION GUIDE  ->  v MAJOR . MINOR . PATCH . BUILD   (abhi: 3.4.1.1)

   Koi bhi file badlo (index.html, calendar.js, calendar.css, ...) to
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
const CACHE_NAME = 'roitx-study-cache-v3.4.1.1';

/* "Update Available" banner ke "What's new" me yahi list dikhti hai.
   Har release me CACHE_NAME ke saath is list ko bhi badlo. Har entry = ek page jisme badlav hua:
     page : page ka naam (user ko ye dikhta hai)
     path : page ka address, jaise '/calculator.html'  ('' rakho to sirf text dikhega, link nahi)
     icon : wifi-off | calc | calendar | image | home | zap | file | book | timer | sigma | spark | star | cap | test | history | download | refresh | message | info
     note : kya badla (1 chhoti line, Hinglish, user ke fayde ki baat)  */
const WHATS_NEW = [
  { page: 'Ask AI chehra',   path: '/ask-chat.html',      icon: 'spark',   note: 'AI ka chehra ab asli photo jaisa hai: palak jhapakta hai, aur jab awaaz aati hai to screen ke kone me chehra muh hilakar bolta hai' },
  { page: 'Ask AI',          path: '/ask-chat.html',      icon: 'spark',   note: 'AI ab aapko "Champ" ya naam se bulayega, aur class, stream aur exam-samay ke hisab se smart suggestions dega' },
  { page: 'Update ke baad',  path: '',                    icon: 'spark',   note: 'Update hone par ek baar "Kya naya hai" chip dikhega, aur menu me kabhi bhi dobara dekh sakte ho' },
  { page: 'Menu',            path: '/index.html',         icon: 'history', note: 'App Version par tap karo: version, kya naya hai aur Refresh App sab ek jagah' },
  { page: 'Refresh App',     path: '',                    icon: 'refresh', note: 'App atak jaye to ek tap me purani files saaf. Login aur offline downloads safe rehte hain' },
  { page: 'Feedback',        path: '/about.html#feedback', icon: 'message', note: 'Problem batate waqt app version apne aap saath chala jata hai' }
];
// Runtime cache alag hai: precache (zaroori files) kabhi trim nahi hota, sirf runtime wala chhota rakha jata hai
const RUNTIME_CACHE = CACHE_NAME + '-runtime';
const RUNTIME_MAX_ENTRIES = 50;          // runtime cache me max itni files
const RUNTIME_MAX_FILE_BYTES = 250 * 1024; // isse badi file cache nahi hogi
const NEVER_CACHE = /(\/(mobile|desktop)-\d+\.(png|webp)|\/admin-[^/]*\.html|\.mp4|\.webm|\.mp3|\.zip|\.apk)(\?|$)/i;

const ASSETS = [
  './',
  './index.html',
  './style.css',
  './script.js',
  './profile.jpg',
  './1profile.jpg',
  './notif.png',
  './classes.html',
  './site.css',
  './site.js',
  './tests.html',
  './library.html',
  './library.js',
  './activity-log.js',
  './activity-ui.js',
  './continue.js',
  './downloads.html',
  './downloads.js',
  './refbook.html',
  './refbook.css',
  './refbook.js',
  './notes-viewer.html',
  './viewer-style.css',
  './viewer-main.js',
  './offline.html'
];

// Quick Tools offline khulein isliye: Calculator + Calendar (HTML ke saath unki CSS/JS bhi).
// Inme se koi file na mile to install fail nahi hoga (alag-alag cache hoti hain).
const OPTIONAL_ASSETS = [
  './calculator.html', './calculator.css', './calc-tools.css', './calculator.js', './calc-ext.js', './calc-graph.js',
  './calc-more.js', './calc-plus.js', './calc-polish.js', './calc-tools.js', './calc-wow.js',
  './calendar.html', './calendar.css', './calendar.js', './mini-state.js', './calendar.png',
  './auth.js', './supabase.js'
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
        const cached = await caches.match(req);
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
      }).catch(() => cached);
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
    icon: '/profile.png', // Aapke assets ke mutabiq profile.jpg rakha hai
    badge: '/notif.png',
    data: { url: finalUrl },
    vibrate: [200, 100, 200]
  };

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
self.addEventListener('notificationclick', function(event) {
  event.notification.close();

  const targetUrl = event.notification.data && event.notification.data.url ? event.notification.data.url : '/index.html';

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
          if (client.url === targetUrl && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(targetUrl);
        }
      })
    ])
  );
});
