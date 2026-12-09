/* Roitx AI — chat history (ask-chat.html)
   Refresh karne par chat gayab na ho: aakhri 20 messages (10 sawal-jawab) localStorage me save hote hain
   aur page khulte hi wapas dikhte hain. AI ki "memory" (follow-up samajhne ke liye) bhi wapas aati hai.

   Sirf AI ke jawab save hote hain (text / letter). Quiz jaise interactive cards dobara nahi ban sakte,
   unki jagah ek chhota note dikhta hai. Local cards (calendar, calculator...) save nahi hote.

   AskHistory.record(turn, memory)   turn = { q, h?: html, letter?: {...}, note?: string }
   AskHistory.undoLast(memory)       "Dobara banao" par aakhri turn hatao
   AskHistory.restore(hooks)         hooks = { addUser(text), addBot(html), addLetter(data), setMemory(arr) } -> restored message count
   AskHistory.clear()                chat + memory dono saaf
   AskHistory.count()                kitne messages save hain */
(function () {
  'use strict';
  if (window.AskHistory) return;

  var KEY = 'roitx_ask_history_v1';
  var MAX_TURNS = 10;                    // 10 sawal + 10 jawab = 20 messages
  var MAX_AGE = 7 * 24 * 3600 * 1000;    // 7 din
  var MAX_HTML = 20000;                  // ek jawab ke max characters
  var MAX_Q = 600;

  function read() {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!o || o.v !== 1 || !Array.isArray(o.turns)) return { v: 1, ts: 0, turns: [], mem: [] };
      if (Date.now() - (o.ts || 0) > MAX_AGE) { localStorage.removeItem(KEY); return { v: 1, ts: 0, turns: [], mem: [] }; }
      o.mem = Array.isArray(o.mem) ? o.mem : [];
      return o;
    } catch (e) { return { v: 1, ts: 0, turns: [], mem: [] }; }
  }

  function write(o) {
    o.ts = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(o)); return true; }
    catch (e) {
      // storage bhar gaya: aadhi purani history hatakar ek baar aur
      try { o.turns = o.turns.slice(Math.ceil(o.turns.length / 2)); localStorage.setItem(KEY, JSON.stringify(o)); return true; }
      catch (e2) { return false; }
    }
  }

  function cleanMem(mem) {
    return (Array.isArray(mem) ? mem : []).slice(-8).map(function (m) {
      return { q: String(m && m.q || '').slice(0, 400), a: String(m && m.a || '').slice(0, 1300) };
    }).filter(function (m) { return m.q && m.a; });
  }

  function record(turn, memory) {
    if (!turn || !turn.q) return;
    var o = read();
    var t = { q: String(turn.q).slice(0, MAX_Q), t: Date.now() };
    if (turn.letter) t.l = turn.letter;
    else if (turn.h && String(turn.h).length <= MAX_HTML) t.h = String(turn.h);
    else if (turn.h) t.n = 'Ye jawab bahut lamba tha, isliye yahan save nahi hua. Dobara puchho to phir mil jayega.';
    if (turn.note) t.n = String(turn.note).slice(0, 300);
    o.turns.push(t);
    if (o.turns.length > MAX_TURNS) o.turns.splice(0, o.turns.length - MAX_TURNS);
    o.mem = cleanMem(memory);
    write(o);
  }

  function undoLast(memory) {
    var o = read();
    if (!o.turns.length) return;
    o.turns.pop();
    o.mem = cleanMem(memory);
    write(o);
  }

  function clear() { try { localStorage.removeItem(KEY); } catch (e) {} }
  function count() { return read().turns.length * 2; }

  function restore(hooks) {
    hooks = hooks || {};
    var o = read(), n = 0;
    if (!o.turns.length) return 0;
    var san = window.AskSanitize;
    o.turns.forEach(function (t) {
      if (!t || !t.q) return;
      try {
        if (hooks.addUser) hooks.addUser(t.q);
        if (t.l && hooks.addLetter) hooks.addLetter(t.l);
        else if (t.h && hooks.addBot) hooks.addBot(san ? san.html(t.h) : String(t.h).replace(/<[^>]*>/g, ' '));
        else if (hooks.addBot) hooks.addBot('<i>' + (san ? san.text(t.n || 'Interactive card yahan tha (quiz / flashcards / diagram). Dobara chahiye to phir se maang lo.') : '') + '</i>');
        n += 2;
      } catch (e) {}
    });
    if (hooks.setMemory) hooks.setMemory(cleanMem(o.mem));
    return n;
  }

  window.AskHistory = { record: record, undoLast: undoLast, restore: restore, clear: clear, count: count };
})();
