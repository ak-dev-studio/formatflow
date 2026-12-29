/* The same sounds as the Windows app, made the same way in code (no sound files). */
(function () {
  const R = 22050, AC = window.AudioContext || window.webkitAudioContext; let ctx; const cache = {};
  const tone = (f, s, v) => { const n = Math.floor(R * s), a = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / R, env = Math.min(1, t / .004) * Math.exp(-t * (5 / s)); a[i] = (Math.sin(2 * Math.PI * f * t) + .25 * Math.sin(4 * Math.PI * f * t)) * env * v * .8; } return a; };
  const sweep = (f0, f1, s, v) => { const n = Math.floor(R * s), a = new Float32Array(n); let ph = 0; for (let i = 0; i < n; i++) { const t = i / n; ph += 2 * Math.PI * (f0 + (f1 - f0) * t) / R; a[i] = Math.sin(ph) * Math.sin(Math.PI * t) * v; } return a; };
  const cat = (...p) => { const o = new Float32Array(p.reduce((n, x) => n + x.length, 0)); let k = 0; for (const x of p) { o.set(x, k); k += x.length; } return o; };
  const SC = [523.25, 587.33, 659.25, 783.99, 880.00, 1046.50, 1174.66, 1318.51];
  const defs = {
    whoosh: () => sweep(180, 820, .95, .14),
    done: () => cat(tone(783.99, .09, .30), tone(987.77, .09, .30), tone(1318.51, .28, .32)),
    fail: () => cat(tone(392.00, .12, .30), tone(293.66, .26, .30)),
    select: () => cat(tone(783.99, .07, .32), tone(1174.66, .12, .32)),
    open: () => sweep(300, 640, .14, .16),
    cancel: () => sweep(520, 280, .12, .14)
  };
  const enabled = () => { try { return localStorage.getItem("ff-sound") !== "0"; } catch (e) { return true; } };
  function play(key, make) {
    if (!enabled() || !AC) return;
    try {
      ctx = ctx || new AC(); if (ctx.state === "suspended") ctx.resume();
      const d = cache[key] || (cache[key] = make()), b = ctx.createBuffer(1, d.length, R); b.copyToChannel(d, 0);
      const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start();
    } catch (e) {}
  }
  const api = { tick: i => play("t" + (Math.abs(i) % 8), () => tone(SC[Math.abs(i) % 8], .075, .30)) };
  for (const k in defs) api[k] = () => play(k, defs[k]);
  api.on = enabled; api.set = v => { try { localStorage.setItem("ff-sound", v ? "1" : "0"); } catch (e) {} };
  window.ffSound = api;
  addEventListener("pointerdown", () => { if (ctx && ctx.state === "suspended") ctx.resume(); }, true);
})();
