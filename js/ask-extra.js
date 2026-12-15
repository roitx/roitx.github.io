/* Ask AI: jawab se flashcard (1-3-7 din me revision) + Hindi / English / 2 marks / 5 marks.
   Sab ⋮ menu me aate hain (js/ask-tidy.js). Revise: Tools -> "Flashcard revise". */
(function () {
  'use strict';
  const UI = window.RoitxUI;
  if (!UI) return;
  const KEY = 'roitx_cards', DAY = 864e5, GAP = [1, 3, 7];
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const store = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); return true; } catch (e) { return false; } };
  const due = () => load().filter((c) => c.due <= Date.now());

  // Tools button par laal bindi: revise karne ko card ho to
  function refresh() {
    const n = due().length, tb = document.getElementById('toolsBtn');
    if (tb) { const d = tb.querySelector('.rk-dot'); if (n && !d) tb.appendChild(UI.el('span', '', 'rk-dot')); else if (!n && d) d.remove(); }
    document.dispatchEvent(new CustomEvent('roitx:cards', { detail: { due: n } }));
  }

  function review() {
    const cards = due();
    if (!cards.length) { UI.toast('Abhi revise karne ko koi card nahi hai'); return; }
    const card = cards[0], { box, close } = UI.sheet('Flashcard revise');
    box.append(UI.el('div', cards.length + ' card baaki', 'rk-note'), UI.el('div', card.q, 'rk-card'));
    const answer = UI.el('div', card.a, 'rk-card'); answer.hidden = true;
    const rate = UI.el('div', '', 'rk-row'); rate.hidden = true;
    const done = (ok) => {
      const all = load(), i = all.findIndex((c) => c.id === card.id);
      if (i > -1) {
        const c = all[i];
        c.step = ok ? c.step + 1 : 0;
        if (c.step >= GAP.length) all.splice(i, 1); else c.due = Date.now() + GAP[c.step] * DAY;
        store(all);
      }
      close(); refresh(); if (due().length) review(); else UI.toast('Revision poora ho gaya 🎉');
    };
    rate.append(UI.btn('Yaad tha ✓', () => done(true), 'primary'), UI.btn('Bhool gaya', () => done(false)));
    const show = UI.btn('Jawab dikhao', (b) => { b.remove(); answer.hidden = false; rate.hidden = false; }, 'primary block');
    box.append(answer, rate, show);
  }

  function saveCard(ctx) {
    const a = ctx.answer();
    if (!ctx.q || !a) { UI.toast('Is jawab se card nahi ban saka'); return; }
    const all = load().filter((c) => c.q !== ctx.q);
    all.push({ id: Date.now(), q: ctx.q, a, step: 0, due: Date.now() + DAY });
    UI.toast(store(all.slice(-100)) ? 'Flashcard ban gaya — kal revise hoga ✓' : 'Jagah nahi bachi, purane card hata do');
    refresh();
  }

  const ask = (how) => (ctx) => { if (ctx.q) UI.ask('"' + ctx.q + '" ka jawab ' + how); };
  [
    { id: 'card',  group: 'Yaad rakho', icon: '🃏', label: 'Flashcard banao', hint: 'Kal, 3 din, 7 din baad revise', run: saveCard },
    { id: 'hi',    group: 'Is jawab ko badlo', icon: 'अ', label: 'Hindi me samjhao', run: ask('Hindi me samjhao') },
    { id: 'en',    group: 'Is jawab ko badlo', icon: 'A', label: 'Simple English me', run: ask('simple English me samjhao') },
    { id: 'm2',    group: 'Is jawab ko badlo', icon: '2', label: '2 marks ka jawab', hint: 'Exam format', run: ask('exam ke 2 marks format me likho') },
    { id: 'm5',    group: 'Is jawab ko badlo', icon: '5', label: '5 marks ka jawab', hint: 'Exam format', run: ask('exam ke 5 marks format me likho') }
  ].forEach(UI.addAction);

  window.RoitxCards = { review, count: () => due().length };
  refresh();
})();
