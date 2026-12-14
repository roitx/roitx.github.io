/* =====================================================
   SOLVER.JS — HYBRID CHATBOT, QUEUE ENGINE & MODAL PANEL
   ===================================================== */

let userMsgCount = 0;    
let currentLanguage = 'hinglish'; 
let selectedSubject = 'General';
let selectedBase64Image = null; 
let cropperInstance = null;      

// ask-chat se aaya doubt: solver.html?q=mujhe trigonometry ke identities ratio me samjhao
// Page khulte hi ye message apne aap bhej diya jata hai (neeche autoSendIncomingPrompt).
const INCOMING_PROMPT = (function () {
  try {
    const q = new URLSearchParams(window.location.search).get('q');
    if (!q) return '';
    return q.replace(/<[^>]*>/g, ' ').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 300);
  } catch (e) { return ''; }
})();

let isDrawing = false;
let drawColor = '#ef4444'; 
let drawLineWidth = 4;
let strokeHistory = []; 

if (!window.supabaseClient) {
  console.error("❌ Supabase connection missing");
}

// =========================================================
// VOICE / TTS EXTENSION & PRELOAD ENGINE
// =========================================================

let currentUtterance = null;
let isSpeechEnabledGlobally = localStorage.getItem('roitx_speech_pref') !== null 
    ? localStorage.getItem('roitx_speech_pref') === 'true' 
    : true; 

window.activeSpeakerBtn = null;

let isAudioUnlocked = false;
let pendingGreetingText = null;
let windowActiveFirstSpeakerBtn = null;

function unlockAudioEngine() {
    if (isAudioUnlocked) return;
    if ('speechSynthesis' in window) {
        const dummyUtter = new SpeechSynthesisUtterance("");
        window.speechSynthesis.speak(dummyUtter);
        isAudioUnlocked = true;

        if (pendingGreetingText && windowActiveFirstSpeakerBtn) {
            speakText(pendingGreetingText, windowActiveFirstSpeakerBtn, true);
            pendingGreetingText = null;
        }
    }
}

window.addEventListener('click', unlockAudioEngine, { once: true });
window.addEventListener('touchstart', unlockAudioEngine, { once: true });
window.addEventListener('keydown', unlockAudioEngine, { once: true });

/* =====================================================
   VOICE: math ko bolne layak shabdon me badalna
   "$$T=\frac{2u\sin\theta}{g}$$" -> "T barabar 2 u sine theta by g"
   (bhasha ke hisaab se: Hinglish / Hindi / English)
   ===================================================== */
const SPEECH_WORDS = {
  hinglish: { eq:'barabar', plus:'plus', minus:'minus', times:'guna', div:'bhag', by:'by', over:'over', sq:'square', cu:'cube',
              pow:n=>`power ${n}`, inv:'inverse', sqrt:'square root', root:n=>`${n}th root`, deg:'degree', sub:'sub', vec:'vector',
              lt:'chhota', gt:'bada', le:'chhota ya barabar', ge:'bada ya barabar', ne:'barabar nahi', approx:'lagbhag barabar', pm:'plus minus',
              inf:'infinity', to:'tends to', imp:'isliye', sum:'summation', int:'integral', pct:'percent', fact:'factorial', dots:'aur aage', per:'per' },
  en:       { eq:'equals', plus:'plus', minus:'minus', times:'times', div:'divided by', by:'by', over:'over', sq:'squared', cu:'cubed',
              pow:n=>`to the power ${n}`, inv:'inverse', sqrt:'square root of', root:n=>`${n}th root of`, deg:'degrees', sub:'sub', vec:'vector',
              lt:'less than', gt:'greater than', le:'less than or equal to', ge:'greater than or equal to', ne:'not equal to', approx:'approximately equal to', pm:'plus or minus',
              inf:'infinity', to:'tends to', imp:'therefore', sum:'summation', int:'integral', pct:'percent', fact:'factorial', dots:'and so on', per:'per' },
  hi:       { eq:'बराबर', plus:'जमा', minus:'घटा', times:'गुणा', div:'भाग', by:'बटा', over:'बटा', sq:'का वर्ग', cu:'का घन',
              pow:n=>`घात ${n}`, inv:'इन्वर्स', sqrt:'वर्गमूल', root:n=>`${n} वाँ मूल`, deg:'डिग्री', sub:'सब', vec:'सदिश',
              lt:'से छोटा', gt:'से बड़ा', le:'छोटा या बराबर', ge:'बड़ा या बराबर', ne:'बराबर नहीं', approx:'लगभग बराबर', pm:'प्लस माइनस',
              inf:'अनंत', to:'की ओर जाता है', imp:'इसलिए', sum:'योग', int:'इंटीग्रल', pct:'प्रतिशत', fact:'फैक्टोरियल', dots:'और आगे', per:'प्रति' }
};
const GREEK_EN = { alpha:'alpha', beta:'beta', gamma:'gamma', delta:'delta', Delta:'delta', epsilon:'epsilon', varepsilon:'epsilon', theta:'theta', Theta:'theta',
  lambda:'lambda', Lambda:'lambda', mu:'mu', nu:'nu', pi:'pi', rho:'rho', sigma:'sigma', Sigma:'sigma', tau:'tau', phi:'phi', varphi:'phi', Phi:'phi',
  omega:'omega', Omega:'omega', eta:'eta', kappa:'kappa', zeta:'zeta', psi:'psi', chi:'chi', Gamma:'gamma', hbar:'h bar', ell:'l' };
const GREEK_HI = { alpha:'अल्फा', beta:'बीटा', gamma:'गामा', Gamma:'गामा', delta:'डेल्टा', Delta:'डेल्टा', epsilon:'एप्सिलॉन', varepsilon:'एप्सिलॉन', theta:'थीटा', Theta:'थीटा',
  lambda:'लैम्ब्डा', Lambda:'लैम्ब्डा', mu:'म्यू', nu:'न्यू', pi:'पाई', rho:'रो', sigma:'सिग्मा', Sigma:'सिग्मा', tau:'टाउ', phi:'फाई', varphi:'फाई', Phi:'फाई',
  omega:'ओमेगा', Omega:'ओमेगा', eta:'ईटा', kappa:'कप्पा', zeta:'ज़ीटा', psi:'साई', chi:'काई', hbar:'एच बार', ell:'एल' };
const TRIG_EN = { sin:'sine', cos:'cosine', tan:'tangent', cot:'cotangent', sec:'secant', csc:'cosecant', cosec:'cosecant',
  sinh:'sinh', cosh:'cosh', tanh:'tanh', log:'log', ln:'natural log', exp:'exponential', lim:'limit', max:'maximum', min:'minimum' };
const TRIG_HI = { sin:'साइन', cos:'कॉस', tan:'टैन', cot:'कॉट', sec:'सेक', csc:'कोसेक', cosec:'कोसेक',
  sinh:'साइन एच', cosh:'कॉस एच', tanh:'टैन एच', log:'लॉग', ln:'नेचुरल लॉग', exp:'एक्सपोनेंशियल', lim:'लिमिट', max:'मैक्सिमम', min:'मिनिमम' };

function texToSpeech(tex, lang) {
  const W = SPEECH_WORDS[lang] || SPEECH_WORDS.hinglish;
  const GREEK = lang === 'hi' ? GREEK_HI : GREEK_EN;
  const TRIG = lang === 'hi' ? TRIG_HI : TRIG_EN;

  const SYM = {
    times: W.times, cdot: W.times, ast: W.times, div: W.div, pm: W.pm, mp: 'minus plus',
    leq: W.le, le: W.le, geq: W.ge, ge: W.ge, neq: W.ne, ne: W.ne, approx: W.approx, sim: W.approx, equiv: W.eq, propto: lang === 'hi' ? 'समानुपाती' : 'proportional to',
    infty: W.inf, rightarrow: W.to, to: W.to, Rightarrow: W.imp, implies: W.imp, leftrightarrow: W.eq, therefore: W.imp,
    circ: W.deg, degree: W.deg, angle: lang === 'hi' ? 'कोण' : 'angle', perp: lang === 'hi' ? 'लंब' : 'perpendicular to', parallel: lang === 'hi' ? 'समानांतर' : 'parallel to',
    partial: 'partial', nabla: 'nabla', sum: W.sum, int: W.int, prod: 'product', ldots: W.dots, cdots: W.dots, dots: W.dots, ldotp: ' ', prime: 'prime',
    in: lang === 'hi' ? 'में' : 'in', lt: W.lt, gt: W.gt, '%': W.pct, 'neq': W.ne
  };
  const SPACE_CMDS = new Set([',', ';', ':', '!', ' ', 'quad', 'qquad', 'left', 'right', 'displaystyle', 'textstyle', 'big', 'Big', 'bigg', 'limits', 'nolimits', 'hspace', 'vspace', '|', '.', 'bigl', 'bigr', 'Bigl', 'Bigr']);
  const TEXT_CMDS = new Set(['text', 'mathrm', 'mathbf', 'textbf', 'mathit', 'textit', 'operatorname', 'mbox', 'boldsymbol', 'mathcal', 'bf', 'rm']);
  const ESCAPED = { '%': W.pct, '$': '', '&': '', '_': ' ', '{': ' ', '}': ' ', '#': ' ' };

  function readGroup(str, pos) {
    while (str[pos] === ' ') pos++;
    if (str[pos] === '{') {
      let depth = 1, j = pos + 1;
      while (j < str.length && depth) { if (str[j] === '{') depth++; else if (str[j] === '}') depth--; j++; }
      return [str.slice(pos + 1, depth ? j : j - 1), j];
    }
    if (str[pos] === '\\') { const m = str.slice(pos).match(/^\\([a-zA-Z]+|.)/); return m ? [m[0], pos + m[0].length] : ['', pos + 1]; }
    return [str[pos] || '', pos + 1];
  }
  const simple = x => x.trim().split(/\s+/).filter(Boolean).length <= 2;
  function fracSpeech(n, d) {
    n = n.trim(); d = d.trim();
    if (lang === 'hi') return `, ${n} ${W.by} ${d} ,`;
    return simple(n) && simple(d) ? `${n} ${W.by} ${d}` : `, ${n} , ${W.over} , ${d} ,`;
  }
  function powSpeech(a) {
    const t = a.trim();
    if (t === '2') return W.sq;
    if (t === '3') return W.cu;
    if (t === '\\circ' || t === 'circ' || t === '∘' || t === '°') return W.deg;
    if (t === '-1' || t === '−1') return W.inv;
    if (t === '\\prime' || t === "'") return 'prime';
    return W.pow(conv(t));
  }

  function conv(str) {
    let out = '', p = 0;
    while (p < str.length) {
      const ch = str[p];
      if (ch === '\\') {
        const m = str.slice(p).match(/^\\([a-zA-Z]+|.)/);
        if (!m) { p++; continue; }
        const cmd = m[1]; p += m[0].length;
        if (/^(?:d|t)?frac$/.test(cmd)) {
          const [a, p1] = readGroup(str, p); const [b, p2] = readGroup(str, p1); p = p2;
          out += ' ' + fracSpeech(conv(a), conv(b)) + ' '; continue;
        }
        if (cmd === 'sqrt') {
          let idx = '';
          if (str[p] === '[') { const e = str.indexOf(']', p); if (e > -1) { idx = str.slice(p + 1, e); p = e + 1; } }
          const [a, p1] = readGroup(str, p); p = p1;
          const body = conv(a).trim();
          const head = idx ? (idx.trim() === '3' ? (lang === 'hi' ? 'घनमूल' : 'cube root of') : W.root(conv(idx).trim())) : W.sqrt;
          out += ' ' + head + ' ' + (simple(body) ? body : `, ${body} ,`) + ' '; continue;
        }
        if (TEXT_CMDS.has(cmd)) { const [a, p1] = readGroup(str, p); p = p1; out += ' ' + conv(a) + ' '; continue; }
        if (cmd === 'vec' || cmd === 'overrightarrow' || cmd === 'mathbf' || cmd === 'hat' || cmd === 'bar' || cmd === 'overline') {
          const [a, p1] = readGroup(str, p); p = p1;
          out += ' ' + (cmd === 'hat' ? (lang === 'hi' ? 'हैट' : 'hat') : (cmd === 'bar' || cmd === 'overline') ? (lang === 'hi' ? 'बार' : 'bar') : W.vec) + ' ' + conv(a) + ' '; continue;
        }
        if (cmd === 'binom') { const [a, p1] = readGroup(str, p); const [b, p2] = readGroup(str, p1); p = p2; out += ` ${conv(a)} choose ${conv(b)} `; continue; }
        if (SPACE_CMDS.has(cmd)) { out += ' '; continue; }
        if (cmd === '\\') { out += ' , '; continue; }
        if (Object.prototype.hasOwnProperty.call(ESCAPED, cmd)) { out += ' ' + ESCAPED[cmd] + ' '; continue; }
        if (GREEK[cmd] !== undefined) { out += ' ' + GREEK[cmd] + ' '; continue; }
        if (TRIG[cmd] !== undefined) { out += ' ' + TRIG[cmd] + ' '; continue; }
        if (SYM[cmd] !== undefined) { out += ' ' + SYM[cmd] + ' '; continue; }
        out += ' ' + cmd + ' '; continue;          // unknown command: uska naam hi bol do
      }
      if (ch === '^') { p++; const [a, p1] = readGroup(str, p); p = p1; out += ' ' + powSpeech(a) + ' '; continue; }
      if (ch === '_') { p++; const [a, p1] = readGroup(str, p); p = p1; out += ' ' + W.sub + ' ' + conv(a) + ' '; continue; }
      if (ch === '{' || ch === '}') { p++; continue; }
      if (ch === '=') { out += ' ' + W.eq + ' '; p++; continue; }
      if (ch === '+') { out += ' ' + W.plus + ' '; p++; continue; }
      if (ch === '-' || ch === '−') { out += ' ' + W.minus + ' '; p++; continue; }
      if (ch === '*') { out += ' ' + W.times + ' '; p++; continue; }
      if (ch === '/') { out += ' ' + W.by + ' '; p++; continue; }
      if (ch === '<') { out += ' ' + W.lt + ' '; p++; continue; }
      if (ch === '>') { out += ' ' + W.gt + ' '; p++; continue; }
      if (ch === '!') { out += ' ' + W.fact + ' '; p++; continue; }
      if (ch === '%') { out += ' ' + W.pct + ' '; p++; continue; }
      if (ch === '(' || ch === ')' || ch === '[' || ch === ']' || ch === '|') { out += ' '; p++; continue; }
      if (ch === ',') { out += ' , '; p++; continue; }
      out += ch; p++;
    }
    return out;
  }
  return conv(String(tex || '')).replace(/\s+/g, ' ').replace(/\s+,/g, ',').trim();
}

function cleanTextForNaturalSpeech(text) {
  if (!text) return "";
  let clean = String(text);
  const lang = (typeof currentLanguage !== 'undefined' && SPEECH_WORDS[currentLanguage]) ? currentLanguage : 'hinglish';

  // 1) Math: $$..$$, \[..\], \(..\), $..$ ko bolne layak shabdon me badlo (HTML tags hatane se PEHLE, kyunki math me < > ho sakta hai)
  const say = (m, x) => ' , ' + texToSpeech(x, lang) + ' , ';
  clean = clean
    .replace(/\$\$([\s\S]+?)\$\$/g, say)
    .replace(/\\\[([\s\S]+?)\\\]/g, say)
    .replace(/\\\(([\s\S]+?)\\\)/g, say)
    .replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, say);

  // 2) HTML tags
  clean = clean.replace(/<[^>]*>?/gm, '');

  // 3) Jawab ka header ("💡 Solution / Answer:") aur emoji nahi bolne
  clean = clean.replace(/^\s*(?:\p{Extended_Pictographic}\uFE0F?\s*)?Solution\s*\/\s*Answer\s*:?\s*/iu, '');
  clean = clean.replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, ' ');

  // 4) Render ho chuke math ke unicode symbols (MathJax text copy hone par) bhi bolne layak karo
  const W = SPEECH_WORDS[lang];
  const U = { '²': ' ' + W.sq + ' ', '³': ' ' + W.cu + ' ', '×': ' ' + W.times + ' ', '÷': ' ' + W.div + ' ', '√': ' ' + W.sqrt + ' ', '°': ' ' + W.deg + ' ',
    '≤': ' ' + W.le + ' ', '≥': ' ' + W.ge + ' ', '≠': ' ' + W.ne + ' ', '≈': ' ' + W.approx + ' ', '→': ' ' + W.to + ' ', '∞': ' ' + W.inf + ' ', '±': ' ' + W.pm + ' ',
    'θ': ' ' + (lang === 'hi' ? 'थीटा' : 'theta') + ' ', 'π': ' ' + (lang === 'hi' ? 'पाई' : 'pi') + ' ', 'Δ': ' ' + (lang === 'hi' ? 'डेल्टा' : 'delta') + ' ',
    'α': ' ' + (lang === 'hi' ? 'अल्फा' : 'alpha') + ' ', 'β': ' ' + (lang === 'hi' ? 'बीटा' : 'beta') + ' ', 'λ': ' ' + (lang === 'hi' ? 'लैम्ब्डा' : 'lambda') + ' ',
    'μ': ' ' + (lang === 'hi' ? 'म्यू' : 'mu') + ' ', 'ω': ' ' + (lang === 'hi' ? 'ओमेगा' : 'omega') + ' ', 'Ω': ' ' + (lang === 'hi' ? 'ओमेगा' : 'omega') + ' ',
    'φ': ' ' + (lang === 'hi' ? 'फाई' : 'phi') + ' ', 'σ': ' ' + (lang === 'hi' ? 'सिग्मा' : 'sigma') + ' ', 'ρ': ' ' + (lang === 'hi' ? 'रो' : 'rho') + ' ',
    '=': ' ' + W.eq + ' ', '+': ' ' + W.plus + ' ', '−': ' ' + W.minus + ' ' };
  clean = clean.replace(/[²³×÷√°≤≥≠≈→∞±θπΔαβλμωΩφσρ=+−]/g, ch => U[ch] || ch);
  clean = clean.replace(/(\s)-(\s)/g, '$1' + W.minus + '$2');      // "a - b" -> "a minus b" (words ke beech ka hyphen nahi)

  // 5) Bachi hui markdown / symbols
  clean = clean.replace(/[\*\$\#\&\_\{\}\[\]\\\^\%\~`]/g, ' ');
  return clean.replace(/\s+/g, ' ').trim();
}

function stopCurrentSpeech() {
  if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
  }
  if (window.activeSpeakerBtn) {
      window.activeSpeakerBtn.classList.remove('speaking');
      window.activeSpeakerBtn = null;
  }
}

function speakText(rawText, btnElement, forcePlay = false) {
    if (!('speechSynthesis' in window)) return;

    try {
        window.speechSynthesis.cancel();
        if (!isSpeechEnabledGlobally && !forcePlay) return;

        const plainText = cleanTextForNaturalSpeech(rawText);
        if (!plainText) return;

        currentUtterance = new SpeechSynthesisUtterance(plainText);
        currentUtterance.rate = 1.0; 
        currentUtterance.pitch = 1.0; 
        currentUtterance.lang = currentLanguage === 'hi' ? 'hi-IN' : 'en-IN';

        if (btnElement) {
            if (window.activeSpeakerBtn && window.activeSpeakerBtn !== btnElement) {
                window.activeSpeakerBtn.classList.remove('speaking');
            }
            btnElement.classList.add('speaking');
            window.activeSpeakerBtn = btnElement;
        }

        currentUtterance.onend = () => {
            if (btnElement) btnElement.classList.remove('speaking');
            if (window.activeSpeakerBtn === btnElement) window.activeSpeakerBtn = null;
        };

        currentUtterance.onerror = () => {
            window.speechSynthesis.cancel();
            if (btnElement) btnElement.classList.remove('speaking');
            if (window.activeSpeakerBtn === btnElement) window.activeSpeakerBtn = null;
        };

        setTimeout(() => {
            window.speechSynthesis.speak(currentUtterance);
        }, 200);

    } catch (err) {
        if (btnElement) btnElement.classList.remove('speaking');
    }
}

/* =====================================================
   TOAST NOTIFICATION POPUP (FOR THUMBS UP/DOWN)
   ===================================================== */
function showToast(message) {
  let toast = document.getElementById("roitxToastPopup");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "roitxToastPopup";
    toast.style.cssText = `
      position: fixed; bottom: 30px; left: 50%; transform: translateX(-50%) translateY(20px);
      background: var(--surface); border: 1px solid var(--border); color: var(--text);
      padding: 10px 20px; border-radius: 30px; font-size: 13px; font-weight: 600;
      box-shadow: 0 10px 25px rgba(0,0,0,0.5); z-index: 100000; opacity: 0;
      transition: all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275); backdrop-filter: blur(6px);
      display: flex; align-items: center; gap: 8px;
    `;
    document.body.appendChild(toast);
  }
  toast.innerHTML = `✨ ${message}`;
  toast.style.opacity = "1";
  toast.style.transform = "translateX(-50%) translateY(0)";

  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(-50%) translateY(20px)";
  }, 2500);
}

/* =====================================================
   APPEND CHAT MESSAGE (WITH TYPEWRITER, SPEAKER & FEEDBACK)
   ===================================================== */
window.appendChatMessage = function(htmlContent, type = "ai", showTime = true, enableTypewriter = false) {
  const container = document.getElementById("answerHistory");
  if (!container) return;

  const msgDiv = document.createElement("div");
  msgDiv.className = `chat-bubble ${type}`;
  
  const speakerBtn = document.createElement('button');
  const contentDiv = document.createElement("div");
  contentDiv.className = "msg-content-body";

  if (type === "ai") {
    const speakerOnSvg = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const speakerOffSvg = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    
    speakerBtn.className = 'msg-speaker-btn';
    speakerBtn.title = "Toggle Voice Output";
    speakerBtn.innerHTML = isSpeechEnabledGlobally ? speakerOnSvg : speakerOffSvg;
    speakerBtn.style.display = "none"; // Shuru me hidden rahega jab tak text complete n ho

    speakerBtn.onclick = (e) => {
        e.stopPropagation();
        if (window.speechSynthesis && window.speechSynthesis.speaking && window.activeSpeakerBtn === speakerBtn) {
            stopCurrentSpeech();
            isSpeechEnabledGlobally = false;
            localStorage.setItem('roitx_speech_pref', 'false');
            speakerBtn.innerHTML = speakerOffSvg;
        } else {
            isSpeechEnabledGlobally = true;
            localStorage.setItem('roitx_speech_pref', 'true');
            speakerBtn.innerHTML = speakerOnSvg;
            speakText(contentDiv.innerText || htmlContent, speakerBtn, true);
        }
    };
    msgDiv.appendChild(speakerBtn);
  }

  msgDiv.appendChild(contentDiv);

  // Thumbs Up / Down Bar for AI responses
  if (type === "ai") {
    const feedbackBar = document.createElement("div");
    feedbackBar.className = "msg-feedback-bar";
    feedbackBar.style.cssText = `
      display: flex; gap: 12px; align-items: center; margin-top: 10px; 
      padding-top: 6px; border-top: 1px solid rgba(255,255,255,0.08);
    `;

    const thumbsUpSvg = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>`;
    const thumbsDownSvg = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"></path></svg>`;

    const upBtn = document.createElement("button");
    upBtn.title = "Helpful";
    upBtn.innerHTML = thumbsUpSvg;
    upBtn.style.cssText = "background:transparent; border:none; color:var(--muted); cursor:pointer; display:flex; align-items:center; transition:color 0.2s;";
    upBtn.onmouseover = () => upBtn.style.color = "#4ade80";
    upBtn.onmouseout = () => upBtn.style.color = "var(--muted)";
    upBtn.onclick = () => showToast("Aapka bahut-bahut shukriya! Feedback recorded 👍");

    const downBtn = document.createElement("button");
    downBtn.title = "Not Helpful";
    downBtn.innerHTML = thumbsDownSvg;
    downBtn.style.cssText = "background:transparent; border:none; color:var(--muted); cursor:pointer; display:flex; align-items:center; transition:color 0.2s;";
    downBtn.onmouseover = () => downBtn.style.color = "#f87171";
    downBtn.onmouseout = () => downBtn.style.color = "var(--muted)";
    downBtn.onclick = () => showToast("Feedback note kar liya gaya hai. Isme sudhar kiya jayega 👎");

    feedbackBar.appendChild(upBtn);
    feedbackBar.appendChild(downBtn);
    msgDiv.appendChild(feedbackBar);
  }

  if (showTime) {
    const timeDiv = document.createElement("div");
    timeDiv.innerHTML = `<span class="chat-time">${getCurrentFormattedTime()}</span>`;
    msgDiv.appendChild(timeDiv);
  }

  container.appendChild(msgDiv);
  scrollToBottom();

  if (enableTypewriter && type === "ai") {
    let charIndex = 0;
    contentDiv.innerHTML = ""; 

    function typeWriter() {
        if (charIndex < htmlContent.length) {
            charIndex = Math.min(charIndex + 6, htmlContent.length); // Speed badha di gayi hai taaki text kate nahi
            contentDiv.innerHTML = htmlContent.substring(0, charIndex);
            scrollToBottom();
            setTimeout(typeWriter, 12);
        } else {
            contentDiv.innerHTML = htmlContent; 
            renderMathSafely(msgDiv);
            scrollToBottom();

            // Jab text poora type ho jaye, tabhi speaker button dikhe aur speech chale
            if (speakerBtn) {
              speakerBtn.style.display = "flex";
            }
            if (isSpeechEnabledGlobally) {
              const tempDiv = document.createElement("div");
              tempDiv.innerHTML = htmlContent;
              speakText(tempDiv.innerText || htmlContent, speakerBtn, true);
            }
        }
    }
    typeWriter();
  } else {
    contentDiv.innerHTML = htmlContent;
    renderMathSafely(msgDiv);
    if (speakerBtn) speakerBtn.style.display = "flex";
  }
};

/* =====================================================
   SVG ICONS LIBRARY & UTILITIES
   ===================================================== */
const SVG_ICONS = {
  math: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19l4-14 4 14 4-14 4 14"></path></svg>`,
  physics: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
  help: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"></path><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
  menu: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 14 4 9 9 4"></polyline><path d="M20 20v-7a4 4 0 0 0-4-4H4"></path></svg>`,
  refresh: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67"></path></svg>`,
  queue: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>`,
  home: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path><polyline points="9 22 9 12 15 12 15 22"></polyline></svg>`,
  lang: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="2" y1="12" x2="22" y2="12"></line><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z"></path></svg>`,
  admin: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2L11 13"></path><path d="M22 2l-7 20-4-9-9-4 20-7z"></path></svg>`
};

function getQuestion() {
  const el = document.getElementById("question");
  return el ? el.value.trim() : "";
}

function clearQuestionInput() {
  const el = document.getElementById("question");
  if (el) el.value = "";
}

function getCurrentFormattedTime() {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderMathSafely(element) {
  if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
    window.MathJax.typesetPromise([element]).catch((err) => console.warn("MathJax error:", err));
  } else if (window.MathJax && typeof window.MathJax.typeset === 'function') {
    window.MathJax.typeset([element]);
  }
}

function scrollToBottom() {
  const container = document.getElementById("answerHistory");
  if (container) {
    setTimeout(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    }, 100);
  }
}

/* ---- AI ka andar ka "plan / reasoning" jawab me aa jaye to hata do ----
   Kabhi kabhi bada AI jawab se pehle apna analysis likh deta hai, jaise:
     * User Query: "..."   * Context: ...   * Target Audience: ...   * Language: ...   * Format: ...
   Ye student ko nahi dikhna chahiye. Ye function shuru ke aise "label: value" lines hata deta hai
   (kam se kam 2 aise lines hon, ya pehli line "User Query" ho, tabhi) aur bacha hua jawab dedent kar deta hai. */
const LEAK_LABEL_RE = /^[\s>*+\-•◦▪●‣]*(?:\*\*|__)?\s*(?:user\s*(?:query|request|input|message|question)|query|request|question|context|target\s*audience|audience|language|output\s*format|format|constraints?|tone|style|task|goal|objective|plan|strategy|analysis|approach|instructions?|requirements?|role|persona|input|draft(?:ing)?(?:\s*\d+)?|thinking|thoughts?|reasoning|system\s*prompt|level)\s*(?:\*\*|__)?\s*[:：]/i;

function stripLeakedReasoning(raw) {
  let text = String(raw || '').replace(/\r\n?/g, '\n');

  // <think>...</think> (reasoning models): poora block, ya sirf band hone wala tag aaye to uske pehle ka sab
  text = text.replace(/<(think|thinking|reasoning)>[\s\S]*?<\/\1>/gi, '').replace(/^[\s\S]*?<\/(?:think|thinking|reasoning)>/i, '');

  const lines = text.split('\n');
  const indentOf = (l) => (l.match(/^[ \t]*/)[0].replace(/\t/g, '    ')).length;

  let i = 0;
  while (i < lines.length && !lines[i].trim()) i++;

  let j = i, metaCount = 0, lastMeta = -1, startsWithUser = false;
  while (j < lines.length) {
    const ln = lines[j];
    if (!ln.trim()) { j++; continue; }
    if (LEAK_LABEL_RE.test(ln)) {
      if (metaCount === 0 && /user\s*(?:query|request|input|message|question)/i.test(ln)) startsWithUser = true;
      metaCount++; lastMeta = j; j++; continue;
    }
    // label ki value agli line me wrap ho gayi ho (zyada indent, bullet/number nahi)
    if (lastMeta >= 0 && !lines.slice(lastMeta + 1, j).some(x => x.trim())) {
      if (indentOf(ln) > indentOf(lines[lastMeta]) && !/^\s*(?:[*+\-•◦▪●‣]|\d+[.)])\s/.test(ln)) { lastMeta = j; j++; continue; }
    }
    break;
  }

  if (metaCount < 2 && !(metaCount >= 1 && startsWithUser)) return text.trim();

  let rest = lines.slice(lastMeta + 1);
  while (rest.length && !rest[0].trim()) rest.shift();
  if (!rest.length) return text.trim();     // sirf plan nikla, jawab hi nahi: kuch mat kaato

  // Dedent: jawab plan ke nested bullet ke andar likha tha, use bahar nikaalo
  const base = indentOf(rest[0]);
  const bullet = rest[0].trim().match(/^([*+\-•◦▪●‣])\s+/);
  const childShift = base + (bullet ? 2 : 0);
  rest = rest.map((l, k) => {
    const ind = indentOf(l);
    const cut = k === 0 ? base : Math.min(ind, childShift);
    return l.replace(/\t/g, '    ').slice(Math.min(cut, ind));
  });
  if (bullet) rest[0] = rest[0].replace(/^([*+\-•◦▪●‣])\s+/, '');

  return rest.join('\n').trim();
}

/* ---- Markdown + Math: marked.parse math ke andar ka backslash/underscore kha jaata hai ----
   Jaise \[ ... \] -> [ ... ], \, -> ",", x_1 y_2 -> <em>. Isliye math ko pehle placeholder se
   bacha lete hain, marked chalate hain, phir asli TeX wapas rakh dete hain (MathJax use render karta hai). */
function renderMarkdownWithMath(text) {
  let t = String(text || '');
  const codes = [], maths = [];
  const escTex = x => x.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // 1) code ko alag rakho (andar ke $ ko math na samjhe)
  t = t.replace(/```[\s\S]*?```|`[^`\n]+`/g, m => { codes.push(m); return 'ZZCODE' + (codes.length - 1) + 'ZZ'; });

  // 2) math bachao
  const keep = (tex, display) => {
    maths.push({ tex: tex.trim(), display });
    return (display ? '\n\nZZMATH' : 'ZZMATH') + (maths.length - 1) + (display ? 'ZZ\n\n' : 'ZZ');
  };
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (m, x) => keep(x, true));
  t = t.replace(/\\\[([\s\S]+?)\\\]/g, (m, x) => keep(x, true));
  t = t.replace(/\\\(([\s\S]+?)\\\)/g, (m, x) => keep(x, false));
  // AI kabhi \[ ke bajay seedha [ ... ] likh deta hai (andar \text, \frac jaisa LaTeX ho to)
  t = t.replace(/(^|\n)[ \t]*\[\s*([^\n\[\]]*\\[a-zA-Z][^\n\[\]]*?)\s*\][ \t]*(?=\n|$)/g, (m, pre, x) => pre + keep(x, true));
  // inline $...$ (rupaye jaise "$5 aur $10" ko na chhede)
  t = t.replace(/(?<!\\)\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\d)/g, (m, x) => keep(x, false));

  // 3) math ke bahar bhaTka hua LaTeX spacing (\, \; \!) hatao, warna marked use "," bana deta hai
  t = t.replace(/\\[,;!]/g, ' ');

  // 4) code wapas
  t = t.replace(/ZZCODE(\d+)ZZ/g, (m, i) => codes[+i]);

  // 5) markdown -> html
  let html = (typeof marked !== 'undefined' && marked.parse) ? marked.parse(t) : t.replace(/\n/g, '<br>');

  // 6) math wapas (MathJax delimiters ke saath)
  html = html.replace(/ZZMATH(\d+)ZZ/g, (m, i) => {
    const o = maths[+i];
    if (!o) return m;
    return o.display ? '$$' + escTex(o.tex) + '$$' : '\\(' + escTex(o.tex) + '\\)';
  });
  return html;
}

function cleanAIResponse(rawText) {
  let text = rawText || "";
  // Asli solution "Step 1" / "Given" se shuru hota hai; usse pehle ka (soch-vichar wala) hissa hata do.
  // Sirf LINE ki shuruaat wale match maane jaate hain (vakya ke beech ka "given" nahi), aur
  // **, # jaise markdown markers saath rakhe jaate hain, taaki "**Step 1:**" toote nahi.
  if (/Step\s*1\b|चरण\s*1/i.test(text)) {
    const m = text.match(/^[ \t>*_#\-]*(?:Step\s*1\b|चरण\s*1|Given\b|दिया\s*गया)/im);
    if (m && m.index > 0) text = text.substring(m.index);
  }
  return text
    .replace(/I need to follow.*?\n/gi, "")
    .replace(/Let's look at.*?\n/gi, "")
    .replace(/Drafting response.*?\n/gi, "")
    .replace(/Strict instructions.*?\n/gi, "")
    .trim();
}

function getSessionId() {
  let sid = localStorage.getItem("solver_sid");
  if (!sid) {
    sid = crypto.randomUUID();
    localStorage.setItem("solver_sid", sid);
  }
  return sid;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

/* =====================================================
   MAIN AI SOLVE ENGINE
   ===================================================== */
async function solveWithAI(questionText, imageBase64 = null) {
  const loadingId = "loading-" + Date.now();
  appendChatMessage(`
    <div id="${loadingId}" class="typing-indicator">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>`, "ai", false, false);

  const sendBtn = document.getElementById("solveBtn");
  if (sendBtn) sendBtn.disabled = true;

  const SUPABASE_FUNCTION_URL = window.SUPABASE_FUNCTION_URL || "https://ktastwehnnqicriknewr.supabase.co/functions/v1/smart-task";
  const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0YXN0d2Vobm5xaWNyaWtuZXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNTk5NTEsImV4cCI6MjA4MDgzNTk1MX0.5_UvwaG0X8k_Emj-cMC0KjEqlvU6hgAt5IsHJdgARvk"; 

  let PROMPT = "";
  if (currentLanguage === 'en') {
    PROMPT = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. Solve step-by-step in English. Use LaTeX for math.`;
  } else if (currentLanguage === 'hi') {
    PROMPT = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. Solve in Hindi Devanagari script. Use LaTeX for math.`;
  } else {
    PROMPT = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. Solve in clean Hinglish. Use LaTeX for math.`;
  }

  try {
    const response = await fetch(SUPABASE_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`
      },
      body: JSON.stringify({ 
        prompt: `${PROMPT}\n\nQuery: ${questionText || "Solve the attached question"}`,
        language: currentLanguage,
        image: imageBase64
      })
    });

    const data = await response.json();

    const loadingElem = document.getElementById(loadingId);
    if (loadingElem && loadingElem.closest('.chat-bubble')) {
      loadingElem.closest('.chat-bubble').remove();
    }

    let rawText = "";
    if (data.choices && data.choices[0]?.message?.content) {
      rawText = data.choices[0].message.content;
    } else if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      rawText = data.candidates[0].content.parts[0].text;
    } else if (data.content) {
      rawText = data.content;
    } else if (data.result || data.response || data.output || data.message) {
      rawText = data.result || data.response || data.output || data.message;
    } else if (data.error) {
      let errMsg = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
      throw new Error(errMsg);
    }

    if (rawText) {
      const cleanContent = cleanAIResponse(rawText);
      let formattedAnswer = renderMarkdownWithMath(cleanContent);
      
      appendChatMessage(`<b>💡 Solution / Answer:</b><br><br>${formattedAnswer}`, "ai", true, true);
    } else {
      appendChatMessage(`⚠️ Server Error: Invalid response structure received.`, "system-error", true, false);
    }

  } catch (err) {
    const loadingElem = document.getElementById(loadingId);
    if (loadingElem && loadingElem.closest('.chat-bubble')) {
      loadingElem.closest('.chat-bubble').remove();
    }
    appendChatMessage(`⚠️ Error: ${err.message || 'Network issue'}.`, "system-error", true, false);
  } finally {
    const sendBtn = document.getElementById("solveBtn");
    if (sendBtn) sendBtn.disabled = false;
  }
}

async function solve() {
  const qRaw = getQuestion();
  const currentImg = selectedBase64Image;

  if (!qRaw && !currentImg) {
    alert("Kripya koi question type karein ya photo upload karein!");
    return;
  }

  userMsgCount++; 
  let userHtml = escapeHtml(qRaw);
  if (currentImg) {
    userHtml = `<div style="margin-bottom:6px;"><img src="${currentImg}" style="max-width:180px; max-height:140px; border-radius:8px; border:1px solid var(--border);"></div>` + userHtml;
  }

  appendChatMessage(userHtml, "user");
  clearQuestionInput();
  removeSelectedImage();
  solveWithAI(qRaw, currentImg);
}

document.addEventListener("DOMContentLoaded", () => {
  const chatContainer = document.getElementById("answerHistory");
  if (chatContainer && chatContainer.children.length === 0 && !INCOMING_PROMPT) {
    renderLanguageSelection();
  }
});


/* =====================================================
   CAMERA vs GALLERY SELECTOR MODAL
   ===================================================== */

function triggerImagePicker() {
  let modal = document.getElementById("imageSourceModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "imageSourceModal";
    modal.className = "cm-pick";
    modal.innerHTML = `
      <div class="cm-pick-card" role="dialog" aria-modal="true" aria-label="Photo kahan se lein">
        <div class="cm-pick-title">Photo kahan se lein?</div>
        <button type="button" class="cm-pick-btn primary" onclick="openCameraInput()">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          Camera se khichein
        </button>
        <button type="button" class="cm-pick-btn" onclick="openGalleryInput()">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
          Gallery se chunein
        </button>
        <button type="button" class="cm-pick-cancel" onclick="closeImageSourceModal()">Cancel</button>
      </div>
    `;
    modal.addEventListener("click", e => { if (e.target === modal) closeImageSourceModal(); });
    document.body.appendChild(modal);
  } else {
    modal.style.display = "flex";
  }
}

function closeImageSourceModal() {
  const modal = document.getElementById("imageSourceModal");
  if (modal) modal.style.display = "none";
}

function openCameraInput() {
  closeImageSourceModal();
  let input = document.getElementById("cameraDirectInput");
  if (!input) {
    input = document.createElement("input");
    input.type = "file";
    input.id = "cameraDirectInput";
    input.accept = "image/*";
    input.capture = "environment";
    input.style.display = "none";
    input.onchange = handleSolverImagePreview;
    document.body.appendChild(input);
  }
  input.click();
}

function openGalleryInput() {
  closeImageSourceModal();
  let input = document.getElementById("solverImageInput");
  if (input) {
    input.removeAttribute("capture");
    input.click();
  }
}

/* =====================================================
   IMAGE UPLOAD  ->  CROP  ->  HIGHLIGHT
   Modal ka HTML solver.html me (#cropperModal), design css/solver.css me (.cm-*).
   Step 1: Cropper.js se crop / rotate.  Step 2: canvas par pen ya marker se highlight.
   ===================================================== */

const CM_COLORS = ['#ef4444', '#facc15', '#22c55e', '#3b82f6', '#8b5cf6'];
const CM_SIZES = [3, 6, 10];           // pen ki motai (canvas width 600 ke hisaab se)
let cmTool = 'pen';                    // 'pen' | 'marker'
let cmSize = 1;
let cmSrc = '';                        // asli photo (crop par wapas aane ke liye)
let cmBase = null;                     // crop ki hui photo (canvas)
let cmStrokes = [];                    // poore ho chuke strokes
let cmCurrent = null;                  // abhi ungli se bana raha stroke
let cmRaf = 0;

function cmEl(id) { return document.getElementById(id); }
function cmSetStep(step) {
  const m = cmEl('cropperModal');
  if (!m) return;
  m.setAttribute('data-step', step);
  m.querySelectorAll('.cm-step').forEach(li => {
    const order = { crop: 0, mark: 1 };
    const me = order[li.getAttribute('data-s')], now = order[step];
    li.classList.toggle('on', me === now);
    li.classList.toggle('done', me < now);
  });
}

function cmBuildSwatches() {
  const box = cmEl('cmColors');
  if (!box || box.childElementCount) return;
  CM_COLORS.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'cm-swatch';
    b.style.setProperty('--c', c);
    b.setAttribute('data-c', c);
    b.setAttribute('aria-label', 'Rang ' + c);
    b.onclick = () => setDrawColor(c);
    box.appendChild(b);
  });
}

function cmSyncTools() {
  document.querySelectorAll('#cropperModal [data-tool]').forEach(b => {
    const on = b.getAttribute('data-tool') === cmTool;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  document.querySelectorAll('#cropperModal .cm-swatch').forEach(b => {
    const on = b.getAttribute('data-c') === drawColor;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  document.querySelectorAll('#cropperModal [data-size]').forEach(b => {
    const on = Number(b.getAttribute('data-size')) === cmSize;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const has = cmStrokes.length > 0;
  const u = cmEl('cmUndo'), r = cmEl('cmClear');
  if (u) u.disabled = !has;
  if (r) r.disabled = !has;
}

/* ---------- File chunna -> modal kholna ---------- */
function handleSolverImagePreview(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;
  if (!/^image\//.test(file.type)) { showToast && showToast('Sirf photo (image) chunein'); event.target.value = ''; return; }
  const reader = new FileReader();
  reader.onload = e => openCropperModal(e.target.result);
  reader.readAsDataURL(file);
}

function openCropperModal(src) {
  const modal = cmEl('cropperModal');
  const img = cmEl('cropperImageSrc');
  if (!modal || !img) { selectedBase64Image = src; showPreviewUI(src); return; }

  cmBuildSwatches();
  cmSrc = src;
  cmStrokes = []; cmCurrent = null; cmBase = null;
  drawColor = CM_COLORS[0]; cmTool = 'pen'; cmSize = 1;
  cmSyncTools();
  cmStartCrop();

  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('cm-lock');
  const first = cmEl('cmClose'); if (first) first.focus({ preventScroll: true });
}

function cmStartCrop() {
  const img = cmEl('cropperImageSrc');
  if (!img) return;
  cmSetStep('crop');
  if (cropperInstance) { cropperInstance.destroy(); cropperInstance = null; }
  img.onload = () => {
    requestAnimationFrame(() => {
      if (typeof Cropper === 'undefined') {            // library na mile to seedha highlight step
        cmToMark(cmCanvasFromImage(img));
        return;
      }
      cropperInstance = new Cropper(img, {
        viewMode: 1, dragMode: 'move', autoCropArea: 0.9, responsive: true,
        background: false, guides: true, center: false, highlight: false,
        toggleDragModeOnDblclick: false, checkOrientation: true
      });
    });
  };
  img.removeAttribute('src');
  img.src = cmSrc;
}

function cmCanvasFromImage(img) {
  const max = 1280;
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c;
}

/* ---------- Step 1 ke buttons ---------- */
function cmRotate(deg) { if (cropperInstance) cropperInstance.rotate(deg); }
function cmResetCrop() { if (cropperInstance) cropperInstance.reset(); }

function applyImageCrop() {
  if (cropperInstance) {
    const c = cropperInstance.getCroppedCanvas({ maxWidth: 1280, maxHeight: 1280, imageSmoothingQuality: 'high' });
    if (c) { cmToMark(c); return; }
  }
  closeCropperModal();
}

/* ---------- Step 2: highlight ---------- */
function cmToMark(canvas) {
  if (cropperInstance) { cropperInstance.destroy(); cropperInstance = null; }
  cmBase = canvas;
  cmStrokes = []; cmCurrent = null;
  const c = cmEl('pencilCanvas');
  if (!c) return;
  c.width = canvas.width; c.height = canvas.height;
  cmBindCanvas(c);
  cmSetStep('mark');
  cmDraw();
  cmSyncTools();
}

function cmBackToCrop() { cmStrokes = []; cmCurrent = null; cmStartCrop(); }

function cmPath(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  if (pts.length === 1) { ctx.lineTo(pts[0].x + 0.01, pts[0].y); return; }
  if (pts.length === 2) { ctx.lineTo(pts[1].x, pts[1].y); return; }
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
    ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
  }
  const l = pts[pts.length - 1];
  ctx.lineTo(l.x, l.y);
}

// Har baar photo + saare strokes dobara bante hain: undo aasan, aur marker ka rang beech me gaadha nahi hota
function cmDraw() {
  const c = cmEl('pencilCanvas');
  if (!c || !cmBase) return;
  const ctx = c.getContext('2d');
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(cmBase, 0, 0);
  const all = cmCurrent ? cmStrokes.concat([cmCurrent]) : cmStrokes;
  all.forEach(s => {
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = s.color; ctx.lineWidth = s.w;
    if (s.mode === 'marker') { ctx.globalAlpha = 0.4; ctx.globalCompositeOperation = 'multiply'; ctx.lineCap = 'square'; }
    cmPath(ctx, s.pts);
    ctx.stroke();
    ctx.restore();
  });
}
function cmQueueDraw() { if (cmRaf) return; cmRaf = requestAnimationFrame(() => { cmRaf = 0; cmDraw(); }); }

function cmBindCanvas(c) {
  if (c.dataset.bound) return;
  c.dataset.bound = '1';
  const pos = e => {
    const r = c.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (c.width / r.width), y: (e.clientY - r.top) * (c.height / r.height) };
  };
  c.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try { c.setPointerCapture(e.pointerId); } catch (err) {}
    const k = c.width / 600;
    const base = CM_SIZES[cmSize] * k;
    cmCurrent = { mode: cmTool, color: drawColor, w: cmTool === 'marker' ? base * 3.2 : base, pts: [pos(e)] };
    cmQueueDraw();
  });
  c.addEventListener('pointermove', e => {
    if (!cmCurrent) return;
    e.preventDefault();
    cmCurrent.pts.push(pos(e));
    cmQueueDraw();
  });
  const end = () => {
    if (!cmCurrent) return;
    cmStrokes.push(cmCurrent);
    cmCurrent = null;
    cmDraw();
    cmSyncTools();
  };
  c.addEventListener('pointerup', end);
  c.addEventListener('pointercancel', end);
}

function setDrawColor(color) { drawColor = color; cmSyncTools(); }
function setDrawTool(tool) { cmTool = tool; cmSyncTools(); }
function setDrawSize(i) { cmSize = i; cmSyncTools(); }
function undoLastStroke() { if (!cmStrokes.length) return; cmStrokes.pop(); cmDraw(); cmSyncTools(); }
function clearCanvasStrokes() { if (!cmStrokes.length) return; cmStrokes = []; cmDraw(); cmSyncTools(); }

function saveHighlightedImage() {
  const c = cmEl('pencilCanvas');
  if (c && cmBase) {
    cmCurrent = null;
    cmDraw();
    selectedBase64Image = c.toDataURL('image/jpeg', 0.85);
    showPreviewUI(selectedBase64Image);
  }
  closeCropperModal();
}

function showPreviewUI(base64Src) {
  const previewImg = document.getElementById("imagePreview");
  const previewContainer = document.getElementById("imagePreviewContainer");
  if (previewImg) previewImg.src = base64Src;
  if (previewContainer) previewContainer.style.display = "inline-block";
}

function closeCropperModal() {
  const modal = cmEl('cropperModal');
  if (modal) { modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); }
  document.body.classList.remove('cm-lock');
  if (cropperInstance) { cropperInstance.destroy(); cropperInstance = null; }
  const img = cmEl('cropperImageSrc'); if (img) { img.onload = null; img.removeAttribute('src'); }
  const c = cmEl('pencilCanvas'); if (c) { c.width = 1; c.height = 1; }
  cmBase = null; cmStrokes = []; cmCurrent = null; cmSrc = '';
  ['solverImageInput', 'cameraDirectInput'].forEach(id => { const f = cmEl(id); if (f) f.value = ''; });
}

document.addEventListener('keydown', e => {
  const m = cmEl('cropperModal');
  if (!m || !m.classList.contains('open')) return;
  if (e.key === 'Escape') closeCropperModal();
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && m.getAttribute('data-step') === 'mark') { e.preventDefault(); undoLastStroke(); }
});

function removeSelectedImage() {
  selectedBase64Image = null;
  const previewImg = document.getElementById("imagePreview");
  const previewContainer = document.getElementById("imagePreviewContainer");
  const fileInput = document.getElementById("solverImageInput");

  if (previewImg) previewImg.src = "";
  if (previewContainer) previewContainer.style.display = "none";
  if (fileInput) fileInput.value = "";
}

/* =====================================================
   DRAGGABLE MOVABLE FAB BUTTON LOGIC
   ===================================================== */
function makeFABMovable() {
  const fab = document.querySelector(".doubt-fab");
  if (!fab) return;

  let isDragging = false;
  let hasMoved = false;
  let currentX, currentY, initialX, initialY, xOffset = 0, yOffset = 0;

  function dragStart(e) {
    hasMoved = false;
    if (e.type === "touchstart") {
      initialX = e.touches[0].clientX - xOffset;
      initialY = e.touches[0].clientY - yOffset;
    } else {
      initialX = e.clientX - xOffset;
      initialY = e.clientY - yOffset;
    }
    if (e.target === fab || fab.contains(e.target)) {
      isDragging = true;
    }
  }

  function drag(e) {
    if (isDragging) {
      hasMoved = true;
      e.preventDefault();
      if (e.type === "touchmove") {
        currentX = e.touches[0].clientX - initialX;
        currentY = e.touches[0].clientY - initialY;
      } else {
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
      }
      xOffset = currentX;
      yOffset = currentY;
      setTranslate(currentX, currentY, fab);
    }
  }

  function dragEnd() {
    initialX = currentX;
    initialY = currentY;
    isDragging = false;
  }

  function setTranslate(xPos, yPos, el) {
    el.style.transform = `translate3d(${xPos}px, ${yPos}px, 0)`;
  }

  fab.addEventListener("click", (e) => {
    if (hasMoved) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);

  fab.addEventListener("touchstart", dragStart, { passive: false });
  fab.addEventListener("touchend", dragEnd, { passive: false });
  fab.addEventListener("touchmove", drag, { passive: false });

  fab.addEventListener("mousedown", dragStart, false);
  window.addEventListener("mouseup", dragEnd, false);
  window.addEventListener("mousemove", drag, false);
}

/* =====================================================
   HELPER UTILITIES
   ===================================================== */

function getQuestion() {
  const el = document.getElementById("question");
  return el ? el.value.trim() : "";
}

function clearQuestionInput() {
  const el = document.getElementById("question");
  if (el) el.value = "";
}

function getCurrentFormattedTime() {
  const now = new Date();
  return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderMathSafely(element) {
  if (window.MathJax && typeof window.MathJax.typesetPromise === 'function') {
    window.MathJax.typesetPromise([element]).catch((err) => console.warn("MathJax error:", err));
  } else if (window.MathJax && typeof window.MathJax.typeset === 'function') {
    window.MathJax.typeset([element]);
  }
}

function appendChatMessage(htmlContent, type = "ai", showTime = true) {
  const container = document.getElementById("answerHistory");
  if (!container) return;

  const msgDiv = document.createElement("div");
  msgDiv.className = `chat-bubble ${type}`;
  
  const timeStamp = showTime ? `<span class="chat-time">${getCurrentFormattedTime()}</span>` : '';
  msgDiv.innerHTML = htmlContent + timeStamp;

  container.appendChild(msgDiv);
  scrollToBottom();

  renderMathSafely(msgDiv);
}

function scrollToBottom() {
  const container = document.getElementById("answerHistory");
  if (container) {
    setTimeout(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: 'smooth'
      });
    }, 100);
  }
}

function cleanAIResponse(rawText) {
  let text = rawText || "";
  // Asli solution "Step 1" / "Given" se shuru hota hai; usse pehle ka (soch-vichar wala) hissa hata do.
  // Sirf LINE ki shuruaat wale match maane jaate hain (vakya ke beech ka "given" nahi), aur
  // **, # jaise markdown markers saath rakhe jaate hain, taaki "**Step 1:**" toote nahi.
  if (/Step\s*1\b|चरण\s*1/i.test(text)) {
    const m = text.match(/^[ \t>*_#\-]*(?:Step\s*1\b|चरण\s*1|Given\b|दिया\s*गया)/im);
    if (m && m.index > 0) text = text.substring(m.index);
  }
  return text
    .replace(/I need to follow.*?\n/gi, "")
    .replace(/Let's look at.*?\n/gi, "")
    .replace(/Drafting response.*?\n/gi, "")
    .replace(/Strict instructions.*?\n/gi, "")
    .trim();
}

function getSessionId() {
  let sid = localStorage.getItem("solver_sid");
  if (!sid) {
    sid = crypto.randomUUID();
    localStorage.setItem("solver_sid", sid);
  }
  return sid;
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

/* =====================================================
   INTERACTIVE MENU FLOW & ADMIN DOUBT MODAL
   ===================================================== */

function renderLanguageSelection() {
  const cardHTML = `
    <div class="interactive-card">
      <div class="card-text">
        Namaste 🙏 Welcome to ROITX AI Tutor.<br>
        Kripya apni pasandida bhasha chunein / Choose your language:
      </div>
      <div class="interactive-btn-group">
        <button class="wa-action-btn" onclick="selectLanguage('hinglish', 'Hinglish (Mix)')">
          ${SVG_ICONS.lang} Hinglish (Mix)
        </button>
        <button class="wa-action-btn" onclick="selectLanguage('hi', 'हिंदी (Hindi)')">
          ${SVG_ICONS.lang} हिंदी (Hindi)
        </button>
        <button class="wa-action-btn" onclick="selectLanguage('en', 'English')">
          ${SVG_ICONS.lang} English
        </button>
      </div>
    </div>
  `;
  appendChatMessage(cardHTML, "ai", false);
}

function selectLanguage(lang, label) {
  currentLanguage = lang;
  appendChatMessage(label, "user");

  setTimeout(() => {
    renderFieldSelection();
  }, 200);
}

function renderFieldSelection() {
  let promptText = "Apna vishay / subject chunein:";
  let mainText = "Main Menu";

  if (currentLanguage === 'hi') {
    promptText = "कृपया अपना विषय (Subject) चुनें:";
    mainText = "मुख्य मेनू (Main Menu)";
  } else if (currentLanguage === 'en') {
    promptText = "Please select your study subject:";
    mainText = "Main Menu";
  }

  const cardHTML = `
    <div class="interactive-card">
      <div class="card-text">${promptText}</div>
      <div class="interactive-btn-group">
        <button class="wa-action-btn" onclick="selectField('Mathematics')">
          ${SVG_ICONS.math} Mathematics (गणित)
        </button>
        <button class="wa-action-btn" onclick="selectField('Physics')">
          ${SVG_ICONS.physics} Physics (भौतिक विज्ञान)
        </button>
        <button class="wa-action-btn" onclick="selectField('General Doubt')">
          ${SVG_ICONS.help} General Math & Science Doubt
        </button>
        <button class="wa-action-btn" onclick="renderMainMenu()">
          ${SVG_ICONS.menu} ${mainText}
        </button>
      </div>
    </div>
  `;
  appendChatMessage(cardHTML, "ai", false);
}

function selectField(field) {
  selectedSubject = field;
  appendChatMessage(field, "user");

  setTimeout(() => {
    let responseText = `Aapka vishay <b>${field}</b> select ho gaya hai! Aap neeche input box me apna sawaal type kijiye ya photo upload karein, main turant solution bhej dunga.`;
    if (currentLanguage === 'hi') {
      responseText = `आपका विषय <b>${field}</b> सेलेक्ट हो गया है! आप नीचे सवाल टाइप करें या फोटो अपलोड करें, मैं तुरंत सॉल्यूशन भेज दूंगा।`;
    } else if (currentLanguage === 'en') {
      responseText = `Your subject <b>${field}</b> is selected! Please type your question or upload an image. I'll provide an instant solution.`;
    }

    const cardHTML = `
      <div class="interactive-card">
        <div class="card-text">${responseText}</div>
        <div class="interactive-btn-group">
          <button class="wa-action-btn" onclick="openAdminDoubtModal()">
            ${SVG_ICONS.admin} Send Doubt to Admin
          </button>
          <button class="wa-action-btn" onclick="renderFieldSelection()">
            ${SVG_ICONS.refresh} Change Subject
          </button>
          <button class="wa-action-btn" onclick="checkQueueStatus()">
            ${SVG_ICONS.queue} Check Feedback Status
          </button>
          <button class="wa-action-btn" onclick="renderMainMenu()">
            ${SVG_ICONS.home} Main Menu
          </button>
        </div>
      </div>
    `;
    appendChatMessage(cardHTML, "ai", false);
  }, 200);
}

function renderMainMenu() {
  appendChatMessage(currentLanguage === 'hi' ? 'मुख्य मेनू' : 'Main Menu', "user");
  setTimeout(() => {
    renderLanguageSelection();
  }, 200);
}

async function checkQueueStatus() {
  // 1. Pehle chat me user ka action dikhayein
  appendChatMessage("Check Queue Status", "user");

  try {
    const currentSessionId = getSessionId(); 
    const { count, error } = await window.supabaseClient
      .from('doubts')
      .select('*', { count: 'exact' }) 
      .eq('status', 'pending')
      .eq('session_id', currentSessionId); 

    if (error) {
      console.error("Error fetching queue status:", error);
      appendChatMessage("⚠️ Queue status check karne me error aaya.", "ai");
      return;
    }

    // 2. Console ki jagah ab sidha Chat me message bhejein
    let replyText = "";
    if (count > 0) {
      replyText = `🕒 Aapke currently <b>${count}</b> requests pending hain admin queue me.`;
    } else {
      replyText = `✅ Aapka koi bhi doubt queue me pending nahi hai!`;
    }
    
    appendChatMessage(replyText, "ai");
    
  } catch (err) {
    console.error("Queue check fail ho gaya:", err);
    appendChatMessage("⚠️ System me kuch technical error aa gaya.", "ai");
  }
}


/* =====================================================
   ADMIN DOUBT MODAL & LOGIN CHECK LOGIC
   ===================================================== */

async function openAdminDoubtModal() {
  let currentUser = null;
  try {
    if (window.getCurrentUser) {
      currentUser = await window.getCurrentUser();
    } else if (window.supabaseClient && window.supabaseClient.auth) {
      const { data: { session } } = await window.supabaseClient.auth.getSession();
      if (session) currentUser = session.user;
    }
  } catch (e) {
    console.warn("Auth check error:", e);
  }

  if (!currentUser) {
    alert("🔒 Admin ko doubt bhejne ke liye pehle Login / Signup karein!");
    sessionStorage.setItem("redirect_after_login", window.location.href);
    if (window.getPageUrl) {
      window.location.href = window.getPageUrl("login.html");
    } else {
      window.location.href = "login.html";
    }
    return;
  }

  let modal = document.getElementById("adminDoubtModal");
  if (!modal) {
    modal = document.createElement("div");
    modal.id = "adminDoubtModal";
    modal.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(0,0,0,0.7); display: flex; align-items: center;
      justify-content: center; z-index: 9999; backdrop-filter: blur(4px);
    `;
    modal.innerHTML = `
      <div style="background: var(--surface); border: 1px solid var(--accent); border-radius: 12px; width: 90%; max-width: 420px; padding: 20px; box-shadow: 0 10px 25px rgba(0,0,0,0.5); color: var(--text); font-family: sans-serif;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 12px;">
          <h3 style="margin: 0; font-size: 16px; color: var(--accent); display: flex; align-items: center; gap: 6px;">
            ${SVG_ICONS.admin} Send Doubt to Admin
          </h3>
          <button onclick="closeAdminDoubtModal()" style="background:none; border:none; color:var(--muted); font-size: 18px; cursor:pointer;">✖</button>
        </div>
        <p style="font-size: 12px; color: var(--muted); margin-bottom: 12px;">
          Apna doubt niche likhein. Humara tutor real-time verification ke baad aapki help karega:
        </p>
        <textarea id="adminDoubtInput" rows="4" style="width: 100%; background: var(--bg); border: 1px solid var(--border); color: var(--text); border-radius: 8px; padding: 10px; font-size: 13px; box-sizing: border-box; outline: none;" placeholder="Apna sawaal detail me likhein..."></textarea>
        <div style="display: flex; gap: 8px; margin-top: 14px; justify-content: flex-end;">
          <button onclick="closeAdminDoubtModal()" style="background: var(--border); border: none; color: var(--muted); padding: 8px 14px; border-radius: 6px; cursor: pointer; font-size: 12px;">Cancel</button>
          <button onclick="submitAdminDoubtModal()" style="background: var(--accent); border: none; color: #fff; padding: 8px 16px; border-radius: 6px; cursor: pointer; font-weight: bold; font-size: 12px;">Submit Request</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  } else {
    modal.style.display = "flex";
  }

  const mainInput = getQuestion();
  if (mainInput) {
    const modalInput = document.getElementById("adminDoubtInput");
    if (modalInput) modalInput.value = mainInput;
  }
}

function closeAdminDoubtModal() {
  const modal = document.getElementById("adminDoubtModal");
  if (modal) modal.style.display = "none";
}

async function submitAdminDoubtModal() {
  const modalInput = document.getElementById("adminDoubtInput");
  const question = modalInput ? modalInput.value.trim() : "";

  if (!question) {
    alert("⚠️ Kripya pehle doubt type karein!");
    return;
  }

  let user = null;
  if (window.getCurrentUser) {
    user = await window.getCurrentUser();
  } else if (window.supabaseClient && window.supabaseClient.auth) {
    const { data: { session } } = await window.supabaseClient.auth.getSession();
    if (session) user = session.user;
  }

  if (!user) {
    alert("🔒 Queue me request bhejne ke liye login karna zaroori hai!");
    closeAdminDoubtModal();
    return;
  }

  let fullName = user.email ? user.email.split('@')[0] : "User";
  let avatarUrl = "";

  try {
    const { data: profileData } = await window.supabaseClient
      .from('profiles').select('full_name, avatar_url').eq('id', user.id).single();
    if (profileData) {
      if (profileData.full_name) fullName = profileData.full_name;
      if (profileData.avatar_url) avatarUrl = profileData.avatar_url;
    }
  } catch (err) {}

  const { error } = await window.supabaseClient.from("doubts").insert([{
    question: question,
    status: "pending",
    session_id: getSessionId(),
    user_id: user.id,
    user_email: user.email,
    user_name: fullName,
    user_photo: avatarUrl
  }]);

  closeAdminDoubtModal();

  if (!error) {
    alert("✅ Aapka Doubt Admin Support Queue me bhej diya gaya hai!");
    appendChatMessage(`📩 <b>Request Submitted:</b> Admin Queue me aapka doubt chala gaya hai:<br><i>"${escapeHtml(question)}"</i>`, "ai");
  } else {
    alert("❌ Request submit me error aaya: " + error.message);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const chatContainer = document.getElementById("answerHistory");
  if (chatContainer && chatContainer.children.length === 0 && !INCOMING_PROMPT) {
    renderLanguageSelection();
  }
  checkSolvedNotification();
  makeFABMovable();

  const camBtn = document.querySelector(".upload-btn") || document.querySelector("label[for='solverImageInput']");
  if (camBtn) {
    camBtn.setAttribute("onclick", "triggerImagePicker(); return false;");
  }
});

// =====================================================
// SOLVER.JS — UPDATED TYPEWRITER & VOICE ENGINE
// =====================================================

async function solveWithAI(questionText, imageBase64 = null) {
  // "AI Analyzing Request..." hata diya gaya hai taaki direct clean response aaye
  const loadingId = "loading-" + Date.now();
  appendChatMessage(`
    <div id="${loadingId}" class="typing-indicator">
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
      <div class="typing-dot"></div>
    </div>`, "ai", false, false); // Typewriter aur Speaker shuru me hidden rahenge

  const sendBtn = document.getElementById("solveBtn");
  if (sendBtn) sendBtn.disabled = true;

  const SUPABASE_FUNCTION_URL = window.SUPABASE_FUNCTION_URL || "https://ktastwehnnqicriknewr.supabase.co/functions/v1/smart-task";
  const SUPABASE_ANON_KEY = window.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0YXN0d2Vobm5xaWNyaWtuZXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNTk5NTEsImV4cCI6MjA4MDgzNTk1MX0.5_UvwaG0X8k_Emj-cMC0KjEqlvU6hgAt5IsHJdgARvk"; 

  let PROMPT = "";
  if (currentLanguage === 'en') {
    PROMPT = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. 
Solve the question step-by-step in English. Use LaTeX for math ($...$ inline, $$...$$ display). No meta chatter.`;
  } else if (currentLanguage === 'hi') {
    PROMPT = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. 
Solve in clear Hindi Devanagari script. Put English terms in brackets next to Hindi terms (e.g. "विभवांतर (Potential Difference)"). Use LaTeX for math. No extra chatter.`;
  } else {
    PROMPT = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. 
Solve in clean Hinglish (Roman Hindi + English). Use LaTeX for math ($...$ inline, $$...$$ display). Direct answer only.`;
  }

  try {
    const response = await fetch(SUPABASE_FUNCTION_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "apikey": SUPABASE_ANON_KEY,
        "Authorization": `Bearer ${SUPABASE_ANON_KEY}`
      },
      body: JSON.stringify({ 
        prompt: `${PROMPT}\n\nQuery: ${questionText || "Solve the attached question/image"}`,
        language: currentLanguage,
        image: imageBase64
      })
    });

    const data = await response.json();

    const loadingElem = document.getElementById(loadingId);
    if (loadingElem && loadingElem.closest('.chat-bubble')) {
      loadingElem.closest('.chat-bubble').remove();
    }

    let rawText = "";

    if (data.choices && data.choices[0]?.message?.content) {
      rawText = data.choices[0].message.content;
    } else if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) {
      rawText = data.candidates[0].content.parts[0].text;
    } else if (data.content) {
      rawText = data.content;
    } else if (data.result || data.response || data.output || data.message) {
      rawText = data.result || data.response || data.output || data.message;
    } else if (data.error) {
      let errMsg = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
      if (errMsg.includes("Quota exceeded") || errMsg.includes("rate-limits")) {
        throw new Error("⏳ AI Rate Limit Full: Kripya kuch samay rukiye aur dobara try karein.");
      }
      throw new Error(errMsg);
    }

    if (rawText) {
      const cleanContent = cleanAIResponse(rawText);
      let formattedAnswer = renderMarkdownWithMath(cleanContent);
      
      // Typewriter ke sath message append hoga
      appendChatMessage(`<b>💡 Solution / Answer:</b><br><br>${formattedAnswer}`, "ai", true, true);
    } else {
      appendChatMessage(`⚠️ Server Error: Invalid response structure received.`, "system-error", true, false);
    }

  } catch (err) {
    console.error("Full Error Debug:", err);
    const loadingElem = document.getElementById(loadingId);
    if (loadingElem && loadingElem.closest('.chat-bubble')) {
      loadingElem.closest('.chat-bubble').remove();
    }
    appendChatMessage(`⚠️ Error: ${err.message || 'Network issue'}.`, "system-error", true, false);
  } finally {
    const sendBtn = document.getElementById("solveBtn");
    if (sendBtn) sendBtn.disabled = false;
  }
}

// ---- UPDATED APPEND CHAT MESSAGE WITH TYPEWRITER & SPEAKER LOGIC ----
window.appendChatMessage = function(htmlContent, type = "ai", showTime = true, enableTypewriter = false) {
  const container = document.getElementById("answerHistory");
  if (!container) return;

  const msgDiv = document.createElement("div");
  msgDiv.className = `chat-bubble ${type}`;
  
  const speakerBtn = document.createElement('button');
  const contentDiv = document.createElement("div");
  contentDiv.className = "msg-content-body";

  if (type === "ai") {
    const speakerOnSvg = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const speakerOffSvg = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    
    speakerBtn.className = 'msg-speaker-btn';
    speakerBtn.title = "Toggle Voice Output";
    speakerBtn.innerHTML = isSpeechEnabledGlobally ? speakerOnSvg : speakerOffSvg;
    
    // Shuru me jab tak text pura load na ho, speaker button hidden ya disabled rahega
    speakerBtn.style.display = "none"; 

    speakerBtn.onclick = (e) => {
        e.stopPropagation();
        if (window.speechSynthesis && window.speechSynthesis.speaking && window.activeSpeakerBtn === speakerBtn) {
            stopCurrentSpeech();
            isSpeechEnabledGlobally = false;
            localStorage.setItem('roitx_speech_pref', 'false');
            speakerBtn.innerHTML = speakerOffSvg;
        } else {
            isSpeechEnabledGlobally = true;
            localStorage.setItem('roitx_speech_pref', 'true');
            speakerBtn.innerHTML = speakerOnSvg;
            speakText(contentDiv.innerText || htmlContent, speakerBtn, true);
        }
    };
    msgDiv.appendChild(speakerBtn);
  }

  msgDiv.appendChild(contentDiv);

  if (showTime) {
    const timeDiv = document.createElement("div");
    timeDiv.innerHTML = `<span class="chat-time">${getCurrentFormattedTime()}</span>`;
    msgDiv.appendChild(timeDiv);
  }

  container.appendChild(msgDiv);
  scrollToBottom();

  // Typewriter Effect Logic (Jisse text ekdum smooth print ho)
  if (enableTypewriter && type === "ai") {
    let charIndex = 0;
    contentDiv.innerHTML = ""; 

    function typeWriter() {
        if (charIndex < htmlContent.length) {
            charIndex = Math.min(charIndex + 4, htmlContent.length);
            contentDiv.innerHTML = htmlContent.substring(0, charIndex);
            scrollToBottom();
            setTimeout(typeWriter, 15);
        } else {
            contentDiv.innerHTML = htmlContent; 
            renderMathSafely(msgDiv);
            scrollToBottom();

            // Jab text pura type ho jaye, tabhi speaker button show hoga aur aawaz play hogi
            if (speakerBtn) {
              speakerBtn.style.display = "flex";
            }
           // Jab AI response successfully mil jaye aur type ho jaye:
if (isSpeechEnabledGlobally) {
    // Yahan hum pure HTML tags hata kar sirf clean text pass karenge
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = formattedAnswer;
    const purePlainText = tempDiv.innerText || tempDiv.textContent || "";
    
    speakText(purePlainText, speakerBtn, true);


            }
        }
    }
    typeWriter();
  } else {
    contentDiv.innerHTML = htmlContent;
    renderMathSafely(msgDiv);
    if (speakerBtn) speakerBtn.style.display = "flex";
  }
};

/* =====================================================
   MAIN SOLVE TRIGGER WITH IMAGE & GUEST LIMIT
   ===================================================== */

async function solve() {
  const qRaw = getQuestion();
  const currentImg = selectedBase64Image;

  if (!qRaw && !currentImg) {
    alert("Kripya koi question type karein ya photo upload karein!");
    return;
  }

  let currentUser = null;
  try {
    if (window.getCurrentUser) {
      currentUser = await window.getCurrentUser();
    } else if (window.supabaseClient && window.supabaseClient.auth) {
      const { data: { session } } = await window.supabaseClient.auth.getSession();
      if (session) currentUser = session.user;
    }
  } catch (e) {
    console.warn("Auth check error:", e);
  }

  if (!currentUser) {
    const hasSentGuestMsg = localStorage.getItem("guest_has_sent_msg");
    
    if (hasSentGuestMsg) {
      alert("🔒 Unlimited sawaal poochhne ke liye kripya pehle Login/Signup karein!");
      sessionStorage.setItem("redirect_after_login", window.location.href);
      if (window.getPageUrl) {
        window.location.href = window.getPageUrl("login.html");
      } else {
        window.location.href = "login.html";
      }
      return;
    } else {
      localStorage.setItem("guest_has_sent_msg", "true");
    }
  }

  userMsgCount++; 

  let userHtml = escapeHtml(qRaw);
  if (currentImg) {
    userHtml = `<div style="margin-bottom:6px;"><img src="${currentImg}" style="max-width:180px; max-height:140px; border-radius:8px; border:1px solid var(--border);"></div>` + userHtml;
  }

  appendChatMessage(userHtml, "user");

  clearQuestionInput();
  removeSelectedImage();

  solveWithAI(qRaw, currentImg);
}

/* =====================================================
   DOUBT QUEUE PANEL LOGIC
   ===================================================== */

function toggleMyDoubt() {
  const panel = document.getElementById("myDoubtPanel");
  if (!panel) return;
  panel.style.display = panel.style.display === "block" ? "none" : "block";
  if (panel.style.display === "block") { loadMyDoubts(); hideNotifyDot(); }
}

async function loadMyDoubts() {
  const list = document.getElementById("doubtList");
  if (!list) return;
  list.innerHTML = "⏳ Loading...";

  const { data, error } = await window.supabaseClient
    .from("doubts").select("*").eq("session_id", getSessionId()).order("created_at", { ascending: false });

  if (error || !data || !data.length) {
    list.innerHTML = "<em>Abhi tak koi request queue me nahi hai.</em>";
    return;
  }

  list.innerHTML = "";
  data.forEach((d, idx) => {
    const s = d.status || "pending";
    list.innerHTML += `
      <div class="doubt-item">
        <div><b>Q:</b> ${escapeHtml(d.question)}</div>
        <div style="margin-top:4px;"><b>Status:</b> <span class="${s}">${s.toUpperCase()}</span> ${s === 'pending' ? `(Pos: #${idx+1})` : ''}</div>
        ${d.answer ? `<div style="margin-top:4px; color:#4ade80;">${d.answer.replace(/\n/g,"<br>")}</div>` : ""}
      </div>`;
  });
}

function hideNotifyDot() {
  const dot = document.getElementById("notifyDot");
  if (dot) dot.style.display = "none";
}

async function checkSolvedNotification() {
  const dot = document.getElementById("notifyDot");
  if (!dot) return;
  const { data } = await window.supabaseClient.from("doubts").select("id").eq("session_id", getSessionId()).eq("status", "solved");
  if (data && data.length > 0) dot.style.display = "block";
}


/* =====================================================
   CLAUDE-STYLE CHAT: LOCAL STORAGE HISTORY + ACTION BAR
   (Copy / Like / Dislike / Share / Speaker) — yeh block
   purane appendChatMessage ko override karta hai.
   ===================================================== */
const CHAT_STORE_KEY = 'roitx_chat_history_v1';
const CHAT_STATE_KEY = 'roitx_chat_state_v1';
const CHAT_MAX_MSGS  = 100;
let chatHistory = [];

const ACT_ICONS = {
  copy:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`,
  up:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path></svg>`,
  down:  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 15v4a3 3 0 0 0 3 3l4-9V2H5.72a2 2 0 0 0-2 1.7l-1.38 9a2 2 0 0 0 2 2.3zm7-13h3a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3"></path></svg>`,
  regen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10"></path></svg>`,
  share: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"></circle><circle cx="6" cy="12" r="3"></circle><circle cx="18" cy="19" r="3"></circle><line x1="8.6" y1="13.5" x2="15.4" y2="17.5"></line><line x1="15.4" y1="6.5" x2="8.6" y2="10.5"></line></svg>`
};

/* ---------- Storage helpers ---------- */
function loadChatStore() {
  try {
    const arr = JSON.parse(localStorage.getItem(CHAT_STORE_KEY) || '[]');
    return Array.isArray(arr) ? arr : [];
  } catch (e) { return []; }
}

function persistChat() {
  for (let tries = 0; tries < 6; tries++) {
    try {
      localStorage.setItem(CHAT_STORE_KEY, JSON.stringify(chatHistory));
      localStorage.setItem(CHAT_STATE_KEY, JSON.stringify({ currentLanguage, selectedSubject }));
      return;
    } catch (e) {
      // Quota full: sabse purane messages hata kar dobara try
      chatHistory.splice(0, 10);
    }
  }
}

// Base64 photo localStorage bhar deti hai, isliye save karte waqt hata dete hain
function stripBigImages(html) {
  return String(html).replace(/<img[^>]*src="data:[^"]*"[^>]*>/gi, '<span style="opacity:.7">📷 [Photo]</span>');
}

/* ---------- Text / clipboard / share helpers ---------- */
function htmlToPlainText(html) {
  const prepared = String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|h[1-6]|tr)>/gi, '$&\n');
  const d = document.createElement('div');
  d.innerHTML = prepared;
  return (d.textContent || '').replace(/\n{3,}/g, '\n\n').trim();
}

async function copyTextToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch (e) { return false; }
}

async function shareMessage(text) {
  const url = location.href;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'ROITX AI Tutor', text: text.slice(0, 3000), url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // user ne cancel kiya
    }
  }
  const ok = await copyTextToClipboard(`${text}\n\n— ROITX AI Tutor\n${url}`);
  showToast(ok ? 'Share ke liye text copy ho gaya 📋' : 'Share nahi ho paya');
}

/* ---- Regenerate: wahi sawaal dobara, naya jawab (purana jawab hat jata hai) ---- */
async function regenerateAnswer(record, msgDiv) {
  const sendBtn = document.getElementById('solveBtn');
  if (sendBtn && sendBtn.disabled) return;                     // koi jawab pehle se ban raha hai
  const meta = record && record.meta;
  if (!meta || !meta.q) return;

  let question = meta.q, img = null;
  if (meta.hasImg) {                                           // photo wale sawaal ki photo history me save nahi hoti
    if (lastRequest && lastRequest.img) { img = lastRequest.img; question = lastRequest.q || ''; }
    else { showToast(t('regenPhoto')); return; }
  } else if (meta.q === '[photo question]') {
    showToast(t('regenPhoto')); return;
  }

  // Purana jawab chat aur yaaddaasht dono se hatao, naya usi jagah aayega
  const i = chatHistory.indexOf(record);
  if (i > -1) { chatHistory.splice(i, 1); persistChat(); }
  stopCurrentSpeech();
  if (record && record.id) document.querySelectorAll('[data-for="' + record.id + '"]').forEach(n => n.remove());
  document.querySelectorAll('.sb-chips').forEach(n => n.remove());
  if (msgDiv && msgDiv.remove) msgDiv.remove();
  await window.solveWithAI(question, img);
}

function makeActBtn(extraClass, title, svg) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'msg-act-btn ' + extraClass;
  b.title = title;
  b.innerHTML = svg;
  return b;
}

/* ---------- Main: appendChatMessage (override) ---------- */
window.appendChatMessage = function (htmlContent, type = "ai", showTime = true, enableTypewriter = false, opts = {}) {
  const container = document.getElementById("answerHistory");
  if (!container) return;

  const isTyping = String(htmlContent).includes("typing-indicator");
  const isCard   = String(htmlContent).includes("interactive-card");
  const hasActions = type === "ai" && !isTyping && !isCard;
  const restoring = !!opts.restoring;

  // ---- Save to localStorage (loading / error bubbles save nahi hote) ----
  let record = opts.record || null;
  if (!record && type !== "system-error" && !isTyping) {
    record = {
      id: 'm' + Date.now() + Math.random().toString(36).slice(2, 6),
      type, html: stripBigImages(htmlContent),
      time: getCurrentFormattedTime(), showTime, feedback: null, meta: opts.meta || null
    };
    chatHistory.push(record);
    if (chatHistory.length > CHAT_MAX_MSGS) chatHistory.splice(0, chatHistory.length - CHAT_MAX_MSGS);
    persistChat();
  }

  const msgDiv = document.createElement("div");
  msgDiv.className = `chat-bubble ${type}`;

  const contentDiv = document.createElement("div");
  contentDiv.className = "msg-content-body";
  msgDiv.appendChild(contentDiv);

  // ---- Action bar: Copy | Like | Dislike | Share | Speaker ----
  let actionBar = null, speakerBtn = null;
  const plainText = hasActions ? htmlToPlainText(htmlContent) : "";

  if (hasActions) {
    actionBar = document.createElement("div");
    actionBar.className = "msg-actions";

    const copyBtn  = makeActBtn("copy",  "Copy",        ACT_ICONS.copy);
    const upBtn    = makeActBtn("up",    "Helpful",     ACT_ICONS.up);
    const downBtn  = makeActBtn("down",  "Not helpful", ACT_ICONS.down);
    const shareBtn = makeActBtn("share", "Share",       ACT_ICONS.share);

    copyBtn.onclick = async () => {
      const ok = await copyTextToClipboard(plainText);
      if (!ok) return showToast("Copy nahi ho paya");
      copyBtn.innerHTML = ACT_ICONS.check;
      copyBtn.classList.add("done");
      showToast(t('toastCopy'));
      setTimeout(() => { copyBtn.innerHTML = ACT_ICONS.copy; copyBtn.classList.remove("done"); }, 1800);
    };

    const paintFeedback = () => {
      const fb = record ? record.feedback : null;
      upBtn.classList.toggle("active", fb === "up");
      downBtn.classList.toggle("active", fb === "down");
      // Feedback ek baar de diya to lock: dono buttons disable
      const locked = !!fb;
      [upBtn, downBtn].forEach(b => {
        b.disabled = locked;
        b.style.cursor = locked ? "default" : "";
      });
      if (locked) {
        (fb === "up" ? downBtn : upBtn).style.opacity = "0.35";
      }
    };
    const setFeedback = (val) => {
      if (!record) return;
      if (record.feedback) return;   // feedback final hai, change/undo allowed nahi
      if (val === 'down' && !record.fbSent) {
        openFeedbackSheet(record, () => { record.feedback = 'down'; paintFeedback(); persistChat(); });
        return;
      }
      record.feedback = val;   // ek baar set hone ke baad badal nahi sakta
      paintFeedback();
      persistChat();
      if (record.feedback === "up")   showToast(t('toastUp'));
    };
    upBtn.onclick   = () => setFeedback("up");
    downBtn.onclick = () => setFeedback("down");
    shareBtn.onclick = () => shareMessage(plainText);
    paintFeedback();

    // Speaker (pehle jaisa hi logic, ab action bar ke andar)
    const speakerOnSvg  = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const speakerOffSvg = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    speakerBtn = document.createElement("button");
    speakerBtn.type = "button";
    speakerBtn.className = "msg-speaker-btn";
    speakerBtn.title = "Toggle Voice Output";
    speakerBtn.innerHTML = isSpeechEnabledGlobally ? speakerOnSvg : speakerOffSvg;
    speakerBtn.onclick = (e) => {
      e.stopPropagation();
      if (window.speechSynthesis && window.speechSynthesis.speaking && window.activeSpeakerBtn === speakerBtn) {
        stopCurrentSpeech();
        isSpeechEnabledGlobally = false;
        localStorage.setItem('roitx_speech_pref', 'false');
        speakerBtn.innerHTML = speakerOffSvg;
      } else {
        isSpeechEnabledGlobally = true;
        localStorage.setItem('roitx_speech_pref', 'true');
        speakerBtn.innerHTML = speakerOnSvg;
        speakText(plainText, speakerBtn, true);
      }
    };

    // Regenerate: sirf solve hue jawab par, aur sirf sabse naye jawab par (purane jawabo se hat jata hai)
    let regenBtn = null;
    if (record && record.meta && record.meta.q) {
      container.querySelectorAll('.msg-act-btn.regen').forEach(b => b.remove());
      // NOTE: chat restore page load par chalta hai, jab I18N abhi bana nahi hota, isliye label safe tarike se lo
      let regenLabel = 'Regenerate';
      try { regenLabel = t('regen') || regenLabel; } catch (e) {}
      regenBtn = makeActBtn("regen", regenLabel, ACT_ICONS.regen);
      regenBtn.setAttribute('aria-label', regenLabel);
      regenBtn.onclick = () => regenerateAnswer(record, msgDiv);
    }

    [copyBtn, upBtn, downBtn, regenBtn, shareBtn, speakerBtn].filter(Boolean).forEach(b => actionBar.appendChild(b));
    msgDiv.appendChild(actionBar);
  }

  if (showTime) {
    const timeDiv = document.createElement("div");
    timeDiv.innerHTML = `<span class="chat-time">${(record && record.time) || getCurrentFormattedTime()}</span>`;
    msgDiv.appendChild(timeDiv);
  }

  container.appendChild(msgDiv);
  if (!restoring) scrollToBottom();

  // ---- Typewriter (sirf naye AI answers par) ----
  if (enableTypewriter && type === "ai" && !restoring) {
    if (actionBar) actionBar.style.display = "none";   // text poora hone ke baad dikhega
    typeHTML(contentDiv, htmlContent, () => {
      renderMathSafely(msgDiv);
      if (actionBar) actionBar.style.display = "flex";
      scrollToBottom();
      if (isSpeechEnabledGlobally && speakerBtn) speakText(plainText, speakerBtn, true);
      if (typeof opts.onDone === 'function') { try { opts.onDone(msgDiv, record); } catch (e) { console.warn('onDone', e); } }   // cards / chips: text poora hone ke baad
    });
  } else {
    contentDiv.innerHTML = htmlContent;
    renderMathSafely(msgDiv);
    if (restoring && record && record.cards) {   // refresh ke baad card wapas nahi aata, bas ek note
      const nt = document.createElement('div');
      nt.className = 'sb-note';
      nt.textContent = '🧩 Yahan ek interactive card tha — dobara chahiye to phir se maang lo.';
      msgDiv.insertBefore(nt, msgDiv.children[1] || null);
    } else if (typeof opts.onDone === 'function') { try { opts.onDone(msgDiv, record); } catch (e) { console.warn('onDone', e); } }
  }
  return msgDiv;
};

/* ---------- Nayi chat ---------- */
function startNewChat() {
  if (chatHistory.length > 1 && !confirm("Poori chat history delete karke nayi chat shuru karein?")) return;
  stopCurrentSpeech();
  chatHistory = [];
  localStorage.removeItem(CHAT_STORE_KEY);
  localStorage.removeItem(CHAT_STATE_KEY);
  currentLanguage = 'hinglish';
  selectedSubject = 'General';
  const c = document.getElementById("answerHistory");
  if (c) c.innerHTML = "";
  renderLanguageSelection();
}

/* ---------- Page load par purani chat wapas laao ---------- */
(function restoreChat() {
  try {
    const st = JSON.parse(localStorage.getItem(CHAT_STATE_KEY) || '{}');
    if (st.currentLanguage) currentLanguage = st.currentLanguage;
    if (st.selectedSubject) selectedSubject = st.selectedSubject;
  } catch (e) {}

  chatHistory = loadChatStore();
  const container = document.getElementById("answerHistory");
  if (!container || !chatHistory.length) return;

  chatHistory.forEach(r => window.appendChatMessage(r.html, r.type, r.showTime !== false, false, { restoring: true, record: r }));
  container.scrollTop = container.scrollHeight;

  // MathJax async load hota hai, isliye page load ke baad poori history ka math render karo
  window.addEventListener('load', () => {
    if (window.MathJax && MathJax.startup && MathJax.startup.promise) {
      MathJax.startup.promise
        .then(() => MathJax.typesetPromise([container]))
        .then(() => { container.scrollTop = container.scrollHeight; })
        .catch(() => {});
    }
  });
})();


/* =====================================================
   THEME TOGGLE (Dark / Light) + CLAUDE-LIKE EXTRAS
   ===================================================== */
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  const m = document.querySelector('meta[name=theme-color]');
  if (m) m.content = t === 'dark' ? '#080f19' : '#f5f8fd';
}
function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  try { localStorage.setItem('roitx_theme', next); } catch (e) {}
}

// Options card: tap karne par chosen option highlight, baaki dim (Claude question picker jaisa)
document.addEventListener('click', (e) => {
  const btn = e.target.closest('.wa-action-btn');
  if (!btn) return;
  const card = btn.closest('.interactive-card');
  if (card && !card.classList.contains('answered')) {
    btn.classList.add('selected');
    card.classList.add('answered');
  }
}, true);

// Textarea auto-grow (multi-line sawaal par box badhta hai)
function autoGrowInput() {
  const el = document.getElementById('question');
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 140) + 'px';
}
(function () {
  const el = document.getElementById('question');
  if (el) el.addEventListener('input', autoGrowInput);
  const _clear = clearQuestionInput;
  window.clearQuestionInput = function () { _clear(); autoGrowInput(); if (typeof stopMic === 'function') stopMic(); };
})();


/* =====================================================
   CLAUDE-STYLE: THINKING PANEL, TYPING, ERROR+RETRY, SOUND
   ===================================================== */
let lastRequest = null;

/* ---- Typing animation: tags safe, blinking cursor ---- */
function typeHTML(el, html, onDone) {
  el.innerHTML = html;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = []; let n;
  while ((n = walker.nextNode())) if (n.nodeValue.length) nodes.push({ n, full: n.nodeValue });
  nodes.forEach(o => o.n.nodeValue = '');
  const total = nodes.reduce((a, o) => a + o.full.length, 0);
  const step = Math.max(2, Math.ceil(total / 350));
  const cursor = document.createElement('span');
  cursor.className = 'type-cursor';
  const box = document.getElementById('answerHistory');
  let ni = 0, ci = 0;
  (function tick() {
    let left = step;
    while (left > 0 && ni < nodes.length) {
      const o = nodes[ni], take = Math.min(left, o.full.length - ci);
      ci += take; left -= take;
      o.n.nodeValue = o.full.slice(0, ci);
      if (ci >= o.full.length) { ni++; ci = 0; }
    }
    if (ni < nodes.length) {
      const cur = nodes[ni];
      cur.n.parentNode.insertBefore(cursor, cur.n.nextSibling);
      if (box) box.scrollTop = box.scrollHeight;
      setTimeout(tick, 16);
    } else { cursor.remove(); onDone && onDone(); }
  })();
}

/* ---- Thinking / working panel (Claude jaisa) ---- */
function buildWorkCard(img) {
  // Sirf asli events dikhte hain: request gayi, jawab aaya. Koi nakli step nahi.
  const box = document.getElementById('answerHistory');
  const wrap = document.createElement('div');
  wrap.className = 'chat-bubble ai';
  wrap.innerHTML = `
    <div class="work-card collapsed">
      <button type="button" class="work-head">
        <span class="work-spinner"></span>
        <span class="work-title">${t('think')}</span>
        <span class="work-time">0s</span>
        <svg class="work-chev" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>
      <div class="work-body">
        <div class="work-cmd"><b>›</b> solve --subject="${escapeHtml(selectedSubject)}" --lang=${currentLanguage}${img ? ' --image' : ''}</div>
        <div class="work-steps"></div>
      </div>
    </div>`;
  box.appendChild(wrap);
  box.scrollTop = box.scrollHeight;

  const card = wrap.querySelector('.work-card');
  const list = wrap.querySelector('.work-steps');
  const title = wrap.querySelector('.work-title');
  const timeEl = wrap.querySelector('.work-time');
  wrap.querySelector('.work-head').onclick = () => card.classList.toggle('collapsed');

  const t0 = Date.now();
  const markDone = () => list.querySelectorAll('.work-step.run').forEach(s => s.classList.replace('run', 'ok'));
  const log = (text) => {
    markDone();
    const s = document.createElement('div');
    s.className = 'work-step run';
    s.innerHTML = `<span class="dot"></span><span>${text}</span><span class="tm">${((Date.now() - t0) / 1000).toFixed(1)}s</span>`;
    list.appendChild(s);
  };
  let secs = 0;
  const clock = setInterval(() => { secs++; timeEl.textContent = secs + 's'; }, 1000);
  log(t(img ? 'l_waitimg' : 'l_wait'));

  let planTimer = null, planned = false;
  return {
    log,
    plan(steps) {
      planned = true; list.innerHTML = ''; card.classList.remove('collapsed');
      let i = 0;
      const next = () => { if (i < steps.length) { log(escapeHtml(String(steps[i++]))); box.scrollTop = box.scrollHeight; } };
      next(); planTimer = setInterval(next, 2500);
    },
    finish() {
      clearInterval(planTimer); clearInterval(clock); markDone();
      title.textContent = t('done', Math.max(secs, 1));
      card.classList.add('done');
      if (planned) setTimeout(() => card.classList.add('collapsed'), 700);
    },
    remove() { clearInterval(planTimer); clearInterval(clock); wrap.remove(); }
  };
}

/* ---- Error card (high demand) + Retry ---- */
function showErrorCard(kind, detail) {
  if (detail) console.warn('AI error (' + kind + '):', detail);   // technical detail sirf console me
  const M = { demand: [t('errDemandT'), t('errDemandM')], network: [t('errNetT'), t('errNetM')], generic: [t('errGenT'), t('errGenM')] };
  const [tt, m] = M[kind] || M.generic;
  const box = document.getElementById('answerHistory');
  const wrap = document.createElement('div');
  wrap.className = 'chat-bubble ai';
  wrap.innerHTML = `
    <div class="err-card">
      <div class="err-title">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
        ${tt}
      </div>
      <div class="err-msg">${m}</div>
      <button type="button" class="retry-btn">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"></polyline><path d="M20.5 15a9 9 0 1 1-2.1-9.4L23 10"></path></svg>
        ${t('retry')}
      </button>
    </div>`;
  wrap.querySelector('.retry-btn').onclick = () => {
    wrap.remove();
    if (lastRequest) solveWithAI(lastRequest.q, lastRequest.img);
  };
  box.appendChild(wrap);
  box.scrollTop = box.scrollHeight;
}

/* ---- Main solve engine (override) ---- */
/* ---- AI calls ---- */
async function callAI(prompt, imageBase64, fast) {
  const URL_ = window.SUPABASE_FUNCTION_URL || "https://ktastwehnnqicriknewr.supabase.co/functions/v1/smart-task";
  const KEY_ = window.SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imt0YXN0d2Vobm5xaWNyaWtuZXdyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjUyNTk5NTEsImV4cCI6MjA4MDgzNTk1MX0.5_UvwaG0X8k_Emj-cMC0KjEqlvU6hgAt5IsHJdgARvk";
  const demandRe = /quota|rate.?limit|overload|busy|capacity|too many|unavailable|429|503|529/i;
  // Bada AI -> smart-task-solver, chhota AI (Groq) -> smart-task-fast (dono na chalein to purana smart-task).
  const SOLVER_URL = window.SUPABASE_SOLVER_URL || "https://ktastwehnnqicriknewr.supabase.co/functions/v1/smart-task-solver";
  const FAST_URL = window.SUPABASE_FAST_URL || "https://ktastwehnnqicriknewr.supabase.co/functions/v1/smart-task-fast";   // chhota AI (Groq)
  const post = (u) => fetch(u, {
    method: "POST",
    headers: { "Content-Type": "application/json", "apikey": KEY_, "Authorization": `Bearer ${KEY_}` },
    body: JSON.stringify(fast
      ? { prompt, language: currentLanguage, provider: 'groq' }          // chhota AI: Groq (js/ask-chat.js jaisa)
      : { prompt, language: currentLanguage, image: imageBase64 })       // bada AI
  });
  let res = await post(fast ? FAST_URL : SOLVER_URL);
  // naya function abhi deploy nahi hua (404) ya chhota AI fail hua (500) to purana smart-task chalega
  if (res.status === 404 || (fast && res.status === 500)) res = await post(URL_);
  if ([429, 502, 503, 504, 529].includes(res.status)) { const e = new Error('demand'); e.kind = 'demand'; throw e; }
  let data = {};
  try { data = await res.json(); } catch (e) {}
  // smart-task fail hone par bhi HTTP 200 deta hai (body me "⚠️ Error: ..." + error). Use jawab na maanke error maanenge,
  // taaki bada AI fail ho to turant chhote AI ka jawab dikhe aur "⚠️ Error" text answer ban kar na chhape.
  if (data && data.error) {
    const msg = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
    const e = new Error(msg); e.kind = demandRe.test(msg) ? 'demand' : 'generic'; throw e;
  }
  if (!res.ok && !(data.choices && data.choices[0]?.message?.content)) {
    const e = new Error(String(data.message || ('HTTP ' + res.status))); e.kind = 'generic'; throw e;
  }
  let raw = "";
  if (data.choices && data.choices[0]?.message?.content) raw = data.choices[0].message.content;
  else if (data.candidates && data.candidates[0]?.content?.parts?.[0]?.text) raw = data.candidates[0].content.parts[0].text;
  else if (data.content) raw = data.content;
  else if (data.result || data.response || data.output || data.message) raw = data.result || data.response || data.output || data.message;
  else if (data.error) {
    const msg = typeof data.error === 'string' ? data.error : (data.error.message || JSON.stringify(data.error));
    const e = new Error(msg); e.kind = demandRe.test(msg) ? 'demand' : 'generic'; throw e;
  }
  if (!raw) { const e = new Error('Invalid response from server'); e.kind = 'generic'; throw e; }
  return raw;
}

function cleanSteps(arr) {
  let items = arr.map(String);
  // Agar model ne poora numbered jawab ek hi string me daal diya ho to use todo
  if (items.length < 2 && /\d+[.)]\s/.test(items[0] || '')) items = items[0].split(/\s*\b\d{1,2}[.)]\s+/);
  const seen = new Set();
  return items
    .map(s => s.replace(/^\s*(?:\d+[.)]|[-*•])\s*/, '').replace(/[*_`#]/g, '').split(/[:：]/)[0].split(/\.\s/)[0].trim())
    .map(s => s.length > 60 ? s.slice(0, 57).trim() + '…' : s)
    .filter(s => s.length >= 3 && !seen.has(s.toLowerCase()) && seen.add(s.toLowerCase()))
    .slice(0, 5);
}

function parseRoute(raw) {
  try {
    const o = JSON.parse(String(raw).match(/\{[\s\S]*\}/)[0]);
    if (o.mode === 'direct' && typeof o.answer === 'string' && o.answer.trim()) return o;
    if (o.mode === 'deep' && Array.isArray(o.steps)) { o.steps = cleanSteps(o.steps); return o.steps.length >= 2 ? o : null; }
  } catch (e) {}
  return null;
}

/* ---- AI ki yaaddaasht: pichhle sawal-jawab prompt me jodte hain ----
   chatHistory (localStorage) me har AI jawab ke saath uska sawal (meta.q) saved hota hai.
   Wahi se pichhle jode nikal ke AI ko bhejte hain, isliye refresh ke baad bhi yaad rehta hai.
   "Nayi chat" dabane par chatHistory khali hoti hai, to yaaddaasht bhi saaf. */
function buildChatMemory(maxPairs = 4) {
  const MAX_Q = 300, MAX_A_NEW = 1500, MAX_A_OLD = 500, MAX_TOTAL = 4000;   // sabse naya jawab lamba, purane chhote
  const pairs = [];
  for (let i = chatHistory.length - 1; i >= 0 && pairs.length < maxPairs; i--) {
    const r = chatHistory[i];
    if (!r || r.type !== 'ai' || !r.meta || !r.meta.q) continue;   // menu/card/error messages chhod do
    let a = htmlToPlainText(r.html).replace(/^\s*(?:💡\s*)?Solution\s*\/\s*Answer\s*:?\s*/i, '');
    a = stripLeakedReasoning(a).replace(/\s+/g, ' ').trim();
    if (r.meta.cards) a = (a + ' [card dikhaya: ' + r.meta.cards + ']').trim();
    if (!a) continue;
    const cap = pairs.length === 0 ? MAX_A_NEW : MAX_A_OLD;      // pairs.length==0 => abhi tak sabse naya
    if (a.length > cap) a = a.slice(0, cap).trim() + ' …';
    const q = String(r.meta.q).replace(/\s+/g, ' ').trim().slice(0, MAX_Q);
    pairs.unshift({ q, a });
  }
  // Limit se zyada ho to sabse purane jode hat jaate hain
  const blocks = [];
  let total = 0;
  for (let i = pairs.length - 1; i >= 0; i--) {
    const b = `Student: ${pairs[i].q}\nTutor: ${pairs[i].a}`;
    if (total + b.length > MAX_TOTAL) break;
    total += b.length;
    blocks.unshift(b);
  }
  return blocks.join('\n\n');
}

/* ---- Interactive cards (js/ask-widgets.js / js/ask-diagrams.js / js/ask-letters.js) + "agla kadam" chips ---- */
function sbAsk(prompt) {
  const inp = document.getElementById('question'), btn = document.getElementById('solveBtn');
  if (!inp || (btn && btn.disabled)) return;     // koi jawab pehle se ban raha hai
  inp.value = prompt;
  solve();
}
function sbMountCards(record, widgets, letters) {
  const AW = window.AskWidgets, AL = window.AskLetters, host = document.getElementById('answerHistory');
  const nodes = [];
  (letters || []).forEach(l => { try { const m = AL && AL.mount(l); if (m) nodes.push(m); } catch (e) { console.warn('letter card', e); } });
  (widgets || []).forEach(w => { try { const m = AW && AW.mount(w, host); if (m) nodes.push(m); } catch (e) { console.warn('card', e); } });
  nodes.forEach(n => { if (record && record.id) n.setAttribute('data-for', record.id); });
  return nodes;
}
function sbAddChips(record, meta, extra) {
  const host = document.getElementById('answerHistory'), SB = window.SolverBlocks, AW = window.AskWidgets;
  if (!host || !SB || !meta) return;
  host.querySelectorAll('.sb-chips').forEach(n => n.remove());   // chips sirf sabse naye jawab par
  const list = SB.chips(meta, extra);
  if (!list.length) return;
  const row = document.createElement('div');
  row.className = 'sb-chips';
  if (record && record.id) row.setAttribute('data-for', record.id);
  list.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'sb-chip';
    try { if (AW && AW._h && AW._h.ic) b.appendChild(AW._h.ic(c.ic, 14)); } catch (e) {}
    b.appendChild(document.createTextNode(c.label));
    b.onclick = () => { const btn = document.getElementById('solveBtn'); if (btn && btn.disabled) return; row.remove(); sbAsk(c.prompt); };
    row.appendChild(b);
  });
  host.appendChild(row);
  scrollToBottom();
}
// Letter card ke "formal / informal me badlo" buttons
if (window.AskLetters) {
  window.AskLetters.onConvert = function (label, prompt) {
    const btn = document.getElementById('solveBtn'); if (btn && btn.disabled) return;
    appendChatMessage(escapeHtml(label), 'user');
    window.solveWithAI(prompt);
  };
}

/* ---- Main flow: chhota AI aage (direct jawab ya plan), bada AI peeche ---- */
window.solveWithAI = async function (questionText, imageBase64 = null) {
  lastRequest = { q: questionText, img: imageBase64 };
  window.__askLastUserQuery = String(questionText || '').slice(0, 300);   // card fail hone par "Dobara banao / Text me samjhao" isi se banta hai
  const AW = window.AskWidgets, AL = window.AskLetters;

  // Library ka diagram (heart, eye, DNA, nephron...): AI ke bina turant (tokens bhi bachte hain)
  if (!imageBase64 && AW && AW.localDiagram && !/sirf\s*text/i.test(questionText || '')) {
    const dg = AW.localDiagram(questionText || '');
    if (dg) {
      const nm = String(dg.title || (dg.data && dg.data.title) || '').replace(/\s*\(.*$/, '').trim();
      const intro = (nm ? `Ye raha **${nm}** ka diagram.` : 'Ye raha diagram.') + ' Kisi bhi number ya hisse par tap karo — naam aur kaam dikhega. Do ungliyon se zoom bhi kar sakte ho 👇';
      playChime();
      appendChatMessage(renderMarkdownWithMath(intro), 'ai', true, true, {
        meta: { q: questionText, subject: selectedSubject, lang: currentLanguage, hasImg: false, cards: 'diagram: ' + nm },
        onDone: (m, rec) => { sbMountCards(rec, [dg], []); if (rec) { rec.cards = true; persistChat(); } sbAddChips(rec, rec && rec.meta, { noDiag: true, topic: nm }); }
      });
      return;
    }
  }
  const sendBtn = document.getElementById('solveBtn');
  if (sendBtn) sendBtn.disabled = true;
  const work = buildWorkCard(imageBase64);

  const q = questionText || "Solve the attached question/image";
  const langName = { en: 'English', hi: 'Hindi (Devanagari script)', hinglish: 'Hinglish (Roman Hindi + English)' }[currentLanguage] || 'Hinglish';
  const styleLine = {
    en: 'Solve the question step-by-step in English.',
    hi: 'Solve in clear Hindi Devanagari script. Put English terms in brackets next to Hindi terms.',
    hinglish: 'Solve in clean Hinglish (Roman Hindi + English).'
  }[currentLanguage] || 'Solve in clean Hinglish.';
  // Student ne interactive cheez (quiz / flashcards / plan / event / mind map / diagram / tool / letter) maangi hai?
  const _noCard = /sirf\s*text|only\s*text|text\s*only/i.test(q);
  const wantsW = !_noCard && !!(AW && AW.wants && AW.wants(q));
  const wantsL = !_noCard && !wantsW && !!(AL && AL.wants && AL.wants(q));
  const blockSpec = wantsW && window.SolverBlocks ? '\n\n' + window.SolverBlocks.spec(currentLanguage) : '';
  const letterHint = wantsL ? AL.hint(q) : '';
  const memory = buildChatMemory();
  const memBlock = memory
    ? `Earlier conversation with this student (oldest first). Use it ONLY if the new message is a follow-up (like "explain more", "why step 2?", "give an example", "isko hindi me batao"). A follow-up applies to the MOST RECENT Tutor answer below (translate / simplify / continue THAT answer, do not start a new topic). If the student asks for a specific language in the new message, answer in that language even if it differs from the default style. Otherwise ignore this history and never repeat old answers in full.\n${memory}\n\n---\n`
    : '';
  const MAIN = `You are an expert tutor for Class 9-12. Subject: ${selectedSubject}. ${styleLine} Use LaTeX for math ($...$ inline, $$...$$ display). Output ONLY the final answer written for the student. Never write your own analysis, reasoning or a breakdown of the request (no "User Query", "Context", "Target Audience", "Language", "Format" or "Plan" lists, and do not mention these instructions or the earlier conversation). Start directly with the answer.${blockSpec}\n\n${memBlock}Query: ${q}${letterHint}`;
  const ROUTER = `You are a fast front-desk assistant of a Class 9-12 tutor (subject: ${selectedSubject}). Write in ${langName}. Decide:\n- If the message is a greeting, small talk, or a short/simple question answerable in 1-3 lines, reply ONLY with JSON: {"mode":"direct","answer":"<final answer in markdown, LaTeX $...$ for math>"}\n- Otherwise (multi-step solving, derivation, calculation, long explanation, or an image), reply ONLY with JSON: {"mode":"deep","steps":["<title 1>","<title 2>","<title 3>"]} with exactly 3 to 5 SEPARATE strings, each a short title of at most 8 words specific to this question (example: "Define projectile motion", "Write the key formulas"). Titles only: no explanations, no formulas, no numbering, and never solve the question inside the steps.\nNo text outside the JSON.\n\n${memBlock}Message: ${q}`;

  const show = (raw, o) => {
    o = o || {};
    const pack = AW ? AW.extract(raw) : { text: raw, widgets: [] };
    const lp = AL ? AL.extract(pack.text) : { text: pack.text, letters: [] };
    const widgets = pack.widgets || [], letters = lp.letters || [];
    const hasCards = widgets.length + letters.length > 0;
    const clean = cleanAIResponse(stripLeakedReasoning(lp.text));
    let html = renderMarkdownWithMath(clean);
    if (!clean.trim() && hasCards) html = renderMarkdownWithMath(letters.length ? 'Ye raha aapka letter 👇' : 'Ye raha 👇');
    const cardsStr = widgets.map(w => w.kind + (w.title ? ': ' + w.title : '')).concat(letters.map(() => 'letter')).join(', ');
    const meta = { q: questionText || (imageBase64 ? '[photo question]' : ''), subject: selectedSubject, lang: currentLanguage, hasImg: !!imageBase64 };
    if (cardsStr) meta.cards = cardsStr;
    playChime();
    appendChatMessage(hasCards ? html : `<b>💡 Solution / Answer:</b><br><br>${html}`, "ai", true, true, {
      meta,
      onDone: (m, rec) => {
        if (hasCards) { sbMountCards(rec, widgets, letters); if (rec) { rec.cards = true; persistChat(); } }
        if (AL && AL.note) AL.note(letters.length > 0);
        if (o.chips !== false && !letters.length) sbAddChips(rec, rec && rec.meta, { math: /\$|\\\(|[=∝√]/.test(clean) });
      }
    });
  };

  try {
    // Chhota AI pehle plan banata hai, phir bada AI usi plan par jawab likhta hai
    const looped = (s) => /(.)\1{5,}|(.{2,6})(?:\2){4,}|(\b\w+\b)(?:\s+\3){4,}/i.test(s);
    const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
    const covers = (ans, title) => {
      const a = norm(ans), tt = norm(title);
      if (a.includes(tt)) return true;
      const w = tt.split(' ').filter(x => x.length > 3).slice(0, 4);
      return w.length > 0 && w.filter(x => a.includes(x)).length >= Math.ceil(w.length * 0.6);
    };

    // Jawab tabhi "theek" maana jayega jab saaf karne ke baad usme kuch padhne layak text bacha ho
    const usable = (r) => typeof r === 'string' && /[\p{L}\p{N}]/u.test(cleanAIResponse(stripLeakedReasoning(r)));

    let route = (imageBase64 || wantsW || wantsL) ? null : await callAI(ROUTER, null, true).then(parseRoute).catch(() => null);
    if (route && route.mode === 'direct' && (looped(route.answer) || !usable(route.answer))) route = null;

    if (route && route.mode === 'direct') {
      work.log(t('l_direct')); work.finish(); show(route.answer, { chips: false });
      return;
    }

    const steps = route && route.mode === 'deep' ? route.steps : null;
    if (steps) work.plan(steps);

    const planBlock = steps
      ? `\n\nA fast assistant already planned this answer. Follow the plan in this order. Write each step as its own short section: a bold heading with the step title, then a concise explanation (formulas in LaTeX; one short worked example where a step asks for it). Keep the whole answer compact.\nPLAN:\n${steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`
      : '';
    const mainPrompt = MAIN + planBlock;
    const MAIN_TIMEOUT_MS = 25000;   // bada AI itne ms me na de to chhote AI ka jawab dikhega

    // Dono ek saath: bada AI (quality) + Groq backup (speed), dono ko wahi plan
    const _t0 = Date.now();
    const mainP = callAI(mainPrompt, imageBase64, false);
    mainP.then(() => console.info('[solver] bada AI jawab diya', Date.now() - _t0, 'ms'),
               (e) => console.warn('[solver] bada AI fail', Date.now() - _t0, 'ms', e && e.message));
    const backupP = imageBase64 ? null : callAI(mainPrompt, null, true);
    mainP.catch(() => {});
    if (backupP) backupP.catch(() => {});

    const first = await Promise.race([
      mainP.catch((e) => ({ err: e })),
      new Promise((r) => setTimeout(() => r({ timeout: true }), MAIN_TIMEOUT_MS))
    ]);

    let raw;
    if (typeof first === 'string') {
      raw = first; work.log(t('l_got'));
    } else if (backupP) {
      // Asli wajah bhi dikhao: timeout hua ya bade AI ne error diya (aur kya error)
      const why = first.timeout ? `timeout ${Math.round(MAIN_TIMEOUT_MS / 1000)}s` : `error: ${String(first.err && first.err.message || '').slice(0, 60)}`;
      console.warn('[solver] bade AI se jawab nahi mila ->', why);
      work.log(t('l_slow') + ' (' + why + ')');
      try {
        raw = await backupP;
        if (looped(AW ? AW.strip(raw) : raw) || !usable(raw)) throw new Error('loop-or-empty');
      } catch (e) {
        if (first.err) throw first.err;          // bada AI bhi fail tha
        raw = await mainP; work.log(t('l_got'));  // backup kharab nikla, bade AI ka intezaar
      }
    } else {
      if (first.err) throw first.err;
      raw = await mainP; work.log(t('l_got'));
    }
    if (!usable(raw)) { const e = new Error('Empty answer from AI'); e.kind = 'generic'; throw e; }   // khali jawab: "AI Tutor busy" card
    work.finish(); show(raw);
  } catch (err) {
    work.remove();
    showErrorCard(err.kind || (err instanceof TypeError ? 'network' : 'generic'), err.message);
  } finally {
    if (sendBtn) sendBtn.disabled = false;
  }
};

/* ---- Sound: header toggle + soft chime ---- */
let _audioCtx = null;
function playChime() {
  if (!isSpeechEnabledGlobally) return;
  try {
    _audioCtx = _audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const t = _audioCtx.currentTime;
    [660, 880].forEach((f, i) => {
      const o = _audioCtx.createOscillator(), g = _audioCtx.createGain(), s = t + i * 0.09;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.08, s + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.25);
      o.connect(g); g.connect(_audioCtx.destination);
      o.start(s); o.stop(s + 0.28);
    });
  } catch (e) {}
}
function syncSoundBtn() {
  document.documentElement.setAttribute('data-sound', isSpeechEnabledGlobally ? 'on' : 'off');
}
function toggleSound() {
  isSpeechEnabledGlobally = !isSpeechEnabledGlobally;
  localStorage.setItem('roitx_speech_pref', String(isSpeechEnabledGlobally));
  if (!isSpeechEnabledGlobally) stopCurrentSpeech(); else playChime();
  syncSoundBtn();
  showToast(t(isSpeechEnabledGlobally ? 'soundOn' : 'soundOff'));
}
document.addEventListener('click', (e) => {
  if (e.target.closest('.msg-speaker-btn')) setTimeout(syncSoundBtn, 60);
});
syncSoundBtn();


/* =====================================================
   LANGUAGE PACKS (Hindi = pura Devanagari, English = pure English)
   ===================================================== */
const I18N = {
  hinglish: {
    status:'Online · Saath me padhne ke liye taiyar', ph:'Apna sawaal ya equation likhein, bolein ya photo bhejein...',
    subjQ:'Apna vishay / subject chunein:', math:'Mathematics', phys:'Physics', gen:'General Math & Science Doubt', genS:'General Doubt', menu:'Main Menu',
    picked:f=>`Aapka vishay <b>${f}</b> select ho gaya hai! Neeche sawaal type karein, mic se bolein ya photo bhejein, main turant solution bhej dunga.`,
    admin:'Admin ko doubt bhejein', change:'Subject badlein', qstat:'Queue status dekhein', qecho:'Queue Status', home:'Main Menu',
    qPend:n=>`🕒 Aapke abhi <b>${n}</b> doubt admin queue me pending hain.`, qNone:'✅ Aapka koi doubt pending nahi hai!', qErr:'⚠️ Queue status check karne me error aaya.',
    think:'Soch raha hoon…', s_img:'Photo se question padh raha hoon', s_read:'Sawaal samajh raha hoon', s_find:s=>`${s} ke concepts aur formulas dhoondh raha hoon`, s_solve:'Step-by-step solution bana raha hoon', s_verify:'Answer verify kar raha hoon', done:n=>`Soch kar ${n}s me jawab diya`,
    errDemandT:'AI Tutor abhi busy hai', errDemandM:'Is waqt bahut saare students sawaal puchh rahe hain. Please thodi der baad dobara try karein.',
    errNetT:'Internet connection me problem hai', errNetM:'Apna network check karke dobara try karein.', errGenT:'AI Tutor abhi busy hai', errGenM:'Please thodi der baad dobara try karein.', retry:'Retry', regen:'Naya jawab banayein', regenPhoto:'Photo wale sawaal ke liye photo dobara bhejein',
    toastCopy:'Copy ho gaya ✅', toastUp:'Shukriya! Feedback record ho gaya 👍', toastDown:'Feedback note kar liya, isme sudhar kiya jayega 👎', soundOn:'Sound on 🔊', soundOff:'Sound off 🔇',
    micDenied:'Mic ki permission dein', micNo:'Is browser me mic support nahi hai', micOn:'Sun raha hoon…'
  },
  hi: {
    status:'ऑनलाइन · साथ में पढ़ने के लिए तैयार', ph:'अपना सवाल या समीकरण लिखें, बोलें या फोटो भेजें...',
    subjQ:'कृपया अपना विषय चुनें:', math:'गणित', phys:'भौतिक विज्ञान', gen:'सामान्य सवाल (गणित और विज्ञान)', genS:'सामान्य सवाल', menu:'मुख्य मेनू',
    picked:f=>`आपका विषय <b>${f}</b> चुन लिया गया है! नीचे सवाल लिखें, माइक से बोलें या फोटो भेजें, मैं तुरंत हल बता दूँगा।`,
    admin:'एडमिन को सवाल भेजें', change:'विषय बदलें', qstat:'कतार की स्थिति देखें', qecho:'कतार की स्थिति', home:'मुख्य मेनू',
    qPend:n=>`🕒 आपके अभी <b>${n}</b> सवाल एडमिन की कतार में लंबित हैं।`, qNone:'✅ आपका कोई भी सवाल लंबित नहीं है!', qErr:'⚠️ कतार की स्थिति जाँचने में त्रुटि हुई।',
    think:'सोच रहा हूँ…', s_img:'फोटो से सवाल पढ़ रहा हूँ', s_read:'सवाल समझ रहा हूँ', s_find:s=>`${s} की अवधारणाएँ और सूत्र खोज रहा हूँ`, s_solve:'चरण-दर-चरण हल तैयार कर रहा हूँ', s_verify:'उत्तर जाँच रहा हूँ', done:n=>`${n} सेकंड सोचकर उत्तर दिया`,
    errDemandT:'AI ट्यूटर अभी व्यस्त है', errDemandM:'इस समय बहुत से विद्यार्थी सवाल पूछ रहे हैं। कृपया थोड़ी देर बाद फिर से प्रयास करें।',
    errNetT:'इंटरनेट कनेक्शन में समस्या है', errNetM:'अपना नेटवर्क जाँचकर फिर से प्रयास करें।', errGenT:'AI ट्यूटर अभी व्यस्त है', errGenM:'कृपया थोड़ी देर बाद फिर से प्रयास करें।', retry:'फिर से प्रयास करें', regen:'नया उत्तर बनाएँ', regenPhoto:'फ़ोटो वाले सवाल के लिए फ़ोटो दोबारा भेजें',
    toastCopy:'कॉपी हो गया ✅', toastUp:'धन्यवाद! आपकी प्रतिक्रिया दर्ज हो गई 👍', toastDown:'प्रतिक्रिया दर्ज हो गई, इसमें सुधार किया जाएगा 👎', soundOn:'ध्वनि चालू 🔊', soundOff:'ध्वनि बंद 🔇',
    micDenied:'कृपया माइक की अनुमति दें', micNo:'इस ब्राउज़र में माइक समर्थित नहीं है', micOn:'सुन रहा हूँ…'
  },
  en: {
    status:'Online · Ready to study together', ph:'Type your question or equation, speak, or upload a photo...',
    subjQ:'Please select your study subject:', math:'Mathematics', phys:'Physics', gen:'General Math & Science Doubt', genS:'General Doubt', menu:'Main Menu',
    picked:f=>`Your subject <b>${f}</b> is selected! Type your question, use the mic, or upload a photo and I'll solve it instantly.`,
    admin:'Send doubt to admin', change:'Change subject', qstat:'Check queue status', qecho:'Queue Status', home:'Main Menu',
    qPend:n=>`🕒 You have <b>${n}</b> request(s) pending in the admin queue.`, qNone:'✅ You have no pending doubts in the queue!', qErr:'⚠️ Could not check the queue status.',
    think:'Thinking…', s_img:'Reading the question from the photo', s_read:'Understanding the question', s_find:s=>`Looking up ${s} concepts and formulas`, s_solve:'Building the step-by-step solution', s_verify:'Verifying the answer', done:n=>`Thought for ${n}s`,
    errDemandT:'AI Tutor is busy right now', errDemandM:'Many students are asking questions right now. Please try again after some time.',
    errNetT:'There is a problem with your internet connection', errNetM:'Check your network and try again.', errGenT:'AI Tutor is busy right now', errGenM:'Please try again after some time.', retry:'Retry', regen:'Regenerate', regenPhoto:'Please upload the photo again to regenerate',
    toastCopy:'Copied ✅', toastUp:'Thanks! Your feedback was recorded 👍', toastDown:'Feedback noted, we will work on improving this 👎', soundOn:'Sound on 🔊', soundOff:'Sound off 🔇',
    micDenied:'Please allow microphone access', micNo:'Microphone is not supported in this browser', micOn:'Listening…'
  }
};
function t(k, ...a) {
  const d = I18N[currentLanguage] || I18N.hinglish;
  const v = d[k] !== undefined ? d[k] : I18N.hinglish[k];
  return typeof v === 'function' ? v(...a) : v;
}
function subjLabel(s, short) { return s === 'Mathematics' ? t('math') : s === 'Physics' ? t('phys') : t(short ? 'genS' : 'gen'); }

function applyUiLanguage() {
  const st = document.querySelector('.online-status'); if (st) st.textContent = t('status');
  const q = document.getElementById('question'); if (q) q.placeholder = t('ph');
  const p = document.getElementById('ctxPill'); if (p) p.textContent = subjLabel(selectedSubject, true);
  document.documentElement.lang = currentLanguage === 'en' ? 'en' : 'hi';
}
const _selectLanguageOrig = selectLanguage;
window.selectLanguage = function (l, label) { _selectLanguageOrig(l, label); applyUiLanguage(); };

/* ---- Options cards in chosen language ---- */
function optionsCard(text, buttons) {
  return `<div class="interactive-card"><div class="card-text">${text}</div><div class="interactive-btn-group">` +
    buttons.map(([fn, label]) => `<button class="wa-action-btn" onclick="${fn}">${label}</button>`).join('') +
    `</div></div>`;
}
window.renderFieldSelection = function () {
  applyUiLanguage();
  appendChatMessage(optionsCard(t('subjQ'), [
    ["selectField('Mathematics')", t('math')],
    ["selectField('Physics')", t('phys')],
    ["selectField('General Doubt')", t('gen')],
    ["renderMainMenu()", t('menu')]
  ]), "ai", false);
};
window.selectField = function (field) {
  selectedSubject = field;
  const label = subjLabel(field);
  appendChatMessage(label, "user");
  applyUiLanguage();
  setTimeout(() => appendChatMessage(optionsCard(t('picked', `${subjLabel(field, true)}`), [
    ["openAdminDoubtModal()", t('admin')],
    ["renderFieldSelection()", t('change')],
    ["checkQueueStatus()", t('qstat')],
    ["renderMainMenu()", t('home')]
  ]), "ai", false), 200);
};
window.renderMainMenu = function () {
  appendChatMessage(t('menu'), "user");
  setTimeout(renderLanguageSelection, 200);
};
window.checkQueueStatus = async function () {
  appendChatMessage(t('qecho'), "user");
  try {
    const { count, error } = await window.supabaseClient.from('doubts').select('*', { count: 'exact' }).eq('status', 'pending').eq('session_id', getSessionId());
    if (error) return appendChatMessage(t('qErr'), "ai");
    appendChatMessage(count > 0 ? t('qPend', count) : t('qNone'), "ai");
  } catch (e) { appendChatMessage(t('qErr'), "ai"); }
};

/* =====================================================
   FEEDBACK -> SUPABASE (sirf 👎 -> existing doubts queue)
   ===================================================== */
async function sendFeedbackToServer(record, reasons, other) {
  // Naya table nahi: pehle se bani `doubts` queue me ek row jati hai
  if (!window.supabaseClient) return false;
  try {
    let user = null;
    try {
      user = window.getCurrentUser ? await window.getCurrentUser()
           : ((await window.supabaseClient.auth.getSession()).data.session || {}).user;
    } catch (e) {}
    const m = record.meta || {};
    const lines = [`👎 Feedback: ${reasons.join(', ')}`];
    if (other) lines.push(`Details: ${other}`);
    lines.push(`Sawaal: ${m.q || '(photo)'}`, `AI ka answer: ${htmlToPlainText(record.html).slice(0, 500)}`);
    const { error } = await window.supabaseClient.from('doubts').insert([{
      question: lines.join('\n'),
      status: 'pending',
      session_id: getSessionId(),
      user_id: (user && user.id) || null,
      user_email: (user && user.email) || null,
      user_name: user && user.email ? user.email.split('@')[0] : 'Guest'
    }]);
    if (error) { console.warn('Feedback save error:', error.message); return false; }
    record.fbSent = true;
    persistChat();
    return true;
  } catch (e) { console.warn('Feedback save failed', e); return false; }
}

/* =====================================================
   MIC (voice input) — Web Speech API
   ===================================================== */
let recog = null, micActive = false;
function stopMic() { if (recog && micActive) { try { recog.stop(); } catch (e) {} } }
function toggleMic() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return showToast(t('micNo'));
  if (micActive) return stopMic();
  stopCurrentSpeech();
  const ta = document.getElementById('question'), btn = document.getElementById('micBtn');
  const base = ta.value.trim() ? ta.value.trim() + ' ' : '';
  recog = new SR();
  recog.lang = currentLanguage === 'en' ? 'en-IN' : 'hi-IN';
  recog.interimResults = true;
  recog.continuous = false;
  recog.onstart = () => { micActive = true; btn.classList.add('listening'); ta.placeholder = t('micOn'); };
  recog.onresult = (e) => {
    let txt = '';
    for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;
    ta.value = base + txt; autoGrowInput();
  };
  recog.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') showToast(t('micDenied')); };
  recog.onend = () => { micActive = false; btn.classList.remove('listening'); applyUiLanguage(); };
  try { recog.start(); } catch (e) {}
}

applyUiLanguage();


/* =====================================================
   👎 FEEDBACK FORM (checkbox options + Other: 20–100 chars)
   ===================================================== */
Object.assign(I18N.hinglish, {
  fbTitle:'Kya galat laga?', fbSub:'Ek ya zyada option chunein',
  fbOpts:['Galat answer / jaankari','Bahut zyada time laga','Formatting issue (formula / equation)','Voice ki problem','Sawaal samajh nahi aaya','Other'],
  fbOtherPh:'Apna feedback yahan likhein...', fbRange:'Kam se kam 20 aur zyada se zyada 100 characters', fbCancel:'Cancel', fbSend:'Send', fbFail:'Feedback nahi bhej paya, dobara try karein'
});
Object.assign(I18N.hi, {
  fbTitle:'क्या गलत लगा?', fbSub:'एक या अधिक विकल्प चुनें',
  fbOpts:['गलत उत्तर / जानकारी','बहुत ज़्यादा समय लगा','फ़ॉर्मेटिंग की समस्या (सूत्र / समीकरण)','आवाज़ की समस्या','सवाल समझ नहीं आया','अन्य'],
  fbOtherPh:'अपनी बात यहाँ लिखें...', fbRange:'कम से कम 20 और अधिकतम 100 अक्षर', fbCancel:'रद्द करें', fbSend:'भेजें', fbFail:'प्रतिक्रिया नहीं भेज पाए, फिर से प्रयास करें'
});
Object.assign(I18N.en, {
  fbTitle:'What went wrong?', fbSub:'Select one or more options',
  fbOpts:['Incorrect answer/information','Too much time','Formatting issue (formula/equation)','Voice issue',"Couldn't understand the question",'Other'],
  fbOtherPh:'Write your feedback here...', fbRange:'Minimum 20 and maximum 100 characters', fbCancel:'Cancel', fbSend:'Send', fbFail:'Could not send feedback, please try again'
});
const FB_EN = ['Incorrect answer/information','Too much time','Formatting issue (formula/equation)','Voice issue',"Couldn't understand the question",'Other'];

function openFeedbackSheet(record, onSent) {
  if (document.querySelector('.fb-overlay')) return;
  const ov = document.createElement('div');
  ov.className = 'fb-overlay';
  ov.innerHTML = `
    <div class="fb-sheet" role="dialog" aria-modal="true">
      <div class="fb-title">${t('fbTitle')}</div>
      <div class="fb-sub">${t('fbSub')}</div>
      <div class="fb-list">
        ${t('fbOpts').map((x, i) => `<label class="fb-opt"><input type="checkbox" value="${i}"><span class="box"></span><span class="lbl">${x}</span></label>`).join('')}
      </div>
      <div class="fb-otherwrap" style="display:none">
        <textarea maxlength="100" placeholder="${t('fbOtherPh')}"></textarea>
        <div class="fb-count"><span class="fb-hint">${t('fbRange')}</span><span class="fb-n">0/100</span></div>
      </div>
      <div class="fb-actions">
        <button type="button" class="fb-cancel">${t('fbCancel')}</button>
        <button type="button" class="fb-send" disabled>${t('fbSend')}</button>
      </div>
    </div>`;
  document.body.appendChild(ov);

  const boxes = [...ov.querySelectorAll('input[type=checkbox]')];
  const wrap = ov.querySelector('.fb-otherwrap'), ta = ov.querySelector('textarea');
  const nEl = ov.querySelector('.fb-n'), hint = ov.querySelector('.fb-hint');
  const send = ov.querySelector('.fb-send');
  const OTHER = boxes.length - 1;

  const lenOf = () => Array.from(ta.value.trim()).length;
  function validate() {
    const picked = boxes.filter(b => b.checked);
    const other = boxes[OTHER].checked;
    wrap.style.display = other ? 'block' : 'none';
    const len = lenOf();
    nEl.textContent = `${len}/100`;
    const badLen = other && (len < 20 || len > 100);
    hint.classList.toggle('bad', badLen && len > 0);
    send.disabled = !(picked.length > 0 && (!other || (len >= 20 && len <= 100)));
  }
  boxes.forEach(b => b.addEventListener('change', validate));
  ta.addEventListener('input', validate);

  const close = () => ov.remove();
  ov.addEventListener('click', (e) => { if (e.target === ov) close(); });
  ov.querySelector('.fb-cancel').onclick = close;

  send.onclick = async () => {
    send.disabled = true;
    const label = send.textContent; send.textContent = '…';
    const reasons = boxes.filter(b => b.checked).map(b => FB_EN[+b.value]);
    const other = boxes[OTHER].checked ? ta.value.trim() : '';
    const ok = await sendFeedbackToServer(record, reasons, other);
    if (ok) { close(); onSent && onSent(); showToast(t('toastDown')); }
    else { send.textContent = label; send.disabled = false; showToast(t('fbFail')); }
  };
}


Object.assign(I18N.hinglish, { l_wait:'Sawaal server ko bhej diya, jawab ka intezaar', l_waitimg:'Sawaal aur photo server ko bhej di, jawab ka intezaar', l_got:'Jawab mil gaya, dikha raha hoon' });
Object.assign(I18N.hi,       { l_wait:'सवाल सर्वर को भेज दिया, उत्तर की प्रतीक्षा', l_waitimg:'सवाल और फोटो सर्वर को भेज दी, उत्तर की प्रतीक्षा', l_got:'उत्तर मिल गया, दिखा रहा हूँ' });
Object.assign(I18N.en,       { l_wait:'Question sent to the server, waiting for the answer', l_waitimg:'Question and photo sent to the server, waiting for the answer', l_got:'Answer received, displaying it' });

Object.assign(I18N.hinglish, { l_direct:'Chhota sawaal hai, seedha jawab de raha hoon' });
Object.assign(I18N.hi,       { l_direct:'छोटा सवाल है, सीधे उत्तर दे रहा हूँ' });
Object.assign(I18N.en,       { l_direct:'Short question, answering directly' });

Object.assign(I18N.hinglish, { l_ok:'Jawab ko plan se milaya: saare hisse maujood hain', l_fix:n=>`Jawab ko plan se milaya: ${n} hissa chhut gaya tha, jodh raha hoon` });
Object.assign(I18N.hi,       { l_ok:'उत्तर को योजना से मिलाया: सभी हिस्से मौजूद हैं', l_fix:n=>`उत्तर को योजना से मिलाया: ${n} हिस्सा छूट गया था, जोड़ रहा हूँ` });
Object.assign(I18N.en,       { l_ok:'Checked the answer against the plan: every step is covered', l_fix:n=>`Checked the answer against the plan: ${n} step(s) missing, adding them` });

Object.assign(I18N.hinglish, { l_slow:'Bada AI abhi dheere chal raha hai, chhote AI ka jawab dikha raha hoon' });
Object.assign(I18N.hi,       { l_slow:'बड़ा AI अभी धीमा चल रहा है, छोटे AI का उत्तर दिखा रहा हूँ' });
Object.assign(I18N.en,       { l_slow:'The main AI is slow right now, showing the fast AI\'s answer' });


/* =====================================================
   ASK-CHAT SE AAYA DOUBT: page khulte hi message apne aap jata hai
   ===================================================== */
(function autoSendIncomingPrompt() {
  if (!INCOMING_PROMPT) return;

  // Topic dekh kar subject chuno (taaki AI sahi subject ke hisaab se jawab de)
  function guessSubject(t) {
    const x = t.toLowerCase();
    if (/(trigonometr|\balgebra|calculus|integral|derivative|differentiat|matri(?:x|ces)|determinant|\bvectors?\b|probabilit|geometry|\b(?:sin|cos|tan|cot|sec|cosec)\b|\bmaths?\b|ganit|गणित|equation|quadratic|polynomial|\blimits?\b|logarithm|sequence|statistic|identit)/.test(x)) return 'Mathematics';
    if (/(physics|newton|\bforce\b|motion|velocity|acceleration|electric|magnet|optics|\blens\b|\bcurrent\b|\bwaves?\b|thermo|gravity|bhautik|भौतिक|projectile|kinematic|circuit|nuclear|\bwork\b.*energy)/.test(x)) return 'Physics';
    return '';
  }

  async function run() {
    const ta = document.getElementById('question');
    if (!ta) return;
    const sub = guessSubject(INCOMING_PROMPT);
    if (sub) selectedSubject = sub;
    if (typeof applyUiLanguage === 'function') applyUiLanguage();
    ta.value = INCOMING_PROMPT;
    try { await solve(); }
    finally {
      // refresh par dobara na chale: ?q= hata do
      try { window.history.replaceState(null, '', window.location.pathname + window.location.hash); } catch (e) {}
    }
  }

  // sab (supabase, listeners, purani chat restore) taiyar hone ke baad
  const go = () => setTimeout(run, 350);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
})();
