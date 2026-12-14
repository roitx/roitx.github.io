/* Roitx AI — formal / informal letters (ask-chat.html)
   Student "principal ko leave application likho" / "friend ko letter likho" jaisa kuch maange to AI
   plain text ki jagah ek [[LETTER]]{json}[[/LETTER]] block deta hai, aur yahan use board-exam wale
   sahi format ke "kagaz" jaise card me dikhaya jata hai:

     FORMAL   : sender address, date, receiver address ("To," / "सेवा में,"), subject, Respected Sir/Madam, body, Yours obediently, naam
     INFORMAL : address + date (upar daayein), Dear ..., body, Your loving friend, naam
     Hindi (Devanagari) version dono ke liye.

   Card ke buttons: Copy · PDF (print > Save as PDF) · Formal <-> Informal me badlo.

   AskLetters.wants(text)                 -> true agar ye letter ki maang (ya abhi bane letter ka follow-up) hai
   AskLetters.hint(text)                  -> AI ko dene wala SYSTEM HINT (format ke niyam)
   AskLetters.extract(aiText)             -> { text, letters: [data] }   ([[LETTER]] block nikaal kar)
   AskLetters.mount(data)                 -> chat me letter card jodta hai
   AskLetters.toText(data)                -> plain text (copy / AI memory ke liye)
   AskLetters.cut(partialText)            -> streaming ke beech: [[LETTER ke aage ka hissa chhupane ke liye
   AskLetters.onConvert = function (label, prompt) {}   js/ask-chat.js set karta hai */
(function () {
  'use strict';
  if (window.AskLetters) return;

  var TAG_RE = /\[\[LETTER\]\]([\s\S]*?)(?:\[\[\/LETTER\]\]|$)/;
  var state = { recent: false, last: null };

  /* ------------------------------------------------------------ detect */
  var STRONG_RE = /(?:\b(?:letters?|patra|patr|chitthi|chitthee|chithi)\b|पत्र|चिट्ठी)/i;
  var APP_RE = /(?:\b(?:applications?|aavedan|avedan|prarthna\s*patra)\b|आवेदन|प्रार्थना\s*पत्र)/i;
  var APP_CTX = /(?:\bto\b|\bko\b|\bfor\b|leave|chhutti|chutti|principal|headmaster|head\s*master|\bsir\b|madam|bank|\bfee\b|fees|transfer|certificate|scholarship|job|school|college|\bka\b|\bke liye\b|महोदय|प्रधानाचार्य|छुट्टी)/i;
  var VERB_RE = /(?:\blik[h]?[a-z]*\b|\bwrite\b|\bwriting\b|\bdraft\b|\bcompose\b|\bbana[a-z]*\b|\bformat\b|\bsample\b|\bexample\b|\bdikha[a-z]*\b|\bchahiye\b|\bsikha[a-z]*\b|\bhelp\b|\bde\s*do\b|\bdedo\b|\bkaise\b|\bhow\b|लिख|बना)/i;
  var NOT_LETTER = /(?:\b(?:greek|capital|small|alphabet|spelling|first|last|vowel|consonant|cover|chain|love|dead|block|red)\s+letters?\b|\bletters?\s+(?:of\s+(?:the\s+)?(?:alphabet|word)|a\b|b\b)|\bapplications?\s+of\b|real[\s-]*life\s+applications?|\bapplications?\s+in\b|\bapp\s+application\b)/i;
  var INFORMAL_RE = /(?:\b(?:informal|personal|friend|friends|dost|mitra|bhai|behen|behan|bahan|sister|brother|papa|pitaji|pita|father|mummy|maa|mother|mata|matji|dada|dadi|nana|nani|chacha|chachi|mama|mami|uncle|aunt|aunty|cousin|birthday|congratulat\w*|badhai|invitation)\b|दोस्त|मित्र|भाई|बहन|पिताजी|माताजी|पिता|माता)/i;
  var FORMAL_RE = /(?:\b(?:formal|official|business|principal|headmaster|head\s*master|teacher|sir|madam|editor|applications?|aavedan|avedan|complaint|shikayat|officer|collector|commissioner|bank|manager|chairman|mayor|police|school|college|leave|chhutti|chutti|fee|fees|certificate|scholarship|transfer|vacancy|job)\b|प्रधानाचार्य|आवेदन|संपादक|छुट्टी|शिकायत)/i;
  var FOLLOW_RE = /(?:\bformal\b|\binformal\b|\bbadlo\b|\bbadal\b|\bconvert\b|\bchange\b|\bshort(?:er)?\b|\bchhota\b|\bchota\b|\blamba\b|\blonger\b|\bhindi\b|\benglish\b|हिंदी|हिन्दी|\bdobara\b|\bphir se\b|\bedit\b)/i;

  function plan(text) {
    var t = String(text || '');
    var asked = false;
    if (!NOT_LETTER.test(t)) {
      if (STRONG_RE.test(t) && (VERB_RE.test(t) || /\b(?:formal|informal)\b/i.test(t))) asked = true;
      else if (APP_RE.test(t) && APP_CTX.test(t) && VERB_RE.test(t)) asked = true;
    }
    var follow = !asked && state.recent && t.length <= 120 && FOLLOW_RE.test(t);
    if (!asked && !follow) return null;

    var kind = 'auto';
    if (/\binformal\b/i.test(t)) kind = 'informal';
    else if (/\bformal\b/i.test(t)) kind = 'formal';
    else if (INFORMAL_RE.test(t)) kind = 'informal';
    else if (FORMAL_RE.test(t)) kind = 'formal';
    else if (follow && state.last) kind = state.last.kind === 'formal' ? 'informal' : 'formal';

    var lang = 'en';
    if (/[ऀ-ॿ]/.test(t) || /\b(?:hindi|patra|prarthna|aavedan|avedan)\b/i.test(t)) lang = 'hi';
    if (/\b(?:in\s+)?english\b/i.test(t) && !/hindi/i.test(t)) lang = 'en';
    if (follow && !/\b(?:hindi|english)\b|[ऀ-ॿ]/i.test(t) && state.last) lang = state.last.lang;
    return { kind: kind, lang: lang, follow: follow };
  }

  function wants(text) { return !!plan(text); }

  function hint(text) {
    var p = plan(text) || { kind: 'auto', lang: 'en', follow: false };
    var d = new Date();
    var ymd = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    var kindLine = p.kind === 'auto' ? 'receiver dekh kar khud tay karo (authority / school / office = formal; dost / parivaar = informal)' : p.kind;
    var langLine = p.lang === 'hi' ? '"hi" (poora letter Devanagari Hindi me)' : '"en" (English me; student Hindi maange to hi)';
    var s = '\n\n[SYSTEM HINT: Student letter / application likhwana chahta hai -> sirf ek [[LETTER]]{json}[[/LETTER]] block do, letter plain text me mat likho. Format:\n' +
      '[[LETTER]]{"kind":"formal","lang":"en","sender":["[Your Name]","[Class / Address]","[School Name], [City]"],"date":"09 December 2026","receiver":["To,","The Principal","[School Name]","[City]"],"subject":"Application for sick leave","salutation":"Respected Sir,","body":["Paragraph 1","Paragraph 2","Paragraph 3"],"closing":"Yours obediently,","name":"[Your Name]"}[[/LETTER]]\n' +
      'Niyam:\n' +
      '- "kind": "formal" ya "informal". Is baar: ' + kindLine + '.\n' +
      '- "lang": ' + langLine + '.\n' +
      '- FORMAL: sender (apna address, 2-4 chhoti lines), date, receiver (pehli line "To," ya Hindi me "सेवा में,", phir designation + organisation + city), subject (1 line; "Subject:" / "विषय:" khud mat likho), salutation (Respected Sir/Madam, / महोदय, / महोदया,), body (3 chhote paragraph: pehle me parichay + maqsad, doosre me karan / detail, teesre me request + dhanyavaad), closing (Yours obediently, / Yours faithfully, / भवदीय, / आपका आज्ञाकारी शिष्य,), name.\n' +
      '- INFORMAL: sender (sirf 1-2 line: address / city), date, "receiver":[] (khali), "subject":"" (khali), salutation (Dear Rahul, / प्रिय राहुल,), body (2-3 paragraph, apnepan wali natural tone: haal-chaal, asli baat, aage ki baat / invitation), closing (Your loving friend, / Yours lovingly, / तुम्हारा मित्र,), name.\n' +
      '- Date: aaj ' + ymd + ' hai, use "09 December 2026" jaise likho.\n' +
      '- Naam / address / school student ne bataya ho to wahi likho; na bataya ho to [Your Name], [Your Address], [School Name] jaise placeholder. Phone, Aadhaar jaisa private data kabhi mat banao.\n' +
      '- "body" me har paragraph ek simple text string ho: markdown (**), HTML, emoji ya bullet mat daalo. Body lagbhag 120-180 words, tone respectful (informal me friendly).\n' +
      '- Block ke bahar sirf 1 chhota vakya (jaise "Letter ready hai ✉️") aur block ke andar ka letter dobara mat likho.';
    if (p.follow) s += '\n- Ye pehle bane letter ka follow-up hai: neeche CONVERSATION SO FAR wala letter lo, same topic aur details rakho, sirf maangi hui badlav (format / tone / language / length) karke naya poora [[LETTER]] block do.';
    s += ']';
    return s;
  }

  /* ------------------------------------------------------------ parse */
  function fixSlashes(s) { return s.replace(/\\(["\\\/bfnrt]|u[0-9a-fA-F]{4})?/g, function (m, g) { return g ? m : '\\\\'; }); }
  function parseJSON(raw) {
    var s = String(raw || '').replace(/```(?:json)?/gi, '').replace(/```/g, '')
      .replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
    var a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    s = s.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1');
    try { return JSON.parse(s); } catch (e) {}
    try { return JSON.parse(fixSlashes(s)); } catch (e) { return null; }
  }
  function lines(v, max, len) {
    if (typeof v === 'string') v = v.split(/\n+/);
    if (!Array.isArray(v)) return [];
    return v.map(function (x) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, len || 120); })
      .filter(Boolean).slice(0, max || 6);
  }
  function norm(d) {
    if (!d || typeof d !== 'object') return null;
    var body = d.body;
    if (typeof body === 'string') body = body.split(/\n{2,}|\n/);
    body = lines(body, 8, 900);
    if (!body.length) return null;
    var kind = /^informal/i.test(String(d.kind || '')) ? 'informal' : 'formal';
    var lang = /^hi/i.test(String(d.lang || '')) || /[ऀ-ॿ]/.test(body.join('')) ? 'hi' : 'en';
    var subject = String(d.subject || '').replace(/^\s*(?:subject|sub|विषय)\s*[:\-–—]\s*/i, '').replace(/\s+/g, ' ').trim().slice(0, 200);
    return {
      kind: kind, lang: lang,
      sender: lines(d.sender, 5), date: String(d.date || '').trim().slice(0, 40),
      receiver: kind === 'formal' ? lines(d.receiver, 6) : [],
      subject: kind === 'formal' ? subject : '',
      salutation: String(d.salutation || '').trim().slice(0, 80),
      body: body,
      closing: String(d.closing || '').trim().slice(0, 80),
      name: String(d.name || '').trim().slice(0, 80)
    };
  }

  function extract(text) {
    var letters = [];
    var raw = String(text || '');
    var m = TAG_RE.exec(raw);
    if (!m) return { text: raw, letters: letters };
    var data = norm(parseJSON(m[1]));
    var rest = raw.replace(TAG_RE, '').replace(/\n{3,}/g, '\n\n').trim();
    if (data) letters.push(data);
    else {
      // JSON toot gaya: letter ka kaccha text hi dikha do, student ka kaam na ruke
      var fallback = String(m[1]).replace(/```(?:json)?/gi, '').replace(/[{}\[\]"]/g, ' ').replace(/\\n/g, '\n').replace(/[ \t]+/g, ' ').trim();
      rest = (rest + '\n\n' + fallback).trim();
    }
    return { text: rest, letters: letters };
  }

  // streaming ke beech: "[[LETTER]]{...." aadha JSON screen par na dikhe
  function cut(partial) {
    var i = String(partial || '').indexOf('[[LETTER]]');
    return i < 0 ? null : { text: partial.slice(0, i), pending: true };
  }

  function bodyLabel(L) { return L.lang === 'hi' ? 'विषय: ' : 'Subject: '; }

  function toText(L) {
    var out = [];
    var blk = function (a) { if (a && a.length) out.push(a.join('\n')); };
    if (L.kind === 'formal' && L.lang !== 'hi') { blk(L.sender); if (L.date) out.push(L.date); blk(L.receiver); }
    else { blk(L.sender); if (L.date) out.push(L.date); blk(L.receiver); }
    if (L.subject) out.push(bodyLabel(L) + L.subject);
    if (L.salutation) out.push(L.salutation);
    L.body.forEach(function (p) { out.push(p); });
    out.push([L.closing, L.name].filter(Boolean).join('\n'));
    return out.filter(Boolean).join('\n\n');
  }

  /* ------------------------------------------------------------ render */
  function esc(s) { return window.AskSanitize ? window.AskSanitize.text(s) : String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  // Kaun sa hissa daayein, kaun sa baayein: English formal = sab baayein (full block);
  // informal aur Hindi = sender + date daayein
  function layout(L) {
    var rightTop = L.kind === 'informal' || L.lang === 'hi';
    var rightClose = L.kind === 'informal' || L.lang === 'hi';
    return { rightTop: rightTop, rightClose: rightClose };
  }

  var PAPER_CSS =
    '.al-paper{background:#fffdf7;color:#1b1b1b;border-radius:10px;padding:18px 18px 20px;font-family:Georgia,"Times New Roman","Noto Serif Devanagari","Noto Sans Devanagari",serif;font-size:14px;line-height:1.65;white-space:normal;word-break:break-word;box-shadow:inset 0 0 0 1px rgba(0,0,0,.06)}' +
    '.al-paper p{margin:0 0 10px}.al-paper .al-gap{margin-bottom:12px}' +
    '.al-paper .al-r{text-align:right}.al-paper .al-l{text-align:left}' +
    '.al-paper .al-sub{font-weight:700;text-align:center;text-decoration:underline;text-underline-offset:3px;margin:4px 0 12px}' +
    '.al-paper .al-body{text-align:justify;text-indent:1.4em}' +
    '.al-paper .al-sign{margin-top:14px}';

  function css() {
    if (document.getElementById('al-style')) return;
    var s = document.createElement('style'); s.id = 'al-style';
    s.textContent =
      '.msg.bot.al-msg{max-width:96%;width:100%;padding:8px !important;background:transparent !important;border:0 !important;box-shadow:none !important;white-space:normal}' +
      '.al-card{border:1px solid rgba(56,189,248,.35);background:rgba(15,23,42,.55);border-radius:14px;padding:10px;color:#e0e7ff}' +
      '.al-head{display:flex;align-items:center;gap:8px;margin:0 2px 8px;font-size:12px;font-weight:800;letter-spacing:.3px;color:#7dd3fc}' +
      '.al-pill{font-size:10px;font-weight:800;padding:2px 9px;border-radius:99px;background:rgba(56,189,248,.16);border:1px solid rgba(56,189,248,.4);color:#bae6fd}' +
      '.al-pill.informal{background:rgba(52,211,153,.14);border-color:rgba(52,211,153,.45);color:#a7f3d0}' +
      '.al-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}' +
      '.al-btn{font:inherit;font-size:12px;font-weight:700;padding:7px 11px;border-radius:8px;border:1px solid rgba(125,211,252,.4);background:rgba(56,189,248,.12);color:#e0f2fe;cursor:pointer}' +
      '.al-btn:active{transform:scale(.97)}.al-btn.main{background:linear-gradient(135deg,#0284c7,#0369a1);border-color:transparent;color:#fff}' +
      PAPER_CSS;
    document.head.appendChild(s);
  }

  function p(cls, text) { var e = document.createElement('p'); if (cls) e.className = cls; e.textContent = text; return e; }
  function block(parent, arr, cls) {
    if (!arr || !arr.length) return;
    var e = document.createElement('p'); e.className = 'al-gap ' + cls;
    arr.forEach(function (ln, i) { if (i) e.appendChild(document.createElement('br')); e.appendChild(document.createTextNode(ln)); });
    parent.appendChild(e);
  }

  function buildPaper(L) {
    var lay = layout(L);
    var top = lay.rightTop ? 'al-r' : 'al-l';
    var paper = document.createElement('div'); paper.className = 'al-paper';
    block(paper, L.sender, top);
    if (L.date) paper.appendChild(p('al-gap ' + top, L.date));
    block(paper, L.receiver, 'al-l');
    if (L.subject) paper.appendChild(p('al-sub', bodyLabel(L) + L.subject));
    if (L.salutation) paper.appendChild(p('al-gap al-l', L.salutation));
    L.body.forEach(function (t) { paper.appendChild(p('al-body', t)); });
    var sign = document.createElement('p'); sign.className = 'al-sign ' + (lay.rightClose ? 'al-r' : 'al-l');
    [L.closing, L.name].filter(Boolean).forEach(function (ln, i) { if (i) sign.appendChild(document.createElement('br')); sign.appendChild(document.createTextNode(ln)); });
    paper.appendChild(sign);
    return paper;
  }

  function printLetter(L) {
    var paper = buildPaper(L);
    var html = '<!doctype html><html><head><meta charset="utf-8"><title>' + esc(L.subject || 'Letter') + '</title><style>@page{margin:18mm}body{margin:0;background:#fff}' +
      PAPER_CSS.replace(/box-shadow:[^;}]*;?/g, '').replace('font-size:14px', 'font-size:13pt') + '.al-paper{padding:0;border-radius:0;background:#fff}</style></head><body>' + paper.outerHTML + '</body></html>';
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    var d = f.contentWindow.document; d.open(); d.write(html); d.close();
    setTimeout(function () {
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {}
      setTimeout(function () { f.remove(); }, 4000);
    }, 350);
  }

  function copyText(txt, btn) {
    var done = function () { var o = btn.textContent; btn.textContent = '✓ Copied'; setTimeout(function () { btn.textContent = o; }, 1500); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, fallback);
    else fallback();
    function fallback() {
      var t = document.createElement('textarea'); t.value = txt; t.style.cssText = 'position:fixed;opacity:0';
      document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (e) {}
      t.remove(); done();
    }
  }

  function convertRequest(L) {
    var to = L.kind === 'formal' ? 'Informal' : 'Formal';
    var label = 'Is letter ko ' + to + ' letter me badlo' + (L.lang === 'hi' ? ' (Hindi me)' : '');
    var prompt = label + '\n\nAbhi wala letter:\n' + toText(L);
    return { label: label, prompt: prompt };
  }

  function mount(L) {
    var chat = document.getElementById('chatWindow') || document.getElementById('answerHistory');
    if (!chat || !L) return null;
    css();
    state.recent = true; state.last = L;
    var m = document.createElement('div'); m.className = 'msg bot al-msg';
    var card = document.createElement('div'); card.className = 'al-card';

    var head = document.createElement('div'); head.className = 'al-head';
    head.appendChild(document.createTextNode('✉️ ' + (L.kind === 'formal' ? 'Formal Letter' : 'Informal Letter')));
    var pill = document.createElement('span'); pill.className = 'al-pill ' + L.kind; pill.textContent = L.lang === 'hi' ? 'हिन्दी' : 'English';
    head.appendChild(pill);
    card.appendChild(head);
    card.appendChild(buildPaper(L));

    var row = document.createElement('div'); row.className = 'al-row';
    var mk = function (cls, label, fn) { var b = document.createElement('button'); b.type = 'button'; b.className = 'al-btn ' + cls; b.textContent = label; b.onclick = function (e) { e.stopPropagation(); fn(b); }; row.appendChild(b); return b; };
    mk('main', '⧉ Copy', function (b) { copyText(toText(L), b); });
    mk('', '⬇ PDF', function () { printLetter(L); });
    mk('', '⇄ ' + (L.kind === 'formal' ? 'Informal me badlo' : 'Formal me badlo'), function () {
      var r = convertRequest(L);
      if (typeof api.onConvert === 'function') api.onConvert(r.label, r.prompt);
    });
    card.appendChild(row);
    m.appendChild(card);
    chat.appendChild(m);
    chat.scrollTop = chat.scrollHeight;
    return m;
  }

  var api = {
    wants: wants, hint: hint, extract: extract, mount: mount, toText: toText, cut: cut,
    note: function (hasLetter) { state.recent = !!hasLetter; },   // js/ask-chat.js: har jawab ke baad
    onConvert: null
  };
  window.AskLetters = api;
})();
