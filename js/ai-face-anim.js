/* AI Face (original vector character) — ask-chat.html
   Koi photo nahi: chehra, haath, bulb sab SVG me khud banaya gaya hai (copyright ka jhanjhat nahi).
   js/ai-face.js jo set karta hai wahi padhta hai:
     data-state  : idle | thinking | understanding | clear | listening | speaking | nod | thumbs     (+ data-mood="happy")
     --open      : bolte waqt mooh ka khulna   --px/--py : nazar     class .blink : palak
   Sochne ke stages (js/ask-chat.js ke think bubble ke saath):
     thinking      -> pehli ungli (index finger) kanpati (temple) par tap karti hai, "..." dots, nazar upar
     understanding -> haath thodi par aata hai, aankhein padhte hue idhar-udhar, ek bhaunh upar
     clear         -> haath neeche, bulb jagta hai, ^ ^ aankhein + muskaan
   Awaaz ke hisaab se chehra badalta hai (accent + male/female) -> neeche VOICE section dekho. */
(function () {
  'use strict';

  var reduce = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(el, name, d) { var v = parseFloat(el.style.getPropertyValue(name)); return isNaN(v) ? d : v; }
  function f2(v) { return (Math.round(v * 100) / 100); }

  /* =====================================================================
     1) ART  (viewBox 64x64, gol badge me kata jata hai)
     ===================================================================== */
  /* '§' = har chehre ka alag number (gradient/clip id aapas me na takrayein) */
  function P(cls, d, extra) { return '<path class="' + cls + '" d="' + d + '"' + (extra || '') + '/>'; }
  function L(d, color, w, op) { return '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round" opacity="' + (op == null ? 1 : op) + '"/>'; }
  function grad(type, id, attrs, stops) {
    return '<' + type + ' id="' + id + '§" ' + attrs + '>' + stops.map(function (s) {
      return '<stop offset="' + s[0] + '" style="stop-color:' + s[1] + ';stop-opacity:' + (s[2] == null ? 1 : s[2]) + '"/>';
    }).join('') + '</' + type + '>';
  }
  function u(id) { return 'url(#' + id + '§)'; }

  var FACE_D = 'M18.2 25C18.2 14.8 23.8 10.4 32 10.4S45.8 14.8 45.8 25C45.8 31 44.6 35.4 41.6 39C38.8 42.4 35.4 44.4 32 44.4S25.2 42.4 22.4 39C19.4 35.4 18.2 31 18.2 25Z';

  /* ek aankh: safedi + putli (clip ke andar) + palkein. Palak ka aakaar har frame render() banata hai */
  function eye(k, cx) {
    return '<clipPath id="clip' + k + '§"><path data-k="clip' + k + '"/></clipPath>' +
      '<g data-k="e' + k + '">' +
        '<g clip-path="url(#clip' + k + '§)">' +
          '<rect x="' + (cx - 5) + '" y="22" width="10" height="11" fill="' + u('sclera') + '"/>' +
          '<g data-k="p' + k + '">' +
            '<circle cx="' + cx + '" cy="27.7" r="2.25" fill="' + u('iris') + '"/>' +
            '<circle cx="' + cx + '" cy="27.7" r="2.2" fill="none" stroke="#1c100b" stroke-width=".35" opacity=".7"/>' +
            '<circle cx="' + cx + '" cy="27.7" r="1.05" fill="#0d0706"/>' +
            '<circle cx="' + (cx + .8) + '" cy="26.8" r=".62" fill="#fff"/>' +
            '<circle cx="' + (cx - .8) + '" cy="28.7" r=".28" fill="#fff" opacity=".75"/>' +
          '</g>' +
          '<path data-k="sh' + k + '" fill="none" stroke="#3a1f18" stroke-width="1.5" opacity=".2"/>' +
        '</g>' +
        '<path data-k="crs' + k + '" class="st-skin2" fill="none" stroke-width=".55" stroke-linecap="round" opacity=".85"/>' +
        '<path data-k="low' + k + '" class="st-skin2" fill="none" stroke-width=".45" stroke-linecap="round" opacity=".9"/>' +
        '<path data-k="lid' + k + '" fill="none" stroke="#241410" stroke-width=".95" stroke-linecap="round"/>' +
      '</g>';
  }

  /* ===== haath: 3D jaisa =====
     Koi photo/file nahi: har ungli gol "capsule" hai; canvas par har pixel ki roshni, chhaya, silwat aur
     nakhoon khud ginte hain, skin rang CSS ke --skin se. Ek rang + pose ek hi baar banta hai (cache). */
  var HPX = 11;                                   // 1 art unit = itne pixel
  var BOX = { x: -11, y: -14, w: 32, h: 44 };   // pehle 22x38: chin wale haath ki kalai (x ~15) kinare par kat jati thi
  /* capsule: [x1,y1,z1,r1, x2,y2,z2,r2, chapta] */
  function chain(pts, flat) {
    var out = [];
    for (var i = 0; i < pts.length - 1; i++) out.push(pts[i].concat(pts[i + 1], [flat || 1]));
    return out;
  }
  var POSES = {
    hPoint: {                                      // kanpati par pehli ungli, baaki narm mutthi
      over: 5,
      parts: [
        chain([[1.2, 24, 0, 3.7], [1, 19, 0, 3.2], [.9, 15.5, 0, 3.5]], .72),                                 // kalai
        chain([[.2, 17, 0, 2.9], [-.4, 12, .2, 2.4]], .72), chain([[1.4, 17.4, 0, 2.9], [2.4, 13, .2, 2.4]], .72),
        chain([[2.6, 11.4, .6, 2.0], [4.7, 13.2, 1.4, 1.8], [1.6, 14.3, 1, 1.5]]),                            // mudi ungliyan (thodi moti)
        chain([[2.8, 14.2, .5, 1.9], [4.6, 16, 1.2, 1.7], [1.8, 16.8, .8, 1.4]]),
        chain([[-1.9, 18.6, 1, 2.2], [-2.8, 15, 2.2, 1.75], [-1, 12.6, 3, 1.45], [1.7, 11.9, 3, 1.15]]),      // angootha
        chain([[-1, 13, .6, 2], [-.7, 8.4, 1, 1.65], [-.4, 5.6, 1.1, 1.5], [0, 2, 1.2, 1.3]])                 // pehli ungli
      ],
      nails: [[0, 2.3, -83, 1.4, 1], [1.7, 11.9, -15, 1.15, .86]],
      folds: [[-.65, 8.1, 6, 1.3], [-.35, 5.3, 6, 1.1], [-2.5, 15.2, 50, 1.3], [4.3, 13, 55, 1], [4.2, 15.6, 55, 1]]
    },
    hChin: {                                       // (0,0) = thodi: ungli thodi ke aage, angootha neeche
      parts: [
        chain([[11.5, 20, 0, 3.7], [8.8, 11.5, 0, 3.2], [7, 8, 0, 3.5]], .72),                                // kalai
        chain([[7.4, 9.4, 0, 3.3], [5, 4.2, .2, 2.7]], .72), chain([[6.5, 9.4, 0, 3.1], [3.9, 6.6, .2, 2.5]], .72),   // hatheli ki peeth
        chain([[4.8, 8.4, 0, 2.5], [1.8, 5.2, .6, 2], [-1, 3.2, .7, 1.6]]),                                   // angootha (thodi ke neeche)
        chain([[5.8, 5.4, 1.2, 2.05], [2.2, 4.6, 2.5, 1.8], [.5, 6.6, 1.4, 1.45]]),                           // mudi ungliyan (moti, jodon wali)
        chain([[6.6, 8, 1, 1.95], [3.5, 7.8, 2.2, 1.7], [2, 9.6, 1.2, 1.38]]),
        chain([[7.2, 10.4, .8, 1.75], [4.8, 10.6, 1.8, 1.5], [3.7, 12, .9, 1.22]]),
        chain([[5.9, 2.8, 1.6, 2.1], [2.5, .7, 2.5, 1.78], [.7, .2, 2.6, 1.66], [-3, .4, 2.3, 1.42]])           // pehli ungli
      ],
      over: 7,
      nails: [[-2.9, .4, 183, 1.3, .85]],
      folds: [[2.4, .7, 28, 1.3], [-.3, .25, 4, 1.15], [2, 4.6, 100, 1.2], [3.5, 7.6, 92, 1.1]]
    },
    hThumb: {                                      // thumbs-up: mutthi, angootha seedha upar (angootha ki nok = (-3.3,-8))
      over: 6,
      parts: [
        chain([[1, 27, 0, 3.7], [1, 22, 0, 3.5], [1, 17, 0, 3.8]], .72),                                       // kalai
        chain([[1.2, 15.5, 0, 3.9], [1.2, 9.5, 0, 4.0]], .8),                                                  // mutthi ki peeth
        chain([[-4.2, 6.9, 2.2, 1.75], [3.8, 6.9, 2.2, 1.75]]), chain([[-4.2, 10.3, 2.3, 1.75], [3.8, 10.3, 2.3, 1.75]]),   // 4 mudi ungliyan
        chain([[-4.2, 13.7, 2.3, 1.75], [3.8, 13.7, 2.3, 1.75]]), chain([[-3.9, 17, 2.2, 1.7], [3.4, 17, 2.2, 1.7]]),
        chain([[-1.8, 10, .4, 2.7], [-3, 4, 1, 2.25], [-3.3, -1, 1.3, 1.95], [-3.3, -6.6, 1.3, 1.6]])             // angootha
      ],
      nails: [[-3.3, -6.7, -90, 1.5, 1]],
      folds: [[-1.4, 6.9, 90, 1.5], [-1.4, 10.3, 90, 1.5], [-1.4, 13.7, 90, 1.5], [-1.4, 17, 90, 1.4], [-3.3, -2.6, 6, 1.2], [3.2, 8.6, 90, 1.2]]
    },
    hOpen: {                                       // khula panja (hatheli saamne)
      parts: [
        chain([[0, 15, 0, 3.6], [0, 8.6, 0, 3.3], [0, 4.6, 0, 3.7]], .6),
        chain([[-1.1, 8, 0, 2.7], [-3.1, 0, 0, 1.75]], .62), chain([[-.3, 8, 0, 2.7], [-1.1, -.6, 0, 1.8]], .62),
        chain([[.6, 8, 0, 2.7], [1.2, -.6, 0, 1.75]], .62), chain([[1.4, 8, 0, 2.6], [3.3, .6, 0, 1.6]], .62),
        chain([[-3.1, 0, .2, 1.65], [-4.3, -4.4, .2, 1.42], [-5.4, -8.4, .2, 1.18]]),
        chain([[-1.1, -.6, .3, 1.72], [-1.6, -6, .3, 1.48], [-1.9, -10.9, .3, 1.22]]),
        chain([[1.2, -.6, .2, 1.68], [1.8, -5.8, .2, 1.45], [2.4, -10.3, .2, 1.2]]),
        chain([[3.3, .6, .1, 1.5], [4.7, -3.2, .1, 1.3], [6.2, -6.9, .1, 1.07]]),
        chain([[-1.8, 8.2, .4, 2.7], [-4.6, 3.8, 1, 2], [-6.4, 1.2, 1, 1.6], [-8.3, -1.9, 1, 1.28]], .82)    // angootha
      ],
      nails: [],
      folds: [[-3.2, -.4, 76, 1.5], [-4.35, -4.6, 74, 1.2], [-1.1, -1, 84, 1.5], [-1.6, -6.2, 84, 1.3], [1.2, -1, 96, 1.5],
              [1.8, -6, 97, 1.3], [3.3, .3, 110, 1.4], [4.7, -3.4, 110, 1.1], [-6.3, 1.3, 38, 1.4]],
      lines: [[[-4.2, 2.1], [-.6, 3.5], [4.2, .9]], [[-4.4, 3.7], [-.8, 4.2], [3.4, 3.7]], [[-4.2, 2.8], [-.2, 5.2], [-1, 10]]]
    }
  };

  function toRGB(c, d) {
    var m = /^#?([0-9a-f]{6})$/i.exec(String(c).trim());
    if (!m) return d;
    var n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  var handCache = {};
  function renderHand(name, skin) {
    var key = name + skin;
    if (handCache[key]) return handCache[key];
    var P0 = POSES[name], W = BOX.w * HPX, H = BOX.h * HPX, N = W * H;
    var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    var cx = cv.getContext('2d'); if (!cx) return '';
    var Z = new Float32Array(N).fill(-99), NX = new Float32Array(N), NY = new Float32Array(N), NZ = new Float32Array(N), A = new Float32Array(N);
    var px = 1 / HPX, K = .8;

    // 1) har ungli/hissa: oonchai + normal; jud te waqt narm mel (smooth max)
    var top = new Float32Array(N);
    P0.parts.forEach(function (segs, pi) {
      var h = new Float32Array(N).fill(-99), nx = new Float32Array(N), ny = new Float32Array(N), nz = new Float32Array(N);
      segs.forEach(function (s) {
        var x1 = s[0], y1 = s[1], z1 = s[2], r1 = s[3], x2 = s[4], y2 = s[5], z2 = s[6], r2 = s[7], fl = s[8];
        var dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, R = Math.max(r1, r2) + px;
        var i0 = Math.max(0, Math.floor((Math.min(x1, x2) - R - BOX.x) * HPX)), i1 = Math.min(W - 1, Math.ceil((Math.max(x1, x2) + R - BOX.x) * HPX));
        var j0 = Math.max(0, Math.floor((Math.min(y1, y2) - R - BOX.y) * HPX)), j1 = Math.min(H - 1, Math.ceil((Math.max(y1, y2) + R - BOX.y) * HPX));
        for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
          var x = BOX.x + (i + .5) * px, y = BOX.y + (j + .5) * px;
          var t = clamp(((x - x1) * dx + (y - y1) * dy) / l2, 0, 1);
          var ex = x - x1 - dx * t, ey = y - y1 - dy * t, r = r1 + (r2 - r1) * t, d = Math.sqrt(ex * ex + ey * ey);
          var cov = clamp((r - d) * HPX + .5, 0, 1); if (!cov) continue;
          var k = j * W + i; if (cov > A[k]) A[k] = cov;
          var dd = Math.min(d, r * .995), q = Math.sqrt(r * r - dd * dd), z = z1 + (z2 - z1) * t + q * fl;
          if (z > h[k]) {
            h[k] = z;
            var vx = ex * fl, vy = ey * fl, vz = q, len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
            nx[k] = vx / len; ny[k] = vy / len; nz[k] = vz / len;
          }
        }
      });
      for (var k = 0; k < N; k++) {
        if (h[k] < -90) continue;
        if (pi === P0.over) top[k] = 1;
        var m = clamp(.5 + (h[k] - Z[k]) / (2 * K), 0, 1);
        NX[k] += (nx[k] - NX[k]) * m; NY[k] += (ny[k] - NY[k]) * m; NZ[k] += (nz[k] - NZ[k]) * m;
        Z[k] = (Z[k] < -90 ? h[k] : Z[k] + (h[k] - Z[k]) * m + K * m * (1 - m));
      }
    });

    // 2) aas-paas ki oonchai ka ausat -> ungliyon ke beech gehri chhaya (ambient occlusion)
    function blur(src, rad) {
      var tmp = new Float32Array(N), out = new Float32Array(N), i, j, sum, c;
      for (j = 0; j < H; j++) { sum = 0; c = 0;
        for (i = -rad; i < W; i++) {
          if (i + rad < W) { sum += src[j * W + i + rad]; c++; }
          if (i - rad - 1 >= 0) { sum -= src[j * W + i - rad - 1]; c--; }
          if (i >= 0) tmp[j * W + i] = sum / c; } }
      for (i = 0; i < W; i++) { sum = 0; c = 0;
        for (j = -rad; j < H; j++) {
          if (j + rad < H) { sum += tmp[(j + rad) * W + i]; c++; }
          if (j - rad - 1 >= 0) { sum -= tmp[(j - rad - 1) * W + i]; c--; }
          if (j >= 0) out[j * W + i] = sum / c; } }
      return out;
    }
    var zf = new Float32Array(N); for (var q0 = 0; q0 < N; q0++) zf[q0] = Z[q0] < -90 ? -1 : Z[q0];
    var zb = blur(zf, Math.round(HPX * .8));

    // jod ke gol ubhaar narm karo (normal ko halka blur)
    [NX, NY, NZ].forEach(function (arr) {
      var w = new Float32Array(N), i;
      for (i = 0; i < N; i++) w[i] = Z[i] < -90 ? 0 : 1;
      var bw = blur(w, 3), bv = blur(blur(arr, 3), 2);
      for (i = 0; i < N; i++) if (w[i]) arr[i] = arr[i] * .25 + (bv[i] / (bw[i] || 1)) * .75;
    });

    var cast = blur(top, 4), edge = blur(top, 1), sdx = Math.round(HPX * .3), sdy = Math.round(HPX * .55);

    // 3) rang + roshni
    var sk = toRGB(skin, [198, 138, 94]);
    var img = cx.createImageData(W, H), D = img.data;
    var lx = -.48, ly = -.56, lz = .675;
    function bump(v, s) { return Math.exp(-v * v / (s * s)); }
    for (var jj = 0; jj < H; jj++) for (var ii = 0; ii < W; ii++) {
      var k2 = jj * W + ii; if (!A[k2]) continue;
      var X = BOX.x + (ii + .5) * px, Y = BOX.y + (jj + .5) * px;
      var a0 = NX[k2], b0 = NY[k2], c0 = NZ[k2], ln = Math.sqrt(a0 * a0 + b0 * b0 + c0 * c0) || 1; a0 /= ln; b0 /= ln; c0 /= ln;
      var col = [sk[0], sk[1], sk[2]], dark = 0, red = 0, spec = .1, f;
      // jodon aur ungli ki nok par halki laali
      P0.folds.forEach(function (F) {
        var ax = X - F[0], ay = Y - F[1]; if (ax * ax + ay * ay > 6) return;
        var cs = Math.cos(F[2] * Math.PI / 180), sn = Math.sin(F[2] * Math.PI / 180);
        var u0 = ax * cs + ay * sn, v0 = -ax * sn + ay * cs, hw = F[3];
        var fade = clamp(1 - (u0 * u0) / (hw * hw), 0, 1);
        var cur = v0 - .16 * u0 * u0;
        dark += fade * (.2 * bump(cur, .11) + .13 * bump(cur - .42, .1));
        red += .55 * bump(Math.sqrt(ax * ax + ay * ay), 1.15);
      });
      (P0.lines || []).forEach(function (L0) {                 // hatheli ki rekhayein
        var best = 9;
        for (var n = 0; n <= 90; n++) {
          var t = n / 90, bx = (1 - t) * (1 - t) * L0[0][0] + 2 * (1 - t) * t * L0[1][0] + t * t * L0[2][0];
          var by = (1 - t) * (1 - t) * L0[0][1] + 2 * (1 - t) * t * L0[1][1] + t * t * L0[2][1];
          var d2 = (X - bx) * (X - bx) + (Y - by) * (Y - by); if (d2 < best) best = d2;
        }
        dark += .17 * Math.exp(-best / .02);
      });
      if (name === 'hOpen') {                                  // gaddi aur poron par gulabi
        red += .6 * bump(Math.hypot(X + 2.9, Y - 6), 2.2) + .45 * bump(Math.hypot(X - 3, Y - 6), 2);
        [[-5.3, -8], [-1.85, -10.4], [2.35, -9.8], [6, -6.5], [-8, -1.4]].forEach(function (T0) { red += .6 * bump(Math.hypot(X - T0[0], Y - T0[1]), 1.3); });
      }
      red = Math.min(1, red);
      col[0] += (214 - col[0]) * red * .2; col[1] += (92 - col[1]) * red * .2; col[2] += (84 - col[2]) * red * .2;
      // nakhoon
      P0.nails.forEach(function (n) {
        var ax = X - n[0], ay = Y - n[1], cs = Math.cos(n[2] * Math.PI / 180), sn = Math.sin(n[2] * Math.PI / 180);
        var u1 = (ax * cs + ay * sn) / (n[3] * .88), v1 = (-ax * sn + ay * cs) / (n[3] * .6 * n[4]);
        var e = Math.pow(Math.abs(u1), 2.6) + Math.pow(Math.abs(v1), 2.2);
        if (e < 1.35) {
          var inn = clamp((1.05 - e) * 6, 0, 1), tipW = clamp((u1 - .62) * 5, 0, 1);
          var nr = 226 + 20 * tipW, ng = 146 + 78 * tipW, nb = 140 + 72 * tipW, mx = inn * .62;
          col[0] += (nr * (.55 + sk[0] / 500) - col[0]) * mx; col[1] += (ng * (.55 + sk[1] / 360) - col[1]) * mx; col[2] += (nb * (.55 + sk[2] / 290) - col[2]) * mx;
          dark += .16 * bump(e - 1.08, .14);
          spec += inn * (.12 + .5 * bump(v1 + .38, .2) * clamp(1 - u1 * u1, 0, 1));
        }
      });
      var dot = a0 * lx + b0 * ly + c0 * lz;
      var dif = clamp((dot + .35) / 1.35, 0, 1);
      var shade = .54 + .6 * dif;
      var ao = 1 - clamp((zb[k2] - zf[k2]) * .3, 0, .42);
      var sss = bump(dif - .45, .22) * .5 + (1 - c0) * .35;     // kinare par khoon wali garmahat
      var rimL = Math.pow(1 - c0, 3) * clamp(a0 * .7 - b0 * .2 + .3, 0, 1);
      var hx = lx, hy = ly, hz = lz + 1, hl = Math.sqrt(hx * hx + hy * hy + hz * hz);
      var sp = Math.pow(clamp((a0 * hx + b0 * hy + c0 * hz) / hl, 0, 1), 28) * spec;
      var hh = (Math.imul(ii, 374761393) + Math.imul(jj, 668265263)) | 0; hh = Math.imul(hh ^ (hh >>> 13), 1274126177);
      var grain = (((hh ^ (hh >>> 16)) & 255) / 255 - .5) * 5;
      if (P0.over != null && jj >= sdy && ii >= sdx) dark += .3 * (1 - edge[k2]) * Math.max(cast[(jj - sdy) * W + ii - sdx], cast[k2]);
      var light = shade * ao * (1 - Math.min(.5, dark));
      for (var c = 0; c < 3; c++) {
        f = col[c] * light;
        f *= c === 0 ? 1 + sss * .13 : c === 1 ? 1 - sss * .07 : 1 - sss * .1;
        f += sp * 190 + rimL * 46 + grain;
        D[k2 * 4 + c] = clamp(f, 0, 255);
      }
      D[k2 * 4 + 3] = A[k2] * 255;
    }
    cx.putImageData(img, 0, 0);
    return (handCache[key] = cv.toDataURL('image/png'));
  }

  function handImg(name) {
    return '<image data-k="img' + name + '" x="' + BOX.x + '" y="' + BOX.y + '" width="' + BOX.w + '" height="' + BOX.h + '" preserveAspectRatio="none"/>';
  }
  function sleeve(y) {
    // arm ek poora tube: upar kalai ke neeche chhaya, sleeve par gehra kinara (hoodie se alag dikhe), cuff kalai ko dhakta hai
    var d = 'M-5.2 ' + (y + .6) + 'H5.6C7.9 ' + (y + 14) + ' 9.6 ' + (y + 28) + ' 10.4 62H-10C-9 ' + (y + 28) + '-7.2 ' + (y + 13) + '-5.2 ' + (y + .6) + 'Z';
    var cuff = 'x="-6" y="' + (y - 1.4) + '" width="12.6" height="5.4" rx="2.4"';
    return '<path d="' + d + '" fill="#000" opacity=".22" transform="translate(-.9 .8)"/>' +      // hoodie par arm ki chhaya
      P('s-cloth', d, ' stroke="var(--cloth2)" stroke-width=".7" stroke-linejoin="round"') + '<path d="' + d + '" fill="' + u('side') + '"/>' +
      L('M-3.8 ' + (y + 7) + 'Q0 ' + (y + 9.6) + ' 3.4 ' + (y + 8.2) + 'M-2.2 ' + (y + 12.6) + 'Q2 ' + (y + 14.2) + ' 6 ' + (y + 12), '#000', .6, .2) +
      '<rect x="-6" y="' + (y - .6) + '" width="12.6" height="5.4" rx="2.4" fill="#000" opacity=".25"/>' +   // cuff ke neeche chhaya
      '<rect class="s-cloth2" ' + cuff + '/>' +
      '<rect ' + cuff + ' fill="' + u('side') + '"/>' +
      L('M-3.8 ' + (y - .6) + 'v3.2M-1.5 ' + (y - .6) + 'v3.4M.8 ' + (y - .6) + 'v3.4M3.1 ' + (y - .6) + 'v3.2', '#fff', .5, .2);
  }
  var HAND_POINT = handImg('hPoint') + '<g transform="translate(1 0)">' + sleeve(19.2) + '</g>';
  var HAND_CHIN = handImg('hChin') + '<g transform="translate(8.6 11.8) rotate(-19) translate(0 -13)">' + sleeve(13) + '</g>';
  var HAND_OPEN = handImg('hOpen') + sleeve(9.4);
  var HAND_THUMB = handImg('hThumb') + '<g transform="translate(1 0)">' + sleeve(21.2) + '</g>';

  var ART =
    '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" focusable="false" aria-hidden="true">' +
    '<defs>' +
      grad('radialGradient', 'light', 'cx=".42" cy=".34" r=".68"', [[0, '#fff', .26], [.55, '#fff', 0], [.8, '#3b1408', .08], [1, '#3b1408', .3]]) +
      grad('linearGradient', 'side', 'x1="0" y1="0" x2="1" y2="0"', [[0, '#fff', .12], [.45, '#fff', 0], [1, '#000', .28]]) +
      grad('linearGradient', 'neck', 'x1="0" y1="0" x2="0" y2="1"', [[0, '#2a0d05', .5], [.55, '#2a0d05', .14], [1, '#2a0d05', 0]]) +
      grad('linearGradient', 'hair', 'x1=".2" y1="0" x2=".8" y2="1"', [[0, 'var(--hair2)'], [.38, 'var(--hair)'], [1, 'var(--hair)']]) +
      grad('radialGradient', 'sclera', 'cx=".5" cy=".55" r=".55"', [[0, '#ffffff'], [.6, '#f4f0ee'], [1, '#cfc2bf']]) +
      grad('radialGradient', 'iris', 'cx=".5" cy=".68" r=".62"', [[0, 'var(--iris2)'], [.55, 'var(--iris)'], [1, '#160c08']]) +
      grad('radialGradient', 'blush', 'cx=".5" cy=".5" r=".5"', [[0, '#e5484d', .75], [1, '#e5484d', 0]]) +
    '</defs>' +
    /* background me narm roshni */
    '<circle cx="20" cy="14" r="20" fill="#fff" opacity=".07"/>' +
    /* chamak (clear state me) */
    '<g data-k="sp1"><path class="s-gold" d="M0-2.6 .7-.7 2.6 0 .7 .7 0 2.6-.7 .7-2.6 0-.7-.7Z"/></g>' +
    '<g data-k="sp2"><path class="s-gold" d="M0-2.6 .7-.7 2.6 0 .7 .7 0 2.6-.7 .7-2.6 0-.7-.7Z"/></g>' +

    '<g transform="translate(32 64) scale(.92) translate(-32 -64)">' +
      /* lambe / bob baal ka peechhe wala hissa */
      '<g data-k="hairb">' +
        '<g class="hb-long">' + P('', 'M15.6 26C12.8 12.4 21.4 5.6 32 5.6S51.2 12.4 48.4 26C48 36 50.6 44 53.4 52C54 58 50 63 45 64H19C14 63 10 58 10.6 52C13.4 44 16 36 15.6 26Z', ' fill="' + u('hair') + '"') +
          L('M16.6 32C16.6 42 13.4 48 14 57M20 40C20 48 18 54 19 61M47.4 32C47.4 42 50.6 48 50 57M44 40C44 48 46 54 45 61', 'var(--hair2)', .7, .45) + '</g>' +
        '<g class="hb-bob">' + P('', 'M14.8 27C12.4 12.6 21.4 6 32 6S51.6 12.6 49.2 27C49 34 50.4 39.6 47.4 43.4C44 45 40 43 40 40H24C24 43 20 45 16.6 43.4C13.6 39.6 15 34 14.8 27Z', ' fill="' + u('hair') + '"') +
          L('M17 28C17 34 16 39 18 42.6M47 28C47 34 48 39 46 42.6', 'var(--hair2)', .7, .5) + '</g>' +
      '</g>' +
      /* kandhe + hoodie */
      '<g data-k="body">' +
        P('s-cloth', 'M4 72C4 58 9.6 52.4 18.6 49.4L25.4 46.4H38.6L45.4 49.4C54.4 52.4 60 58 60 72Z') +
        P('', 'M4 72C4 58 9.6 52.4 18.6 49.4L25.4 46.4H38.6L45.4 49.4C54.4 52.4 60 58 60 72Z', ' fill="' + u('side') + '"') +
        /* gardan */
        P('s-skin', 'M26.8 36V47C27.6 51.6 36.4 51.6 37.2 47V36Z') +
        P('', 'M26.8 36V47C27.6 51.6 36.4 51.6 37.2 47V36Z', ' fill="' + u('neck') + '"') +
        /* hood ka collar */
        P('s-cloth2', 'M26.6 45C22.6 45.8 21.4 48.4 22.8 50.6C25 55 29 56.8 32 56.8S39 55 41.2 50.6C42.6 48.4 41.4 45.8 37.4 45C38 50 35.4 51.8 32 51.8S26 50 26.6 45Z') +
        L('M23.4 49.8C25.8 54 29 55.6 32 55.6S38.2 54 40.6 49.8', '#fff', .55, .22) +
        L('M13 57.6C15.4 59.6 16.4 62 16.4 66M51 57.6C48.6 59.6 47.6 62 47.6 66M26 58.6 27 64M38 58.6 37 64', '#000', .8, .16) +
        L('M29.4 55.6C28.8 58.4 29.4 60.4 29 62.6M34.6 55.6C35.2 58.4 34.6 60 35 62', '#eef2f7', .8, .92) +
        L('M29 62.4V64M35 61.8V63.4', '#94a3b8', 1.3) +
      '</g>' +
      /* sir */
      '<g data-k="head">' +
        '<g data-k="ears">' +
          P('s-skin', 'M19 25.4C14.6 23.4 14.4 30 16.4 32.4C17.4 34 19 34.4 20 33Z') + P('s-skin', 'M45 25.4C49.4 23.4 49.6 30 47.6 32.4C46.6 34 45 34.4 44 33Z') +
          L('M17.8 27C16.4 27.4 16.4 30.4 18 31.4M46.2 27C47.6 27.4 47.6 30.4 46 31.4', '#6b2a17', .6, .38) +
          '<g class="earr"><circle cx="17.6" cy="34" r="1.05" fill="#fbbf24"/><circle cx="46.4" cy="34" r="1.05" fill="#fbbf24"/><circle cx="17.9" cy="33.7" r=".3" fill="#fff"/><circle cx="46.7" cy="33.7" r=".3" fill="#fff"/></g>' +
        '</g>' +
        '<path data-k="face" class="s-skin" d="' + FACE_D + '"/>' +
        '<path data-k="faceL" fill="' + u('light') + '" d="' + FACE_D + '"/>' +
        /* chehre ke features (nazar ke saath thoda khisakte hain = 3D jaisa ghoomna) */
        '<g data-k="feat">' +
          '<ellipse data-k="chkL" cx="23" cy="33.6" rx="3.8" ry="2.5" fill="' + u('blush') + '"/>' +
          '<ellipse data-k="chkR" cx="41" cy="33.6" rx="3.8" ry="2.5" fill="' + u('blush') + '"/>' +
          eye('L', 26) + eye('R', 38) +
          /* bhaunhein */
          '<path data-k="bL" class="s-hair" d="M21.8 23.4C23.6 21.2 27 20.8 30 22.2C30.2 22.8 29.8 23.1 29.2 23C26.6 22.3 24.2 22.5 22.2 23.8C21.7 24 21.6 23.7 21.8 23.4Z"/>' +
          '<path data-k="bR" class="s-hair" d="M42.2 23.4C40.4 21.2 37 20.8 34 22.2C33.8 22.8 34.2 23.1 34.8 23C37.4 22.3 39.8 22.5 41.8 23.8C42.3 24 42.4 23.7 42.2 23.4Z"/>' +
          /* naak */
          L('M33.1 26.6C33.2 29 33.6 30.6 34.5 31.8', '#6b2a17', .7, .2) +
          L('M32 27V31.2', '#fff', .8, .2) +
          L('M29.6 32.2C29.5 33.2 30.4 33.6 31 33.2C31.6 33.9 32.6 33.9 33.2 33.2C33.9 33.6 34.8 33.2 34.5 32', '#7a321f', .6, .55) +
          '<ellipse cx="32" cy="32" rx="1.2" ry=".8" fill="#fff" opacity=".16"/>' +
          /* mooh + hont */
          '<clipPath id="mc§"><path data-k="mClip"/></clipPath>' +
          '<path data-k="mO" fill="#3a0f14"/>' +
          '<g clip-path="url(#mc§)"><path data-k="mT" fill="#f8f5f0"/><ellipse data-k="mTg" fill="#c9545f"/></g>' +
          '<path data-k="lipU" class="s-lip"/>' +
          '<path data-k="lipL" class="s-lip"/>' +
          '<path data-k="lipS" fill="#000" opacity=".16"/>' +
          '<path data-k="mL" fill="none" stroke="#5a1d1c" stroke-width=".65" stroke-linecap="round"/>' +
          '<path data-k="lipHi" fill="none" stroke="#fff" stroke-width=".6" stroke-linecap="round" opacity=".3"/>' +
          /* chashma */
          '<g class="glasses" fill="rgba(186,230,253,.08)" stroke="#1f2937" stroke-width=".95" stroke-linecap="round">' +
            '<rect x="20.4" y="23.8" width="10" height="8.2" rx="3.4"/><rect x="33.6" y="23.8" width="10" height="8.2" rx="3.4"/>' +
            '<path fill="none" d="M30.4 26.6Q32 25.4 33.6 26.6M20.4 26 18.4 25.4M43.6 26 45.6 25.4"/>' +
            '<path fill="none" stroke="#fff" stroke-width=".6" opacity=".45" d="M22.2 27.4 24.4 25.2M35.4 27.4 37.6 25.2"/></g>' +
        '</g>' +
        /* baal (aage ka hissa) */
        '<g class="h-swoop">' + P('', 'M17.6 28C15.2 23 14.6 15.6 18.4 11.4C20 8.6 23.4 7.4 26 7.6C29.6 4.6 37.4 4.6 41.6 7.4C46.8 9 49.6 14 48.8 19.4C48.4 23 47.4 25.6 46.4 28C46.2 24 45.4 21.6 43.8 19.6C42.6 18 42 16.4 41.8 15C38 18.4 31 19.6 25.4 18.6C22.6 19.4 20.2 21.6 19.2 24C18.6 25.4 18.4 26.8 17.6 28Z', ' fill="' + u('hair') + '"') +
          L('M20 17C23 11.6 29 9 36 9.6M23.4 17.4C28 14.2 34 13.4 39.6 11.6M27 17.8C32 17 37.4 15.2 41 12.4M43 11.4C45.8 13.6 47 17 46.8 21M19 21C18.4 17 19.6 13.4 22.4 11', 'var(--hair2)', .55, .42) + '</g>' +
        '<g class="h-crop">' + P('', 'M17.8 25.4C16 14 22 8.4 32 8.4S48 14 46.2 25.4C45.4 21.4 44 18.8 42.2 17.4C39 16 36 16.6 32 16.6S25 16 21.8 17.4C20 18.8 18.6 21.4 17.8 25.4Z', ' fill="' + u('hair') + '"') +
          '<path d="M22 13h.1M26 11h.1M30 12.6h.1M34 10.8h.1M38 12.4h.1M42 13.6h.1M24 15h.1M29 15h.1M35 14.6h.1M40 15.4h.1M20.4 17h.1M44 17.4h.1M32 10h.1" fill="none" stroke="var(--hair2)" stroke-width="1.5" stroke-linecap="round" opacity=".75"/></g>' +
        '<g class="h-long">' + P('', 'M17.2 34C14.4 24 14.6 13.4 21 9.2C24 6.8 28 5.8 32 5.8S40 6.8 43 9.2C49.4 13.4 49.6 24 46.8 34C46.6 28 45.4 23.6 43.2 20.4C40.4 18.4 37 15.4 34.8 11.4C32.4 16.6 26.4 19.6 21 21.2C18.8 24.6 17.6 28.6 17.2 34Z', ' fill="' + u('hair') + '"') +
          L('M33.6 10.4C29 14 24 16 20.4 18.4M32 8.6C26 10.4 21 13.4 18.8 20M36 10.4C39 14.4 43 16.6 45 21M38 8.6C43.4 11.4 46.4 16 47 24M16.8 22C16.4 26 16.6 28 17 31', 'var(--hair2)', .55, .42) + '</g>' +
        '<g class="h-bob">' + P('', 'M17 31C14.6 22 14.8 13.6 21 9.4C24 7 28 6.2 32 6.2S40 7 43 9.4C49.2 13.6 49.4 22 47 31C46.4 25.6 45.6 22.4 44 20.2C36 22 28 21.4 22.4 18.8C19.6 21.4 17.8 25.4 17 31Z', ' fill="' + u('hair') + '"') +
          L('M23 17.4C26 11.8 31 9 36 9M28 19.2C31 14.4 36 12 41.6 12M35 20.4C38 17.4 41 16 45 16.6M18.6 22C18.4 17.6 19.4 14.6 21.6 12.4', 'var(--hair2)', .55, .42) + '</g>' +
      '</g>' +
    '</g>' +

    /* "..." soch ke dots */
    '<g data-k="dots"><circle data-k="d1" cx="39.6" cy="10.2" r="1.3"/><circle data-k="d2" cx="44.2" cy="8.2" r="1.7"/><circle data-k="d3" cx="49.2" cy="7" r="2.1"/></g>' +
    /* bulb */
    '<g data-k="bulb"><g data-k="rays" stroke="#fde047" stroke-width="1.15" stroke-linecap="round">' +
      '<path d="M0-8V-6.4M6.9-4 5.5-3.2M6.9 4 5.5 3.2M0 8V6.4M-6.9 4-5.5 3.2M-6.9-4-5.5-3.2"/></g>' +
      '<circle data-k="glow" r="7.5" fill="#fde047" opacity=".28"/>' +
      '<path d="M-1.9 4.1h3.8v2.1a1.9 1.9 0 0 1-3.8 0Z" fill="#94a3b8"/>' +
      '<circle r="4.3" fill="#fde047" stroke="#f59e0b" stroke-width=".8"/>' +
      '<path d="M-1.4 1.4 0 -.6 1.4 1.4" fill="none" stroke="#f59e0b" stroke-width=".7" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="-1.5" cy="-1.7" r=".9" fill="#fff" opacity=".85"/></g>' +

    /* ---- haath ---- */
    '<g data-k="hand"><g transform="scale(.88)">' +
      '<g data-k="hPoint">' + HAND_POINT + '</g>' +
      '<g data-k="hChin">' + HAND_CHIN + '</g>' +
      '<g data-k="hOpen">' + HAND_OPEN + '</g>' +
      '<g data-k="hThumb">' + HAND_THUMB + '</g>' +
    '</g></g>' +
    '</svg>';

  var uid = 0;
  window.aiFaceMarkup = function () { uid++; return ART.split('§').join('-af' + uid); };

  /* =====================================================================
     2) VOICE -> chehra (accent group + male/female)
        kisi bhi voice ke liye image file nahi chahiye; sirf rang/baal badalte hain
     ===================================================================== */
  var DEFAULT_G = { 'in': 'm', hi: 'f', gb: 'f', us: 'm', au: 'f', ng: 'm' };
  var FEMALE = /\bfemale\b|\bwoman\b|\bgirl\b|\b(zira|heera|hazel|susan|linda|catherine|jenny|aria|natasha|neerja|swara|kalpana|veena|samantha|karen|moira|tessa|fiona|libby|sonia|clara|emma|ava|michelle|salli|joanna|kendra|kimberly|ivy|amy|nicole|olivia|serena|kate|martha|victoria|shruti|lekha|priya)\b/i;
  var MALE = /\bmale\b|\bman\b|\bboy\b|\b(ravi|hemant|george|david|mark|james|ryan|guy|prabhat|madhur|rishi|daniel|alex|fred|thomas|oliver|william|liam|matthew|joey|justin|kevin|brian|russell|arthur|aaron)\b/i;

  function groupOf(lang) {
    var l = String(lang || '').replace('_', '-').toLowerCase();
    if (l.indexOf('hi') === 0) return 'hi';
    if (l === 'en-in') return 'in';
    if (l === 'en-gb') return 'gb';
    if (l === 'en-au') return 'au';
    if (l === 'en-ng') return 'ng';
    if (l.indexOf('en') === 0) return 'us';
    return 'in';
  }
  function genderOf(name, grp) {
    var n = String(name || '');
    if (FEMALE.test(n)) return 'f';
    if (MALE.test(n)) return 'm';
    return DEFAULT_G[grp] || 'm';
  }
  var cur = '';
  function setLook(grp, g, animate) {
    var key = grp + '-' + g;
    if (key === cur) return;
    var first = !cur;
    cur = key;
    var h = document.documentElement;
    h.setAttribute('data-ai-av', grp);
    h.setAttribute('data-ai-g', g);
    if (animate && !first && !reduce) {              // chehra badalne par halka pop
      var l = document.querySelectorAll('.ai-face');
      for (var i = 0; i < l.length; i++) {
        l[i].classList.remove('swap'); void l[i].offsetWidth; l[i].classList.add('swap');
      }
      setTimeout(function () {
        var m = document.querySelectorAll('.ai-face.swap');
        for (var k = 0; k < m.length; k++) m[k].classList.remove('swap');
      }, 700);
    }
  }
  function lookFromVoice(v, animate) {
    if (!v) {                                         // Auto: ask-chat jo voice chunega wahi (nahi to browser ki bhasha)
      try {
        var bv = window.__askPickBestVoice && window.__askPickBestVoice(navigator.language || 'en-IN');
        if (bv) { var g1 = groupOf(bv.lang); return setLook(g1, genderOf(bv.name, g1), animate); }
      } catch (e) {}
      var nl = (navigator.language || 'en-IN');
      var g0 = groupOf(nl);
      return setLook(g0, DEFAULT_G[g0] || 'm', animate);
    }
    var grp = groupOf(v.lang);
    setLook(grp, genderOf(v.name, grp), animate);
  }
  function savedVoiceName() { try { return localStorage.getItem('roitx_voice_name') || ''; } catch (e) { return ''; } }
  function applySaved(animate) {
    var name = savedVoiceName(), list = [];
    try { list = window.speechSynthesis ? window.speechSynthesis.getVoices() : []; } catch (e) {}
    var v = null;
    for (var i = 0; i < list.length; i++) if (list[i].name === name) { v = list[i]; break; }
    lookFromVoice(name ? v : null, animate);
  }
  setLook('in', 'm', false);                          // pehle default, phir saved voice se
  applySaved(false);
  try {
    if (window.speechSynthesis && window.speechSynthesis.addEventListener)
      window.speechSynthesis.addEventListener('voiceschanged', function () { applySaved(false); });
  } catch (e) {}

  // js/ask-chat.js ka setAskChatVoice(i) wrap: voice chunte hi chehra badal jaye
  function wrapPicker() {
    var orig = window.setAskChatVoice;
    if (typeof orig !== 'function' || orig._aiWrapped) return;
    var w = function (i) {
      var v = (i === 'auto') ? null : (window.__askVoiceList || [])[i];
      var r = orig.apply(this, arguments);
      lookFromVoice(v || null, true);
      return r;
    };
    w._aiWrapped = true;
    window.setAskChatVoice = w;
  }
  wrapPicker();
  window.addEventListener('load', wrapPicker);
  window.aiFaceSetVoice = function (voice) { lookFromVoice(voice, true); };

  /* =====================================================================
     3) ANIMATION  (har frame par pose -> SVG transforms)
     ===================================================================== */
  // haath ki jagah (64x64 badge me). r = ghumav, s = kaunsa haath
  var HAND = {
    hide:   { x: 60,   y: 98,   r: -16 },
    temple: { x: 43.4, y: 23,   r: -14, s: 'hPoint' },   // kanpati par pehli ungli (andar + seedha: aastin kinare par nahi katti)
    chin:   { x: 33.6, y: 44.6, r: 0,   s: 'hChin' },    // thodi par
    wave:   { x: 52,   y: 43,   r: 10,  s: 'hOpen' },    // greet: haath hilana
    ear:    { x: 52.5, y: 33,   r: 20,  s: 'hOpen' },    // sunte waqt kaan ke peechhe
    talk:   { x: 49,   y: 53,   r: 34,  s: 'hOpen' },    // samjhate hue
    thumbs: { x: 49.3, y: 39.5, r: 6,   s: 'hThumb' },   // thumbs-up: mutthi chehre ke daayein, neeche
    hideO:  { x: 56,   y: 90,   r: 20,  s: 'hOpen' },
    hideT:  { x: 54,   y: 94,   r: 12,  s: 'hThumb' }
  };
  var CHAR_S = 0.92;                      // character scale (art me same)

  function newPose() {
    return { tilt: 0, nod: 0, shx: 0, turn: 0, brL: 0, brR: 0, skL: 0, skR: 0, smile: .55, open: 0, pucker: 0, wide: 0, mshift: 0,
             happy: 0, squint: 0, gx: 0, gy: 0, eyeS: 1, blink: 0, dots: 0, spark: 0, presence: 0,
             bulb: 0, bulbV: 0, hx: HAND.hide.x, hy: HAND.hide.y, hr: HAND.hide.r, hvx: 0, hvy: 0, hvr: 0 };
  }
  var RATE = { tilt: 6, nod: 11, shx: 7, turn: 6, brL: 11, brR: 11, skL: 10, skR: 10, smile: 9, open: 26, pucker: 14, wide: 14, mshift: 8,
               happy: 9, squint: 9, gx: 24, gy: 24, eyeS: 12, blink: 38, dots: 9, spark: 7, presence: 7 };

  function target(f, p, t, dtEnter) {
    var st = f.getAttribute('data-state') || 'idle';
    var T = newPose();
    var seed = f._av.seed;
    T.gx = clamp(num(f, '--px', 0) * 0.55, -1.4, 1.4);
    T.gy = clamp(num(f, '--py', 0) * 0.55, -1.2, 1.3);
    T.hand = 'hide';
    if (st === 'thinking') {
      T.tilt = 4.5; T.brL = .9; T.skL = 1; T.brR = -.2; T.smile = -.15; T.mshift = .9; T.pucker = .25; T.hand = 'temple'; T.dots = 1; T.squint = .15;
    } else if (st === 'understanding') {
      T.tilt = -4; T.brR = .95; T.skR = 1; T.brL = -.5; T.skL = .6; T.smile = .05; T.mshift = -.7; T.pucker = .15; T.squint = .3;
      T.hand = 'chin';
      T.gx = Math.sin(t / 250) * 1.2; T.gy = .35;
      if (!reduce) T.nod = Math.sin(t / 420) * .45;
    } else if (st === 'clear') {
      T.happy = 1; T.smile = 1; T.brL = T.brR = .7; T.open = .3; T.spark = 1;
      T.nod = dtEnter < 260 ? -2 : 0;
    } else if (st === 'listening') {
      T.brL = T.brR = .7; T.eyeS = 1.08; T.smile = .45; T.tilt = -5; T.open = .06; T.hand = 'ear';
      if (!reduce) { var c = t % 2600; if (c < 700) T.nod = Math.sin(c / 700 * Math.PI * 2) * 1.1; }   // "haan, sun raha hu"
    } else if (st === 'speaking') {
      var o = clamp(num(f, '--open', .25), 0, 1);
      T.open = .06 + o * .8; T.smile = .3; T.brL = T.brR = Math.max(0, o - .55) * 1.5;
      T.nod = -o * .7;
      if (!reduce) {
        // hont ke alag aakaar: kabhi gol ("o"), kabhi phaila hua ("e")
        var v = Math.sin(t / 137 + seed) + Math.sin(t / 211);
        T.pucker = Math.max(0, v - .6) * .55; T.wide = Math.max(0, -v - .4) * .6;
        T.tilt = Math.sin(t / 610 + seed) * 2; T.shx = Math.sin(t / 900 + seed) * .6; T.turn = Math.sin(t / 1300 + seed) * .7;
        if (dtEnter > 1200 && (dtEnter - 1200) % 4200 < 1700) T.hand = 'talk';
      }
    } else if (st === 'nod') {                         // "haan" — sir upar-neeche hilana
      T.smile = .8; T.brL = T.brR = .35; T.squint = .25; T.tilt = -1.5;
      T.nod = reduce ? 1 : 1.2 + 1.2 * Math.sin(t / 115);
    } else if (st === 'thumbs') {                      // thumbs-up + khushi
      T.happy = 1; T.smile = 1; T.brL = T.brR = .65; T.open = .28; T.spark = 1; T.tilt = -3; T.hand = 'thumbs';
      T.nod = dtEnter < 260 ? -1.6 : 0;
    }
    if (f.getAttribute('data-mood') === 'happy') {
      T.happy = 1; T.smile = 1; T.brL = T.brR = .6; T.open = Math.max(T.open, .3); T.pucker = 0; T.tilt = -3;
      T.hand = 'wave';
      if (!reduce) T.nod = -1.3 * Math.abs(Math.sin(t / 260));
    }
    if (!reduce && st === 'idle' && f.getAttribute('data-mood') !== 'happy') {
      T.tilt += Math.sin(t / 2300 + seed) * 1.1;
      var flick = Math.sin(t / 1900 + seed) * Math.sin(t / 3100 + seed * 2);
      if (flick > .82) { T.brL += .35; T.brR += .35; }
      if (Math.sin(t / 4700 + seed * 5) > .86) { T.smile = .85; T.squint = .45; }   // kabhi-kabhi muskurana
      var sac = Math.floor(t / 2100 + seed * 3);       // nazar jhatke se idhar-udhar (asli aankh jaisi)
      if (f._av.sac !== sac) { f._av.sac = sac; f._av.sx = (Math.sin(sac * 12.9898) * 43758.5 % 1) * .9; f._av.sy = (Math.sin(sac * 78.233) * 43758.5 % 1) * .5; }
      if (T.gx === 0 && T.gy === 0) { T.gx = f._av.sx; T.gy = f._av.sy; }
    }
    if (!T.turn) T.turn = T.gx * .6;                   // nazar ke saath sir bhi halka ghoome
    T.blink = f.classList.contains('blink') ? 1 : 0;
    return T;
  }

  function step(f, t, dt) {
    var a = f._av, p = a.p;
    if (a.st !== (f.getAttribute('data-state') || 'idle')) { a.st = f.getAttribute('data-state') || 'idle'; a.enter = t; }
    var T = target(f, p, t, t - a.enter);

    for (var k in RATE) {
      var rate = (k === 'blink' && T.blink < p.blink) ? 16 : RATE[k];   // palak tezi se band, aaram se khulti hai
      p[k] += (T[k] - p[k]) * (1 - Math.exp(-dt * rate));
    }
    if (dock && f === dockFace) dock.style.setProperty('--glow', clamp(p.open, 0, 1).toFixed(2));   // awaaz ke saath ring chamakti hai
    var up = T.hand !== 'hide';
    if (up) a.hand = T.hand;
    if (reduce) p.presence = up ? 1 : 0;
    else p.presence += ((up ? 1 : 0) - p.presence) * (1 - Math.exp(-dt * RATE.presence));

    // spring: haath (halka overshoot) + bulb (pop)
    var hs = a.hand && HAND[a.hand].s, H = up ? HAND[T.hand] : (hs === 'hOpen' ? HAND.hideO : hs === 'hThumb' ? HAND.hideT : HAND.hide), kk = 90, cc = 14;
    if (reduce) { p.hx = H.x; p.hy = H.y; p.hr = H.r; }
    else {
      p.hvx += ((H.x - p.hx) * kk - p.hvx * cc) * dt; p.hx += p.hvx * dt;
      p.hvy += ((H.y - p.hy) * kk - p.hvy * cc) * dt; p.hy += p.hvy * dt;
      p.hvr += ((H.r - p.hr) * kk - p.hvr * cc) * dt; p.hr += p.hvr * dt;
    }
    var bt = T.spark ? 1 : 0;
    if (reduce) p.bulb = bt;
    else { p.bulbV += ((bt - p.bulb) * 190 - p.bulbV * 13) * dt; p.bulb += p.bulbV * dt; }

    render(f, t, T);
  }

  function setT(el, s) { if (el._t !== s) { el._t = s; el.setAttribute('transform', s); } }
  function setA(el, n, v) { var c = el._c || (el._c = {}); if (c[n] !== v) { c[n] = v; el.setAttribute(n, v); } }
  function pt(x, y) { return f2(x) + ' ' + f2(y); }

  /* aankh: o = kitni khuli (0..1), happy = hanste hue ^ ^ */
  function eyeShape(E, k, cx, p, o, gy) {
    var h = clamp(p.happy, 0, 1), cy = 27.6, w = 4.1;
    var yl = cy + .35;                                         // kone
    var topOpen = cy - 3.5 + Math.max(0, gy) * .45;
    var botOpen = cy + 2.9 - clamp(p.squint, 0, 1) * .9;
    var shut = cy + 1.2;
    var top = shut + (topOpen - shut) * o, bot = shut + (botOpen - shut) * (.35 + .65 * o);
    top += ((cy - 1.9) - top) * h; bot += ((cy - .7) - bot) * h;   // hasi: dono palkein upar ki taraf mudti hain
    var upper = 'M' + pt(cx - w, yl) + 'C' + pt(cx - w * .55, top) + ' ' + pt(cx + w * .55, top) + ' ' + pt(cx + w, yl);
    var back = 'C' + pt(cx + w * .55, bot) + ' ' + pt(cx - w * .55, bot) + ' ' + pt(cx - w, yl);
    setA(E['clip' + k], 'd', upper + back + 'Z');
    setA(E['lid' + k], 'd', upper);
    setA(E['sh' + k], 'd', upper);
    setA(E['low' + k], 'd', 'M' + pt(cx + w * .85, yl + .35) + 'C' + pt(cx + w * .5, bot + .25) + ' ' + pt(cx - w * .5, bot + .25) + ' ' + pt(cx - w * .85, yl + .35));
    var crease = Math.min(top, cy - 2.4) - 1.1;
    setA(E['crs' + k], 'd', 'M' + pt(cx - w * .85, yl - 1.3) + 'C' + pt(cx - w * .45, crease) + ' ' + pt(cx + w * .45, crease) + ' ' + pt(cx + w * .85, yl - 1.3));
  }

  function render(f, t, T) {
    var a = f._av, p = a.p, E = a.el;

    // saans: kandhe upar-neeche, sir thoda peeche-peeche
    var br = reduce ? 0 : Math.sin(t / 900) * .4;
    setT(E.body, 'translate(0 ' + f2(br) + ')');
    var ht = 'translate(' + f2(p.shx) + ' ' + f2(p.nod + br * .6) + ') rotate(' + f2(p.tilt) + ' 32 44)';
    setT(E.head, ht); setT(E.hairb, ht);

    // 3D jaisa ghoomna: features ek taraf, kaan doosri taraf
    var turn = clamp(p.turn, -1.1, 1.1);
    setT(E.feat, 'translate(' + f2(turn) + ' ' + f2(p.gy * .22) + ')');
    setT(E.ears, 'translate(' + f2(-turn * .55) + ' 0)');

    // aankhein: palak + nazar
    var o = clamp(1 - p.blink, 0, 1);
    var gx = clamp(p.gx, -1.4, 1.4), gy = clamp(p.gy, -1.2, 1.3);
    eyeShape(E, 'L', 26, p, o, gy); eyeShape(E, 'R', 38, p, o, gy);
    var es = f2(p.eyeS);
    setT(E.eL, 'translate(26 27.6) scale(' + es + ') translate(-26 -27.6)');
    setT(E.eR, 'translate(38 27.6) scale(' + es + ') translate(-38 -27.6)');
    setT(E.pL, 'translate(' + f2(gx) + ' ' + f2(gy * .8) + ')');
    setT(E.pR, 'translate(' + f2(gx) + ' ' + f2(gy * .8) + ')');
    var blush = f2(clamp(.2 + p.happy * .45 + p.smile * .08, 0, 1));
    setA(E.chkL, 'opacity', blush); setA(E.chkR, 'opacity', blush);

    // bhaunhein: upar-neeche + tirchi
    setT(E.bL, 'translate(0 ' + f2(-p.brL * 1.7) + ') rotate(' + f2(p.skL * 5) + ' 26 22.4)');
    setT(E.bR, 'translate(0 ' + f2(-p.brR * 1.7) + ') rotate(' + f2(-p.skR * 5) + ' 38 22.4)');

    mouth(E, p);

    // bolte waqt jabda neeche
    var j = f2(clamp(p.open, 0, 1) * 1.5);
    var face = 'M18.2 25C18.2 14.8 23.8 10.4 32 10.4S45.8 14.8 45.8 25C45.8 31 44.6 35.4 41.6 ' + f2(39 + j * .6) +
      'C38.8 ' + f2(42.4 + j) + ' 35.4 ' + f2(44.4 + j) + ' 32 ' + f2(44.4 + j) + 'S25.2 ' + f2(42.4 + j) + ' 22.4 ' + f2(39 + j * .6) + 'C19.4 35.4 18.2 31 18.2 25Z';
    setA(E.face, 'd', face); setA(E.faceL, 'd', face);

    // dots (sochte waqt)
    var dp = p.dots;
    setA(E.dots, 'opacity', f2(clamp(dp, 0, 1)));
    if (dp > .02) {
      for (var i = 0; i < 3; i++) {
        var sc = reduce ? 1 : .6 + .4 * Math.max(0, Math.sin(t / 260 - i * .95));
        var c = E['d' + (i + 1)];
        setT(c, 'translate(' + c._cx + ' ' + c._cy + ') scale(' + f2(sc) + ') translate(' + (-c._cx) + ' ' + (-c._cy) + ')');
      }
    }

    // bulb + chamak
    var bs = Math.max(0, p.bulb);
    if (bs > .01) {
      E.bulb.style.display = 'inline';
      setT(E.bulb, 'translate(49 11) scale(' + f2(bs) + ')');
      setT(E.rays, 'rotate(' + f2(reduce ? 0 : t / 40) + ')');
      setA(E.glow, 'opacity', f2(.2 + (reduce ? .1 : .1 * Math.sin(t / 260))));
    } else E.bulb.style.display = 'none';
    var sp = clamp(p.spark, 0, 1);
    if (sp > .02) {
      E.sp1.style.display = 'inline'; E.sp2.style.display = 'inline';
      var s1 = sp * (reduce ? 1 : .6 + .5 * Math.max(0, Math.sin(t / 300)));
      var s2 = sp * (reduce ? 1 : .6 + .5 * Math.max(0, Math.sin(t / 300 + 2)));
      setT(E.sp1, 'translate(11 17) scale(' + f2(s1) + ')');
      setT(E.sp2, 'translate(54 36.5) scale(' + f2(s2 * .85) + ')');
    } else { E.sp1.style.display = 'none'; E.sp2.style.display = 'none'; }

    // haath: sahi shakl chuno, phir harkat (tap / ragadna / wave / samjhana)
    var kind = a.hand || 'temple', shape = HAND[kind].s;
    ['hPoint', 'hChin', 'hOpen', 'hThumb'].forEach(function (n) { setA(E[n], 'display', n === shape ? 'inline' : 'none'); });
    if (p.presence > .01) {                       // haath dikhne wala ho tabhi uski tasveer banao (skin rang ke hisaab se)
      var look = (document.documentElement.getAttribute('data-ai-av') || '') + shape;
      var im = E['img' + shape];
      if (im._look !== look) { im._look = look; im.setAttribute('href', renderHand(shape, getComputedStyle(f).getPropertyValue('--skin'))); }
    }
    var hx = p.hx, hy = p.hy, hr = p.hr;
    if (!reduce && p.presence > .05) {
      var pr = p.presence;
      if (kind === 'temple') {
        var ph = t % 1500, tap = 0;
        if (ph < 170) tap = Math.sin(Math.PI * ph / 170);
        else if (ph > 270 && ph < 440) tap = Math.sin(Math.PI * (ph - 270) / 170);
        var rr = hr * Math.PI / 180;
        hx += Math.sin(rr) * tap * 1.5 * pr; hy -= Math.cos(rr) * tap * 1.5 * pr;
      } else if (kind === 'chin') {
        hy += Math.sin(t / 380) * .6 * pr; hx += Math.sin(t / 380 + 1) * .4 * pr;
      } else if (kind === 'wave') {
        var w = Math.sin(t / 120);
        hr += w * 18 * pr; hx += w * 1.6 * pr;
      } else if (kind === 'talk') {
        hy += Math.sin(t / 230) * 1.6 * pr; hr += Math.sin(t / 310) * 8 * pr;
      } else if (kind === 'ear') {
        hr += Math.sin(t / 700) * 3 * pr;
      } else if (kind === 'thumbs') {                 // thumbs-up halka uchhalta hai
        var tb = Math.sin(t / 210);
        hy -= Math.max(0, tb) * 1.6 * pr; hr += tb * 4 * pr;
      }
    }
    hx += p.shx * .6; hy += p.nod * CHAR_S;
    // aastin ka cuff gol kinare se bahar na jaye (chehra ghoomne / sir hilne par bhi): zaroorat ho to haath thoda andar khisko
    if ((kind === 'temple' || kind === 'thumbs') && p.presence > .05) {
      var rr2 = hr * Math.PI / 180, cs2 = Math.cos(rr2), sn2 = Math.sin(rr2), over = 0;
      var CU = kind === 'temple' ? [[7.6, 18.5], [8.2, 25]] : [[7.6, 21], [8.4, 27]];
      for (var ci = 0; ci < CU.length; ci++) {
        var lx = CU[ci][0] * .88, ly = CU[ci][1] * .88;
        var sx = hx + lx * cs2 - ly * sn2, sy = hy + lx * sn2 + ly * cs2, dy2 = sy - 32;
        if (Math.abs(dy2) < 30) over = Math.max(over, sx - (32 + Math.sqrt(900 - dy2 * dy2)));
      }
      if (over > 0) hx -= Math.min(over, 2.5) * clamp(p.presence, 0, 1);
    }                       // sir hilne par haath saath chale
    setT(E.hand, 'translate(' + f2(hx) + ' ' + f2(hy) + ') rotate(' + f2(hr) + ')');
  }

  function mouth(E, p) {
    var cx = 32 + p.mshift, y0 = 37.5;
    var open = clamp(p.open, 0, 1), pk = clamp(p.pucker, 0, 1);
    var w = Math.max(2.2, 4.4 + p.smile * .8 + p.wide * 1.2 - pk * 1.9 + p.happy * .7);
    var cy = y0 - p.smile * .9 - p.happy * .3;                 // kone
    var mid = y0 + p.smile * .55;                              // beech ki jagah
    var depth = open * 5 + pk * .5;
    var inTop = mid - open * .8, inBot = mid + depth;
    var L0 = pt(cx - w, cy), R0 = pt(cx + w, cy);
    // andar ka khula hissa
    var topEdge = 'C' + pt(cx - w * .55, inTop) + ' ' + pt(cx + w * .55, inTop) + ' ' + R0;
    var botEdge = 'C' + pt(cx + w * .6, inBot + .2) + ' ' + pt(cx - w * .6, inBot + .2) + ' ' + L0;
    var hole = 'M' + L0 + topEdge + botEdge + 'Z';
    var vis = f2(clamp(open * 8, 0, 1));
    setA(E.mO, 'd', hole); setA(E.mClip, 'd', hole);
    setA(E.mO, 'opacity', vis); setA(E.mT, 'opacity', vis); setA(E.mTg, 'opacity', f2(clamp((open - .25) * 3, 0, 1)));
    var th = (cy + inTop * 3) / 4 + Math.min(1.5, depth * .42);
    setA(E.mT, 'd', 'M' + pt(cx - w, cy - 2) + 'H' + f2(cx + w) + 'V' + f2(th - .3) + 'Q' + pt(cx, th + .7) + ' ' + pt(cx - w, th - .3) + 'Z');
    setA(E.mTg, 'cx', f2(cx)); setA(E.mTg, 'cy', f2(inBot - depth * .02)); setA(E.mTg, 'rx', f2(w * .55)); setA(E.mTg, 'ry', f2(Math.min(1.7, depth * .34)));
    // upar ka hont (cupid bow)
    var ut = inTop - 1.25 - pk * .5;
    setA(E.lipU, 'd', 'M' + L0 + 'C' + pt(cx - w * .6, ut + .2) + ' ' + pt(cx - w * .3, ut - .35) + ' ' + pt(cx, ut + .25) +
      'C' + pt(cx + w * .3, ut - .35) + ' ' + pt(cx + w * .6, ut + .2) + ' ' + R0 +
      'C' + pt(cx + w * .55, inTop) + ' ' + pt(cx - w * .55, inTop) + ' ' + L0 + 'Z');
    // neeche ka hont
    var lb = inBot + 2.1 + pk * .6;
    var lower = 'M' + L0 + 'C' + pt(cx - w * .6, inBot + .2) + ' ' + pt(cx + w * .6, inBot + .2) + ' ' + R0 +
      'C' + pt(cx + w * .55, lb) + ' ' + pt(cx - w * .55, lb) + ' ' + L0 + 'Z';
    setA(E.lipL, 'd', lower);
    // upar wala hont thoda gehra
    setA(E.lipS, 'd', E.lipU._c.d);
    setA(E.mL, 'd', 'M' + L0 + topEdge);
    var hy = inBot + 1.05;
    setA(E.lipHi, 'd', 'M' + pt(cx - w * .3, hy) + 'Q' + pt(cx, hy + .35) + ' ' + pt(cx + w * .3, hy));
  }

  function attach(f) {
    var E = {}, nodes = f.querySelectorAll('[data-k]');
    for (var i = 0; i < nodes.length; i++) E[nodes[i].getAttribute('data-k')] = nodes[i];
    for (var j = 1; j <= 3; j++) {
      var c = E['d' + j]; if (!c) continue;
      c._cx = parseFloat(c.getAttribute('cx')); c._cy = parseFloat(c.getAttribute('cy'));
    }
    if (!E.head) return false;
    f._av = { el: E, p: newPose(), seed: Math.random() * 6.28, st: '', enter: 0, sac: -1, sx: 0, sy: 0 };
    f.classList.add('has-art');
    return true;
  }

  var last = 0;
  function tick(ts) {
    requestAnimationFrame(tick);
    if (document.hidden) { last = ts; return; }
    var dt = Math.min(.05, (ts - last) / 1000 || .016);
    if (ts - last < 15) return;                           // ~60fps tak
    last = ts;
    var list = document.querySelectorAll('.ai-face');
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f.offsetWidth) continue;                       // chhupa template
      var r = f.getBoundingClientRect();
      if (r.bottom < 0 || r.top > window.innerHeight) continue;
      if (!f._av && !attach(f)) continue;
      step(f, ts, dt);
    }
  }
  requestAnimationFrame(tick);

  /* =====================================================================
     4) bolne wala floating chehra (dock)
        - sirf tab dikhta hai jab awaaz aa rahi ho AUR chhota chehra screen par na ho
        - kheench kar kahin bhi rakho (jagah yaad rehti hai); tap = awaaz band
     ===================================================================== */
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
    dockFace = window.aiFaceMake('sm', 'idle');
    dock.appendChild(dockFace);
    document.body.appendChild(dock);
    try {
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
  function watchSmall() {
    var list = document.querySelectorAll('.ai-face:not(.fixed)');
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (f._io || (dock && dock.contains(f)) || !('IntersectionObserver' in window)) continue;
      f._io = new IntersectionObserver(function (es) {
        es.forEach(function (en) { en.target._vis = en.isIntersecting && en.intersectionRatio >= 0.15; });
      }, { threshold: [0, 0.15, 0.3, 1] });
      f._io.observe(f);
    }
  }
  function smallVisible() {
    var list = document.querySelectorAll('.ai-face:not(.fixed)');
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (dock && dock.contains(f)) continue;
      if (f._vis !== false && f.offsetWidth > 0) return true;
    }
    return false;
  }
  function syncDock() {
    if (!dock) { mountDock(); return; }                   // js/ai-face.js baad me load hota hai, to tab tak dobara try
    watchSmall();
    var show = dockFace.getAttribute('data-state') === 'speaking' && !smallVisible();
    if (show !== dock.classList.contains('on')) dock.classList.toggle('on', show);
  }
  setInterval(syncDock, 150);
})();
