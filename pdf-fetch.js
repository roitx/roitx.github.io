/* =====================================================
   PDF FETCH ENGINE  (student ke phone par chalta hai)
   getPdfBlob(url, onProgress) -> Blob
     1. Phone me pehle se saved ho to wahi se (offline bhi chalega)
     2. Seedha source se download try karta hai
     3. CORS block ho to Supabase 'pdf-proxy' function se
     4. Download hone ke baad phone ke Cache me save ho jata hai
   savePdf(url, name, onProgress) -> file ko phone me save karta hai
   ===================================================== */
(function () {
  const CACHE = "roitx-pyq-pdf-v1";
  const SB_URL = typeof SUPABASE_URL !== "undefined" ? SUPABASE_URL : "https://ktastwehnnqicriknewr.supabase.co";
  const SB_KEY = typeof SUPABASE_ANON_KEY !== "undefined" ? SUPABASE_ANON_KEY : "";
  const PROXY = SB_URL + "/functions/v1/pdf-proxy";

  async function readWithProgress(res, onProgress) {
    const total = Number(res.headers.get("content-length")) || 0;
    if (!res.body || !res.body.getReader) {
      const b = await res.blob(); if (onProgress) onProgress(100); return b;
    }
    const reader = res.body.getReader(), chunks = [];
    let got = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      if (onProgress) onProgress(total ? Math.min(99, Math.round(got / total * 100)) : -1, got);
    }
    if (onProgress) onProgress(100, got);
    return new Blob(chunks, { type: "application/pdf" });
  }

  async function isPdf(blob) {
    const head = new Uint8Array(await blob.slice(0, 5).arrayBuffer());
    return String.fromCharCode(...head).startsWith("%PDF");
  }

  async function download(url, onProgress) {
    // 1) seedha source se
    try {
      const r = await fetch(url, { mode: "cors" });
      if (r.ok) {
        const b = await readWithProgress(r, onProgress);
        if (await isPdf(b)) return b;
      }
    } catch (e) { /* CORS ya network — proxy try karenge */ }
    // 2) proxy se
    const r = await fetch(PROXY + "?url=" + encodeURIComponent(url), {
      headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY }
    });
    if (!r.ok) throw new Error("Download failed (" + r.status + ")");
    const b = await readWithProgress(r, onProgress);
    if (!(await isPdf(b))) throw new Error("Ye valid PDF nahi hai");
    return b;
  }

  window.getPdfBlob = async function (url, onProgress) {
    let cache = null;
    try { cache = await caches.open(CACHE); } catch (e) {}
    if (cache) {
      const hit = await cache.match(url);
      if (hit) { const b = await hit.blob(); if (onProgress) onProgress(100); return b; }
    }
    const blob = await download(url, onProgress);
    if (cache) {
      try { await cache.put(url, new Response(blob, { headers: { "Content-Type": "application/pdf" } })); } catch (e) {}
    }
    return blob;
  };

  window.isPdfSaved = async function (url) {
    try { return !!(await (await caches.open(CACHE)).match(url)); } catch (e) { return false; }
  };

  window.savePdf = async function (url, name, onProgress) {
    const blob = await window.getPdfBlob(url, onProgress);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = (name || "paper").replace(/[\\/:*?"<>|]+/g, "-") + ".pdf";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
})();
