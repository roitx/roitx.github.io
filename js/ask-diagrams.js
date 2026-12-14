/* Roitx AI — Mind Map / Flowchart / Biology & Engine diagrams  (ask-chat.html)
   AI jawab me ye blocks bhej sakta hai (js/ask-widgets.js unhe parse karke yahan bhejta hai):
     [[MAP]]{json}[[/MAP]]    mind map  (SVG, scroll / fit / fullscreen / PNG save)
     [[FLOW]]{json}[[/FLOW]]  flowchart / process / cycle (steps, animate)
     [[DIAG]]{"id":"animal_cell"}[[/DIAG]]  taiyar labelled diagram: animal_cell, plant_cell, neuron, dna, heart, flower, engine, eye, nephron, leaf, mitochondria, lens, lungs, digestive, ear, atom, circuit
   Diagram me har hissa tap karo -> naam + kaam; Test mode me MCQ aate hain. Zoom/pan, Tour, 'raasta' animation, Notes copy, Image save. */
(function () {
  'use strict';
  if (window.AskDiagrams) return;
  function H() { return window.AskWidgets && window.AskWidgets._h; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function wrap(text, n, maxLines) {
    var w = String(text).split(/\s+/), lines = [], cur = '';
    w.forEach(function (x) { if (cur && (cur + ' ' + x).length > n) { lines.push(cur); cur = x; } else cur = (cur ? cur + ' ' : '') + x; });
    if (cur) lines.push(cur);
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/.{0,2}$/, '…'); }
    return lines;
  }
  function tspans(lines, x, y0, lh) { return lines.map(function (l, i) { return '<tspan x="' + x + '" y="' + (y0 + i * lh) + '">' + esc(l) + '</tspan>'; }).join(''); }

  var done = false, UID = 0;
  function toast(msg) {
    var t = document.createElement('div'); t.className = 'ad-toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.classList.add('out'); }, 1800); setTimeout(function () { t.remove(); }, 2300);
  }
  function css() {
    if (document.getElementById('ad-css')) return;
    var st = document.createElement('style'); st.id = 'ad-css';
    st.textContent =
      '.ad-wrap{border-radius:12px;background:#0b1220;border:1px solid rgba(255,255,255,.08);overflow:auto;-webkit-overflow-scrolling:touch}' +
      '.ad-svg{display:block;width:100%;height:auto;max-height:420px;user-select:none;-webkit-tap-highlight-color:transparent}.ad-svg .adp{filter:drop-shadow(0 2px 3px rgba(0,0,0,.4))}' +
      '.adp{cursor:pointer;transition:opacity .2s}.adm{cursor:pointer}' +
      '.ad-svg.has-sel .adp:not(.sel){opacity:.3}.adp.sel{filter:drop-shadow(0 0 5px #67e8f9)}' +
      '.adm circle{fill:#0b1220;stroke:#22d3ee;stroke-width:1.6}.adm text{fill:#e6eef6;font:700 11px Roboto,Arial,sans-serif;text-anchor:middle;dominant-baseline:central;pointer-events:none}' +
      '.adm.sel circle{fill:#22d3ee}.adm.sel text{fill:#021018}' +
      '.ad-leg{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 4px}' +
      '.ad-chip{display:inline-flex;align-items:center;gap:6px;padding:4px 9px;border-radius:99px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:#e6eef6;font:inherit;font-size:12.5px;cursor:pointer}' +
      '.ad-chip b{display:inline-grid;place-items:center;width:18px;height:18px;border-radius:50%;background:#22d3ee;color:#021018;font-size:11px}.ad-chip.on{border-color:#22d3ee;background:rgba(34,211,238,.16)}' +
      '.ad-info{margin-top:8px;padding:10px 12px;border-radius:12px;background:rgba(34,211,238,.09);border-left:3px solid #22d3ee;font-size:14px;line-height:1.45}.ad-info b{display:block;font-size:15px;margin-bottom:2px}' +
      '.ad-info .aw-row{margin-top:8px}' +
      '.ad-key{margin:10px 0 2px;padding-left:18px;font-size:13.5px;line-height:1.5}.ad-key li{margin-bottom:3px}' +
      '.ad-map{max-height:430px}.ad-map svg{display:block}' +
      '.aw-card.aw-full .ad-map{max-height:none;flex:1}.aw-card.aw-full .ad-svg{max-height:none}' +
      '.ad-flow{display:flex;flex-direction:column;align-items:stretch}' +
      '.ad-step{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);transition:background .25s,border-color .25s,transform .2s}' +
      '.ad-step.on{background:rgba(34,211,238,.16);border-color:#22d3ee;transform:scale(1.015)}' +
      '.ad-n{flex:0 0 26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:13px;background:#22d3ee;color:#021018}' +
      '.ad-step b{display:block;font-size:14.5px}.ad-step small{display:block;opacity:.75;font-size:12.5px;margin-top:2px;line-height:1.4}' +
      '.ad-arr{height:20px;display:grid;place-items:center;color:#22d3ee;opacity:.8}' +
      '.ad-svg{touch-action:pan-y}.ad-svg.ad-nolab .ad-marks{display:none}.adp:hover{filter:brightness(1.18)}' +
      '.ad-zoomtag{position:absolute;top:6px;right:8px;padding:2px 7px;border-radius:99px;background:rgba(2,16,24,.75);color:#67e8f9;font:700 11px Roboto,Arial,sans-serif;pointer-events:none}' +
      '.ad-tag{font-size:12px;opacity:.75;margin-bottom:3px}.ad-prog{height:4px;background:rgba(255,255,255,.1);border-radius:3px;overflow:hidden;margin:2px 0 8px}.ad-prog i{display:block;height:100%;background:#22d3ee;transition:width .3s}' +
      '.ad-opts{display:grid;grid-template-columns:1fr;gap:6px;margin-top:8px}.ad-opt{padding:9px 11px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#e6eef6;font:inherit;font-size:14px;text-align:left;cursor:pointer}' +
      '.ad-opt.ok{background:rgba(52,211,153,.22);border-color:#34d399}.ad-opt.bad{background:rgba(248,113,113,.22);border-color:#f87171}.ad-opt:disabled{cursor:default}' +
      '.ad-exp{margin-top:8px;font-size:13.5px;line-height:1.45}.ad-wrong{margin-top:6px;font-size:13px;opacity:.85}' +
      '.ad-main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr)) auto;gap:6px}.ad-main .aw-btn{flex:none;width:100%;min-width:0;box-sizing:border-box;justify-content:center;gap:5px;padding:10px 4px;font-size:13.5px;white-space:nowrap;overflow:hidden}.ad-main .aw-btn span{min-width:0;overflow:hidden;text-overflow:ellipsis}.ad-main .ad-morebtn{width:auto;padding:10px 12px}.ad-main .ad-morebtn svg{transition:transform .2s}.ad-main .ad-morebtn[aria-expanded=true] svg{transform:rotate(45deg)}@media (max-width:520px){.ad-main{gap:8px}.ad-main .aw-btn{padding:12px 4px}.ad-main .aw-btn>:last-child{display:none!important}.ad-main .aw-btn>:not(:last-child){display:inline-flex!important;align-items:center;justify-content:center;flex:none}.ad-main .aw-btn svg{display:block!important;width:22px;height:22px;flex:none}.ad-main .ad-morebtn{width:auto;padding:12px 16px}}' +
      '.ad-panel{margin-top:8px;padding:10px;border-radius:12px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);display:flex;flex-direction:column;gap:10px}.ad-panel[hidden]{display:none}' +
      '.ad-glabel{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#8da2b8;margin-bottom:5px;font-weight:700}.ad-grp .aw-row{margin-top:0}' +
      '.ad-more{display:flex;gap:6px;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch}.ad-more .ad-chip{flex:0 0 auto;white-space:nowrap}' +
      '.aw-card.aw-full{overflow-y:auto}.aw-card.aw-full .ad-wrap{flex:0 0 auto}.aw-card.aw-full .ad-svg{max-height:60vh}.aw-card.aw-full .ad-map{flex:1 1 auto;max-height:none;overflow:auto}.aw-card.aw-full .ad-map .ad-svg{max-height:none}' +
      '.ad-chip.weak{border-color:#fb923c;background:rgba(251,146,60,.14)}.ad-chip.weak b{background:#fb923c}' +
      '.ad-timer{height:5px;background:rgba(255,255,255,.1);border-radius:3px;overflow:hidden;margin:0 0 8px}.ad-timer i{display:block;height:100%;width:100%;background:#34d399;transition:width .25s linear,background .3s}.ad-timer.low i{background:#f87171}' +
      '.ad-opt.gone{opacity:.25;text-decoration:line-through;pointer-events:none}' +
      '.ad-life{display:flex;gap:6px;margin-top:8px;flex-wrap:wrap}.ad-life button{padding:5px 10px;border-radius:99px;border:1px solid rgba(251,191,36,.5);background:rgba(251,191,36,.1);color:#fde68a;font:inherit;font-size:12.5px;cursor:pointer}.ad-life button:disabled{opacity:.4;cursor:default}' +
      '.ad-fsclose{display:none;position:fixed;top:max(10px,env(safe-area-inset-top));right:10px;z-index:100000;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.25);background:rgba(2,16,24,.85);color:#fff;font-size:18px;cursor:pointer;align-items:center;justify-content:center}.aw-card.aw-full .ad-fsclose{display:flex}' +
      '.ad-toast{position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:100001;padding:8px 14px;border-radius:99px;background:#0f172a;border:1px solid rgba(34,211,238,.5);color:#e6eef6;font-size:13px;transition:opacity .4s}.ad-toast.out{opacity:0}' +
      '.ad-loop{margin-top:4px;text-align:center;font-size:12.5px;color:#fdba74;padding:6px;border:1px dashed rgba(251,146,60,.5);border-radius:10px}';
    document.head.appendChild(st);
  }

  /* ============================================================ MIND MAP */
  var COLS = ['#22d3ee', '#a78bfa', '#f472b6', '#fbbf24', '#34d399', '#fb7185', '#60a5fa', '#f97316'];
  function normMap(d) {
    if (!d || !Array.isArray(d.branches)) return null;
    var br = d.branches.slice(0, 8).map(function (b) {
      if (typeof b === 'string') b = { label: b, children: [] };
      if (!b || !b.label) return null;
      return { label: String(b.label).slice(0, 40), children: (Array.isArray(b.children) ? b.children : []).slice(0, 6).map(function (c) { return String(c).slice(0, 60); }).filter(Boolean) };
    }).filter(Boolean);
    if (!br.length) return null;
    var t = String(d.title || d.center || 'Mind Map').slice(0, 60);
    return { title: t, center: String(d.center || t).slice(0, 40), branches: br };
  }
  function mapSvg(d, compact) {
    var CH = 38, PAD = 14, W = compact ? 520 : 860, cx = compact ? 95 : W / 2;
    var R = [], L = [];
    d.branches.forEach(function (b, i) { ((compact || i % 2 === 0) ? R : L).push({ b: b, i: i }); });
    function band(x) { return Math.max(1, x.b.children.length) * CH + PAD; }
    function sum(a) { return a.reduce(function (s, x) { return s + band(x); }, 0); }
    var Ht = Math.max(sum(R), sum(L), 150) + 40, cy = Ht / 2, out = '';
    function side(arr, dir) {
      var y = (Ht - sum(arr)) / 2;
      arr.forEach(function (x) {
        var col = COLS[x.i % COLS.length], bh = band(x), by = y + bh / 2;
        var bx = cx + dir * (compact ? 170 : 175), edgeIn = bx - dir * 65, edgeOut = bx + dir * 65;
        out += '<path d="M' + (cx + dir * 78) + ' ' + cy + ' C' + (cx + dir * 110) + ' ' + cy + ',' + (edgeIn - dir * 30) + ' ' + by + ',' + edgeIn + ' ' + by + '" fill="none" stroke="' + col + '" stroke-width="3" stroke-linecap="round"/>';
        var cn = x.b.children.length, cy0 = y + PAD / 2 + CH / 2;
        x.b.children.forEach(function (c, k) {
          var yy = cy0 + k * CH, ccx = cx + dir * (compact ? 340 : 350), ein = ccx - dir * 72;
          out += '<path d="M' + edgeOut + ' ' + by + ' C' + (edgeOut + dir * 25) + ' ' + by + ',' + (ein - dir * 25) + ' ' + yy + ',' + ein + ' ' + yy + '" fill="none" stroke="' + col + '" stroke-width="1.8" opacity=".75"/>';
          var ln = wrap(c, 22, 2), lh = 12.5, ty = yy - (ln.length - 1) * lh / 2 + 4;
          out += '<rect x="' + (ccx - 72) + '" y="' + (yy - 16) + '" width="144" height="32" rx="9" fill="rgba(255,255,255,.07)" stroke="' + col + '" stroke-opacity=".7"/>' +
            '<text text-anchor="middle" font-size="11.5" fill="#e6eef6" font-family="Roboto,Arial,sans-serif">' + tspans(ln, ccx, ty, lh) + '</text>';
        });
        var bl = wrap(x.b.label, 16, 2), blh = 14.5, bty = by - (bl.length - 1) * blh / 2 + 5;
        out += '<rect x="' + (bx - 65) + '" y="' + (by - 22) + '" width="130" height="44" rx="12" fill="' + col + '" fill-opacity=".22" stroke="' + col + '" stroke-width="2"/>' +
          '<text text-anchor="middle" font-size="13.5" font-weight="700" fill="#fff" font-family="Roboto,Arial,sans-serif">' + tspans(bl, bx, bty, blh) + '</text>';
        y += bh;
      });
    }
    side(R, 1); side(L, -1);
    var cl = wrap(d.center, 14, 3), clh = 16, cty = cy - (cl.length - 1) * clh / 2 + 5;
    out += '<rect x="' + (cx - 78) + '" y="' + (cy - 32) + '" width="156" height="64" rx="32" fill="url(#adg)" stroke="#fff" stroke-opacity=".6" stroke-width="2"/>' +
      '<text text-anchor="middle" font-size="15" font-weight="800" fill="#04141c" font-family="Roboto,Arial,sans-serif">' + tspans(cl, cx, cty, clh) + '</text>';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + Ht + '" viewBox="0 0 ' + W + ' ' + Ht + '"><defs><linearGradient id="adg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22d3ee"/><stop offset="1" stop-color="#a78bfa"/></linearGradient></defs>' +
      '<rect width="100%" height="100%" fill="#0b1220"/>' + out + '</svg>';
    return { svg: svg, w: W, h: Ht };
  }
  function savePng(svgStr, w, h, name) {
    try {
      var img = new Image();
      img.onload = function () {
        var c = document.createElement('canvas'); c.width = w * 2; c.height = h * 2;
        var g = c.getContext('2d'); g.fillStyle = '#0b1220'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        c.toBlob(function (b) {
          if (!b) return; var a = document.createElement('a'); a.href = URL.createObjectURL(b);
          a.download = String(name || 'mind-map').replace(/[^\w\-]+/g, '_').slice(0, 40) + '.png';
          document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 600);
        }, 'image/png');
      };
      img.onerror = function () { toast('Image save nahi ho payi, dobara try karo'); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    } catch (e) { toast('Image save nahi ho payi'); }
  }
  function buildMap(d, root) {
    var h = H(); css(); root.classList.add('aw-wide');
    var card = h.el('div', 'aw-card'); root.appendChild(card);
    var hd = h.head(card, 'mind', d.title, d.branches.length + ' branch');
    var compact = (card.clientWidth || root.clientWidth || 400) < 540;   // phone: sab branch ek taraf, fit view
    var m = mapSvg(d, compact), fit = compact, full = false;
    var wrapEl = h.el('div', 'ad-wrap ad-map'); wrapEl.innerHTML = m.svg; card.appendChild(wrapEl);
    var svg = wrapEl.querySelector('svg');
    function applyFit() { if (fit) { svg.style.width = '100%'; svg.style.height = 'auto'; } else { svg.style.width = m.w + 'px'; svg.style.height = m.h + 'px'; } }
    applyFit();
    if (!compact) setTimeout(function () { try { wrapEl.scrollLeft = Math.max(0, (m.w - wrapEl.clientWidth) / 2); } catch (e) {} }, 60);
    var row = h.el('div', 'aw-row');
    var bFit = h.btn('aw-btn ghost sm', 'half', 'Zoom / Fit', function () { fit = !fit; applyFit(); });
    function setMapFull(f) {
      full = !!f; h.fs(card, full); card.classList.toggle('aw-full', full);
      document.documentElement.style.overflow = full ? 'hidden' : '';
      wrapEl.style.maxHeight = full ? 'none' : '';
      if (full) { fit = true; applyFit(); }   // fullscreen me poora map screen me fit
    }
    var bFull = h.btn('aw-btn ghost sm', 'full', 'Fullscreen', function () { setMapFull(!full); });
    var mapClose = h.el('button', 'ad-fsclose', '✕'); mapClose.type = 'button'; mapClose.setAttribute('aria-label', 'Fullscreen band karein'); mapClose.onclick = function () { setMapFull(false); }; card.appendChild(mapClose);
    var bSave = h.btn('aw-btn ghost sm', 'down', 'Image save', function () { savePng(m.svg, m.w, m.h, d.title); });
    row.appendChild(bFit); row.appendChild(bFull); row.appendChild(bSave); card.appendChild(row);
    var row2 = h.el('div', 'aw-row');
    row2.appendChild(h.btn('aw-btn', 'bulb', 'Samjhao', function () { h.ask('"' + d.title + '" ke har branch ko aasan bhasha me samjhao, sirf text me.'); }));
    row2.appendChild(h.btn('aw-btn ghost', 'help', 'Quiz', function () { h.ask('"' + d.title + '" topic par 5 sawal ka quiz banao'); }));
    card.appendChild(row2);
    document.addEventListener('keydown', function esc(e) {
      if (!document.body.contains(card)) return document.removeEventListener('keydown', esc);
      if (e.key === 'Escape' && full) setMapFull(false);
    });
  }

  /* ============================================================ FLOWCHART */
  function normFlow(d) {
    if (!d || !Array.isArray(d.steps)) return null;
    var st = d.steps.slice(0, 14).map(function (s) { return typeof s === 'string' ? { t: s } : s; })
      .filter(function (s) { return s && s.t; }).map(function (s) { return { t: String(s.t).slice(0, 80), sub: s.sub ? String(s.sub).slice(0, 160) : '' }; });
    return st.length >= 2 ? { title: String(d.title || 'Flowchart').slice(0, 60), cycle: !!d.cycle, steps: st } : null;
  }
  function buildFlow(d, root) {
    var h = H(); css();
    var card = h.el('div', 'aw-card'); root.appendChild(card);
    h.head(card, 'flow', d.title, d.steps.length + ' steps');
    var box = h.el('div', 'ad-flow'), els = [];
    var arrow = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M6 14l6 6 6-6"/></svg>';
    d.steps.forEach(function (s, i) {
      var r = h.el('div', 'ad-step'); r.appendChild(h.el('span', 'ad-n', String(i + 1)));
      var t = h.el('div'); t.appendChild(h.el('b', '', s.t)); if (s.sub) t.appendChild(h.el('small', '', s.sub)); r.appendChild(t);
      box.appendChild(r); els.push(r);
      if (i < d.steps.length - 1) { var a = h.el('div', 'ad-arr'); a.innerHTML = arrow; box.appendChild(a); }
    });
    if (d.cycle) box.appendChild(h.el('div', 'ad-loop', '↺ Phir step 1 se shuru — ye chakra baar-baar chalta hai'));
    card.appendChild(box);
    var timer = null, idx = -1, bA;
    function stop() { if (timer) { clearInterval(timer); timer = null; } els.forEach(function (e) { e.classList.remove('on'); }); idx = -1; bA.lastChild.textContent = 'Animate'; }
    bA = h.btn('aw-btn', 'next', 'Animate', function () {
      if (timer) { stop(); return; }
      bA.lastChild.textContent = 'Roko'; idx = -1;
      timer = setInterval(function () {
        if (!document.body.contains(card)) { clearInterval(timer); return; }
        els.forEach(function (e) { e.classList.remove('on'); });
        idx++; if (idx >= els.length) { if (d.cycle) idx = 0; else { stop(); return; } }
        els[idx].classList.add('on'); els[idx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }, 1300);
    });
    var row = h.el('div', 'aw-row'); row.appendChild(bA);
    row.appendChild(h.btn('aw-btn ghost', 'bulb', 'Samjhao', function () { h.ask('"' + d.title + '" ke har step ko aasan bhasha me samjhao, sirf text me.'); }));
    var cp = h.btn('aw-btn ghost', 'copy', 'Copy', function () { h.copyText(d.title + '\n' + d.steps.map(function (s, i) { return (i + 1) + '. ' + s.t + (s.sub ? ' — ' + s.sub : ''); }).join('\n'), cp); });
    row.appendChild(cp); card.appendChild(row);
  }

  /* ============================================================ LABELLED DIAGRAMS */
  var LIB = {};
  function chloro(x, y, r) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ')"><ellipse rx="25" ry="13" fill="rgba(34,197,94,.5)" stroke="#15803d" stroke-width="2"/>' +
      '<rect x="-14" y="-6" width="8" height="12" rx="2" fill="#166534"/><rect x="-3" y="-6" width="8" height="12" rx="2" fill="#166534"/><rect x="8" y="-6" width="7" height="12" rx="2" fill="#166534"/></g>';
  }
  function mito(x, y, r, s) {
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + r + ') scale(' + (s || 1) + ')"><ellipse rx="26" ry="12" fill="rgba(251,146,60,.32)" stroke="#fb923c" stroke-width="2.5"/>' +
      '<path d="M-18 0 q4 -8 8 0 t8 0 t8 0 t8 0 t8 0" fill="none" stroke="#fb923c" stroke-width="1.8"/></g>';
  }
  function g(n, inner) { return '<g class="adp" data-n="' + n + '">' + inner + '</g>'; }

  LIB.animal_cell = {
    title: 'Animal Cell (जंतु कोशिका)', vb: [320, 280],
    svg: function () {
      var dots = ''; [[216, 100], [232, 112], [214, 128], [236, 140], [218, 156], [234, 166]].forEach(function (p) { dots += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="2.6" fill="#e2e8f0"/>'; });
      return g(2, '<ellipse cx="160" cy="140" rx="138" ry="112" fill="rgba(99,102,241,.16)"/>') +
        g(5, mito(70, 168, -25) + mito(238, 192, 20)) +
        g(6, '<path d="M224 92 q14 8 0 20 t0 22 t0 22 t0 20" fill="none" stroke="#38bdf8" stroke-width="3.5"/><path d="M240 92 q14 8 0 20 t0 22 t0 22 t0 20" fill="none" stroke="#38bdf8" stroke-width="3.5"/>') +
        g(9, dots) +
        g(7, '<path d="M66 86 q28 -12 56 0" stroke="#facc15" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M70 97 q24 -10 48 0" stroke="#facc15" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M74 108 q20 -8 40 0" stroke="#fde047" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M78 119 q16 -6 32 0" stroke="#fde047" stroke-width="5" fill="none" stroke-linecap="round"/>') +
        g(8, '<circle cx="130" cy="220" r="11" fill="rgba(74,222,128,.35)" stroke="#4ade80" stroke-width="2.5"/><circle cx="127" cy="218" r="2" fill="#bbf7d0"/><circle cx="134" cy="223" r="2" fill="#bbf7d0"/>') +
        g(3, '<circle cx="168" cy="136" r="44" fill="rgba(244,114,182,.22)" stroke="#f472b6" stroke-width="3.5"/><path d="M140 120 q8 6 0 14 M196 150 q-8 -6 0 -14" stroke="#f9a8d4" stroke-width="2" fill="none"/>') +
        g(4, '<circle cx="178" cy="130" r="13" fill="#f472b6"/>') +
        g(1, '<ellipse cx="160" cy="140" rx="138" ry="112" fill="none" stroke="#a5b4fc" stroke-width="5"/>');
    },
    parts: [
      { n: 1, name: 'Cell membrane (कोशिका झिल्ली)', desc: 'Cell ki bahari patli parat. Ye select karti hai ki kya andar jaye aur kya bahar — selectively permeable.', x: 160, y: 28 },
      { n: 2, name: 'Cytoplasm (कोशिका द्रव्य)', desc: 'Jelly jaisa paddarth jisme saare organelles tairte hain. Zyadatar chemical reactions yahin hoti hain.', x: 100, y: 138 },
      { n: 3, name: 'Nucleus (केंद्रक)', desc: 'Cell ka control center. Isme DNA (chromosomes) hota hai jo cell ke saare kaam control karta hai.', x: 138, y: 150, tx: 146, ty: 146 },
      { n: 4, name: 'Nucleolus (केंद्रिका)', desc: 'Nucleus ke andar ka ghana hissa. Yahan ribosomes (rRNA) banne shuru hote hain.', x: 190, y: 106, tx: 180, ty: 122 },
      { n: 5, name: 'Mitochondria (माइटोकॉन्ड्रिया)', desc: 'Powerhouse of the cell. Glucose se ATP (energy) banata hai. Iski apni DNA bhi hoti hai.', x: 40, y: 190, tx: 54, ty: 174 },
      { n: 6, name: 'Endoplasmic Reticulum (अंतर्द्रव्यी जालिका)', desc: 'Nalikaon ka jaal. Rough ER (ribosomes ke saath) protein banata hai, Smooth ER fat/lipid banata hai.', x: 270, y: 128, tx: 252, ty: 128 },
      { n: 7, name: 'Golgi apparatus (गॉल्जी उपकरण)', desc: 'Proteins ko pack karke dusri jagah bhejta hai — cell ka "post office".', x: 96, y: 62, tx: 96, ty: 84 },
      { n: 8, name: 'Lysosome (लयनकाय)', desc: 'Digestive enzymes se bharaa. Kachra aur purane organelles ko todta hai — "suicide bag".', x: 100, y: 238, tx: 120, ty: 226 },
      { n: 9, name: 'Ribosomes (राइबोसोम)', desc: 'Chhote dane jo amino acids jodkar protein banate hain — "protein factory".', x: 200, y: 70, tx: 216, ty: 98 }
    ],
    key: ['Animal cell me cell wall aur bada central vacuole nahi hota.', 'Nucleus (control) → Ribosome (protein) → ER → Golgi (packing) — ye ek production line jaisa hai.', 'Mitochondria me cellular respiration hoti hai, isliye ye energy ka source hai.', 'Diagram yaad karne ka trick: "N-M-E-G-L-R" — Nucleus, Mitochondria, ER, Golgi, Lysosome, Ribosome.']
  };

  LIB.plant_cell = {
    title: 'Plant Cell (पादप कोशिका)', vb: [320, 280],
    svg: function () {
      return g(1, '<rect x="12" y="12" width="296" height="256" rx="24" fill="rgba(74,222,128,.10)" stroke="#16a34a" stroke-width="9"/>') +
        g(3, '<rect x="24" y="24" width="272" height="232" rx="16" fill="rgba(163,230,53,.08)"/>') +
        g(5, '<ellipse cx="180" cy="150" rx="84" ry="78" fill="rgba(56,189,248,.24)" stroke="#38bdf8" stroke-width="2.5"/><path d="M130 130 q20 -14 40 0 M170 175 q22 -12 44 0" stroke="#7dd3fc" stroke-width="2" fill="none"/>') +
        g(4, '<circle cx="62" cy="68" r="27" fill="rgba(244,114,182,.26)" stroke="#f472b6" stroke-width="3"/><circle cx="66" cy="64" r="8" fill="#f472b6"/>') +
        g(6, chloro(72, 214, -15) + chloro(262, 62, 20) + chloro(262, 222, -20)) +
        g(7, mito(58, 142, 70, .75)) +
        g(2, '<rect x="24" y="24" width="272" height="232" rx="16" fill="none" stroke="#a3e635" stroke-width="3"/>');
    },
    parts: [
      { n: 1, name: 'Cell wall (कोशिका भित्ति)', desc: 'Cellulose ki mazboot bahari deewar. Cell ko aakar aur suraksha deti hai. Sirf plant cell me hoti hai.', x: 160, y: 12 },
      { n: 2, name: 'Cell membrane (कोशिका झिल्ली)', desc: 'Cell wall ke andar ki patli, lachili parat jo andar-bahar jaane wale padarth control karti hai.', x: 210, y: 36, tx: 210, ty: 24 },
      { n: 3, name: 'Cytoplasm (कोशिका द्रव्य)', desc: 'Jelly jaisa dravya jisme organelles hote hain.', x: 36, y: 100 },
      { n: 4, name: 'Nucleus (केंद्रक)', desc: 'Control center — DNA yahin hota hai. Plant cell me ye vacuole ke kaaran ek taraf dabaa hota hai.', x: 100, y: 48, tx: 86, ty: 56 },
      { n: 5, name: 'Large central vacuole (रिक्तिका)', desc: 'Bahut bada vacuole: paani, shakkar aur waste store karta hai aur cell ko phoola (turgid) rakhta hai.', x: 180, y: 150 },
      { n: 6, name: 'Chloroplast (हरित लवक)', desc: 'Chlorophyll se bhara. Photosynthesis yahin hota hai: sunlight + CO₂ + paani → glucose + O₂. Sirf plant cell me.', x: 44, y: 236, tx: 60, ty: 220 },
      { n: 7, name: 'Mitochondria (माइटोकॉन्ड्रिया)', desc: 'ATP (energy) banata hai. Plant cell me bhi hota hai, sirf chloroplast se kaam nahi chalta.', x: 36, y: 168, tx: 52, ty: 148 }
    ],
    key: ['Plant cell me 3 khaas cheezein jo animal cell me nahi: cell wall, chloroplast, bada vacuole.', 'Chloroplast khana banata hai (photosynthesis), mitochondria usse energy nikalta hai (respiration).', 'Plant cell ka aakar aamtaur par rectangular/fixed hota hai, animal cell ka round/irregular.']
  };

  LIB.neuron = {
    title: 'Neuron (तंत्रिका कोशिका)', vb: [320, 280],
    svg: function () {
      return g(1, '<path d="M76 130 L42 100 L16 94 M42 100 L26 66 M74 140 L28 142 L10 154 M28 142 L14 124 M78 152 L46 186 L20 196 M46 186 L40 218" fill="none" stroke="#38bdf8" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>') +
        g(2, '<circle cx="100" cy="140" r="30" fill="rgba(167,139,250,.32)" stroke="#a78bfa" stroke-width="3.5"/>') +
        g(3, '<circle cx="100" cy="140" r="11" fill="#f472b6"/>') +
        g(4, '<line x1="128" y1="140" x2="252" y2="140" stroke="#fbbf24" stroke-width="5"/>') +
        g(5, '<rect x="132" y="128" width="34" height="24" rx="11" fill="rgba(251,146,60,.55)" stroke="#fb923c" stroke-width="2"/><rect x="174" y="128" width="34" height="24" rx="11" fill="rgba(251,146,60,.55)" stroke="#fb923c" stroke-width="2"/><rect x="216" y="128" width="34" height="24" rx="11" fill="rgba(251,146,60,.55)" stroke="#fb923c" stroke-width="2"/>') +
        g(6, '<ellipse cx="170" cy="140" rx="6" ry="16" fill="rgba(250,204,21,.12)" stroke="#facc15" stroke-width="1.8" stroke-dasharray="3 2"/><ellipse cx="212" cy="140" rx="6" ry="16" fill="rgba(250,204,21,.12)" stroke="#facc15" stroke-width="1.8" stroke-dasharray="3 2"/>') +
        g(7, '<path d="M252 140 L276 114 M252 140 L284 140 M252 140 L276 166" stroke="#34d399" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="279" cy="111" r="7" fill="#34d399"/><circle cx="289" cy="140" r="7" fill="#34d399"/><circle cx="279" cy="169" r="7" fill="#34d399"/>');
    },
    parts: [
      { n: 1, name: 'Dendrites (द्रुमिका)', desc: 'Patli shakhayen jo dusre neurons/receptors se signal (information) receive karti hain.', x: 28, y: 232, tx: 40, ty: 214 },
      { n: 2, name: 'Cell body / Soma (कोशिका काय)', desc: 'Neuron ka main hissa jisme nucleus aur organelles hote hain. Aane wale signal ko process karta hai.', x: 100, y: 190, tx: 100, ty: 170 },
      { n: 3, name: 'Nucleus (केंद्रक)', desc: 'Neuron ka control center, cell body ke andar.', x: 100, y: 106, tx: 100, ty: 129 },
      { n: 4, name: 'Axon (तंत्रिकाक्ष)', desc: 'Lamba tantu jo signal (electrical impulse) ko cell body se door le jaata hai.', x: 146, y: 100, tx: 130, ty: 138 },
      { n: 5, name: 'Myelin sheath (मायलिन आवरण)', desc: 'Axon par charbi ki parat jo insulation deti hai aur impulse ko bahut tez daudane me madad karti hai.', x: 191, y: 180, tx: 191, ty: 153 },
      { n: 6, name: 'Node of Ranvier (रेनवियर का नोड)', desc: 'Myelin ke beech ke khaali gap. Impulse yahan "kood-kood" kar chalta hai, isse speed badh jaati hai.', x: 212, y: 100, tx: 212, ty: 126 },
      { n: 7, name: 'Axon terminals / Synaptic knob', desc: 'Axon ke ant ke bulb. Yahan se neurotransmitter chhodkar signal agle neuron/muscle tak jaata hai (synapse).', x: 290, y: 90, tx: 282, ty: 108 }
    ],
    key: ['Signal ka raasta: Dendrite → Cell body → Axon → Axon terminal → Synapse → agla neuron.', 'Myelin wali nerves tez hoti hain (jaise motor nerves), bina myelin wali dheemi.', 'Synapse = do neurons ke beech ka chhota gap; signal chemical (neurotransmitter) se paar hota hai.']
  };

  (function () {
    function ax(y, s) { var a = (y - 16) / 248 * Math.PI * 4; return 160 + s * 52 * Math.sin(a); }
    LIB.dna = {
      title: 'DNA Double Helix (डीएनए)', vb: [320, 280], rungs: null,
      svg: function () {
        var p1 = [], p2 = [], y, at = '', gc = '', hb = '', rung = [], k = 0;
        for (y = 16; y <= 264; y += 4) { p1.push(ax(y, 1).toFixed(1) + ',' + y); p2.push(ax(y, -1).toFixed(1) + ',' + y); }
        for (y = 30; y <= 252; y += 18) {
          var a = ax(y, 1), b = ax(y, -1);
          if (Math.abs(a - b) < 30) continue;
          var xl = Math.min(a, b), xr = Math.max(a, b), isAT = (k % 3 !== 1), c = isAT ? (k % 2 ? ['#60a5fa', '#f87171'] : ['#f87171', '#60a5fa']) : (k % 2 ? ['#34d399', '#fbbf24'] : ['#fbbf24', '#34d399']);
          var s = '<line x1="' + xl.toFixed(1) + '" y1="' + y + '" x2="160" y2="' + y + '" stroke="' + c[0] + '" stroke-width="6"/><line x1="160" y1="' + y + '" x2="' + xr.toFixed(1) + '" y2="' + y + '" stroke="' + c[1] + '" stroke-width="6"/>';
          if (isAT) at += s; else gc += s;
          hb += '<line x1="148" y1="' + y + '" x2="172" y2="' + y + '" stroke="#fff" stroke-width="2" stroke-dasharray="2.5 2.5"/>';
          rung.push({ y: y, xl: xl, xr: xr, at: isAT }); k++;
        }
        LIB.dna.rungs = rung;
        var nuc = rung[2];
        return g(2, at) + g(3, gc) + g(4, hb) +
          g(1, '<polyline points="' + p1.join(' ') + '" fill="none" stroke="#a78bfa" stroke-width="7" stroke-linejoin="round"/><polyline points="' + p2.join(' ') + '" fill="none" stroke="#c4b5fd" stroke-width="7" stroke-linejoin="round"/>') +
          g(5, '<rect x="' + (nuc.xl - 14).toFixed(1) + '" y="' + (nuc.y - 15) + '" width="' + (160 - nuc.xl + 14).toFixed(1) + '" height="30" rx="8" fill="rgba(255,255,255,.04)" stroke="#fff" stroke-width="2" stroke-dasharray="4 3"/>');
      },
      parts: null,
      key: ['A–T (2 hydrogen bonds) aur G–C (3 hydrogen bonds) — hamesha isi jode me. Isko Chargaff ka niyam bhi kehte hain.', 'DNA ki do strands ulti (antiparallel) disha me chalti hain aur ek-dusre ke complementary hoti hain.', 'Watson & Crick ne 1953 me double helix model diya.', 'RNA me Thymine ki jagah Uracil (U) hota hai.']
    };
    LIB.dna.svg(); var R = LIB.dna.rungs, firstAT = R.filter(function (r) { return r.at; })[1], firstGC = R.filter(function (r) { return !r.at; })[1], hbR = R[R.length - 2];
    LIB.dna.parts = [
      { n: 1, name: 'Sugar–phosphate backbone', desc: 'Deoxyribose sugar aur phosphate ki lambi chain — DNA ka "dhancha". Dono strands yahi banati hain.', x: 296, y: 22, tx: ax(30, 1) > 160 ? ax(30, 1) : ax(30, -1), ty: 30 },
      { n: 2, name: 'A–T base pair', desc: 'Adenine hamesha Thymine se judta hai (2 hydrogen bonds).', x: 298, y: firstAT.y, tx: firstAT.xr + 4, ty: firstAT.y },
      { n: 3, name: 'G–C base pair', desc: 'Guanine hamesha Cytosine se judta hai (3 hydrogen bonds), isliye ye jodi zyada mazboot hoti hai.', x: 298, y: firstGC.y, tx: firstGC.xr + 4, ty: firstGC.y },
      { n: 4, name: 'Hydrogen bonds', desc: 'Dono strands ke bases ko jodne wale kamzor bond. Replication me ye aasani se khul jaate hain.', x: 22, y: hbR.y + 20, tx: 152, ty: hbR.y },
      { n: 5, name: 'Nucleotide', desc: 'Phosphate + sugar + nitrogen base = 1 nucleotide, DNA ki building block.', x: 22, y: R[2].y - 24, tx: R[2].xl - 14, ty: R[2].y }
    ];
  })();

  LIB.heart = {
    title: 'Human Heart (मानव हृदय)', vb: [320, 292],
    svg: function () {
      return '<path d="M168 150 L168 262" stroke="#fff" stroke-opacity=".0" />' +
        g(3, '<path d="M72 150 C64 205 108 245 166 262 L168 148 Z" fill="rgba(96,165,250,.5)" stroke="#60a5fa" stroke-width="3"/>') +
        g(8, '<path d="M168 148 L166 262 C236 246 270 200 254 142 Q214 120 168 148 Z" fill="rgba(239,68,68,.5)" stroke="#ef4444" stroke-width="3"/>') +
        g(2, '<ellipse cx="106" cy="122" rx="36" ry="40" fill="rgba(96,165,250,.62)" stroke="#60a5fa" stroke-width="3"/>') +
        g(7, '<ellipse cx="224" cy="112" rx="32" ry="32" fill="rgba(239,68,68,.62)" stroke="#ef4444" stroke-width="3"/>') +
        g(1, '<line x1="92" y1="84" x2="92" y2="26" stroke="#60a5fa" stroke-width="15" stroke-linecap="round"/>') +
        g(5, '<path d="M190 136 L190 82 C190 40 142 34 126 72 L126 100" fill="none" stroke="#ef4444" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>') +
        g(4, '<path d="M146 146 L152 100 M152 100 L94 76 M152 100 L246 74" fill="none" stroke="#818cf8" stroke-width="12" stroke-linecap="round"/>') +
        g(6, '<path d="M250 100 L292 88 M248 124 L294 132" fill="none" stroke="#fb7185" stroke-width="10" stroke-linecap="round"/>') +
        g(9, '<line x1="168" y1="152" x2="167" y2="256" stroke="#fff" stroke-width="3" stroke-dasharray="5 4"/>');
    },
    parts: [
      { n: 1, name: 'Superior vena cava (ऊर्ध्व महाशिरा)', desc: 'Sir aur haath se deoxygenated (CO₂ wala) khoon laakar right atrium me daalti hai.', x: 52, y: 40, tx: 85, ty: 48 },
      { n: 2, name: 'Right atrium (दायां आलिंद)', desc: 'Body se aaya deoxygenated khoon yahan aata hai, phir right ventricle me jaata hai.', x: 48, y: 122, tx: 72, ty: 122 },
      { n: 3, name: 'Right ventricle (दायां निलय)', desc: 'Khoon ko pulmonary artery se phephdon (lungs) me bhejta hai oxygen lene ke liye.', x: 54, y: 218, tx: 92, ty: 212 },
      { n: 4, name: 'Pulmonary artery (फुफ्फुस धमनी)', desc: 'Ek khaas artery jo deoxygenated khoon lungs tak le jaati hai.', x: 62, y: 70, tx: 100, ty: 78 },
      { n: 5, name: 'Aorta (महाधमनी)', desc: 'Sabse badi artery. Left ventricle se oxygenated khoon poore sharir me bhejti hai.', x: 214, y: 24, tx: 178, ty: 44 },
      { n: 6, name: 'Pulmonary veins (फुफ्फुस शिराएं)', desc: 'Lungs se oxygenated khoon laakar left atrium me daalti hain. Ek khaas vein jisme oxygenated khoon hota hai.', x: 296, y: 64, tx: 288, ty: 90 },
      { n: 7, name: 'Left atrium (बायां आलिंद)', desc: 'Lungs se aaya oxygenated khoon receive karta hai aur left ventricle me bhejta hai.', x: 284, y: 168, tx: 248, ty: 130 },
      { n: 8, name: 'Left ventricle (बायां निलय)', desc: 'Sabse moti diwar wala chamber, kyunki ise khoon poore sharir me pump karna hota hai.', x: 282, y: 226, tx: 240, ty: 204 },
      { n: 9, name: 'Septum (अंतराल पट)', desc: 'Dono taraf ko alag karne wali diwar, taaki oxygenated aur deoxygenated khoon mil na jaye.', x: 168, y: 278, tx: 168, ty: 256 }
    ],
    key: ['Blue = deoxygenated (CO₂ wala), Red = oxygenated. Diagram me right/left sharir ke hisaab se hote hain, isliye dekhne waale ke ulte dikhte hain.', 'Raasta: Body → Vena cava → Right atrium → Right ventricle → Pulmonary artery → Lungs → Pulmonary vein → Left atrium → Left ventricle → Aorta → Body.', 'Heart me 4 chambers aur 4 valves hote hain; valves khoon ko ulta behne se rokte hain.', 'Insaan me double circulation hoti hai: ek chakkar lungs ka, ek poore sharir ka.']
  };

  LIB.flower = {
    title: 'Flower — L.S. (पुष्प का अनुदैर्ध्य काट)', vb: [320, 280],
    svg: function () {
      return g(1, '<path d="M138 202 C82 192 56 122 92 68 C118 100 134 152 148 196 Z" fill="rgba(244,114,182,.78)" stroke="#ec4899" stroke-width="2"/><path d="M182 202 C238 192 264 122 228 68 C202 100 186 152 172 196 Z" fill="rgba(244,114,182,.78)" stroke="#ec4899" stroke-width="2"/>') +
        g(2, '<path d="M136 214 C100 208 88 182 96 170 C114 178 128 196 142 208 Z" fill="#16a34a"/><path d="M184 214 C220 208 232 182 224 170 C206 178 192 196 178 208 Z" fill="#16a34a"/>') +
        g(10, '<rect x="155" y="220" width="10" height="58" fill="#4ade80"/>') +
        g(9, '<ellipse cx="160" cy="214" rx="32" ry="11" fill="#22c55e"/>') +
        g(8, '<line x1="124" y1="200" x2="121" y2="112" stroke="#a3e635" stroke-width="3.5"/><line x1="196" y1="200" x2="199" y2="112" stroke="#a3e635" stroke-width="3.5"/>') +
        g(3, '<ellipse cx="121" cy="102" rx="9" ry="14" fill="#fb923c" stroke="#c2410c" stroke-width="2"/><ellipse cx="199" cy="102" rx="9" ry="14" fill="#fb923c" stroke="#c2410c" stroke-width="2"/>') +
        g(6, '<ellipse cx="160" cy="176" rx="25" ry="32" fill="rgba(253,230,138,.85)" stroke="#f59e0b" stroke-width="2.5"/>') +
        g(7, '<circle cx="152" cy="170" r="5.5" fill="#fb923c"/><circle cx="168" cy="173" r="5.5" fill="#fb923c"/><circle cx="160" cy="190" r="5.5" fill="#fb923c"/>') +
        g(5, '<rect x="156" y="98" width="8" height="48" fill="#fde047" stroke="#ca8a04"/>') +
        g(4, '<ellipse cx="160" cy="92" rx="14" ry="9" fill="#facc15" stroke="#ca8a04" stroke-width="2"/><circle cx="154" cy="89" r="1.8" fill="#a16207"/><circle cx="166" cy="90" r="1.8" fill="#a16207"/>');
    },
    parts: [
      { n: 1, name: 'Petal (दल / पंखुड़ी)', desc: 'Rangeen patte jo keet-patango ko akarshit karte hain (pollination me madad).', x: 40, y: 100, tx: 80, ty: 116 },
      { n: 2, name: 'Sepal (बाह्यदल)', desc: 'Hare patte jaise hisse jo kali (bud) ko bachate hain. Sab sepal milkar calyx kehlate hain.', x: 60, y: 224, tx: 100, ty: 200 },
      { n: 3, name: 'Anther (परागकोश)', desc: 'Filament ke upar ka hissa jisme pollen grains (nar gamete) banate hain.', x: 100, y: 64, tx: 117, ty: 90 },
      { n: 4, name: 'Stigma (वर्तिकाग्र)', desc: 'Pistil ka chipchipa upri hissa jo pollen grains ko pakadta hai.', x: 212, y: 62, tx: 172, ty: 87 },
      { n: 5, name: 'Style (वर्तिका)', desc: 'Stigma aur ovary ko jodne wali patli nali. Pollen tube isi se ovary tak jaati hai.', x: 214, y: 124, tx: 164, ty: 124 },
      { n: 6, name: 'Ovary (अंडाशय)', desc: 'Pistil ka phoola hissa jisme ovules hote hain. Fertilisation ke baad ye fal (fruit) banta hai.', x: 252, y: 176, tx: 186, ty: 176 },
      { n: 7, name: 'Ovule (बीजांड)', desc: 'Ovary ke andar, isme female gamete (egg) hota hai. Fertilisation ke baad ye beej (seed) banta hai.', x: 252, y: 214, tx: 166, ty: 190 },
      { n: 8, name: 'Filament (पुतंतु)', desc: 'Patla dhaga jo anther ko sahara deta hai. Anther + filament = stamen (nar bhaag).', x: 80, y: 150, tx: 122, ty: 150 },
      { n: 9, name: 'Receptacle (पुष्पासन)', desc: 'Dandi ka phoola upri sira jis par phool ke saare hisse tike hote hain.', x: 262, y: 246, tx: 188, ty: 220 },
      { n: 10, name: 'Pedicel / Stalk (पुष्पवृंत)', desc: 'Phool ki dandi jo use tane se jodti hai.', x: 120, y: 262, tx: 155, ty: 262 }
    ],
    key: ['Stamen (nar) = Anther + Filament. Pistil / Carpel (maada) = Stigma + Style + Ovary.', 'Pollination: pollen anther se stigma tak. Fertilisation: pollen tube se ovule tak pahunchkar egg se milna.', 'Fertilisation ke baad: ovule → seed, ovary → fruit.']
  };

  LIB.engine = {
    title: '4-Stroke Petrol Engine (इंजन)', vb: [320, 290],
    svg: function () {
      return g(9, '<rect x="108" y="94" width="104" height="38" fill="rgba(251,146,60,.30)" stroke="#fb923c" stroke-width="1.5" stroke-dasharray="4 3"/>') +
        g(4, '<rect x="94" y="94" width="14" height="140" fill="#64748b" stroke="#94a3b8"/><rect x="212" y="94" width="14" height="140" fill="#64748b" stroke="#94a3b8"/><rect x="88" y="58" width="144" height="38" rx="4" fill="rgba(100,116,139,.55)" stroke="#94a3b8" stroke-width="2.5"/><rect x="30" y="42" width="94" height="28" fill="rgba(56,189,248,.22)" stroke="#38bdf8" stroke-dasharray="3 3"/><rect x="196" y="42" width="94" height="28" fill="rgba(239,68,68,.20)" stroke="#f87171" stroke-dasharray="3 3"/>') +
        g(7, '<line x1="160" y1="158" x2="172" y2="240" stroke="#f59e0b" stroke-width="11" stroke-linecap="round"/><circle cx="160" cy="158" r="5" fill="#1e293b"/>') +
        g(8, '<circle cx="160" cy="262" r="26" fill="rgba(167,139,250,.38)" stroke="#a78bfa" stroke-width="3"/><circle cx="172" cy="240" r="7" fill="#f59e0b" stroke="#1e293b" stroke-width="2"/><path d="M138 250 a26 26 0 0 0 10 22" fill="none" stroke="#fff" stroke-width="2"/>') +
        g(5, '<rect x="110" y="132" width="100" height="40" rx="4" fill="rgba(203,213,225,.9)" stroke="#e2e8f0" stroke-width="2"/>') +
        g(6, '<line x1="110" y1="139" x2="210" y2="139" stroke="#1e293b" stroke-width="3"/><line x1="110" y1="146" x2="210" y2="146" stroke="#1e293b" stroke-width="3"/><line x1="110" y1="153" x2="210" y2="153" stroke="#1e293b" stroke-width="3"/>') +
        g(2, '<rect x="124" y="26" width="6" height="64" fill="#38bdf8"/><rect x="112" y="88" width="30" height="7" rx="2" fill="#38bdf8"/>') +
        g(3, '<rect x="190" y="26" width="6" height="64" fill="#f87171"/><rect x="178" y="88" width="30" height="7" rx="2" fill="#f87171"/>') +
        g(1, '<rect x="155" y="12" width="10" height="48" rx="2" fill="#e2e8f0"/><rect x="152" y="8" width="16" height="8" rx="2" fill="#94a3b8"/><path d="M160 96 l-6 10 l9 -2 l-6 14" fill="none" stroke="#fde047" stroke-width="2.4" stroke-linejoin="round"/>');
    },
    parts: [
      { n: 1, name: 'Spark plug (स्पार्क प्लग)', desc: 'Compress hui petrol-hawa ke mixture me chingari deta hai, jisse combustion (jalna) shuru hota hai.', x: 200, y: 14, tx: 168, ty: 22 },
      { n: 2, name: 'Inlet valve (अंतः वाल्व)', desc: 'Suction stroke me khulta hai aur petrol + hawa ka mixture cylinder me aane deta hai.', x: 70, y: 14, tx: 124, ty: 34 },
      { n: 3, name: 'Exhaust valve (निकास वाल्व)', desc: 'Exhaust stroke me khulta hai aur jali hui gas (dhuan) ko bahar nikalta hai.', x: 250, y: 22, tx: 197, ty: 36 },
      { n: 4, name: 'Cylinder (सिलिंडर)', desc: 'Lambi khokhli naali jisme piston upar-neeche chalta hai. Upar ka hissa cylinder head kehlata hai.', x: 60, y: 170, tx: 92, ty: 170 },
      { n: 5, name: 'Piston (पिस्टन)', desc: 'Cylinder me chalne wala plunger. Gas ke dabaav se neeche dhakelta hai aur connecting rod ko chalata hai.', x: 262, y: 168, tx: 212, ty: 164 },
      { n: 6, name: 'Piston rings (पिस्टन रिंग)', desc: 'Piston ke gap ko seal karte hain taaki gas leak na ho aur oil upar na aaye.', x: 262, y: 128, tx: 212, ty: 143 },
      { n: 7, name: 'Connecting rod (संयोजक छड़)', desc: 'Piston ko crankshaft se jodta hai aur seedhi (up-down) gati ko ghumaav (rotation) me badalta hai.', x: 250, y: 214, tx: 170, ty: 205 },
      { n: 8, name: 'Crankshaft (क्रैंकशाफ्ट)', desc: 'Ghoomne wala shaft jo piston ki gati ko gaadi ke pahiyon tak pahunchne wali rotational power me badalta hai.', x: 262, y: 262, tx: 186, ty: 262 },
      { n: 9, name: 'Combustion chamber (दहन कक्ष)', desc: 'Piston ke upar ki jagah jahan mixture jalta hai aur tezi se failne wali gas piston ko dhakelti hai.', x: 60, y: 112, tx: 106, ty: 112 }
    ],
    key: ['4 strokes: 1) Suction (inlet valve khula, piston neeche) 2) Compression (dono valve band, piston upar) 3) Power (spark, piston neeche) 4) Exhaust (exhaust valve khula, piston upar).', 'Ek chakra poora karne me crankshaft 2 baar ghoomta hai.', 'Petrol engine me spark plug hota hai; diesel engine me spark plug nahi, compress hui hawa ki garmi se fuel apne aap jalta hai.']
  };


  /* ---------------------------------------------------------------- HUMAN EYE */
  LIB.eye = {
    title: 'Human Eye (मानव नेत्र)', vb: [320, 280],
    svg: function () {
      return g(10, '<circle cx="180" cy="140" r="88" fill="rgba(226,232,240,.07)" stroke="#e2e8f0" stroke-width="5"/>') +
        g(7, '<circle cx="190" cy="140" r="72" fill="rgba(147,197,253,.14)"/><path d="M170 100 q20 -10 40 0 M180 150 q24 -12 48 0 M170 185 q20 -8 36 0" stroke="#93c5fd" stroke-width="1.6" fill="none" opacity=".7"/>') +
        g(2, '<path d="M96 108 Q56 140 96 172 L112 172 L112 108 Z" fill="rgba(56,189,248,.22)"/>') +
        g(1, '<path d="M96 108 Q56 140 96 172" fill="rgba(125,211,252,.25)" stroke="#7dd3fc" stroke-width="6" stroke-linecap="round"/>') +
        g(8, '<path d="M226 74 A80 80 0 0 1 226 206" fill="none" stroke="#f97316" stroke-width="7" stroke-linecap="round"/><path d="M231 74 A85 85 0 0 1 231 206" fill="none" stroke="#fdba74" stroke-width="1.5" stroke-dasharray="3 3"/>') +
        g(9, '<path d="M262 150 L306 166" fill="none" stroke="#fbbf24" stroke-width="15" stroke-linecap="round"/><path d="M262 150 L306 166" fill="none" stroke="#fde68a" stroke-width="3" stroke-linecap="round"/>') +
        g(6, '<ellipse cx="126" cy="98" rx="11" ry="8" fill="#fb7185" stroke="#be123c" stroke-width="1.5"/><ellipse cx="126" cy="182" rx="11" ry="8" fill="#fb7185" stroke="#be123c" stroke-width="1.5"/><path d="M128 106 L131 114 M128 174 L131 166" stroke="#e2e8f0" stroke-width="1.8"/>') +
        g(5, '<ellipse cx="132" cy="140" rx="14" ry="30" fill="rgba(253,224,71,.38)" stroke="#fde68a" stroke-width="3"/><path d="M128 120 q-4 20 0 40" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none"/>') +
        g(3, '<path d="M110 94 L110 124 M110 156 L110 186" stroke="#f59e0b" stroke-width="10" stroke-linecap="round"/>') +
        g(4, '<ellipse cx="110" cy="140" rx="4" ry="16" fill="#020617" stroke="#fff" stroke-width="1.5" stroke-dasharray="3 2"/>');
    },
    parts: [
      { n: 1, name: 'Cornea (कॉर्निया)', desc: 'Aankh ki aage ki paardarshi parat. Light ka sabse zyada bending (refraction) yahin hota hai.', x: 34, y: 140, tx: 58, ty: 140 },
      { n: 2, name: 'Aqueous humour (नेत्रोद)', desc: 'Cornea aur lens ke beech ka patla paardarshi taral. Aankh ka aakar aur dabaav banaye rakhta hai.', x: 62, y: 76, tx: 100, ty: 120 },
      { n: 3, name: 'Iris (परितारिका)', desc: 'Rangeen gol parda (aankh ka rang). Pupil ka size badal kar aankh me jaane wali light control karta hai.', x: 112, y: 56, tx: 110, ty: 96 },
      { n: 4, name: 'Pupil (पुतली)', desc: 'Iris ke beech ka gol chhed jisse light andar jaati hai. Tez light me chhoti, kam light me badi hoti hai.', x: 62, y: 214, tx: 108, ty: 150 },
      { n: 5, name: 'Eye lens (नेत्र लेंस)', desc: 'Lachila convex lens jo light ko retina par focus karta hai aur apni focal length badal kar door-paas dekhne me madad karta hai (accommodation).', x: 150, y: 236, tx: 134, ty: 168 },
      { n: 6, name: 'Ciliary muscles (पक्ष्माभी पेशियां)', desc: 'Lens ko pakadi hui muscles. Lens ki motai badal kar uski focal length control karti hain.', x: 160, y: 50, tx: 128, ty: 92 },
      { n: 7, name: 'Vitreous humour (काचाभ द्रव)', desc: 'Lens ke peeche ka gaadha jelly jaisa dravya jo aankh ko gol aakar deta hai.', x: 196, y: 160 },
      { n: 8, name: 'Retina (दृष्टिपटल)', desc: 'Peeche ka parda jisme rod (kam roshni) aur cone (rang) cells hote hain. Yahan ulta, vaastavik pratibimb banta hai.', x: 292, y: 76, tx: 246, ty: 96 },
      { n: 9, name: 'Optic nerve (दृक तंत्रिका)', desc: 'Retina ke signal dimag tak le jaati hai. Jahan ye judti hai wahan blind spot hota hai (koi rod/cone nahi).', x: 296, y: 208, tx: 292, ty: 170 },
      { n: 10, name: 'Sclera (श्वेत पटल)', desc: 'Aankh ki safed, mazboot bahari parat jo andar ke hisso ki raksha karti hai.', x: 214, y: 34, tx: 190, ty: 53 }
    ],
    key: ['Light ka raasta: Cornea → Aqueous humour → Pupil → Lens → Vitreous humour → Retina → Optic nerve → Dimag.', 'Retina par pratibimb ulta banta hai, dimag use seedha samajh leta hai.', 'Myopia (door ka dhundhla) → concave lens. Hypermetropia (paas ka dhundhla) → convex lens.', 'Rod = kam roshni me dekhna, Cone = rang pehchanna.']
  };

  /* ---------------------------------------------------------------- NEPHRON */
  LIB.nephron = {
    title: 'Nephron (नेफ्रॉन)', vb: [320, 290],
    svg: function () {
      return g(9, '<path d="M112 22 C150 70 148 130 158 190 S130 258 168 276" fill="none" stroke="#f87171" stroke-width="4" stroke-linecap="round" opacity=".85"/><path d="M60 100 C30 140 40 190 52 232" fill="none" stroke="#f87171" stroke-width="4" stroke-linecap="round" opacity=".85"/>') +
        g(8, '<path d="M236 92 L276 92 L276 262" fill="none" stroke="#fbbf24" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M276 236 l-6 -9 m6 9 l6 -9" stroke="#78350f" stroke-width="2.4" fill="none"/>') +
        g(7, '<path d="M138 176 C150 146 184 154 192 124 S214 100 236 92" fill="none" stroke="#34d399" stroke-width="9" stroke-linecap="round"/>') +
        g(6, '<path d="M86 192 L86 256 Q112 280 138 256 L138 176" fill="none" stroke="#a78bfa" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M86 192 L86 252" stroke="#ddd6fe" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="1 7"/>') +
        g(5, '<path d="M92 94 C70 116 118 124 98 146 S66 170 86 192" fill="none" stroke="#38bdf8" stroke-width="9" stroke-linecap="round"/>') +
        g(1, '<path d="M56 56 a34 34 0 1 0 38 40" fill="rgba(251,191,36,.14)" stroke="#fbbf24" stroke-width="4" stroke-linecap="round"/>') +
        g(2, '<circle cx="68" cy="72" r="17" fill="rgba(239,68,68,.5)" stroke="#ef4444" stroke-width="2.5"/><path d="M58 68 q8 -10 14 0 t8 6 M58 78 q8 -8 14 0" fill="none" stroke="#fecaca" stroke-width="2"/>') +
        g(3, '<path d="M14 40 L52 62" fill="none" stroke="#ef4444" stroke-width="9" stroke-linecap="round"/>') +
        g(4, '<path d="M84 62 L106 26 L120 20" fill="none" stroke="#f87171" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>');
    },
    parts: [
      { n: 1, name: "Bowman's capsule (बोमन संपुट)", desc: 'Pyale jaisa cup jo glomerulus ko gherta hai. Chhana hua taral (filtrate) yahin ikattha hota hai.', x: 22, y: 100, tx: 40, ty: 90 },
      { n: 2, name: 'Glomerulus (केशिका गुच्छ)', desc: 'Khoon ki patli nalikaon ka gucchha. Yahan dabaav se khoon chhanta hai (ultrafiltration): paani, glucose, urea bahar aate hain, protein aur blood cells nahi.', x: 108, y: 70, tx: 85, ty: 72 },
      { n: 3, name: 'Afferent arteriole (अभिवाही धमनिका)', desc: 'Moti nali jo renal artery se khoon glomerulus tak laati hai.', x: 30, y: 16, tx: 30, ty: 48 },
      { n: 4, name: 'Efferent arteriole (अपवाही धमनिका)', desc: 'Patli nali jo glomerulus se khoon bahar le jaakar peritubular capillaries banati hai.', x: 150, y: 20, tx: 118, ty: 22 },
      { n: 5, name: 'Proximal convoluted tubule (PCT)', desc: 'Selective reabsorption yahin: zyadatar glucose, amino acids aur paani wapas khoon me.', x: 36, y: 150, tx: 97, ty: 148 },
      { n: 6, name: 'Loop of Henle (हेनले का लूप)', desc: 'U-aakar ki nali. Paani aur salt wapas leke urine ko gaadha banane me madad karti hai (water conservation).', x: 62, y: 276, tx: 88, ty: 262 },
      { n: 7, name: 'Distal convoluted tubule (DCT)', desc: 'Salt, paani aur pH ka antim santulan yahin hota hai (ADH hormone ke control me).', x: 200, y: 174, tx: 178, ty: 142 },
      { n: 8, name: 'Collecting duct (संग्राहक नलिका)', desc: 'Kai nephrons ka urine ikattha karke renal pelvis → ureter tak pahunchati hai.', x: 300, y: 170, tx: 282, ty: 170 },
      { n: 9, name: 'Peritubular capillaries', desc: 'Nalikaon ke aas-paas ka khoon ka jaal. Reabsorb hue padarth (glucose, paani, salt) wapas khoon me le jaata hai.', x: 196, y: 244, tx: 160, ty: 236 }
    ],
    key: ['Urine banne ke 3 step: 1) Glomerular filtration 2) Selective reabsorption 3) Tubular secretion.', 'Nephron kidney ki kaarya-ikai hai. Ek kidney me lagbhag 10 lakh nephrons hote hain.', 'Raasta: Glomerulus → Bowman capsule → PCT → Loop of Henle → DCT → Collecting duct → Ureter → Bladder.', 'ADH hormone DCT aur collecting duct me paani ka reabsorption badhata hai.']
  };

  /* ---------------------------------------------------------------- LEAF L.S. */
  LIB.leaf = {
    title: 'Leaf — Cross Section (पत्ती का काट)', vb: [320, 280],
    svg: function () {
      var upE = '', pal = '', spg = '', lowE = '', i, x;
      for (i = 0; i < 10; i++) upE += '<rect x="' + (28 + i * 26) + '" y="46" width="24" height="20" rx="3" fill="rgba(74,222,128,.22)" stroke="#4ade80" stroke-width="1.4"/>';
      for (i = 0; i < 12; i++) {
        x = 30 + i * 21.5;
        pal += '<rect x="' + x.toFixed(1) + '" y="70" width="17" height="52" rx="8" fill="rgba(21,128,61,.62)" stroke="#16a34a" stroke-width="1.4"/><circle cx="' + (x + 5).toFixed(1) + '" cy="84" r="2.8" fill="#bbf7d0"/><circle cx="' + (x + 12).toFixed(1) + '" cy="96" r="2.8" fill="#bbf7d0"/><circle cx="' + (x + 6).toFixed(1) + '" cy="108" r="2.8" fill="#bbf7d0"/>';
      }
      [[40, 142], [72, 156], [104, 144], [212, 144], [244, 158], [276, 142], [56, 176], [90, 182], [226, 180], [262, 178], [126, 190], [196, 192]].forEach(function (c) {
        spg += '<ellipse cx="' + c[0] + '" cy="' + c[1] + '" rx="16" ry="12" fill="rgba(34,197,94,.34)" stroke="#22c55e" stroke-width="1.3"/><circle cx="' + (c[0] - 4) + '" cy="' + (c[1] - 2) + '" r="2.2" fill="#bbf7d0"/><circle cx="' + (c[0] + 5) + '" cy="' + (c[1] + 3) + '" r="2.2" fill="#bbf7d0"/>';
      });
      for (i = 0; i < 10; i++) { if (i === 5) continue; lowE += '<rect x="' + (28 + i * 26) + '" y="206" width="24" height="18" rx="3" fill="rgba(74,222,128,.22)" stroke="#4ade80" stroke-width="1.4"/>'; }
      return g(1, '<rect x="24" y="38" width="268" height="7" rx="3" fill="#fde68a" stroke="#f59e0b" stroke-width="1"/><rect x="24" y="226" width="268" height="6" rx="3" fill="#fde68a" stroke="#f59e0b" stroke-width="1"/>') +
        g(2, upE) + g(3, pal) +
        g(4, '<rect x="24" y="124" width="268" height="82" fill="rgba(163,230,53,.06)"/>' + spg) +
        '<g><rect x="136" y="128" width="48" height="66" rx="24" fill="rgba(15,23,42,.65)" stroke="#e2e8f0" stroke-width="1.6" stroke-dasharray="4 3"/></g>' +
        g(5, '<rect x="143" y="133" width="34" height="30" rx="14" fill="rgba(56,189,248,.5)" stroke="#38bdf8" stroke-width="2"/><circle cx="152" cy="148" r="5" fill="#0c4a6e" stroke="#7dd3fc"/><circle cx="168" cy="148" r="5" fill="#0c4a6e" stroke="#7dd3fc"/>') +
        g(6, '<rect x="143" y="166" width="34" height="24" rx="11" fill="rgba(244,114,182,.5)" stroke="#f472b6" stroke-width="2"/><circle cx="152" cy="178" r="4" fill="#fbcfe8"/><circle cx="168" cy="178" r="4" fill="#fbcfe8"/>') +
        g(7, lowE) +
        g(8, '<path d="M150 204 Q137 215 150 226 Q158 215 150 204 Z" fill="#15803d" stroke="#86efac" stroke-width="1.8"/><path d="M170 204 Q183 215 170 226 Q162 215 170 204 Z" fill="#15803d" stroke="#86efac" stroke-width="1.8"/>') +
        g(9, '<rect x="153" y="206" width="14" height="18" fill="rgba(125,211,252,.35)" stroke="#7dd3fc" stroke-width="1.4" stroke-dasharray="3 2"/>');
    },
    parts: [
      { n: 1, name: 'Cuticle (उपत्वचा)', desc: 'Epidermis par mom jaisi patli parat. Paani ko udne se rokti hai (transpiration kam karti hai).', x: 30, y: 16, tx: 40, ty: 40 },
      { n: 2, name: 'Upper epidermis (ऊपरी बाह्यत्वचा)', desc: 'Upar ki ek-parat wali, paardarshi cells. Andar ke hisso ki raksha karti hain aur light ko andar jaane deti hain.', x: 296, y: 26, tx: 278, ty: 56 },
      { n: 3, name: 'Palisade mesophyll (खंभ ऊतक)', desc: 'Lambi, kasi hui cells jinme sabse zyada chloroplast hote hain. Photosynthesis ka mukhya kendra.', x: 298, y: 92, tx: 272, ty: 96 },
      { n: 4, name: 'Spongy mesophyll (स्पंजी ऊतक)', desc: 'Dheeli, gol cells jinke beech hawa ki jagah hoti hai, jisse gas (CO₂ aur O₂) aasani se aati-jaati hai.', x: 24, y: 160, tx: 52, ty: 154 },
      { n: 5, name: 'Xylem (जाइलम)', desc: 'Jadon se paani aur khanij patte tak laata hai (upar ki taraf).', x: 90, y: 128, tx: 142, ty: 144 },
      { n: 6, name: 'Phloem (फ्लोएम)', desc: 'Patte me bana khana (glucose/sucrose) poore paudhe me pahunchata hai.', x: 258, y: 190, tx: 178, ty: 178 },
      { n: 7, name: 'Lower epidermis (निचली बाह्यत्वचा)', desc: 'Neeche ki parat jisme bahut saare stomata hote hain.', x: 24, y: 214, tx: 40, ty: 214 },
      { n: 8, name: 'Guard cells (रक्षक कोशिकाएं)', desc: 'Sem ke beej jaisi do cells jinme chloroplast hote hain. Phoolkar ya sikudkar stoma kholti-band karti hain.', x: 96, y: 252, tx: 142, ty: 224 },
      { n: 9, name: 'Stoma (रंध्र)', desc: 'Chhota chhed jisse CO₂ andar aati hai, O₂ aur paani ki bhaap (transpiration) bahar jaati hai.', x: 226, y: 254, tx: 168, ty: 226 }
    ],
    key: ['Photosynthesis zyadatar palisade me hota hai kyunki wahan chloroplast sabse zyada hain aur light seedhi milti hai.', 'Stomata din me khulte hain (guard cells paani se phoolti hain) aur raat ko band.', 'Xylem = paani upar. Phloem = khana upar-neeche dono taraf.', 'Zyadatar stomata lower epidermis me hote hain taaki paani kam udde.']
  };

  /* ---------------------------------------------------------------- MITOCHONDRION */
  LIB.mitochondria = {
    title: 'Mitochondria (माइटोकॉन्ड्रिया)', vb: [320, 280],
    svg: function () {
      var cr = '', i, xs = [96, 134, 172, 212], xb = [116, 154, 192, 232];
      function yt(x) { return 140 - 62 * Math.sqrt(1 - Math.pow((x - 160) / 116, 2)); }
      function yb(x) { return 140 + 62 * Math.sqrt(1 - Math.pow((x - 160) / 116, 2)); }
      for (i = 0; i < 4; i++) {
        cr += '<path d="M' + xs[i] + ' ' + (yt(xs[i]) + 1).toFixed(1) + ' L' + xs[i] + ' ' + (yt(xs[i]) + 44).toFixed(1) + '" stroke="#fb923c" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M' + xb[i] + ' ' + (yb(xb[i]) - 1).toFixed(1) + ' L' + xb[i] + ' ' + (yb(xb[i]) - 44).toFixed(1) + '" stroke="#fb923c" stroke-width="7" stroke-linecap="round" fill="none"/>';
      }
      return g(1, '<ellipse cx="160" cy="140" rx="130" ry="76" fill="rgba(251,146,60,.10)" stroke="#fb923c" stroke-width="6"/>') +
        g(3, '<ellipse cx="160" cy="140" rx="123" ry="69" fill="rgba(250,204,21,.18)"/>') +
        g(5, '<ellipse cx="160" cy="140" rx="116" ry="62" fill="rgba(194,65,12,.38)"/>') +
        g(2, '<ellipse cx="160" cy="140" rx="116" ry="62" fill="none" stroke="#f97316" stroke-width="4"/>') +
        g(4, cr) +
        g(6, '<circle cx="170" cy="140" r="12" fill="none" stroke="#c4b5fd" stroke-width="3.5"/><circle cx="170" cy="140" r="12" fill="none" stroke="#7c3aed" stroke-width="1.5" stroke-dasharray="3 3"/>') +
        g(7, '<circle cx="128" cy="150" r="3.2" fill="#fff"/><circle cx="148" cy="118" r="3.2" fill="#fff"/><circle cx="198" cy="164" r="3.2" fill="#fff"/><circle cx="214" cy="124" r="3.2" fill="#fff"/><circle cx="190" cy="120" r="3.2" fill="#fff"/>');
    },
    parts: [
      { n: 1, name: 'Outer membrane (बाह्य झिल्ली)', desc: 'Smooth bahari jhilli jo chhote molecules ko andar aane deti hai.', x: 26, y: 140, tx: 32, ty: 140 },
      { n: 2, name: 'Inner membrane (आंतरिक झिल्ली)', desc: 'Andar ki jhilli jo kai jagah modkar cristae banati hai. Isi par ATP synthase aur electron transport chain hoti hain.', x: 160, y: 36, tx: 160, ty: 78 },
      { n: 3, name: 'Intermembrane space', desc: 'Dono jhilliyon ke beech ki patli jagah jahan H⁺ ions ikatthe hote hain (ATP banane ke liye).', x: 290, y: 90, tx: 268, ty: 106 },
      { n: 4, name: 'Cristae (क्रिस्टी)', desc: 'Inner membrane ki ungliyon jaisi tahen. Surface area badhati hain, isliye zyada ATP ban pata hai.', x: 60, y: 238, tx: 116, ty: 176 },
      { n: 5, name: 'Matrix (आधात्री)', desc: 'Andar ka gadha dravya. Yahan Krebs cycle hoti hai aur enzymes, DNA, ribosomes milte hain.', x: 242, y: 208, tx: 226, ty: 172 },
      { n: 6, name: 'Mitochondrial DNA', desc: 'Mitochondria ka apna gol DNA. Isiliye ye apne aap badh (divide) sakta hai aur protein bana sakta hai.', x: 200, y: 232, tx: 176, ty: 150 },
      { n: 7, name: 'Ribosomes', desc: 'Chhote 70S ribosomes jo mitochondria ke apne protein banate hain.', x: 120, y: 56, tx: 146, ty: 114 }
    ],
    key: ['Mitochondria = cell ka powerhouse. Glucose → ATP (cellular respiration).', 'Krebs cycle matrix me hoti hai, electron transport chain inner membrane (cristae) par.', 'Double membrane aur apna DNA — ye batata hai ki ye pehle swatantra bacteria jaisa tha (endosymbiotic theory).', 'Mitochondrial DNA maa se bachche me aata hai (maternal inheritance).']
  };

  /* ---------------------------------------------------------------- CONVEX LENS */
  LIB.lens = {
    title: 'Convex Lens — Ray Diagram (उत्तल लेंस)', vb: [320, 280],
    svg: function () {
      function lab(x, y, t, c) { return '<rect x="' + (x - 13) + '" y="' + (y - 12) + '" width="26" height="16" rx="4" fill="#0b1220" fill-opacity=".85"/><text x="' + x + '" y="' + y + '" fill="' + (c || '#e2e8f0') + '" font-size="11" font-weight="700" text-anchor="middle" font-family="Roboto,Arial,sans-serif" pointer-events="none">' + t + '</text>'; }
      function arr(x, y, ang, c) { return '<polygon points="0,0 -9,-4 -9,4" transform="translate(' + x + ' ' + y + ') rotate(' + ang + ')" fill="' + c + '"/>'; }
      return g(1, '<line x1="8" y1="140" x2="312" y2="140" stroke="#94a3b8" stroke-width="2"/><line x1="8" y1="134" x2="8" y2="146" stroke="#94a3b8" stroke-width="2"/>') +
        g(2, '<path d="M160 56 Q184 140 160 224 Q136 140 160 56 Z" fill="rgba(125,211,252,.3)" stroke="#7dd3fc" stroke-width="3"/><circle cx="160" cy="140" r="3.5" fill="#fff"/>' + lab(160, 157, 'O')) +
        g(3, '<circle cx="110" cy="140" r="4.5" fill="#fbbf24"/><circle cx="210" cy="140" r="4.5" fill="#fbbf24"/>') +
        g(4, '<circle cx="60" cy="140" r="4.5" fill="#a78bfa"/><circle cx="260" cy="140" r="4.5" fill="#a78bfa"/>') +
        g(7, '<line x1="22" y1="92" x2="160" y2="92" stroke="#fbbf24" stroke-width="2.6"/><line x1="160" y1="92" x2="252" y2="180" stroke="#fbbf24" stroke-width="2.6"/>' + arr(92, 92, 0, '#fbbf24') + arr(220, 152, 45, '#fbbf24')) +
        g(8, '<line x1="22" y1="92" x2="160" y2="140" stroke="#38bdf8" stroke-width="2.6"/><line x1="160" y1="140" x2="252" y2="172" stroke="#38bdf8" stroke-width="2.6"/>' + arr(92, 116, 19, '#38bdf8') + arr(206, 156, 19, '#38bdf8')) +
        g(5, '<line x1="22" y1="140" x2="22" y2="94" stroke="#34d399" stroke-width="5"/><polygon points="22,86 15,100 29,100" fill="#34d399"/>') +
        g(6, '<line x1="238" y1="140" x2="238" y2="166" stroke="#f472b6" stroke-width="5"/><polygon points="238,174 231,160 245,160" fill="#f472b6"/>') +
        lab(110, 126, 'F₁', '#fbbf24') + lab(210, 126, 'F₂', '#fbbf24') + lab(60, 126, '2F₁', '#c4b5fd') + lab(260, 126, '2F₂', '#c4b5fd');
    },
    parts: [
      { n: 1, name: 'Principal axis (मुख्य अक्ष)', desc: 'Lens ke centre se guzarne wali, lens ke lambvat seedhi rekha.', x: 290, y: 112, tx: 284, ty: 138 },
      { n: 2, name: 'Convex lens & Optical centre (O)', desc: 'Beech se moti, kinaron se patli lens. Light ki kirnon ko ek bindu par milati (converge karti) hai. Beech ka bindu O optical centre kehlata hai.', x: 160, y: 30, tx: 160, ty: 58 },
      { n: 3, name: 'Principal focus F (मुख्य फोकस)', desc: 'Axis ke samanantar kirnen lens se guzar kar F₂ par milti hain. Lens se F ki doori = focal length (f).', x: 130, y: 196, tx: 112, ty: 146 },
      { n: 4, name: '2F (Centre of curvature)', desc: 'Lens se 2f doori par ka bindu. Object 2F par ho to image bhi 2F par, barabar size ki banti hai.', x: 60, y: 196, tx: 60, ty: 146 },
      { n: 5, name: 'Object (वस्तु)', desc: 'Yahan object 2F₁ ke aage rakha hai (u > 2f).', x: 22, y: 190, tx: 22, ty: 146 },
      { n: 6, name: 'Image (प्रतिबिंब)', desc: 'F₂ aur 2F₂ ke beech: vaastavik (real), ulta (inverted) aur chhota (diminished).', x: 262, y: 214, tx: 240, ty: 170 },
      { n: 7, name: 'Ray ∥ axis → passes through F', desc: 'Axis ke samanantar aati kiran lens se mudkar doosri taraf ke focus F₂ se guzarti hai.', x: 120, y: 54, tx: 120, ty: 92 },
      { n: 8, name: 'Ray through optical centre', desc: 'Optical centre se guzarne wali kiran bina mude seedhi nikal jaati hai.', x: 214, y: 214, tx: 196, ty: 160 }
    ],
    key: ['Lens formula: 1/v − 1/u = 1/f.  Magnification m = v/u = h′/h.', 'Sign convention: lens se door (light ki disha me) doori +, ulti disha me −. Convex lens ka f hamesha +.', 'Object 2F ke aage → image F aur 2F ke beech, real, inverted, chhota. Object F aur 2F ke beech → image 2F ke aage, real, inverted, bada. Object F ke andar → virtual, seedha, bada (magnifying glass).', 'Power P = 1/f (f metre me), unit dioptre (D).']
  };

  /* ---------------------------------------------------------------- RESPIRATORY SYSTEM */
  LIB.lungs = {
    title: 'Respiratory System (श्वसन तंत्र)', vb: [320, 290],
    svg: function () {
      var segs = [[124, 158, 108, 150], [124, 158, 112, 176], [124, 158, 134, 190], [112, 176, 96, 184], [112, 176, 102, 198], [134, 190, 126, 210], [134, 190, 146, 208], [108, 150, 94, 146], [108, 150, 100, 134]], br = '', rings = '', i, al = '';
      segs.forEach(function (s) { br += '<path d="M' + s[0] + ' ' + s[1] + ' L' + s[2] + ' ' + s[3] + ' M' + (320 - s[0]) + ' ' + s[1] + ' L' + (320 - s[2]) + ' ' + s[3] + '" stroke="#7dd3fc" stroke-width="3" stroke-linecap="round" fill="none"/>'; });
      for (i = 0; i < 6; i++) rings += '<path d="M153 ' + (89 + i * 8) + ' H167" stroke="#e0f2fe" stroke-width="1.6"/>';
      [[-14, -6], [2, -14], [15, -3], [-5, 9], [11, 13], [-17, 12]].forEach(function (o) {
        al += '<circle cx="' + (268 + o[0]) + '" cy="' + (52 + o[1]) + '" r="9" fill="rgba(253,164,175,.35)" stroke="#fb7185" stroke-width="1.6"/><circle cx="' + (268 + o[0]) + '" cy="' + (52 + o[1]) + '" r="11.5" fill="none" stroke="#ef4444" stroke-width="1" stroke-dasharray="2 2"/>';
      });
      return g(8, '<path d="M62 240 Q160 200 258 240 L258 254 Q160 216 62 254 Z" fill="rgba(251,191,36,.35)" stroke="#f59e0b" stroke-width="3"/>') +
        g(6, '<path d="M148 118 Q108 104 82 142 Q64 186 76 220 Q88 236 128 234 Q150 230 150 204 Z" fill="rgba(251,113,133,.3)" stroke="#fb7185" stroke-width="3"/><path d="M172 118 Q212 104 238 142 Q256 186 244 220 Q232 236 192 234 Q170 230 170 204 Z" fill="rgba(251,113,133,.3)" stroke="#fb7185" stroke-width="3"/>') +
        g(5, br) +
        g(4, '<path d="M160 134 Q150 146 124 158 M160 134 Q170 146 196 158" stroke="#38bdf8" stroke-width="8" fill="none" stroke-linecap="round"/>') +
        g(2, '<rect x="153" y="82" width="14" height="54" rx="4" fill="rgba(125,211,252,.3)" stroke="#7dd3fc" stroke-width="2.5"/>' + rings) +
        g(3, '<rect x="150" y="58" width="20" height="24" rx="7" fill="rgba(251,191,36,.38)" stroke="#fbbf24" stroke-width="2.5"/><path d="M155 66 H165 M155 72 H165" stroke="#fde68a" stroke-width="1.6"/>') +
        g(1, '<path d="M160 44 V58" stroke="#fda4af" stroke-width="8" stroke-linecap="round"/><path d="M142 40 Q142 12 160 12 Q178 12 178 40 Q170 50 160 45 Q150 50 142 40 Z" fill="rgba(253,164,175,.4)" stroke="#fb7185" stroke-width="2.5"/>') +
        g(7, '<path d="M246 80 L226 122" stroke="#e2e8f0" stroke-width="1.4" stroke-dasharray="3 3"/><circle cx="268" cy="52" r="37" fill="rgba(15,23,42,.9)" stroke="#e2e8f0" stroke-width="2" stroke-dasharray="4 3"/><path d="M250 74 L262 62" stroke="#7dd3fc" stroke-width="5" stroke-linecap="round"/>' + al);
    },
    parts: [
      { n: 1, name: 'Nasal cavity (नासिका गुहा)', desc: 'Hawa yahin se andar aati hai. Baal aur mucus dhool-kan rokte hain, aur hawa garam tatha nam (moist) ho jaati hai.', x: 102, y: 24, tx: 146, ty: 28 },
      { n: 2, name: 'Trachea (श्वासनली)', desc: 'Hawa ki nali jisme C-aakar ki cartilage rings hoti hain, isliye ye hamesha khuli rehti hai. Andar cilia dhool ko upar dhakelte hain.', x: 206, y: 98, tx: 167, ty: 102 },
      { n: 3, name: 'Larynx (स्वर यंत्र)', desc: 'Awaaz ka dibba (voice box). Isme vocal cords hote hain. Epiglottis khana nigalte waqt isse dhak deta hai.', x: 216, y: 60, tx: 170, ty: 68 },
      { n: 4, name: 'Bronchi (श्वसनी)', desc: 'Trachea do shakhaon me bantti hai, ek-ek phephde ke liye. Ye hawa ko phephdon tak le jaati hain.', x: 160, y: 172, tx: 160, ty: 142 },
      { n: 5, name: 'Bronchioles (श्वसनिकाएं)', desc: 'Bronchi ki bahut patli shakhaen jo ped ki tarah failti hain aur har alveoli tak hawa pahunchati hain.', x: 34, y: 128, tx: 108, ty: 150 },
      { n: 6, name: 'Lungs (फेफड़े)', desc: 'Spongy, gulabi sans ke ang. Dayen phephde me 3 lobes aur bayen me 2 lobes hote hain (bayen me dil ke liye jagah).', x: 32, y: 176, tx: 70, ty: 176 },
      { n: 7, name: 'Alveoli (वायुकोष)', desc: 'Angoor ke gucchhe jaise chhote kosh. Yahin O₂ khoon me aur CO₂ khoon se bahar (gas exchange) hota hai. Patli deewar + capillaries se surface area bahut zyada.', x: 302, y: 112, tx: 292, ty: 80 },
      { n: 8, name: 'Diaphragm (मध्यपट)', desc: 'Phephdon ke neeche ki gumbad jaisi muscle. Sans lete waqt sikudkar neeche jaati hai (chhati badi), chhodte waqt dheeli hoti hai.', x: 290, y: 264, tx: 250, ty: 246 }
    ],
    key: ['Hawa ka raasta: Nose → Pharynx → Larynx → Trachea → Bronchi → Bronchioles → Alveoli.', 'Gas exchange alveoli me diffusion se hota hai: O₂ khoon me, CO₂ bahar.', 'Inhale: diaphragm neeche + ribs upar → chhati ka volume badhta hai. Exhale: ulta.', 'Insaan ke phephdon me lagbhag 30 crore (300 million) alveoli hote hain.']
  };
  LIB.lungs.seq = { name: 'Hawa ka raasta', order: [1, 3, 2, 4, 5, 7] };

  /* ---------------------------------------------------------------- DIGESTIVE SYSTEM */
  LIB.digestive = {
    title: 'Human Digestive System (पाचन तंत्र)', vb: [320, 300],
    svg: function () {
      return g(6, '<path d="M138 186 Q172 170 216 188 Q228 197 212 201 Q172 191 142 202 Z" fill="rgba(253,224,71,.55)" stroke="#eab308" stroke-width="2.4"/>') +
        g(3, '<path d="M70 112 Q112 92 166 118 L168 148 Q140 168 104 158 Q70 148 70 112 Z" fill="rgba(180,83,9,.6)" stroke="#d97706" stroke-width="3"/>') +
        g(4, '<path d="M160 98 Q184 92 214 108 Q252 130 236 168 Q220 196 188 182 Q172 176 176 150 Q178 130 160 124 Z" fill="rgba(244,114,182,.38)" stroke="#f472b6" stroke-width="3"/>') +
        g(5, '<path d="M128 156 Q118 176 128 190 Q138 176 128 156 Z" fill="rgba(74,222,128,.6)" stroke="#16a34a" stroke-width="2"/><path d="M130 188 Q138 198 150 200" stroke="#4ade80" stroke-width="2.4" fill="none"/>') +
        g(8, '<path d="M104 270 L104 214 Q104 206 114 206 L222 206 Q232 206 232 216 L232 252 Q232 268 214 270" fill="none" stroke="#a78bfa" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><path d="M104 272 q-3 12 7 12" fill="none" stroke="#c4b5fd" stroke-width="4" stroke-linecap="round"/>') +
        g(7, '<path d="M190 186 Q202 198 196 212 Q194 222 174 222 Q132 220 126 230 Q122 240 150 240 Q196 240 202 248 Q204 258 180 260 Q146 260 126 264" fill="none" stroke="#fb923c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>') +
        g(9, '<path d="M214 270 Q186 278 170 262 V284" fill="none" stroke="#f87171" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><circle cx="170" cy="288" r="4.5" fill="#7f1d1d" stroke="#fecaca" stroke-width="1.4"/>') +
        g(2, '<path d="M160 38 V98" stroke="#fbbf24" stroke-width="10" stroke-linecap="round"/><path d="M160 44 V92" stroke="#fde68a" stroke-width="2" stroke-dasharray="2 6"/>') +
        g(1, '<ellipse cx="160" cy="26" rx="28" ry="15" fill="rgba(251,113,133,.45)" stroke="#fb7185" stroke-width="2.5"/><path d="M138 26 Q160 36 182 26" fill="none" stroke="#fecdd3" stroke-width="2.4"/><ellipse cx="160" cy="29" rx="10" ry="4.5" fill="#be123c"/>');
    },
    parts: [
      { n: 1, name: 'Mouth / Buccal cavity (मुख गुहा)', desc: 'Dant khana chabate hain, jeebh milati hai aur lar (saliva) me amylase enzyme starch ko maltose me todna shuru karta hai.', x: 86, y: 26, tx: 133, ty: 26 },
      { n: 2, name: 'Oesophagus (ग्रासनली)', desc: 'Lambi muscular nali jo khane ko mukh se pet tak peristalsis (lahar jaisi sikudan) se pahunchati hai. Yahan pachan nahi hota.', x: 100, y: 70, tx: 155, ty: 70 },
      { n: 3, name: 'Liver (यकृत)', desc: 'Sabse bada gland. Bile juice banata hai jo fat ko chhote kano me todta hai (emulsification).', x: 34, y: 130, tx: 80, ty: 130 },
      { n: 4, name: 'Stomach (आमाशय)', desc: 'Muscular thaili. HCl acid kitanu maarta hai aur pepsin protein ka pachan shuru karta hai. Mucus deewar ko acid se bachata hai.', x: 284, y: 120, tx: 240, ty: 132 },
      { n: 5, name: 'Gall bladder (पित्ताशय)', desc: 'Liver me bana bile yahin jama hota hai aur zarurat par duodenum me chhoda jaata hai.', x: 62, y: 192, tx: 122, ty: 172 },
      { n: 6, name: 'Pancreas (अग्न्याशय)', desc: 'Pancreatic juice (amylase, trypsin, lipase) banata hai. Insulin hormone bhi yahi banata hai.', x: 284, y: 190, tx: 216, ty: 192 },
      { n: 7, name: 'Small intestine (छोटी आंत)', desc: 'Sabse lambi nali (~6–7 m). Pachan poora hota hai aur villi se poshak khoon me absorb hote hain.', x: 284, y: 240, tx: 206, ty: 246 },
      { n: 8, name: 'Large intestine (बड़ी आंत)', desc: 'Bacha hua paani aur salt absorb karti hai. Bacha kachra (mal) yahin banta hai.', x: 36, y: 244, tx: 99, ty: 244 },
      { n: 9, name: 'Rectum & Anus (मलाशय, गुदा)', desc: 'Rectum mal ko jama karta hai aur anus se wo bahar nikal jaata hai (egestion).', x: 232, y: 288, tx: 176, ty: 280 }
    ],
    key: ['Khane ka raasta: Mouth → Oesophagus → Stomach → Small intestine → Large intestine → Rectum → Anus.', 'Pachan ke enzyme: Amylase (starch), Pepsin/Trypsin (protein), Lipase (fat).', 'Absorption zyadatar small intestine ki villi me hota hai (surface area bahut zyada).', 'Liver, gall bladder aur pancreas sahayak gland hain: khana inme se guzarta nahi, bas ras (juice) milte hain.']
  };
  LIB.digestive.seq = { name: 'Khane ka raasta', order: [1, 2, 4, 7, 8, 9] };

  /* ---------------------------------------------------------------- HUMAN EAR */
  LIB.ear = {
    title: 'Human Ear (मानव कान)', vb: [320, 280],
    svg: function () {
      var sp = '', i, a, r, x, y;
      for (i = 0; i <= 90; i++) { a = i * 0.14; r = 6 + i * 0.3; x = 252 + r * Math.cos(a + 3.4); y = 170 + r * Math.sin(a + 3.4); sp += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1); }
      function lab(x, t) { return '<text x="' + x + '" y="277" fill="#94a3b8" font-size="9.5" font-weight="700" letter-spacing="1" text-anchor="middle" font-family="Roboto,Arial,sans-serif" pointer-events="none">' + t + '</text>'; }
      return '<path d="M150 92 V262 M214 92 V262" stroke="#475569" stroke-width="1" stroke-dasharray="3 4"/>' + lab(80, 'BAHARI KAAN') + lab(182, 'MADHYA') + lab(268, 'AANTARIK KAAN') +
        '<rect x="152" y="98" width="62" height="76" rx="14" fill="rgba(148,163,184,.08)" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4 3"/>' +
        g(8, '<rect x="228" y="232" width="52" height="22" rx="10" fill="rgba(251,113,133,.18)" stroke="#fb7185" stroke-width="1.6" stroke-dasharray="3 3"/><path d="M188 172 Q194 214 232 240" fill="none" stroke="#34d399" stroke-width="8" stroke-linecap="round"/><path d="M188 172 Q194 214 232 240" fill="none" stroke="#a7f3d0" stroke-width="2" stroke-dasharray="2 6"/>') +
        g(1, '<path d="M88 74 C42 50 12 100 20 150 C26 198 66 216 90 192 L90 170 C64 170 52 150 54 126 C56 100 72 96 88 108 Z" fill="rgba(251,191,36,.35)" stroke="#fbbf24" stroke-width="3" stroke-linejoin="round"/><path d="M70 112 C54 124 58 150 78 160" fill="none" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round"/>') +
        g(2, '<rect x="88" y="128" width="62" height="24" fill="rgba(125,211,252,.2)" stroke="#7dd3fc" stroke-width="3"/>') +
        g(3, '<path d="M150 122 Q160 140 150 158" fill="none" stroke="#f472b6" stroke-width="6" stroke-linecap="round"/>') +
        g(4, '<path d="M154 142 L170 122" stroke="#e5e7eb" stroke-width="6" stroke-linecap="round"/><circle cx="172" cy="120" r="7" fill="#e5e7eb" stroke="#94a3b8" stroke-width="1.5"/><ellipse cx="190" cy="124" rx="10" ry="7" fill="#e5e7eb" stroke="#94a3b8" stroke-width="1.5"/><path d="M198 130 Q210 134 222 154 Q210 154 196 140 Z" fill="#e5e7eb" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/>') +
        g(5, '<ellipse cx="242" cy="72" rx="28" ry="13" fill="none" stroke="#a78bfa" stroke-width="5"/><ellipse cx="242" cy="72" rx="28" ry="13" transform="rotate(60 242 72)" fill="none" stroke="#c4b5fd" stroke-width="5"/><ellipse cx="242" cy="72" rx="28" ry="13" transform="rotate(120 242 72)" fill="none" stroke="#8b5cf6" stroke-width="5"/><path d="M244 84 L250 140" stroke="#a78bfa" stroke-width="9" stroke-linecap="round"/><ellipse cx="244" cy="106" rx="11" ry="9" fill="rgba(167,139,250,.5)" stroke="#a78bfa" stroke-width="2"/>') +
        g(6, '<path d="' + sp + '" fill="none" stroke="#fb923c" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="' + sp + '" fill="none" stroke="#fed7aa" stroke-width="1.6" stroke-linecap="round" stroke-dasharray="2 6"/>') +
        g(7, '<path d="M272 192 Q296 210 304 244" fill="none" stroke="#fde047" stroke-width="6" stroke-linecap="round"/><path d="M304 246 l-6 -10 m6 10 l7 -9" stroke="#a16207" stroke-width="2" fill="none"/>');
    },
    parts: [
      { n: 1, name: 'Pinna (कर्ण पल्लव)', desc: 'Kaan ka bahari, mudaa hua hissa. Awaaz ki tarange ikatthi karke kaan ki nali me bhejta hai.', x: 34, y: 40, tx: 40, ty: 100 },
      { n: 2, name: 'Ear canal (कर्ण नलिका)', desc: 'Pinna se eardrum tak ki nali. Awaaz iske andar se guzarti hai. Wax (kaan ka mail) dhool aur kitanu rokta hai.', x: 118, y: 84, tx: 118, ty: 128 },
      { n: 3, name: 'Eardrum / Tympanic membrane (कर्ण पटह)', desc: 'Patli jhilli jo awaaz ki tarango se kaanpne (vibrate) lagti hai. Bahari aur madhya kaan ke beech ki seema.', x: 124, y: 206, tx: 151, ty: 153 },
      { n: 4, name: 'Ossicles (कर्ण अस्थिकाएं)', desc: 'Teen chhoti haddiyan: Malleus, Incus, Stapes. Ye vibration ko kai guna badhakar (amplify) cochlea tak bhejti hain. Stapes sharir ki sabse chhoti haddi hai.', x: 178, y: 56, tx: 184, ty: 118 },
      { n: 5, name: 'Semicircular canals (अर्धवृत्ताकार नलिकाएं)', desc: 'Teen tirchhi nalikayen jo sharir ka santulan (balance) banaye rakhti hain. Sunne me inka kaam nahi.', x: 296, y: 34, tx: 268, ty: 62 },
      { n: 6, name: 'Cochlea (कर्णावर्त)', desc: 'Ghonghe jaisi, taral se bhari nali. Iske hair cells vibration ko electrical signal (nerve impulse) me badalte hain.', x: 298, y: 130, tx: 274, ty: 152 },
      { n: 7, name: 'Auditory nerve (श्रवण तंत्रिका)', desc: 'Cochlea ke signal ko dimag (brain) tak le jaati hai, jahan awaaz pehchani jaati hai.', x: 308, y: 188, tx: 293, ty: 212 },
      { n: 8, name: 'Eustachian tube (यूस्टेकियन नलिका)', desc: 'Madhya kaan ko gale se jodti hai. Eardrum ke dono taraf hawa ka dabaav barabar rakhti hai.', x: 146, y: 238, tx: 200, ty: 208 }
    ],
    key: ['Awaaz ka raasta: Pinna → Ear canal → Eardrum → Ossicles → Cochlea → Auditory nerve → Dimag.', 'Kaan ke 3 hisse: Bahari (outer), Madhya (middle), Aantarik (inner) kaan.', 'Inner kaan me cochlea sunne ke liye aur semicircular canals balance ke liye.', 'Teen ossicles ka kram: Malleus → Incus → Stapes (hathoda, nehai, rakaab).']
  };
  LIB.ear.seq = { name: 'Awaaz ka raasta', order: [1, 2, 3, 4, 6, 7] };

  /* ---------------------------------------------------------------- ATOM (BOHR) */
  LIB.atom = {
    title: 'Atom — Bohr Model (परमाणु)', vb: [320, 280],
    svg: function () {
      var cx = 160, cy = 140, el = '', k, i, a, px, py;
      function orbit(r, c) { return '<circle cx="160" cy="140" r="' + r + '" fill="none" stroke="' + c + '" stroke-width="2.4"/><circle cx="160" cy="140" r="' + r + '" fill="none" stroke="transparent" stroke-width="14"/>'; }
      [[38, 2, -60], [66, 8, 10], [98, 1, 60]].forEach(function (c) {
        for (i = 0; i < c[1]; i++) {
          a = (c[2] + i * 360 / c[1]) * Math.PI / 180; px = cx + c[0] * Math.cos(a); py = cy + c[0] * Math.sin(a);
          el += '<circle cx="' + px.toFixed(1) + '" cy="' + py.toFixed(1) + '" r="6" fill="#fde047" stroke="#a16207" stroke-width="1.4"/><text x="' + px.toFixed(1) + '" y="' + (py + 3.6).toFixed(1) + '" fill="#78350f" font-size="10" font-weight="800" text-anchor="middle" font-family="Roboto,Arial,sans-serif" pointer-events="none">−</text>';
        }
      });
      var pr = '', nt = '', pos = [[-11, -10], [8, -12], [-17, 6], [2, 2], [17, 5], [-6, 17], [11, 16]];
      pos.forEach(function (o, n) {
        var x = cx + o[0], y = cy + o[1];
        if (n % 2 === 0) pr += '<circle cx="' + x + '" cy="' + y + '" r="6.8" fill="#ef4444" stroke="#fecaca" stroke-width="1.4"/><text x="' + x + '" y="' + (y + 3.6) + '" fill="#fff" font-size="10" font-weight="800" text-anchor="middle" font-family="Roboto,Arial,sans-serif" pointer-events="none">+</text>';
        else nt += '<circle cx="' + x + '" cy="' + y + '" r="6.8" fill="#94a3b8" stroke="#e2e8f0" stroke-width="1.4"/>';
      });
      return g(7, orbit(98, '#f472b6')) + g(6, orbit(66, '#a78bfa')) + g(5, orbit(38, '#38bdf8')) +
        g(1, '<circle cx="160" cy="140" r="30" fill="rgba(248,113,113,.1)" stroke="#f87171" stroke-width="2" stroke-dasharray="3 3"/>') +
        g(3, nt) + g(2, pr) + g(4, el);
    },
    parts: [
      { n: 1, name: 'Nucleus (नाभिक)', desc: 'Atom ka chhota, bhaari, dhan-aaveshit (+) kendra. Isme proton aur neutron hote hain. Atom ka lagbhag poora dravyaman yahin hota hai.', x: 160, y: 16, tx: 160, ty: 112 },
      { n: 2, name: 'Proton (प्रोटॉन)', desc: 'Dhan (+1) aavesh wala kan. Protons ki sankhya = Atomic number (Z). Isi se tay hota hai ki ye kaun sa tatva hai.', x: 288, y: 30, tx: 150, ty: 131 },
      { n: 3, name: 'Neutron (न्यूट्रॉन)', desc: 'Aavesh-heen (neutral) kan, dravyaman lagbhag proton jitna. Mass number (A) = proton + neutron.', x: 160, y: 262, tx: 155, ty: 158 },
      { n: 4, name: 'Electron (इलेक्ट्रॉन)', desc: 'Rinn (−1) aavesh wala, bahut halka kan jo nabhik ke chaaron or shells me ghoomta hai. Neutral atom me electrons = protons.', x: 32, y: 40, tx: 96, ty: 129 },
      { n: 5, name: 'K shell, n = 1 (पहला कोश)', desc: 'Nabhik ke sabse paas ki kaksha. Adhiktam 2 electrons (2n² = 2).', x: 34, y: 212, tx: 122, ty: 140 },
      { n: 6, name: 'L shell, n = 2 (दूसरा कोश)', desc: 'Adhiktam 8 electrons (2n² = 8).', x: 34, y: 254, tx: 125, ty: 196 },
      { n: 7, name: 'M shell, n = 3 (तीसरा कोश)', desc: 'Adhiktam 18 electrons (2n² = 18). Sabse bahari shell ke electrons valency tay karte hain.', x: 296, y: 140, tx: 258, ty: 140 }
    ],
    key: ['Bohr model: electrons nishchit kakshaon (shells) me ghoomte hain: K, L, M, N… (n = 1, 2, 3…).', 'Shell me adhiktam electrons = 2n²  →  2, 8, 18, 32.', 'Atomic number Z = protons.  Mass number A = protons + neutrons.  Neutrons = A − Z.', 'Is chitra me udaharan Sodium (2, 8, 1) jaisa hai: bahari shell me 1 electron → valency 1.']
  };

  /* ---------------------------------------------------------------- ELECTRIC CIRCUIT */
  LIB.circuit = {
    title: 'Simple Electric Circuit (विद्युत परिपथ)', vb: [320, 272],
    svg: function () {
      function ln(d) { return '<path d="' + d + '" fill="none" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'; }
      function ar(x, y, a) { return '<polygon points="0,0 -10,-5.5 -10,5.5" transform="translate(' + x + ' ' + y + ') rotate(' + a + ')" fill="#38bdf8"/>'; }
      function txt(x, y, t, c, s) { return '<text x="' + x + '" y="' + y + '" fill="' + c + '" font-size="' + (s || 13) + '" font-weight="800" text-anchor="middle" font-family="Roboto,Arial,sans-serif" pointer-events="none">' + t + '</text>'; }
      return g(7, ln('M44 132 V56 H96') + ln('M124 56 H166') + ln('M206 56 H250 V120') + ln('M250 160 V224 H174') + ln('M126 224 H44 V146') + ln('M250 88 H288 V126') + ln('M288 154 V192 H250') + '<circle cx="250" cy="88" r="3.4" fill="#94a3b8"/><circle cx="250" cy="192" r="3.4" fill="#94a3b8"/>') +
        g(1, '<path d="M28 132 H60" stroke="#fbbf24" stroke-width="3.5" stroke-linecap="round"/><path d="M35 146 H53" stroke="#fb923c" stroke-width="7" stroke-linecap="round"/>' + txt(16, 136, '+', '#fbbf24', 14) + txt(16, 153, '−', '#fb923c', 16)) +
        g(2, '<circle cx="126" cy="224" r="4.5" fill="#fbbf24"/><circle cx="174" cy="224" r="4.5" fill="#fbbf24"/><path d="M126 224 H174" stroke="#fbbf24" stroke-width="5" stroke-linecap="round"/><path d="M150 224 V210" stroke="#fde68a" stroke-width="3" stroke-linecap="round"/><circle cx="150" cy="208" r="4" fill="#fde68a"/>') +
        g(5, '<circle cx="110" cy="56" r="14" fill="rgba(52,211,153,.22)" stroke="#34d399" stroke-width="2.5"/>' + txt(110, 61, 'A', '#a7f3d0', 15)) +
        g(4, '<rect x="166" y="48" width="40" height="16" rx="3" fill="rgba(251,146,60,.25)" stroke="#fb923c" stroke-width="2.5"/><path d="M174 56 l4 -5 l6 10 l6 -10 l6 10 l4 -5" fill="none" stroke="#fdba74" stroke-width="1.6"/>') +
        g(3, '<circle cx="250" cy="140" r="30" fill="rgba(253,224,71,.12)"/><circle cx="250" cy="140" r="20" fill="rgba(253,224,71,.35)" stroke="#fbbf24" stroke-width="3"/><path d="M236 126 L264 154 M264 126 L236 154" stroke="#fde047" stroke-width="2.5" stroke-linecap="round"/>') +
        g(6, '<circle cx="288" cy="140" r="14" fill="rgba(244,114,182,.22)" stroke="#f472b6" stroke-width="2.5"/>' + txt(288, 145, 'V', '#fbcfe8', 15)) +
        g(8, ar(72, 56, 0) + ar(250, 74, 90) + ar(214, 224, 180) + ar(44, 92, 270) + ar(44, 196, 270));
    },
    parts: [
      { n: 1, name: 'Cell / Battery (सेल)', desc: 'Energy ka source. Lambi patti (+) positive terminal aur chhoti moti patti (−) negative terminal hai. Ye charge ko chalane ke liye potential difference deta hai.', x: 90, y: 148, tx: 56, ty: 141 },
      { n: 2, name: 'Switch / Key (स्विच)', desc: 'Circuit ko chalu (closed) ya band (open) karta hai. Closed hone par hi current behta hai.', x: 150, y: 252, tx: 150, ty: 230 },
      { n: 3, name: 'Bulb / Lamp (बल्ब)', desc: 'Current ke kaaran filament garam hokar roshni deta hai. Ye circuit ka load hai. Chinh: ⊗', x: 204, y: 110, tx: 232, ty: 128 },
      { n: 4, name: 'Resistor (प्रतिरोधक)', desc: 'Current ke raste me rukawat (resistance) daalta hai. Ohm ka niyam: V = I × R. Unit: ohm (Ω).', x: 186, y: 20, tx: 186, ty: 46 },
      { n: 5, name: 'Ammeter (ऐमीटर)', desc: 'Current naapta hai (unit ampere). Hamesha SERIES me jodte hain. Iska resistance bahut kam hota hai.', x: 110, y: 20, tx: 110, ty: 40 },
      { n: 6, name: 'Voltmeter (वोल्टमीटर)', desc: 'Potential difference naapta hai (unit volt). Hamesha PARALLEL me (jis cheez ka V naapna ho uske dono sire par) jodte hain. Iska resistance bahut zyada hota hai.', x: 306, y: 98, tx: 296, ty: 130 },
      { n: 7, name: 'Connecting wires (तार)', desc: 'Dhatu ke taar (aksar copper) jinse current ek component se doosre tak jaata hai. Inka resistance lagbhag zero maana jaata hai.', x: 84, y: 190, tx: 80, ty: 222 },
      { n: 8, name: 'Direction of current (धारा की दिशा)', desc: 'Conventional current cell ke positive (+) terminal se bahar nikalkar negative (−) terminal ki or behti hai. Electrons ulti disha (− se +) me chalte hain.', x: 72, y: 20, tx: 72, ty: 48 }
    ],
    key: ['Ohm ka niyam: V = I R.   Power P = V I = I²R.', 'Ammeter series me, voltmeter parallel me.', 'Conventional current: + se −. Electron flow: − se +.', 'Switch open = circuit toota hua = current zero, bulb nahi jalta.']
  };
  LIB.circuit.seq = { name: 'Current ka raasta', order: [1, 8, 5, 4, 3, 2] };

  /* ---------- "raasta" (sequence) for older diagrams: Raasta button inhi par dikhta hai ---------- */
  LIB.heart.seq = { name: 'Khoon ka raasta', order: [1, 2, 3, 4, 6, 7, 8, 5] };
  LIB.eye.seq = { name: 'Light ka raasta', order: [1, 2, 4, 5, 7, 8, 9] };
  LIB.nephron.seq = { name: 'Urine banne ka raasta', order: [3, 2, 1, 5, 6, 7, 8] };
  LIB.neuron.seq = { name: 'Impulse ka raasta', order: [1, 2, 4, 5, 6, 7] };
  LIB.flower.seq = { name: 'Pollination ka raasta', order: [3, 4, 5, 6, 7] };
  LIB.engine.seq = { name: 'Power cycle', order: [2, 5, 1, 9, 3] };
  LIB.leaf.seq = { name: 'CO₂ ka raasta', order: [9, 4, 3] };
  LIB.lens.seq = { name: 'Kiran ka raasta', order: [5, 7, 2, 3, 6] };
  /* ---- Naye diagrams: prism, solar_system, water_cycle ---- */
  LIB.prism = {
    title: 'Dispersion of Light by Prism (प्रिज़्म से प्रकाश का वर्ण-विक्षेपण)', vb: [320, 240],
    svg: function () {
      var cols = ['#ef4444', '#fb923c', '#facc15', '#22c55e', '#3b82f6', '#6366f1', '#a855f7'], i, rays = '';
      for (i = 0; i < 7; i++) rays += '<line x1="184" y1="128" x2="300" y2="' + (158 + i * 8) + '" stroke="' + cols[i] + '" stroke-width="3" stroke-linecap="round"/>';
      return g(1, '<polygon points="150,60 95,170 205,170" fill="rgba(125,211,252,.18)" stroke="#7dd3fc" stroke-width="2.5" stroke-linejoin="round"/>') +
        g(2, '<line x1="20" y1="150" x2="118" y2="124" stroke="#f8fafc" stroke-width="3.5" stroke-linecap="round"/>') +
        g(3, '<line x1="118" y1="124" x2="184" y2="128" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round"/>') +
        g(4, rays) +
        g(5, '<rect x="298" y="138" width="6" height="84" rx="2" fill="#e2e8f0" fill-opacity=".85"/>') +
        g(6, '<line x1="184" y1="128" x2="300" y2="206" stroke="#a855f7" stroke-width="4.5" stroke-linecap="round"/>') +
        g(7, '<line x1="184" y1="128" x2="300" y2="158" stroke="#ef4444" stroke-width="4.5" stroke-linecap="round"/>');
    },
    parts: [
      { n: 1, name: 'Glass prism (काँच का प्रिज़्म)', desc: 'Teen-kone wala transparent glass ka tukda. Iske do refracting faces hote hain jinke beech ka kone ko angle of prism kehte hain.', x: 150, y: 208, tx: 150, ty: 172 },
      { n: 2, name: 'Incident ray — white light (आपतित किरण)', desc: 'Suraj ya bulb ki safed roshni jo prism ke pehle face par girti hai. Safed light asal me 7 rangon ka mixture hoti hai.', x: 50, y: 110, tx: 60, ty: 139 },
      { n: 3, name: 'Refracted ray inside prism (प्रिज़्म ke andar ki kiran)', desc: 'Hawa se glass me jaate hi kiran normal ki taraf mud jaati hai (refraction), kyunki glass optically denser hai.', x: 150, y: 96, tx: 150, ty: 126 },
      { n: 4, name: 'Dispersed rays (वर्ण-विक्षेपित किरणें)', desc: 'Doosre face se nikalte waqt alag-alag rang alag-alag angle par mudte hain, isliye safed light 7 rangon me bant jaati hai. Isse DISPERSION kehte hain.', x: 250, y: 112, tx: 250, ty: 158 },
      { n: 5, name: 'Screen / Spectrum (पर्दा / वर्णक्रम)', desc: 'Screen par rangon ki patti banti hai jise spectrum kehte hain. Kram upar se neeche: VIBGYOR ka ulta, yaani Red se Violet.', x: 300, y: 118, tx: 300, ty: 140 },
      { n: 6, name: 'Violet (बैंगनी) — sabse zyada mudta hai', desc: 'Violet ki wavelength sabse kam aur refractive index sabse zyada hota hai, isliye ye prism ke base ki taraf sabse zyada jhukta hai.', x: 270, y: 228, tx: 296, ty: 208 },
      { n: 7, name: 'Red (लाल) — sabse kam mudta hai', desc: 'Red ki wavelength sabse zyada aur refractive index sabse kam hota hai, isliye ye sabse kam jhukta hai. Glass me speed bhi sabse zyada.', x: 280, y: 132, tx: 296, ty: 157 }
    ],
    key: ['VIBGYOR: Violet, Indigo, Blue, Green, Yellow, Orange, Red.', 'Violet sabse zyada mudta hai, Red sabse kam.', 'Dispersion ka karan: alag rang ke liye glass ka refractive index alag hota hai.', 'Newton ne doosra ulta prism lagakar rangon ko wapas safed light bana diya tha.']
  };
  LIB.prism.seq = { name: 'Kiran ka raasta', order: [2, 3, 4, 5] };

  LIB.solar_system = {
    title: 'Solar System (सौर मंडल)', vb: [350, 220],
    svg: function () {
      var R = [56, 82, 110, 136, 178, 226, 264, 290], orb = '', i;
      for (i = 0; i < R.length; i++) orb += '<circle cx="36" cy="110" r="' + R[i] + '" fill="none" stroke="#94a3b8" stroke-opacity=".22" stroke-width="1" stroke-dasharray="3 4"/>';
      return '<g pointer-events="none">' + orb + '</g>' +
        g(1, '<circle cx="36" cy="110" r="42" fill="rgba(251,191,36,.16)"/><circle cx="36" cy="110" r="32" fill="#fbbf24" stroke="#f59e0b" stroke-width="2"/>') +
        g(2, '<circle cx="92" cy="110" r="5" fill="#94a3b8" stroke="#cbd5e1" stroke-width="1.5"/>') +
        g(3, '<circle cx="118" cy="110" r="8" fill="#fcd34d" stroke="#f59e0b" stroke-width="1.5"/>') +
        g(4, '<circle cx="146" cy="110" r="9" fill="#38bdf8" stroke="#0ea5e9" stroke-width="1.5"/><path d="M141 108 q3 -5 6 -1 q-1 5 -5 4 z M148 114 q3 -2 3 1 q-2 3 -3 -1 z" fill="#4ade80"/>') +
        g(5, '<circle cx="172" cy="110" r="6.5" fill="#f87171" stroke="#dc2626" stroke-width="1.5"/>') +
        g(6, '<circle cx="214" cy="110" r="19" fill="#fb923c" stroke="#ea580c" stroke-width="1.8"/><path d="M196 104 h36 M195 112 h38 M198 119 h32" stroke="#fed7aa" stroke-width="2" stroke-opacity=".65" fill="none"/>') +
        g(7, '<ellipse cx="262" cy="110" rx="25" ry="7" fill="none" stroke="#fde68a" stroke-width="3" transform="rotate(-18 262 110)"/><circle cx="262" cy="110" r="14" fill="#fde68a" stroke="#eab308" stroke-width="1.8"/>') +
        g(8, '<circle cx="306" cy="110" r="9" fill="#67e8f9" stroke="#06b6d4" stroke-width="1.6"/>') +
        g(9, '<circle cx="334" cy="110" r="8.5" fill="#6366f1" stroke="#4338ca" stroke-width="1.6"/>');
    },
    parts: [
      { n: 1, name: 'Sun (सूर्य)', desc: 'Hamare solar system ka taara. Hydrogen se helium banne (nuclear fusion) se energy aur roshni deta hai. Saare grah isi ke chakkar lagate hain.', x: 36, y: 40, tx: 36, ty: 78 },
      { n: 2, name: 'Mercury (बुध)', desc: 'Sabse chhota aur sooraj ke sabse paas ka grah. Sabse tez ghoomta hai: ek chakkar lagbhag 88 din me. Iska koi chaand nahi.', x: 92, y: 182, tx: 92, ty: 115 },
      { n: 3, name: 'Venus (शुक्र)', desc: 'Sabse garam grah (mote CO₂ ke badal se greenhouse effect). Ulti disha me ghoomta hai aur subah/shaam ka taara kehlata hai.', x: 118, y: 40, tx: 118, ty: 102 },
      { n: 4, name: 'Earth (पृथ्वी)', desc: 'Ek hi grah jahan jeevan hai. Paani, hawa aur sahi temperature. Ek chakkar 365¼ din me, ek chaand hai.', x: 146, y: 182, tx: 146, ty: 119 },
      { n: 5, name: 'Mars (मंगल)', desc: 'Laal grah (iron oxide ki wajah se). Do chhote chaand: Phobos aur Deimos. Sabse unchha pahaad Olympus Mons yahin hai.', x: 172, y: 40, tx: 172, ty: 104 },
      { n: 6, name: 'Jupiter (बृहस्पति)', desc: 'Sabse bada grah, saare grahon ke mile hue dravyaman se bhi zyada. Gas giant hai, Great Red Spot ek vishal toofan hai.', x: 214, y: 182, tx: 214, ty: 129 },
      { n: 7, name: 'Saturn (शनि)', desc: 'Apne khoobsurat ringon (barf aur patthar ke tukde) ke liye mashhoor. Gas giant hai; iski density paani se kam hai.', x: 262, y: 40, tx: 262, ty: 97 },
      { n: 8, name: 'Uranus (अरुण)', desc: 'Ice giant. Ye lagbhag "lete hue" (side par) ghoomta hai. Ek chakkar lagbhag 84 saal me.', x: 306, y: 182, tx: 306, ty: 119 },
      { n: 9, name: 'Neptune (वरुण)', desc: 'Sabse door ka grah, gehra neela ice giant. Sooraj ka ek chakkar lagbhag 165 saal me pura karta hai.', x: 330, y: 40, tx: 332, ty: 102 }
    ],
    key: ['Kram (sooraj se): Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune (8 grah).', 'Andar ke 4 grah rocky (terrestrial), baahar ke 4 gas / ice giants.', 'Mars aur Jupiter ke beech asteroid belt hai.', 'Pluto ab dwarf planet hai (2006 se).']
  };

  LIB.water_cycle = {
    title: 'Water Cycle (जल चक्र)', vb: [320, 240],
    svg: function () {
      var up = '', rain = '', i;
      for (i = 0; i < 3; i++) up += '<line x1="' + (150 + i * 20) + '" y1="184" x2="' + (150 + i * 20) + '" y2="122" stroke="#7dd3fc" stroke-width="2.6" stroke-dasharray="5 5" stroke-linecap="round"/><polygon points="' + (150 + i * 20) + ',112 ' + (144 + i * 20) + ',126 ' + (156 + i * 20) + ',126" fill="#7dd3fc"/>';
      for (i = 0; i < 4; i++) rain += '<line x1="' + (218 + i * 11) + '" y1="84" x2="' + (212 + i * 11) + '" y2="' + (140 + (i % 2) * 14) + '" stroke="#60a5fa" stroke-width="2.4" stroke-linecap="round"/>';
      return g(1, '<g stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"><line x1="36" y1="14" x2="36" y2="20"/><line x1="36" y1="60" x2="36" y2="66"/><line x1="10" y1="40" x2="16" y2="40"/><line x1="56" y1="40" x2="62" y2="40"/><line x1="18" y1="22" x2="22" y2="26"/><line x1="50" y1="54" x2="54" y2="58"/><line x1="18" y1="58" x2="22" y2="54"/><line x1="50" y1="26" x2="54" y2="22"/></g><circle cx="36" cy="40" r="15" fill="#fbbf24" stroke="#f59e0b" stroke-width="2"/>') +
        g(7, '<rect x="0" y="190" width="320" height="50" fill="rgba(14,165,233,.35)"/><path d="M0 192 q20 -8 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0" fill="none" stroke="#38bdf8" stroke-width="2.4"/>') +
        '<polygon points="8,190 66,104 124,190" fill="#65a30d" fill-opacity=".55" stroke="#84cc16" stroke-width="2.4" stroke-linejoin="round" pointer-events="none"/><polygon points="50,128 66,104 82,128 74,124 66,132 58,124" fill="#f1f5f9" pointer-events="none"/>' +
        g(2, up) +
        g(3, '<ellipse cx="196" cy="70" rx="16" ry="9" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="3 4"/><ellipse cx="178" cy="92" rx="14" ry="8" fill="none" stroke="#cbd5e1" stroke-width="2" stroke-dasharray="3 4"/>') +
        g(4, '<g fill="rgba(226,232,240,.92)" stroke="#94a3b8" stroke-width="2"><circle cx="218" cy="62" r="14"/><circle cx="238" cy="52" r="18"/><circle cx="260" cy="62" r="14"/><rect x="218" y="60" width="42" height="16" rx="8" stroke="none"/></g>') +
        g(5, rain) +
        g(6, '<path d="M82 130 L110 172" fill="none" stroke="#38bdf8" stroke-width="3.2" stroke-linecap="round" stroke-dasharray="6 5"/><polygon points="114,180 102,171 114,167" fill="#38bdf8" transform="rotate(-8 112 174)"/>');
    },
    parts: [
      { n: 1, name: 'Sun (सूर्य)', desc: 'Pure water cycle ka energy source. Surya ki garmi se samudra, nadi aur talab ka paani bhaap banta hai.', x: 82, y: 28, tx: 54, ty: 38 },
      { n: 2, name: 'Evaporation (वाष्पीकरण)', desc: 'Garmi se paani gas (water vapour) ban kar upar uthta hai. Paudhon se hone wali vaashpotsarjan (transpiration) bhi isme judti hai.', x: 200, y: 150, tx: 172, ty: 150 },
      { n: 3, name: 'Condensation (संघनन)', desc: 'Upar thandi hawa me water vapour thandi hokar chhoti-chhoti boondon me badal jaati hai, jo dhool ke kano par jam kar baadal banati hain.', x: 160, y: 62, tx: 190, ty: 70 },
      { n: 4, name: 'Cloud (बादल)', desc: 'Pani ki bahut saari chhoti boondon ya barf ke kano ka jhund. Boondein badi aur bhaari ho jaane par neeche girti hain.', x: 290, y: 24, tx: 266, ty: 46 },
      { n: 5, name: 'Precipitation (वर्षण)', desc: 'Baadal se paani ka neeche girna: baarish, ole, barf (snow) ya sleet ke roop me.', x: 288, y: 112, tx: 240, ty: 112 },
      { n: 6, name: 'Runoff (अपवाह)', desc: 'Baarish ka paani dhalaan se behta hua nadiyon me aur phir samudra me wapas pahunchta hai. Kuch paani zameen me ris kar bhoomigat jal (groundwater) bhi banata hai.', x: 134, y: 128, tx: 98, ty: 152 },
      { n: 7, name: 'Ocean / Sea (समुद्र)', desc: 'Dharti ka lagbhag 97% paani yahin hai. Water cycle ka sabse bada bhandar; evaporation yahin se sabse zyada hota hai.', x: 276, y: 216, tx: 276, ty: 197 }
    ],
    key: ['Chakra: Evaporation → Condensation → Precipitation → Runoff / Collection.', 'Energy ka source: Sun. Paani khatam nahi hota, sirf roop badalta hai.', 'Transpiration = paudhon ke patton se paani ka bhaap banna.', 'Dharti ka ~97% paani khara (samudra) hai.']
  };
  LIB.water_cycle.seq = { name: 'Paani ka safar', order: [2, 3, 4, 5, 6, 7] };


  function normDiag(d) {
    if (!d) return null;
    var id = String(d.id || '').toLowerCase().replace(/[^a-z_]+/g, '_');
    return LIB[id] ? { id: id, title: d.title ? String(d.title).slice(0, 60) : LIB[id].title, focus: parseInt((Array.isArray(d.focus) ? d.focus[0] : d.focus), 10) || 0, mode: d.mode === 'test' ? 'test' : '' } : null;
  }
  var KEYS = {
    animal_cell: /animal\s*cell|jantu\s*kosh|janthu|जंतु/i, plant_cell: /plant\s*cell|paudh\w*\s*kosh|पादप/i,
    neuron: /neuron|tantrika|nerve\s*cell|तंत्रिका/i, dna: /\bdna\b|double\s*helix|डीएनए/i, heart: /\bheart\b|hriday|हृदय|दिल/i,
    flower: /\bflower\b|\bphool\b|फूल|पुष्प/i, engine: /\bengine\b|ingine|इंजन/i, eye: /\b(human\s*)?eye\b|aankh|ankh|आंख|आँख|नेत्र/i,
    nephron: /nephron|नेफ्रॉन|kidney|gurda|गुर्दा|वृक्क/i, leaf: /\bleaf\b|stomata|\bstoma\b|patta|पत्ती/i, mitochondria: /mitochondri|माइटोकॉन्ड्रिया/i,
    lens: /convex\s*lens|ray\s*diagram|lens.{0,12}(ray|diagram)|उत्तल/i,
    lungs: /\blungs?\b|respiratory\s*system|breathing\s*system|phephd|fefd|फेफड़|श्वसन\s*तंत्र/i,
    digestive: /digestive|digestion\s*system|alimentary|pachan\s*tantra|पाचन/i,
    ear: /\bear\b|\bkaan\b|कान|कर्ण/i,
    atom: /\batom\b|\batomic\s*structure|bohr|paramanu|परमाणु/i,
    circuit: /circuit|\bckt\b|paripath|परिपथ/i,
    prism: /\bprism\b|dispersion\s*of\s*light|vibgyor|प्रिज़्म|प्रिज्म/i,
    solar_system: /solar\s*system|\bplanets?\b|surya\s*mandal|saur\s*mandal|सौर\s*मंडल|सौरमंडल/i,
    water_cycle: /water\s*cycle|hydrolog\w*\s*cycle|jal\s*chakra|जल\s*चक्र/i
  };
  // Ye phrases diagram nahi, normal sawal hote hain (search engine, heart attack...) -> AI ko jaane do
  var NOT_DIAG = /search\s*engine|engine\s*optimi[sz]|heart\s*(attack|rate|beat|disease|of\b)|circuit\s*breaker|learn\w*\s*(the\s*)?engine/i;
  var COMPARE = /\b(vs\.?|versus|difference|differences|antar|compare|comparison|tulna)\b|अंतर|तुलना/i;
  function match(q) {
    q = String(q || '');
    if (NOT_DIAG.test(q)) return null;
    var ids = Object.keys(KEYS), hits = [];
    ids.forEach(function (id) { var m = KEYS[id].exec(q); if (m) hits.push({ id: id, at: m.index }); });
    if (!hits.length) return null;
    hits.sort(function (a, b) { return a.at - b.at; });   // jo pehle likha ho wahi (mitochondria in animal cell -> mitochondria)
    if (hits.length > 1 && COMPARE.test(q)) return null;  // "plant vs animal cell" -> AI tulna samjhayega
    return hits[0].id;
  }
  function partShort(n) { return String(n).replace(/\s*\(.*\)$/, ''); }
  function shuf(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function bestKey(id) { return 'roitx_diag_best_' + id; }
  function getBest(id) { try { return parseInt(localStorage.getItem(bestKey(id)), 10) || 0; } catch (e) { return 0; } }
  function setBest(id, v) { try { if (v > getBest(id)) localStorage.setItem(bestKey(id), String(v)); } catch (e) {} }

  function buildDiag(d, root) {
    var h = H(); css();
    var lib = LIB[d.id], card = h.el('div', 'aw-card'); root.appendChild(card);
    var uid = 'u' + (++UID);
    card.tabIndex = 0;
    var W = lib.vb[0], Ht = lib.vb[1];
    var sel = 0, labels = true, full = false, vx = 0, vy = 0, vw = W, vh = Ht, tw = 0;
    var test = null, playT = null, playing = '', playTag = '', testDone = false, fullRound = true, timed = false, tmT = null, streak = 0, lives = 0;
    var weakKey = 'roitx_diag_weak_' + d.id;
    function getWeak() { try { return JSON.parse(localStorage.getItem(weakKey) || '{}') || {}; } catch (e) { return {}; } }
    function setWeak(n, ok) { try { var w = getWeak(); var c = (w[n] || 0) + (ok ? -1 : 2); if (c <= 0) delete w[n]; else w[n] = Math.min(c, 9); localStorage.setItem(weakKey, JSON.stringify(w)); } catch (e) {} }
    function weakList() { var w = getWeak(); return lib.parts.map(function (p) { return p.n; }).filter(function (n) { return w[n] > 0; }); }
    h.head(card, 'bio', d.title, lib.parts.length + ' parts');

    function marks(inline) {
      var m = '';
      lib.parts.forEach(function (p) { if (p.tx != null) m += '<line x1="' + p.x + '" y1="' + p.y + '" x2="' + p.tx + '" y2="' + p.ty + '" stroke="#e2e8f0" stroke-opacity=".7" stroke-width="1.2"/>'; });
      lib.parts.forEach(function (p) {
        m += '<g class="adm" data-n="' + p.n + '"><circle cx="' + p.x + '" cy="' + p.y + '" r="10.5"' + (inline ? ' fill="#0b1220" stroke="#22d3ee" stroke-width="1.6"' : '') + '/><text x="' + p.x + '" y="' + (inline ? p.y + 4 : p.y) + '"' + (inline ? ' fill="#fff" font-size="11" font-weight="700" text-anchor="middle" font-family="Roboto,Arial,sans-serif"' : '') + '>' + p.n + '</text></g>';
      });
      return m;
    }
    var defs = '<defs><radialGradient id="adbg" cx="50%" cy="45%" r="78%"><stop offset="0" stop-color="#1c2b4d"/><stop offset="1" stop-color="#0a101d"/></radialGradient></defs>';
    var inner = defs + '<rect width="' + W + '" height="' + Ht + '" fill="url(#adbg)"/>' + lib.svg();
    // ek page par kai diagram ho to gradient id takrate the -> har card ko apne id do
    inner = inner.replace(/\bid="(adbg|adg)"/g, 'id="$1' + uid + '"').replace(/url\(#(adbg|adg)\)/g, 'url(#$1' + uid + ')');
    var wrapEl = h.el('div', 'ad-wrap'); card.appendChild(wrapEl);
    wrapEl.innerHTML = '<svg class="ad-svg" viewBox="0 0 ' + W + ' ' + Ht + '" xmlns="http://www.w3.org/2000/svg">' + inner + '<g class="ad-marks">' + marks(false) + '</g></svg>';
    var svg = wrapEl.querySelector('svg');
    var zbadge = h.el('div', 'ad-zoomtag', ''); wrapEl.style.position = 'relative'; wrapEl.appendChild(zbadge);
    var leg = h.el('div', 'ad-leg'), info = h.el('div', 'ad-info');
    card.appendChild(leg); card.appendChild(info);
    function partOf(n) { return lib.parts.filter(function (p) { return p.n === n; })[0]; }
    function pt(p) { return { x: p.tx != null ? p.tx : p.x, y: p.ty != null ? p.ty : p.y }; }

    /* ---------- zoom / pan (viewBox) ---------- */
    function clampView() { vw = Math.min(W, Math.max(W / 6, vw)); vh = vw * Ht / W; vx = Math.max(0, Math.min(W - vw, vx)); vy = Math.max(0, Math.min(Ht - vh, vy)); }
    function applyView() {
      clampView(); svg.setAttribute('viewBox', vx.toFixed(2) + ' ' + vy.toFixed(2) + ' ' + vw.toFixed(2) + ' ' + vh.toFixed(2));
      var z = W / vw; svg.style.touchAction = z > 1.03 ? 'none' : 'pan-y';
      zbadge.textContent = z > 1.03 ? '×' + z.toFixed(1) : ''; zbadge.style.display = z > 1.03 ? '' : 'none';
    }
    function zoomLevel() { return W / vw; }
    function tweenTo(nx, ny, nw) {
      cancelAnimationFrame(tw);
      nw = Math.min(W, Math.max(W / 6, nw)); var nh = nw * Ht / W;
      nx = Math.max(0, Math.min(W - nw, nx)); ny = Math.max(0, Math.min(Ht - nh, ny));
      var sx = vx, sy = vy, sw = vw, t0 = performance.now();
      function f(t) {
        var k = Math.min(1, (t - t0) / 260); k = 1 - Math.pow(1 - k, 3);
        vw = sw + (nw - sw) * k; vh = vw * Ht / W; vx = sx + (nx - sx) * k; vy = sy + (ny - sy) * k; applyView();
        if (k < 1) tw = requestAnimationFrame(f);
      }
      tw = requestAnimationFrame(f);
    }
    function zoomBy(f) {
      var nw = Math.min(W, Math.max(W / 6, vw / f)), nh = nw * Ht / W, c;
      var p = sel ? partOf(sel) : null; c = p ? pt(p) : { x: vx + vw / 2, y: vy + vh / 2 };
      tweenTo(c.x - nw / 2, c.y - nh / 2, nw);
    }
    function resetView() { tweenTo(0, 0, W); }
    function panToSel() { var p = sel ? partOf(sel) : null; if (!p || zoomLevel() < 1.03) return; var c = pt(p); tweenTo(c.x - vw / 2, c.y - vh / 2, vw); }
    function toSvg(cx, cy) {
      var r = svg.getBoundingClientRect(), s = Math.min(r.width / vw, r.height / vh);
      return { x: vx + (cx - r.left - (r.width - vw * s) / 2) / s, y: vy + (cy - r.top - (r.height - vh * s) / 2) / s, s: s };
    }
    var ptrs = {}, startP = null, moved = false, pinch0 = 0;
    svg.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY }; startP = { x: e.clientX, y: e.clientY }; moved = false;
      var ids = Object.keys(ptrs); if (ids.length === 2) { pinch0 = Math.hypot(ptrs[ids[0]].x - ptrs[ids[1]].x, ptrs[ids[0]].y - ptrs[ids[1]].y); moved = true; }
    });
    svg.addEventListener('pointermove', function (e) {
      var prev = ptrs[e.pointerId]; if (!prev) return;
      if (startP && Math.hypot(e.clientX - startP.x, e.clientY - startP.y) > 6) moved = true;
      var ids = Object.keys(ptrs);
      if (ids.length >= 2) {
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var a = ptrs[ids[0]], b = ptrs[ids[1]], nd = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch0 > 0 && nd > 0) {
          var mid = toSvg((a.x + b.x) / 2, (a.y + b.y) / 2), f = nd / pinch0;
          var nw = Math.min(W, Math.max(W / 6, vw / f)); f = vw / nw;
          vx = mid.x - (mid.x - vx) / f; vy = mid.y - (mid.y - vy) / f; vw = nw; vh = nw * Ht / W; applyView(); pinch0 = nd;
        }
        return;
      }
      if (zoomLevel() > 1.03 && moved) {
        var s = toSvg(e.clientX, e.clientY).s; vx -= (e.clientX - prev.x) / s; vy -= (e.clientY - prev.y) / s; applyView();
      }
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    });
    function up(e) { delete ptrs[e.pointerId]; pinch0 = 0; if (!Object.keys(ptrs).length) setTimeout(function () { moved = false; }, 0); }
    svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up); svg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') up(e); });
    svg.addEventListener('wheel', function (e) {
      if (!(e.ctrlKey || e.metaKey || zoomLevel() > 1.03)) return;
      e.preventDefault(); var c = toSvg(e.clientX, e.clientY), f = e.deltaY < 0 ? 1.2 : 1 / 1.2;
      var nw = Math.min(W, Math.max(W / 6, vw / f)); f = vw / nw; vx = c.x - (c.x - vx) / f; vy = c.y - (c.y - vy) / f; vw = nw; vh = nw * Ht / W; applyView();
    }, { passive: false });
    svg.addEventListener('dblclick', function (e) {
      var c = toSvg(e.clientX, e.clientY);
      if (zoomLevel() > 1.5) resetView(); else { var nw = W / 2.4, nh = nw * Ht / W; tweenTo(c.x - nw / 2, c.y - nh / 2, nw); }
    });

    /* ---------- chips + info (learn mode) ---------- */
    function choose(n, user) { if (user) stopPlay(); if (testDone) exitTest(); sel = n; update(); panToSel(); }
    function stepSel(dir) {
      var ns = lib.parts.map(function (p) { return p.n; }), i = ns.indexOf(sel);
      choose(ns[(i < 0 ? (dir > 0 ? 0 : ns.length - 1) : (i + dir + ns.length) % ns.length)], true);
    }
    function update() {
      svg.classList.toggle('has-sel', !!sel);
      svg.querySelectorAll('[data-n]').forEach(function (e) { e.classList.toggle('sel', +e.getAttribute('data-n') === sel); });
      leg.innerHTML = '';
      var weakSet = {}; weakList().forEach(function (n) { weakSet[n] = 1; });
      lib.parts.forEach(function (p) {
        var hide = test && !testDone;
        var c = h.el('button', 'ad-chip' + (p.n === sel ? ' on' : '') + (!hide && weakSet[p.n] ? ' weak' : '')); c.type = 'button';
        if (!hide && weakSet[p.n]) c.title = 'Kamzor part — practice karo';
        c.appendChild(h.el('b', '', String(p.n))); c.appendChild(document.createTextNode(hide ? '?' : partShort(p.name)));
        if (!hide) c.onclick = function () { choose(p.n, true); };
        leg.appendChild(c);
      });
      if (test) return;
      info.className = 'ad-info'; info.innerHTML = '';
      var p = sel ? partOf(sel) : null;
      if (!p) { info.textContent = 'Kisi bhi number ya hisse par tap karo — naam aur kaam dikhega. Do ungliyon se zoom, double-tap se bhi zoom.'; return; }
      if (playing) info.appendChild(h.el('div', 'ad-tag', playTag + ' · ' + (lib.seq && playing === 'seq' ? (lib.seq.order.indexOf(sel) + 1) + '/' + lib.seq.order.length : (lib.parts.map(function (x) { return x.n; }).indexOf(sel) + 1) + '/' + lib.parts.length)));
      info.appendChild(h.el('b', '', p.n + '. ' + p.name)); info.appendChild(document.createTextNode(p.desc));
      var r = h.el('div', 'aw-row');
      r.appendChild(h.btn('aw-btn ghost sm', null, '‹ Pichla', function () { stepSel(-1); }));
      r.appendChild(h.btn('aw-btn ghost sm', null, 'Agla ›', function () { stepSel(1); }));
      r.appendChild(h.btn('aw-btn ghost sm', 'bulb', 'Aur batao', function () { h.ask('"' + partShort(lib.title) + '" me "' + partShort(p.name) + '" ka kaam detail me samjhao, board exam ke hisaab se.'); }));
      info.appendChild(r);
    }
    svg.addEventListener('click', function (e) {
      if (moved || (test && !testDone)) return;
      if (testDone) exitTest();
      var t = e.target.closest ? e.target.closest('[data-n]') : null; if (!t) return;
      var n = +t.getAttribute('data-n'); stopPlay(); sel = (sel === n) ? 0 : n; update(); panToSel();
    });

    /* ---------- tour / raasta (auto-play) ---------- */
    var bTour, bSeq = null;
    function setPlayBtns() { setLab(bTour, playing === 'tour' ? 'Roko' : 'Tour'); if (bSeq) setLab(bSeq, playing === 'seq' ? 'Roko' : lib.seq.name); }
    function stopPlay() { if (playT) { clearInterval(playT); playT = null; } playing = ''; setPlayBtns(); }
    function play(kind) {
      if (playing === kind) { stopPlay(); return; }
      stopPlay(); if (test) exitTest();
      var order = kind === 'seq' ? lib.seq.order : lib.parts.map(function (p) { return p.n; }), i = 0;
      playing = kind; playTag = kind === 'seq' ? lib.seq.name : 'Tour'; setPlayBtns();
      function step() {
        if (!document.body.contains(card)) { stopPlay(); return; }
        sel = order[i]; update(); panToSel(); i++;
        if (i >= order.length) { clearInterval(playT); playT = null; setTimeout(function () { if (!playT) { playing = ''; setPlayBtns(); } }, 2200); }
      }
      step(); if (order.length > 1) playT = setInterval(step, 2200);
    }

    /* ---------- test mode: MCQ ---------- */
    var order = [], ti = 0, score = 0, wrong = [], answered = false, bTest, bWeak;
    function clearTm() { if (tmT) { clearInterval(tmT); tmT = null; } }
    function startTest(only) {
      stopPlay(); resetView(); clearTm();
      test = true; testDone = false; fullRound = !(only && only.length);
      order = shuf((only && only.length ? only : lib.parts.map(function (p) { return p.n; }))).slice(0, 10); ti = 0; score = 0; wrong = []; answered = false; streak = 0; lives = 2;
      setLab(bTest, 'Test band'); renderTest();
    }
    function exitTest() { clearTm(); test = null; testDone = false; setLab(bTest, 'Test mode'); sel = 0; update(); refreshWeakBtn(); }
    function refreshWeakBtn() { if (!bWeak) return; var n = weakList().length; bWeak.lastChild.textContent = 'Kamzor' + (n ? ' (' + n + ')' : ''); bWeak.style.opacity = n ? '' : '.55'; }
    function renderTest() {
      clearTm(); info.innerHTML = ''; info.className = 'ad-info ad-test';
      if (ti >= order.length) {
        testDone = true; sel = 0; svg.classList.remove('has-sel'); svg.querySelectorAll('[data-n]').forEach(function (e) { e.classList.remove('sel'); });
        var tot = order.length;
        if (fullRound && tot >= Math.min(10, lib.parts.length) && score === tot) setBest(d.id, lib.parts.length);
        var pct = Math.round(score / tot * 100);
        info.appendChild(h.el('b', '', 'Score: ' + score + ' / ' + tot + '  (' + pct + '%)'));
        info.appendChild(document.createTextNode(pct === 100 ? 'Shabaash! Poora diagram yaad hai 🎉' : pct >= 70 ? 'Badhiya! Bas thoda aur revise karo.' : 'Koi baat nahi, parts ek baar phir dekho aur dobara try karo.'));
        if (wrong.length) { var wl = h.el('div', 'ad-wrong'); wl.textContent = 'Galat: ' + wrong.map(function (n) { return n + '. ' + partShort(partOf(n).name); }).join(', '); info.appendChild(wl); }
        var rr = h.el('div', 'aw-row');
        rr.appendChild(h.btn('aw-btn', 'refresh', 'Phir se', function () { startTest(); }));
        if (wrong.length) rr.appendChild(h.btn('aw-btn ghost', 'flip', 'Galat wale', function () { startTest(wrong.slice()); }));
        rr.appendChild(h.btn('aw-btn ghost', 'bulb', 'Samjhao', function () { h.ask('"' + partShort(lib.title) + '" me ye parts mujhe samajh nahi aaye, simple bhasha me samjhao: ' + (wrong.length ? wrong.map(function (n) { return partShort(partOf(n).name); }).join(', ') : 'sab parts') + '.'); }));
        info.appendChild(rr); update(); refreshWeakBtn(); return;
      }
      var p = partOf(order[ti]); sel = p.n; answered = false; update(); info.className = 'ad-info ad-test'; panToSel();
      var pr = h.el('div', 'ad-prog'), pi = h.el('i'); pi.style.width = Math.round(ti / order.length * 100) + '%'; pr.appendChild(pi);
      info.appendChild(h.el('div', 'ad-tag', 'Sawal ' + (ti + 1) + ' / ' + order.length + ' · Score ' + score + (streak >= 2 ? ' · 🔥 ' + streak : ''))); info.appendChild(pr);
      var tmEl = null, tmI = null;
      if (timed) { tmEl = h.el('div', 'ad-timer'); tmI = h.el('i'); tmEl.appendChild(tmI); info.appendChild(tmEl); }
      info.appendChild(h.el('b', '', 'Number ' + p.n + ' (highlight) kya hai?'));
      var others = shuf(lib.parts.filter(function (x) { return x.n !== p.n; })).slice(0, 3), opts = shuf([p].concat(others)), ob = h.el('div', 'ad-opts');
      function submit(o) {
        if (answered) return; answered = true; clearTm();
        var ok = !!o && o.n === p.n; if (ok) { score++; streak++; } else { wrong.push(p.n); streak = 0; }
        setWeak(p.n, ok);
        Array.prototype.forEach.call(ob.children, function (x, k) { x.disabled = true; x.classList.remove('gone'); if (opts[k].n === p.n) x.classList.add('ok'); else if (o && opts[k].n === o.n) x.classList.add('bad'); });
        if (lifeBox) lifeBox.remove();
        var ex = h.el('div', 'ad-exp', (ok ? '✅ Sahi! ' : (o ? '❌ ' : '⏰ Time khatam! ') + 'Sahi jawab: ' + partShort(p.name) + '. ') + p.desc); info.appendChild(ex);
        var nb = h.btn('aw-btn', 'next', ti + 1 >= order.length ? 'Result dekho' : 'Agla sawal', function () { ti++; renderTest(); });
        var nr = h.el('div', 'aw-row'); nr.appendChild(nb); info.appendChild(nr);
        h.react && h.react(ok ? 'thumbs' : 'nod', 1200);
      }
      opts.forEach(function (o) {
        var b = h.el('button', 'ad-opt', partShort(o.name)); b.type = 'button';
        b.onclick = function () { submit(o); };
        ob.appendChild(b);
      });
      info.appendChild(ob);
      /* lifeline: 50:50 (har test me 2 baar) */
      var lifeBox = h.el('div', 'ad-life'), b5 = h.el('button', '', '✂ 50:50 (' + lives + ')'); b5.type = 'button'; b5.disabled = lives <= 0;
      b5.onclick = function () {
        if (answered || lives <= 0) return; lives--;
        var wrongBtns = Array.prototype.filter.call(ob.children, function (x, k) { return opts[k].n !== p.n; });
        shuf(wrongBtns).slice(0, 2).forEach(function (x) { x.classList.add('gone'); x.disabled = true; });
        b5.disabled = true; b5.textContent = '✂ 50:50 (' + lives + ')';
      };
      lifeBox.appendChild(b5); info.appendChild(lifeBox);
      /* timed mode: 15 sec */
      if (timed) {
        var left = 15, t0 = Date.now();
        tmT = setInterval(function () {
          if (!document.body.contains(card)) { clearTm(); return; }
          left = 15 - (Date.now() - t0) / 1000; tmI.style.width = Math.max(0, left / 15 * 100) + '%'; tmEl.classList.toggle('low', left <= 5);
          if (left <= 0) submit(null);
        }, 250);
      }
    }

    if (d.focus && partOf(d.focus)) sel = d.focus;
    update(); applyView();
    var ul = h.el('ul', 'ad-key'); lib.key.forEach(function (k) { ul.appendChild(h.el('li', '', k)); }); card.appendChild(ul);

    /* ---------- fullscreen ---------- */
    var fsClose = h.el('button', 'ad-fsclose', '✕'); fsClose.type = 'button'; fsClose.setAttribute('aria-label', 'Fullscreen band karein'); fsClose.onclick = function () { setFull(false); }; card.appendChild(fsClose);
    function setFull(f) { full = !!f; h.fs(card, full); card.classList.toggle('aw-full', full); document.documentElement.style.overflow = full ? 'hidden' : ''; }

    /* ---------- buttons ---------- */
    // Sirf 3 zaroori button + "Aur" (baaki sab chhupe panel me) — screen bhari na lage
    function setLab(b, t) { b.lastChild.textContent = t; var n = String(t).replace(/[▾▴]/g, '').trim(); b.setAttribute('aria-label', n); b.title = n; }
    var row = h.el('div', 'aw-row ad-main');
    row.appendChild(h.btn('aw-btn', 'bulb', 'Samjhao', function () { h.ask('"' + partShort(lib.title) + '" ke saare parts aur unka kaam step by step samjhao, sirf text me.'); }));
    bTest = h.btn('aw-btn ghost', 'help', 'Test mode', function () { if (test) exitTest(); else startTest(); });
    row.appendChild(bTest);
    bTour = h.btn('aw-btn ghost', 'next', 'Tour', function () { play('tour'); }); row.appendChild(bTour);
    var panel = h.el('div', 'ad-panel'); panel.hidden = true;
    var bMore = h.btn('aw-btn ghost ad-morebtn', 'plus', 'Aur ▾', function () {
      var open = panel.hidden; panel.hidden = !open;
      bMore.setAttribute('aria-expanded', open ? 'true' : 'false');
      setLab(bMore, open ? 'Kam ▴' : 'Aur ▾');
    });
    bMore.setAttribute('aria-expanded', 'false'); setLab(bMore, 'Aur ▾'); bMore.setAttribute('aria-label', 'Aur options'); bMore.title = 'Aur options';
    setLab(row.children[0], 'Samjhao'); setLab(bTest, 'Test mode'); setLab(bTour, 'Tour');
    row.appendChild(bMore); card.appendChild(row); card.appendChild(panel);
    function grp(title) { var g = h.el('div', 'ad-grp'); g.appendChild(h.el('div', 'ad-glabel', title)); var r = h.el('div', 'aw-row'); g.appendChild(r); panel.appendChild(g); return r; }
    var gP = grp('Practice'), gD = grp('Dekho'), gS = grp('Save');
    bWeak = h.btn('aw-btn ghost sm', 'flip', 'Kamzor', function () { var w = weakList(); if (!w.length) { toast('Abhi koi kamzor part nahi — pehle Test mode do'); return; } startTest(w); });
    gP.appendChild(bWeak); refreshWeakBtn();
    gP.appendChild(h.btn('aw-btn ghost sm', 'quiz', 'AI Quiz', function () { h.ask('"' + partShort(lib.title) + '" ke parts par 5 sawal ka quiz banao'); }));
    if (lib.seq) { bSeq = h.btn('aw-btn ghost sm', 'zap', lib.seq.name, function () { play('seq'); }); gD.appendChild(bSeq); }
    var bTim = h.btn('aw-btn ghost sm', 'zap', 'Timed', function () { timed = !timed; bTim.style.opacity = timed ? '' : '.55'; bTim.lastChild.textContent = timed ? 'Timed ON' : 'Timed'; toast(timed ? 'Test me har sawal ke 15 second' : 'Timer band'); });
    bTim.style.opacity = '.55'; gP.appendChild(bTim);
    var bLab = h.btn('aw-btn ghost sm', 'half', 'Labels', function () { labels = !labels; svg.classList.toggle('ad-nolab', !labels); bLab.style.opacity = labels ? '' : '.55'; });
    gD.appendChild(bLab);

    var row2 = gD;
    row2.appendChild(h.btn('aw-btn ghost sm', 'plus', 'Zoom', function () { zoomBy(1.6); }));
    row2.appendChild(h.btn('aw-btn ghost sm', null, 'Zoom −', function () { zoomBy(1 / 1.6); }));
    row2.appendChild(h.btn('aw-btn ghost sm', 'refresh', 'Reset', function () { resetView(); }));
    row2.appendChild(h.btn('aw-btn ghost sm', 'full', 'Fullscreen', function () { setFull(!full); }));
    gS.appendChild(h.btn('aw-btn ghost sm', 'down', 'Image', function () {
      var rows = lib.parts.length, LH = 17, top = 30, H2 = top + Ht + 12 + rows * LH + 12;
      var legend = lib.parts.map(function (p, i) { return '<text x="14" y="' + (top + Ht + 22 + i * LH) + '" fill="#e6eef6" font-size="12" font-family="Roboto,Arial,sans-serif"><tspan fill="#22d3ee" font-weight="700">' + p.n + '.</tspan> ' + esc(partShort(p.name)) + '</text>'; }).join('');
      var str = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H2 + '" viewBox="0 0 ' + W + ' ' + H2 + '"><rect width="100%" height="100%" fill="#0b1220"/>' +
        '<text x="14" y="21" fill="#fff" font-size="14" font-weight="700" font-family="Roboto,Arial,sans-serif">' + esc(partShort(d.title)) + '</text><g transform="translate(0 ' + top + ')">' + inner + marks(true) + '</g>' + legend + '</svg>';
      savePng(str, W, H2, partShort(d.title));
    }));
    var bN = h.btn('aw-btn ghost sm', 'copy', 'Notes', function () {
      h.copyText(d.title + '\n\n' + lib.parts.map(function (p) { return p.n + '. ' + p.name + ' — ' + p.desc; }).join('\n') + '\n\nYaad rakho:\n' + lib.key.map(function (k) { return '• ' + k; }).join('\n'), bN);
    });
    gS.appendChild(bN);

    /* ---------- aur diagrams ---------- */
    var more = Object.keys(LIB).filter(function (k) { return k !== d.id; });
    var mwG = h.el('div', 'ad-grp'); mwG.appendChild(h.el('div', 'ad-glabel', 'Aur diagrams  ·  ⭐ = test me 100%'));
    var mw = h.el('div', 'ad-more'); mwG.appendChild(mw); panel.appendChild(mwG);
    more.forEach(function (k) {
      var star = getBest(k) >= LIB[k].parts.length ? ' ⭐' : '';
      var c = h.el('button', 'ad-chip', partShort(LIB[k].title) + star); c.type = 'button';
      c.onclick = function () { stopPlay(); h.mount({ kind: 'diag', data: { id: k, title: LIB[k].title, focus: 0 }, title: LIB[k].title }); };
      mw.appendChild(c);
    });

    /* ---------- keyboard ---------- */
    card.addEventListener('keydown', function (e) {
      if (e.target && e.target.tagName === 'INPUT') return;
      if (test && !testDone) {
        var ob2 = info.querySelectorAll('.ad-opt:not(:disabled)');
        if (/^[1-4]$/.test(e.key) && ob2[+e.key - 1]) { e.preventDefault(); ob2[+e.key - 1].click(); return; }
        if (e.key === 'Enter') { var nx = info.querySelector('.aw-row .aw-btn'); if (nx && info.querySelector('.ad-exp')) { e.preventDefault(); nx.click(); return; } }
      }
      if (e.key === 'ArrowRight' && !test) { e.preventDefault(); stepSel(1); }
      else if (e.key === 'ArrowLeft' && !test) { e.preventDefault(); stepSel(-1); }
      else if (e.key === '+' || e.key === '=') zoomBy(1.4);
      else if (e.key === '-') zoomBy(1 / 1.4);
      else if (e.key === '0') resetView();
      else if (e.key === 'Escape' && full) setFull(false);
    });
    document.addEventListener('keydown', function esc2(e) {
      if (!document.body.contains(card)) return document.removeEventListener('keydown', esc2);
      if (e.key === 'Escape' && full) setFull(false);
    });
    if (d.mode === 'test') startTest();
  }

  window.AskDiagrams = {
    ids: Object.keys(LIB),
    match: match,
    norm: { MAP: normMap, FLOW: normFlow, DIAG: normDiag },
    build: function (kind, data, root) {
      if (kind === 'map') buildMap(data, root); else if (kind === 'flow') buildFlow(data, root); else if (kind === 'diag') buildDiag(data, root);
    },
    _lib: LIB
  };
})();
