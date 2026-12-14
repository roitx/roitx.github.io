/* js/math-utils.js : generators (admin-*) aur readers (pyq-reader, flashcard-reader, take-test) ka common math/bilingual helper.
   Kaam:
   1) fixEscapes : JSON me galat escape hone se bigde LaTeX (\frac -> form-feed, \times -> tab ...) ko theek karta hai
   2) autoMath   : plain text jaise E_i, x^2 ko $E_{i}$, $x^{2}$ bana deta hai (jo $...$ ke bahar ho)
   3) prep       : fixEscapes + autoMath (display se pehle)
   4) splitBilingual / ensureMath : purane "English / हिंदी" cards ko sahi tarah tod'ta hai, formula ko '/' se nahi todta,
      aur Hindi/English dono taraf formula dikhata hai
   5) deepFix    : poore JSON object ke saare strings par fixEscapes (generator save karne se pehle)  */
(function (root) {
  'use strict';
  var DEV = /[\u0900-\u097F]/;
  // math ($$..$$, $..$, \(..\), \[..\]) ya HTML tag ya baaki text
  var TOK = /(\$\$[\s\S]+?\$\$|\$[^$\n]+?\$|\\\([\s\S]+?\\\)|\\\[[\s\S]+?\\\]|<[^>]+>)/g;

  function tokenize(str) {
    var out = [], last = 0, m;
    TOK.lastIndex = 0;
    while ((m = TOK.exec(str))) {
      if (m.index > last) out.push({ t: 'text', s: str.slice(last, m.index) });
      var s = m[0];
      out.push({ t: s.charAt(0) === '<' ? 'tag' : 'math', s: s });
      last = m.index + s.length;
    }
    if (last < str.length) out.push({ t: 'text', s: str.slice(last) });
    return out;
  }

  // JSON me "\f" (form-feed), "\t" (tab) aadi ban chuke LaTeX commands ko wapas
  function repairCtrl(s, inMath) {
    s = s.replace(/\x0c/g, '\\f').replace(/\x08/g, '\\b').replace(/\x0b/g, '\\v');
    if (inMath) {
      s = s.replace(/\x09/g, '\\t').replace(/\x0d/g, '\\r');
      s = s.replace(/\n(?=eq\b|abla\b|ewline\b|u\b|ot\b|ot[a-z]*\b)/g, '\\n');
    } else {
      s = s.replace(/\x09(?=imes\b|heta\b|ext\{|an\b|au\b|o\b|ilde\b|riangle\b)/g, '\\t')
           .replace(/\x0d(?=ho\b|ight\b|ightarrow\b)/g, '\\r');
    }
    return s;
  }

  // MathJax $...$ ka ant tabhi maanta hai jab { } barabar ho. AI kabhi "\\{{E_1, ..., E_n\\}" jaisa likh deta hai
  // (ek { bina band hue) aur poora formula kaccha text dikhne lagta hai. Bina jode ya bina band hue { } hata do.
  function balanceBraces(s) {
    var stack = [], drop = {}, i, c, any = false;
    for (i = 0; i < s.length; i++) {
      c = s.charAt(i);
      if (c === '\\') { i++; continue; }                 // \{ aur \} asli brace hain, inhe mat gino
      if (c === '{') stack.push(i);
      else if (c === '}') { if (stack.length) stack.pop(); else { drop[i] = 1; any = true; } }
    }
    for (i = 0; i < stack.length; i++) { drop[stack[i]] = 1; any = true; }
    if (!any) return s;
    var out = '';
    for (i = 0; i < s.length; i++) if (!drop[i]) out += s.charAt(i);
    return out;
  }

  function fixEscapes(str) {
    if (typeof str !== 'string' || !str) return str;
    if (!/[\x00-\x1f]/.test(str) && str.indexOf('$') === -1) return str;
    // "\neq", "\nabla", "\newline" ka '\n' asli newline ban gaya ho (jo inline $...$ me aa hi nahi sakta)
    if (str.indexOf('$') !== -1) str = str.replace(/([^\s])\n(?=(?:eq|abla|ewline)\b)/g, '$1\\n');
    return tokenize(str).map(function (p) {
      if (p.t === 'tag') return p.s;
      if (p.t === 'math') return balanceBraces(repairCtrl(p.s, true));
      return repairCtrl(p.s, false);
    }).join('');
  }

  // $ ke bahar wale plain text me E_i, P(E_n), x^2 jaise ko LaTeX bana do
  function autoMath(str) {
    if (typeof str !== 'string' || !str) return str;
    return tokenize(str).map(function (p) {
      if (p.t !== 'text') return p.s;
      return p.s
        .replace(/(^|[^A-Za-z0-9\\])([A-Za-z]{1,2})_(\{[^}]{1,12}\}|[A-Za-z0-9]{1,3})(?![A-Za-z0-9_])/g, function (m, pre, b, sub) {
          return pre + '$' + b + '_{' + sub.replace(/^\{|\}$/g, '') + '}$';
        })
        .replace(/(^|[^A-Za-z0-9\\])([A-Za-z0-9])\^(\{[^}]{1,12}\}|-?[A-Za-z0-9]{1,3})(?![A-Za-z0-9])/g, function (m, pre, b, sup) {
          return pre + '$' + b + '^{' + sup.replace(/^\{|\}$/g, '') + '}$';
        });
    }).join('');
  }

  // Bina $ ke likha LaTeX (jaise option "\frac{4}{25}") ko $...$ me daalo.
  // Sirf formula ho to poori string, shabdon ke saath mila ho to sirf formula wala hissa.
  var BR = '\\{(?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*\\}';
  var ATOM = '\\\\[a-zA-Z]+(?:' + BR + '|\\[[^\\]]*\\])*(?:[_^](?:' + BR + '|[A-Za-z0-9]))*';
  var RUN = new RegExp(ATOM + '(?:\\s*[-+=*/<>]\\s*(?:' + ATOM + '|\\d+(?:\\.\\d+)?|[A-Za-z])(?:[_^](?:' + BR + '|[A-Za-z0-9]))*|\\s*' + ATOM + ')*', 'g');
  function wrapBare(str) {
    if (typeof str !== 'string' || !str || str.indexOf('$') !== -1) return str;
    if (!/\\[a-zA-Z]{2,}/.test(str)) return str;                       // koi LaTeX command hi nahi
    var rest = str.replace(new RegExp(ATOM, 'g'), ' ').replace(/[{}]/g, ' ');
    var words = rest.split(/[^A-Za-z\u0900-\u097F]+/).filter(function (w) { return w.length >= 3 || DEV.test(w); });
    if (!words.length) return '$' + str.trim() + '$';                     // sirf formula
    return str.replace(RUN, function (m) { return '$' + m.trim() + '$'; });
  }

  // Lines (\n ya <br> se alag) par alag-alag wrapBare: ek line me $ ho to baaki lines ka bina-$ LaTeX na chhute
  function wrapBareLines(str) {
    if (typeof str !== 'string' || !str) return str;
    return str.split(/(<br\s*\/?>|\n)/i).map(function (part, i) { return i % 2 ? part : wrapBare(part); }).join('');
  }

  function prep(str) { return autoMath(wrapBareLines(fixEscapes(str))); }

  // text se math segments nikal kar placeholders me rakho (markdown regex math ko na bigade), phir wapas
  function stash(str) {
    var saved = [];
    var text = tokenize(str || '').map(function (p) {
      if (p.t === 'math') { saved.push(p.s); return '\uE000' + (saved.length - 1) + '\uE001'; }
      return p.s;
    }).join('');
    return {
      text: text,
      restore: function (t) { return String(t).replace(/\uE000(\d+)\uE001/g, function (m, n) { return saved[+n]; }); }
    };
  }

  function mathParts(str) {
    return tokenize(str || '').filter(function (p) { return p.t === 'math'; }).map(function (p) { return p.s; });
  }

  // "English / हिंदी" ko todo, par $...$ ya <tag> ke andar wale '/' ko nahi
  function splitBilingual(text) {
    text = String(text == null ? '' : text);
    var parts = tokenize(text), pos = 0, cand = [], i, j;
    for (i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.t === 'text') {
        for (j = 0; j < p.s.length; j++) {
          if (p.s.charAt(j) === '/') cand.push({ at: pos + j, prev: p.s.charAt(j - 1), next: p.s.charAt(j + 1) });
        }
      }
      pos += p.s.length;
    }
    var pick = null;
    for (i = 0; i < cand.length && !pick; i++) {                      // " / " (dono taraf space)
      if (/\s/.test(cand[i].prev || ' ') && /\s/.test(cand[i].next || ' ')) pick = cand[i];
    }
    for (i = 0; i < cand.length && !pick; i++) {                      // '/' ke baad Devanagari
      if (DEV.test(text.slice(cand[i].at + 1, cand[i].at + 4))) pick = cand[i];
    }
    if (!pick) return { en: text.trim(), hi: '', single: true };
    return { en: text.slice(0, pick.at).trim(), hi: text.slice(pick.at + 1).trim() };
  }

  // Ek taraf formula ho aur doosri taraf na ho to wahi formula doosri taraf bhi jod do
  function ensureMath(en, hi) {
    var me = mathParts(en), mh = mathParts(hi);
    if (me.length && !mh.length && hi) hi = hi + '<br>' + me.join(' ');
    else if (mh.length && !me.length && en) en = en + '<br>' + mh.join(' ');
    return { en: en, hi: hi };
  }

  function deepFix(o) {
    if (typeof o === 'string') return fixEscapes(o);
    if (Array.isArray(o)) return o.map(deepFix);
    if (o && typeof o === 'object') { var r = {}; Object.keys(o).forEach(function (k) { r[k] = deepFix(o[k]); }); return r; }
    return o;
  }

  root.RoitxMath = {
    fixEscapes: fixEscapes, autoMath: autoMath, prep: prep, stash: stash,
    splitBilingual: splitBilingual, ensureMath: ensureMath, wrapBare: wrapBare, wrapBareLines: wrapBareLines, mathParts: mathParts, deepFix: deepFix
  };
})(typeof window !== 'undefined' ? window : this);
