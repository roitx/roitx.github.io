/* Folders, photo crop + text nikalo, galat jawab report (admin panel) */
(function () {
  const win = document.getElementById('chatWindow');
  if (!win) return;
  const el = (tag, text, css) => { const n = document.createElement(tag); if (text) n.textContent = text; if (css) n.style.cssText = css; return n; };
  const btn = (text, fn) => { const b = el('button', text, 'border:0;border-radius:14px;padding:7px 11px;background:#334155;color:#fff;font:600 12px system-ui;margin:3px'); b.type = 'button'; b.onclick = (e) => { e.stopPropagation(); fn(b); }; return b; };
  function sheet() {
    const veil = el('div', '', 'position:fixed;inset:0;z-index:99999;background:rgba(2,6,23,.8);display:flex;align-items:center;justify-content:center;padding:14px');
    const box = el('div', '', 'width:100%;max-width:440px;max-height:85dvh;overflow:auto;background:#0f172a;color:#e2e8f0;border-radius:18px;padding:14px;white-space:pre-wrap');
    veil.appendChild(box); document.body.appendChild(veil);
    return { veil, box };
  }
  const FK = 'roitx_folders', NAMES = ['Physics', 'Chemistry', 'Maths', 'Biology', 'Doubts'];
  const load = () => { try { return JSON.parse(localStorage.getItem(FK)) || []; } catch (e) { return []; } };
  const store = (a) => { try { localStorage.setItem(FK, JSON.stringify(a.slice(0, 100))); return true; } catch (e) { return false; } };

  function folders(name) {
    const { veil, box } = sheet();
    NAMES.forEach((n) => box.append(btn(n, () => { veil.remove(); folders(n); })));
    box.append(btn('Band karo', () => veil.remove()));
    load().filter((x) => x.f === name).forEach((x) => {
      const d = el('div', x.q + '\n\n' + x.a, 'border:1px solid #475569;border-radius:12px;padding:10px;margin-top:8px');
      d.append(el('br'), btn('Hatao', () => { store(load().filter((y) => y.id !== x.id)); d.remove(); }));
      box.append(d);
    });
  }
  document.body.append((() => { const b = btn('📁', () => folders(NAMES[0])); b.style.cssText += ';position:fixed;right:10px;top:40%;z-index:900'; b.setAttribute('aria-label', 'Folders'); b.dataset.fab = 'folders'; return b; })());

  async function report(q, a, b) {
    const why = prompt('Kya galat hai?');
    if (!why) return;
    const sb = window.supabaseClient;
    const res = sb ? await sb.from('answer_reports').insert({ question: q, answer: a, reason: why.slice(0, 500) }) : { error: true };
    b.textContent = res.error ? 'Report nahi gayi' : 'Report bhej di ✓';
  }

  function decorate() {
    win.querySelectorAll('.msg.bot .msg-act').forEach((row) => {
      if (row.querySelector('.al-f')) return;
      const msg = row.closest('.msg'), body = msg.querySelector('.msg-content-body');
      let p = msg.previousElementSibling;
      while (p && !p.classList.contains('user')) p = p.previousElementSibling;
      if (!body || !p) return;
      const q = p.innerText.trim().slice(0, 300), a = () => body.innerText.trim().slice(0, 1500);
      const f = btn('📁 Rakho', () => {
        const { veil, box } = sheet();
        NAMES.forEach((n) => box.append(btn(n, () => { if (store([{ id: Date.now(), f: n, q, a: a() }, ...load()])) veil.remove(); })));
      });
      f.className = 'al-f';
      row.append(f, btn('Admin ko report', (b) => report(q, a(), b)));
    });
  }
  new MutationObserver(decorate).observe(win, { childList: true, subtree: true });
  decorate();

  // Photo crop: ask-vision ko photo milne se pehle kinare kaatne do
  let passed = false;
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (input.id !== 'visFile' || passed || !input.files[0]) return;
    e.stopImmediatePropagation();
    const img = new Image(), url = URL.createObjectURL(input.files[0]), original = input.files[0];
    const send = (file) => { const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; passed = true; input.dispatchEvent(new Event('change')); passed = false; };
    img.onerror = () => send(original);
    img.onload = () => {
      const { veil, box } = sheet(), c = el('canvas', '', 'width:100%;max-height:50dvh;object-fit:contain'), cut = [0, 0, 0, 0];
      const draw = () => {
        const [t, b, l, r] = cut, k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const w = img.width * (1 - l - r), h = img.height * (1 - t - b);
        c.width = w * k; c.height = h * k;
        c.getContext('2d').drawImage(img, img.width * l, img.height * t, w, h, 0, 0, c.width, c.height);
      };
      box.append(c);
      ['Upar', 'Neeche', 'Baayan', 'Daayan'].forEach((name, i) => {
        const s = el('input', '', 'width:100%'); s.type = 'range'; s.min = 0; s.max = 45; s.value = 0;
        s.oninput = () => { cut[i] = s.value / 100; draw(); };
        box.append(el('div', name + ' se kaato'), s);
      });
      const done = (text) => c.toBlob((blob) => {
        veil.remove(); URL.revokeObjectURL(url);
        send(new File([blob], 'crop.jpg', { type: 'image/jpeg' }));
        const t = document.getElementById('chatInput');
        if (text && t && !t.value) { t.value = text; t.dispatchEvent(new Event('input', { bubbles: true })); }
      }, 'image/jpeg', 0.9);
      box.append(btn('Photo lagao', () => done()), btn('Likha hua text nikalo', () => done('Is photo me likha hua (haath se likha bhi) poora text jaisa hai waisa likh do.')), btn('Cancel', () => veil.remove()));
      draw();
    };
    img.src = url;
  }, true);
})();
