/* Folders (Physics / Chemistry / Maths / Biology / Doubts) + photo crop aur "likha hua text nikalo".
   Galat jawab report: 👎 button -> js/ask-report.js */
(function () {
  'use strict';
  const UI = window.RoitxUI;
  if (!UI) return;
  const FK = 'roitx_folders', NAMES = ['Physics', 'Chemistry', 'Maths', 'Biology', 'Doubts'];
  const load = () => { try { return JSON.parse(localStorage.getItem(FK)) || []; } catch (e) { return []; } };
  const store = (a) => { try { localStorage.setItem(FK, JSON.stringify(a.slice(0, 100))); return true; } catch (e) { return false; } };

  // ---- folders ----
  function open(name) {
    name = name || NAMES[0];
    const { box } = UI.sheet('Folders');
    const chips = UI.el('div', '', 'rk-chips'), list = UI.el('div');
    NAMES.forEach((n) => {
      const b = UI.el('button', n + ' (' + load().filter((x) => x.f === n).length + ')'); b.type = 'button';
      if (n === name) b.className = 'on';
      b.onclick = () => open(n);
      chips.appendChild(b);
    });
    const items = load().filter((x) => x.f === name);
    if (!items.length) list.append(UI.el('p', 'Is folder me abhi kuch nahi. Kisi jawab ke ⋮ menu se "Folder me rakho" karo.', 'rk-note'));
    items.forEach((x) => {
      const card = UI.el('div', '', 'rk-card');
      card.append(UI.el('small', x.q), document.createTextNode(x.a));
      card.append(UI.btn('Hatao', () => { store(load().filter((y) => y.id !== x.id)); open(name); }, 'ghost block'));
      list.append(card);
    });
    box.append(chips, list);
  }

  function pickFolder(ctx) {
    const a = ctx.answer();
    if (!ctx.q || !a) { UI.toast('Is jawab ko save nahi kar sakte'); return; }
    const { box, close } = UI.sheet('Kis folder me rakhein?');
    NAMES.forEach((n) => box.append(UI.btn(n, () => {
      if (store([{ id: Date.now(), f: n, q: ctx.q, a }, ...load()])) { close(); UI.toast(n + ' folder me rakh diya ✓'); }
    }, 'block')));
  }
  UI.addAction({ id: 'folder', group: 'Sambhalo', icon: '📁', label: 'Folder me rakho', hint: 'Physics, Maths, Doubts...', run: pickFolder });

  // ---- photo crop: ask-vision ko photo milne se pehle kinare kaatne do ----
  let passed = false;
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (input.id !== 'visFile' || passed || !input.files[0]) return;
    e.stopImmediatePropagation();
    const img = new Image(), url = URL.createObjectURL(input.files[0]), original = input.files[0];
    const send = (file) => { const dt = new DataTransfer(); dt.items.add(file); input.files = dt.files; passed = true; input.dispatchEvent(new Event('change')); passed = false; };
    img.onerror = () => send(original);
    img.onload = () => {
      const { box, close } = UI.sheet('Photo kaato');
      box.classList.add('rk-crop');
      const c = UI.el('canvas'), cut = [0, 0, 0, 0];
      const draw = () => {
        const [t, b, l, r] = cut, k = Math.min(1, 1600 / Math.max(img.width, img.height));
        const w = img.width * (1 - l - r), h = img.height * (1 - t - b);
        c.width = Math.max(1, w * k); c.height = Math.max(1, h * k);
        c.getContext('2d').drawImage(img, img.width * l, img.height * t, w, h, 0, 0, c.width, c.height);
      };
      box.append(c);
      ['Upar', 'Neeche', 'Baayan', 'Daayan'].forEach((name, i) => {
        const s = UI.el('input'); s.type = 'range'; s.min = 0; s.max = 45; s.value = 0;
        s.setAttribute('aria-label', name + ' se kaato');
        s.oninput = () => { cut[i] = s.value / 100; draw(); };
        box.append(UI.el('span', name + ' se kaato', 'rk-label'), s);
      });
      const done = (text) => c.toBlob((blob) => {
        close(); URL.revokeObjectURL(url);
        send(new File([blob], 'crop.jpg', { type: 'image/jpeg' }));
        const t = document.getElementById('chatInput');
        if (text && t && !t.value) { t.value = text; t.dispatchEvent(new Event('input', { bubbles: true })); }
      }, 'image/jpeg', 0.9);
      const row = UI.el('div', '', 'rk-row');
      row.style.marginTop = '12px';
      row.append(UI.btn('Photo lagao', () => done(), 'primary'), UI.btn('Likha hua text nikalo', () => done('Is photo me likha hua (haath se likha bhi) poora text jaisa hai waisa likh do.')));
      box.append(row, UI.btn('Cancel', () => { close(); URL.revokeObjectURL(url); }, 'ghost block'));
      draw();
    };
    img.src = url;
  }, true);

  window.RoitxFolders = { open };
})();
