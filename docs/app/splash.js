/* Start-up animation: the same as the Windows app (dial of file types locks in, name springs in letter by letter). */
function buildSplash(root) {
  const E = "cubic-bezier(.34,1.56,.64,1)", O = "cubic-bezier(.22,.61,.36,1)";
  const P = (r, d) => { const a = d * Math.PI / 180; return [100 + r * Math.sin(a), 100 - r * Math.cos(a)]; };
  const sector = (a0, a1) => { const [x1, y1] = P(92, a0), [x2, y2] = P(92, a1), [x3, y3] = P(44, a1), [x4, y4] = P(44, a0); return `M${x1},${y1}A92,92 0 0 1 ${x2},${y2}L${x3},${y3}A44,44 0 0 0 ${x4},${y4}Z`; };
  const labels = ["PDF", "DOCX", "PNG", "XLSX", "JPG", "MP3", "TXT", "XML"];
  let segs = "", labs = "";
  for (let i = 0; i < 8; i++) {
    const [lx, ly] = P(68, i * 45 + 22.5);
    segs += `<path class="sg" d="${sector(i * 45 + 2.5, i * 45 + 42.5)}" fill="rgb(${76 + Math.round(90 * i / 7)},${141 - Math.round(34 * i / 7)},255)"/>`;
    labs += `<text class="lb" x="${lx}" y="${ly}" text-anchor="middle" dominant-baseline="central" font-size="10" font-weight="600" fill="#fff">${labels[i]}</text>`;
  }
  let dust = ""; for (let i = 0; i < 22; i++) { const s = 1.5 + Math.random() * 2; dust += `<i class="du" style="width:${s}px;height:${s}px;left:${Math.random() * 600}px;top:${150 + Math.random() * 230}px;background:${i % 3 ? "#7C97FF" : "#A66BFF"}"></i>`; }
  const name = [..."FormatFlow"].map(c => `<span class="nm">${c}</span>`).join("");
  const tag = ["Import.", "Convert.", "Merge.", "Scan.", "Done."].map((w, i) => `<span class="tg${i === 4 ? " last" : ""}">${w}</span>`).join("");
  root.innerHTML = `<div class="sp" id="spbox">
    <div class="glow" id="spglow"></div>${dust}
    <svg id="spdial" viewBox="0 0 200 200" width="200" height="200"><defs><radialGradient id="spc"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#4C8DFF"/></radialGradient><linearGradient id="sph" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4C8DFF"/><stop offset="1" stop-color="#A66BFF"/></linearGradient><filter id="spf" x="-100%" y="-100%" width="300%" height="300%"><feDropShadow dx="0" dy="0" stdDeviation="7" flood-color="#4C8DFF" flood-opacity=".95"/></filter></defs>
      <g id="spg">${segs}${labs}<circle id="sphub" cx="100" cy="100" r="33" fill="#0C0E14" stroke="url(#sph)" stroke-width="3.5"/><circle id="spcore" cx="100" cy="100" r="10" fill="url(#spc)" filter="url(#spf)"/></g></svg>
    <div class="wave" id="spwave"></div>
    <div class="ttl">${name}</div><div class="tgl">${tag}</div>
    <div class="ln" id="spln"></div><div class="cr" id="spcr">Developed and designed by</div><div class="cn" id="spcn">Aryan Kumar</div>
    <div class="pb" id="sppb"></div></div>`;
  const k = Math.min(1.3, innerWidth / 440), box = root.querySelector("#spbox"); box.style.transform = `translate(-50%,-50%) scale(${k})`;
  const A = (el, kf, o) => el && el.animate(kf, Object.assign({ fill: "both", easing: "linear" }, o));
  const track = (el, pts) => { const T = pts[pts.length - 1][0]; return A(el, pts.map(([t, v]) => ({ opacity: v, offset: t / T })), { duration: T * 1000 }); };
  root.querySelectorAll(".sg").forEach((el, i) => {
    const s = .15 + i * .07, land = s + .4, lit = 1 + i * .09;
    A(el, [{ transform: "scale(.35)" }, { transform: "scale(1)" }], { delay: s * 1000, duration: 500, easing: E });
    track(el, [[0, 0], [s, 0], [land, .5], [lit, .5], [lit + .1, 1], [lit + .38, .55], [2.05, .55], [2.45, .28]]);
  });
  root.querySelectorAll(".lb").forEach((el, i) => { const land = .15 + i * .07 + .4; track(el, [[0, 0], [land - .1, 0], [land + .25, .95], [2.0, .95], [2.3, 0]]); });
  A(root.querySelector("#spg"), [{ transform: "rotate(-70deg)" }, { transform: "rotate(0deg)" }], { duration: 1300, easing: O });
  A(root.querySelector("#spdial"), [{ transform: "scale(1)" }, { transform: "scale(.55)" }], { delay: 1900, duration: 500, easing: "ease-in-out" });
  A(root.querySelector("#sphub"), [{ opacity: 0 }, { opacity: 1 }], { delay: 550, duration: 400, easing: O });
  A(root.querySelector("#spcore"), [{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "scale(1)" }], { delay: 800, duration: 600, easing: E });
  A(root.querySelector("#spglow"), [{ opacity: 0, transform: "scale(.7)" }, { opacity: 1, transform: "scale(1.05)" }], { delay: 100, duration: 1400, easing: O });
  A(root.querySelector("#spwave"), [{ opacity: .7, transform: "scale(.3)" }, { opacity: 0, transform: "scale(2.2)" }], { delay: 1350, duration: 800, easing: O });
  root.querySelectorAll(".du").forEach(el => { const b = 200 + Math.random() * 2000, h = 80 + Math.random() * 70; A(el, [{ opacity: 0, transform: "translateY(0)" }, { opacity: .7 }, { opacity: 0, transform: `translateY(-${h}px)` }], { delay: b, duration: 3500 + Math.random() * 1500 }); });
  root.querySelectorAll(".nm").forEach((el, i) => { const b = (2.15 + i * .055) * 1000; A(el, [{ opacity: 0, transform: "translateY(22px)", color: "#7C97FF" }, { opacity: 1, transform: "none", color: "#fff" }], { delay: b, duration: 700, easing: E }); });
  root.querySelectorAll(".tg").forEach((el, i) => A(el, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], { delay: (2.95 + i * .17) * 1000, duration: 450, easing: O }));
  [["#spln", 3.7], ["#spcr", 3.9], ["#spcn", 4.0]].forEach(([q, d]) => A(root.querySelector(q), [{ opacity: 0 }, { opacity: 1 }], { delay: d * 1000, duration: 500 }));
  A(root.querySelector("#sppb"), [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 4300 });
}
