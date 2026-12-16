// "Plans live hai ya nahi" ka switch Supabase ki app_flags table (key: plans_live) se padhta hai.
// Isse Pro ke sujhav tab hi dikhte hain jab aap switch on karo, site dobara upload karne ki zarurat nahi.
// 5 minute yaad rakhta hai; kuch gadbad ho to false maanta hai (yaani sujhav nahi dikhata).
(function (root) {
  var KEY = 'roitx_plans_live';
  var TTL = 5 * 60 * 1000;

  function fromCache() {
    try {
      var c = JSON.parse(sessionStorage.getItem(KEY) || 'null');
      if (c && Date.now() - c.t < TTL) return c.v;
    } catch (e) { /* storage band ho to seedha fetch */ }
    return null;
  }

  function live() {
    var cached = fromCache();
    if (cached !== null) return Promise.resolve(cached);
    var db = root.supabaseClient;
    if (!db) return Promise.resolve(false);
    return db.from('app_flags').select('bool_value').eq('key', 'plans_live').maybeSingle()
      .then(function (r) {
        var v = !!(r && r.data && r.data.bool_value);
        try { sessionStorage.setItem(KEY, JSON.stringify({ v: v, t: Date.now() })); } catch (e) { /* ignore */ }
        return v;
      })
      .catch(function () { return false; });
  }

  root.RoitxPlans = { live: live };
})(window);
