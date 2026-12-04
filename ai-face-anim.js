/* Photo Face Animator — ask-chat.html
   ai-face.js ko chhue bina kaam karta hai. Har .ai-face par ek canvas lagata hai aur
   auth/ai-face.webp (cartoon photo) ko "mesh warp" karke asli expressions banata hai:
   palak jhapakna, bhaunh upar/neeche, muskaan, bolte waqt jabda khulna, sir tedha/hilna, nazar idhar-udhar.
   States (data-state): idle | thinking | listening | speaking | understanding | clear   (+ data-mood="happy")
   ai-face.js jo CSS vars set karta hai wahi padhta hai: --open (mooh), --px/--py (nazar), class .blink (palak).
   Agar WebGL na chale (ya file:// se khola ho) to sirf palak + mooh wale overlays chalte hain, photo static rehti hai. */
(function () {
  'use strict';

  var SRC = 'auth/ai-face.webp?v=3'; // 256x256, chehre ke charon taraf safed jagah (zoom-out)
  var IMG = 256;                // source size
  var CS = 128;                 // canvas internal size
  var K = CS / IMG;
  var ZOOM = 0.84;              // < 1 = chehra peeche (chhota). Photo me safed padding hai, isliye kinara nahi dikhta
var EXT0 = -28.44, EXT = 312.88; // padded photo landmark-space me [-28.44 .. 284.44] tak failti hai
  var GRID = 36;                // mesh (36x36 cells)
  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---------- photo ke landmarks (256x256 space) ---------- */
  var EYES = [{ x: 94, y: 148, rx: 13, ry: 10 }, { x: 167, y: 148, rx: 13, ry: 10 }];
  var BROW_L = [92, 121], BROW_R = [170, 121];
  var MOUTH = { cx: 128, y: 218, cornerL: [97, 217], cornerR: [159, 217] };
  var LID_TOP = '#c79a89', LID_BOT = '#dbb09d', LASH = '#3b2420';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function G(x, y, cx, cy, r) { var dx = (x - cx) / r, dy = (y - cy) / r; return Math.exp(-(dx * dx + dy * dy)); }

  /* ---------- warp: ek point ko pose ke hisaab se khiskao ---------- */
  function warp(x, y, p, out) {
    var dx = 0, dy = 0, w;

    // bhaunhein (+ = upar)
    dy -= p.brL * 7 * G(x, y, BROW_L[0], BROW_L[1], 22);
    dy -= p.brR * 7 * G(x, y, BROW_R[0], BROW_R[1], 22);

    // nazar: aankh ki putli thodi khisakti hai
    w = G(x, y, EYES[0].x, EYES[0].y, 9) + G(x, y, EYES[1].x, EYES[1].y, 9);
    dx += p.gx * 1.7 * w; dy += p.gy * 1.7 * w;

    // muskaan: kone upar + bahar, gaal upar  (smile < 0 = kone neeche)
    var cl = G(x, y, MOUTH.cornerL[0], MOUTH.cornerL[1], 14);
    var cr = G(x, y, MOUTH.cornerR[0], MOUTH.cornerR[1], 14);
    dy -= p.smile * 4.5 * (cl + cr);
    dx -= p.smile * 2 * cl; dx += p.smile * 2 * cr;
    var ch = G(x, y, 80, 190, 20) + G(x, y, 176, 190, 20);
    dy -= Math.max(0, p.smile) * 2.5 * ch;

    // "o" (pucker): kone andar
    dx += p.pucker * 10 * cl; dx -= p.pucker * 10 * cr;

    // mooh ek taraf (sochte waqt)
    dx += p.mshift * 5 * G(x, y, MOUTH.cx, MOUTH.y, 30);

    // jabda: mooh ke neeche ka hissa niche jata hai
    var t = clamp((y - 222) / 28, 0, 1);
    var jw = t * t * (3 - 2 * t);
    var jx = Math.exp(-Math.pow((x - MOUTH.cx) / 62, 2));
    dy += p.open * 14 * jw * jx;

    out[0] = x + dx; out[1] = y + dy;
  }

  /* ---------- mesh data ---------- */
  var NV = (GRID + 1) * (GRID + 1);
  var SX = new Float32Array(NV), SY = new Float32Array(NV);
  var UV = new Float32Array(NV * 2), POS = new Float32Array(NV * 2);
  var IDX = new Uint16Array(GRID * GRID * 6);
  (function () {
    var i, j, k = 0, q = 0;
    for (j = 0; j <= GRID; j++) for (i = 0; i <= GRID; i++) {
      var x = EXT0 + i / GRID * EXT, y = EXT0 + j / GRID * EXT, n = j * (GRID + 1) + i;
      SX[n] = x; SY[n] = y; UV[n * 2] = i / GRID; UV[n * 2 + 1] = j / GRID;
    }
    for (j = 0; j < GRID; j++) for (i = 0; i < GRID; i++) {
      var a = j * (GRID + 1) + i, b = a + 1, c = a + GRID + 1, d = c + 1;
      IDX[q++] = a; IDX[q++] = b; IDX[q++] = c; IDX[q++] = b; IDX[q++] = d; IDX[q++] = c;
    }
  })();

  /* ---------- WebGL (ek shared canvas, sab chehron ke liye) ---------- */
  var img = new Image(), imgReady = false;
  var gl = null, glc = null, prog, aPos, aUv, uT, uOff, posBuf;

  function initGL() {
    try {
      glc = document.createElement('canvas'); glc.width = glc.height = CS;
      gl = glc.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: true });
      if (!gl) return false;
      function sh(type, src) {
        var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('shader');
        return s;
      }
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER,
        'attribute vec2 a_pos;attribute vec2 a_uv;varying vec2 v_uv;uniform vec4 u_t;uniform vec2 u_off;' +
        'void main(){vec2 p=(a_pos-128.0)*u_t.z;vec2 r=vec2(p.x*u_t.x-p.y*u_t.y,p.x*u_t.y+p.y*u_t.x)+u_off;' +
        'gl_Position=vec4(r.x/128.0,-r.y/128.0,0.0,1.0);v_uv=a_uv;}'));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER,
        'precision mediump float;varying vec2 v_uv;uniform sampler2D u_tex;void main(){gl_FragColor=texture2D(u_tex,v_uv);}'));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
      gl.useProgram(prog);
      aPos = gl.getAttribLocation(prog, 'a_pos'); aUv = gl.getAttribLocation(prog, 'a_uv');
      uT = gl.getUniformLocation(prog, 'u_t'); uOff = gl.getUniformLocation(prog, 'u_off');

      var uvBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
      gl.bufferData(gl.ARRAY_BUFFER, UV, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(aUv); gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0);

      posBuf = gl.createBuffer();
      var idxBuf = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, IDX, gl.STATIC_DRAW);

      var tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);   // file:// par yahan error aata hai
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.viewport(0, 0, CS, CS);
      return true;
    } catch (e) { gl = null; return false; }
  }

  /* ---------- overlays: palak aur mooh ke andar ka hissa ---------- */
  function drawLid(ctx, e, blink, happy) {
    var amt = Math.max(blink, happy);
    if (amt < 0.03) return;
    var topY = e.y - e.ry - 4, botY = e.y + e.ry + 2;
    var edge = topY + (botY - topY) * amt;
    var bow = 3 * blink * (1 - happy);
    var g = ctx.createLinearGradient(0, topY, 0, botY);
    g.addColorStop(0, LID_TOP); g.addColorStop(1, LID_BOT);
    ctx.save();
    ctx.beginPath(); ctx.ellipse(e.x, e.y, e.rx + 1.5, e.ry + 2.5, 0, 0, 6.2832); ctx.clip();
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(e.x - e.rx - 4, topY); ctx.lineTo(e.x + e.rx + 4, topY); ctx.lineTo(e.x + e.rx + 4, edge);
    ctx.quadraticCurveTo(e.x, edge + bow * 2, e.x - e.rx - 4, edge);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.lineCap = 'round'; ctx.strokeStyle = LASH;
    if (happy > 0.05) {                       // ^ ^ khush aankhein
      ctx.globalAlpha = happy; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(e.x - e.rx + 1, e.y + 4); ctx.quadraticCurveTo(e.x, e.y - 9, e.x + e.rx - 1, e.y + 4); ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (blink > 0.55) {                // band aankh ki palak-line
      ctx.globalAlpha = clamp((blink - 0.55) * 3, 0, 1); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(e.x - e.rx, edge - 0.5); ctx.quadraticCurveTo(e.x, edge + bow * 2 + 0.5, e.x + e.rx, edge - 0.5); ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  var tmpA = [0, 0], tmpB = [0, 0], tmpC = [0, 0];
  function drawMouth(ctx, p) {
    if (p.open < 0.04) return;
    var hw = Math.max(6, 19 + p.open * 8 - p.pucker * 11 + p.happy * 4);
    var h = p.open * 15 + p.pucker * 3 + 0.6;
    warp(MOUTH.cx - hw, MOUTH.y, p, tmpA);
    warp(MOUTH.cx + hw, MOUTH.y, p, tmpB);
    warp(MOUTH.cx, MOUTH.y + 2, p, tmpC);
    var lx = tmpA[0], ly = tmpA[1], rx = tmpB[0], ry = tmpB[1], mx = tmpC[0], my = tmpC[1];
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.quadraticCurveTo(mx, my + 2, rx, ry);
    ctx.bezierCurveTo(rx - hw * 0.15, ry + h * 1.35, lx + hw * 0.15, ly + h * 1.35, lx, ly);
    ctx.closePath();
    ctx.fillStyle = '#3d1519'; ctx.fill();
    ctx.save(); ctx.clip();
    if (h > 3) { ctx.fillStyle = '#d4636f'; ctx.beginPath(); ctx.ellipse(mx, my + h * 0.95, hw * 0.55, h * 0.45, 0, 0, 6.2832); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.93)';
    ctx.fillRect(lx + hw * 0.2, Math.min(ly, my) - 0.5, hw * 1.6, Math.min(2.4, 0.8 + h * 0.3));
    ctx.restore();
    ctx.lineWidth = 1.3; ctx.lineJoin = 'round'; ctx.strokeStyle = '#a14b3f'; ctx.stroke();
    ctx.restore();
  }

  /* ---------- pose: state -> target ---------- */
  function newPose() {
    return { brL: 0, brR: 0, smile: 0.3, open: 0, pucker: 0, mshift: 0, happy: 0, tilt: 0, nod: 0, gx: 0, gy: 0, blink: 0 };
  }
  function num(el, name, d) {
    var v = parseFloat(el.style.getPropertyValue(name));
    return isNaN(v) ? d : v;
  }
  function target(f, t, seed) {
    var st = f.getAttribute('data-state') || 'idle';
    var T = newPose();
    T.gx = num(f, '--px', 0); T.gy = num(f, '--py', 0);
    var talk = 0;
    if (st === 'thinking') { T.brR = 1; T.brL = -0.15; T.smile = -0.55; T.mshift = 1; T.tilt = -6; }
    else if (st === 'listening') { T.brL = T.brR = 0.8; T.open = 0.35; T.pucker = 0.85; T.smile = 0; }
    else if (st === 'speaking') {
      var o = clamp(num(f, '--open', 0.25), 0, 1);
      T.open = 0.2 + o * 0.8; T.smile = 0.1; T.brL = T.brR = o * 0.5; talk = o;
    }
    else if (st === 'understanding') {
      T.brR = 1.2; T.brL = -0.6; T.smile = -0.1; T.tilt = 5;
      T.gx = Math.sin(t / 190) * 2.4; T.gy = 0;
    }
    else if (st === 'clear') { T.happy = 1; T.smile = 1; T.brL = T.brR = 0.5; T.open = 0.25; }
    if (f.getAttribute('data-mood') === 'happy') { T.happy = 1; T.smile = 1; T.brL = T.brR = 0.5; T.open = Math.max(T.open, 0.25); T.pucker = 0; }
    T.blink = f.classList.contains('blink') ? 1 : 0;
    if (!reduce) {                                    // sir bilkul stable; sirf kabhi-kabhi bhaunh halki si uthti hai
      var flick = Math.sin(t / 1900 + seed) * Math.sin(t / 3100 + seed * 2);
      if (flick > 0.82) { T.brL += 0.3; T.brR += 0.3; }
    }
    return T;
  }
  var RATE = { open: 0.55, blink: 0.6, brL: 0.3, brR: 0.3, tilt: 0.2, nod: 0.4, gx: 0.3, gy: 0.3 };
  function ease(p, T) {
    for (var k in p) { var r = RATE[k] || 0.22; p[k] += (T[k] - p[k]) * r; }
  }

  /* ---------- render ---------- */
  function render(f, t) {
    var fa = f._fa, p = fa.p;
    ease(p, target(f, t, fa.seed));
    if (dock && f === dockFace) dock.style.setProperty('--glow', clamp(p.open, 0, 1).toFixed(2));
    var rad = p.tilt * Math.PI / 180, ctx = fa.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, CS, CS);
    if (gl) {
      var i, k = 0;
      for (i = 0; i < NV; i++) { warp(SX[i], SY[i], p, tmpA); POS[k++] = tmpA[0]; POS[k++] = tmpA[1]; }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, POS, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform4f(uT, Math.cos(rad), Math.sin(rad), ZOOM, 0);
      gl.uniform2f(uOff, 0, p.nod);
      gl.drawElements(gl.TRIANGLES, IDX.length, gl.UNSIGNED_SHORT, 0);
      ctx.drawImage(glc, 0, 0, CS, CS);
    }
    ctx.translate(CS / 2, CS / 2 + p.nod * K);
    ctx.rotate(rad);
    ctx.scale(ZOOM * K, ZOOM * K);
    ctx.translate(-IMG / 2, -IMG / 2);
    if (!gl) ctx.drawImage(img, EXT0, EXT0, EXT, EXT);
    drawLid(ctx, EYES[0], p.blink, p.happy);
    drawLid(ctx, EYES[1], p.blink, p.happy);
    drawMouth(ctx, p);
  }

  function attach(f) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = CS; cv.className = 'fa-canvas';
    f.insertBefore(cv, f.firstChild);
    f.classList.add('has-canvas');
    f._fa = { cv: cv, ctx: cv.getContext('2d'), p: newPose(), seed: Math.random() * 6.28 };
  }

  var last = 0;
  function tick(ts) {
    requestAnimationFrame(tick);
    if (document.hidden || ts - last < 33) return;      // ~30fps
    last = ts;
    var list = document.querySelectorAll('.ai-face');
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f.offsetWidth) continue;                     // chhupa template
      var r = f.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      if (!f._fa) attach(f);
      render(f, ts);
    }
  }

  /* ---------- bolne wala floating chehra (dock) ----------
     - awaaz aate hi dikhta hai, band hote hi chala jata hai
     - kheench kar kahin bhi rakho (jagah yaad rehti hai)
     - tap karo = awaaz band (speaker button dabane jaisa)
     - ring awaaz ke hisaab se chamakti hai (--glow) */
  var dock = null, dockFace = null, POS_KEY = 'roitx_voice_dock_pos';
  function setDockPos(x, y) {
    var w = dock.offsetWidth || 56, h = dock.offsetHeight || 56;
    x = clamp(x, 6, window.innerWidth - w - 6); y = clamp(y, 6, window.innerHeight - h - 16);
    dock.style.left = x + 'px'; dock.style.top = y + 'px'; dock.style.right = 'auto';
    return [x, y];
  }
  function stopSpeech() {
    var b = window.activeSpeakerBtn;
    if (b && b.click) { b.click(); return; }
    try { window.speechSynthesis.cancel(); } catch (e) {}
  }
  function mountDock() {
    if (dock || !window.aiFaceMake || !document.body) return;
    dock = document.createElement('div');
    dock.className = 'ai-voice-dock';
    dock.setAttribute('role', 'button');
    dock.setAttribute('aria-label', 'AI bol raha hai. Awaaz band karne ke liye tap karo');
    dock.title = 'Tap: awaaz band  |  Kheencho: jagah badlo';
    dockFace = window.aiFaceMake('sm', 'idle');      // ai-face.js isko baaki chehron ki tarah sync rakhta hai
    dock.appendChild(dockFace);
    document.body.appendChild(dock);

    try {                                            // pichhli jagah wapas
      var sv = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      if (sv && typeof sv.x === 'number') setDockPos(sv.x, sv.y);
    } catch (e) {}

    var drag = null;
    dock.addEventListener('pointerdown', function (e) {
      var r = dock.getBoundingClientRect();
      drag = { sx: e.clientX, sy: e.clientY, ox: r.left, oy: r.top, moved: false };
      try { dock.setPointerCapture(e.pointerId); } catch (err) {}
    });
    dock.addEventListener('pointermove', function (e) {
      if (!drag) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true; dock.classList.add('drag');
      setDockPos(drag.ox + dx, drag.oy + dy);
    });
    function end(cancel) {
      if (!drag) return;
      var d = drag; drag = null; dock.classList.remove('drag');
      if (d.moved) {
        try { var r = dock.getBoundingClientRect(); localStorage.setItem(POS_KEY, JSON.stringify({ x: r.left, y: r.top })); } catch (e) {}
      } else if (!cancel) stopSpeech();
    }
    dock.addEventListener('pointerup', function () { end(false); });
    dock.addEventListener('pointercancel', function () { end(true); });
    window.addEventListener('resize', function () {
      if (dock.style.left) { var r = dock.getBoundingClientRect(); setDockPos(r.left, r.top); }
    });
  }
  // chat ke andar koi chhota chehra (greeting avatar / sochne wala bubble) screen par dikh raha hai?
  function smallFaceVisible() {
    var cw = document.getElementById('chatWindow') || document.getElementById('chat');
    if (!cw) return false;
    var cr = cw.getBoundingClientRect();
    // sirf wahi hissa jo sach mein screen par hai (page scroll hone par chat box screen se bahar tak lamba hota hai)
    var vr = { top: Math.max(cr.top, 0), bottom: Math.min(cr.bottom, window.innerHeight || document.documentElement.clientHeight),
               left: Math.max(cr.left, 0), right: Math.min(cr.right, window.innerWidth || document.documentElement.clientWidth) };
    var list = cw.querySelectorAll('.ai-face');
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (dock.contains(f) || f.id === 'aiFace') continue;
      var r = f.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      if (r.bottom > vr.top && r.top < vr.bottom && r.right > vr.left && r.left < vr.right) return true;
    }
    return false;
  }
  function syncDock() {
    if (!dock) return;
    var talking = dockFace.getAttribute('data-state') === 'speaking';
    var show = talking && !smallFaceVisible();     // chhota chehra dikhe to bada dock nahi; gayab hote hi aayega
    if (show !== dock.classList.contains('on')) dock.classList.toggle('on', show);
  }
  setInterval(syncDock, 100);

  img.onload = function () { imgReady = true; initGL(); mountDock(); requestAnimationFrame(tick); };
  img.onerror = function () { /* image na mile to purana static chehra dikhta rahega */ };
  img.src = SRC;
})();
