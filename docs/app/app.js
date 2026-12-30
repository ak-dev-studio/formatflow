"use strict";
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const sz = n => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(2) + " MB";
const app = $("#app");
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";
const { PDFDocument } = PDFLib;

/* ---------- account (one sign-in for the whole app; Drop reads it from here) ---------- */
window.ffSB = supabase.createClient(DROP_CFG.url, DROP_CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
let shareActive = false;
const SHARED = [];
const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
let gmode = "in";
function gset(m) { gmode = m; $("#gin").classList.toggle("on", m === "in"); $("#gup").classList.toggle("on", m === "up"); $("#gsub").textContent = m === "in" ? "Sign in" : "Create account"; $("#gerr").textContent = ""; }
$("#gin").onclick = () => gset("in"); $("#gup").onclick = () => gset("up");
$("#gsub").onclick = async () => {
  const email = $("#gem").value.trim(), password = $("#gpw").value, er = $("#gerr"); er.style.color = ""; er.textContent = "";
  if (!/^\S+@\S+\.\S+$/.test(email)) { er.textContent = "Enter a valid email address."; return; }
  if (password.length < 6) { er.textContent = "Password must be at least 6 characters."; return; }
  $("#gsub").disabled = true;
  try {
    if (gmode === "in") { const { error } = await ffSB.auth.signInWithPassword({ email, password }); if (error) throw error; }
    else {
      const { data, error } = await ffSB.auth.signUp({ email, password }); if (error) throw error;
      if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error("You already have an account. Please sign in.");
      if (!data.session) { er.style.color = "var(--ok)"; er.textContent = "Check your email to confirm, then sign in."; }
    }
  } catch (e) { er.textContent = /Invalid login/i.test(e.message) ? "That email or password is not right." : (e.message || "Could not sign in."); }
  $("#gsub").disabled = false;
};
$("#gfor").onclick = async e => {
  e.preventDefault(); const email = $("#gem").value.trim(), er = $("#gerr");
  if (!/^\S+@\S+\.\S+$/.test(email)) { er.textContent = "Type your email above first."; return; }
  const { error } = await ffSB.auth.resetPasswordForEmail(email); er.style.color = error ? "" : "var(--ok)";
  er.textContent = error ? error.message : "If that email has an account, a reset link is on its way.";
};
$("#ggo").onclick = async () => {
  const er = $("#gerr"); er.textContent = ""; er.style.color = "";
  const { data, error } = await ffSB.auth.signInWithOAuth({ provider: "google", options: { redirectTo: NATIVE ? "com.akdev.formatflow://auth" : location.origin + location.pathname, skipBrowserRedirect: NATIVE } });
  if (error) { er.textContent = error.message; return; }
  if (NATIVE) { try { await Capacitor.Plugins.Browser.open({ url: data.url }); } catch (e) { er.textContent = "Could not open the browser."; } }
};
async function takeAuthUrl(u) {
  const q = new URLSearchParams(u.split(/[?#]/).slice(1).join("&")), er = $("#gerr");
  try {
    if (q.get("access_token") && q.get("refresh_token")) { const { error } = await ffSB.auth.setSession({ access_token: q.get("access_token"), refresh_token: q.get("refresh_token") }); if (error) throw error; }
    else if (q.get("code")) { const { error } = await ffSB.auth.exchangeCodeForSession(q.get("code")); if (error) throw error; }
    else throw new Error(q.get("error_description") || "Google sign-in was cancelled.");
  } catch (e) { er.style.color = ""; er.textContent = e.message || "Google sign-in failed."; }
}
let signedIn = null;
ffSB.auth.onAuthStateChange((ev, s) => {
  const on = !!(s && s.user); $("#gate").hidden = on; if (on) ensureFrame("drop");
  if (on && signedIn !== true && !shareActive && showApp.cur === null && !(history.state && history.state.t)) home();
  signedIn = on;
});
ffSB.auth.getSession().then(({ data }) => { $("#gate").hidden = !!data.session; if (data.session) ensureFrame("drop"); });

/* ---------- shell ---------- */
const I = {
  img:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>',
  merge:'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="10" height="13" rx="2"/><rect x="10" y="8" width="10" height="13" rx="2"/></svg>',
  pages:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/></svg>',
  comp:'<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  drop:'<svg viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
  tax:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2"/></svg>',
  type:'<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h0M10 10h0M14 10h0M18 10h0M7 14h10"/></svg>'
};
const CH = '<svg class="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
const TABS = { drop: ["FormatFlow Drop", "drop/index.html"], tax: ["Advance tax", "tools/advtax.html"] };
const APP_VERSION = "2.0";
const frames = {};
const TITLES = { img: "Images to PDF", merge: "Merge PDFs", comp: "Compress PDF", pages: "Pages", photo: "Photo & signature", profile: "Profile" };
function chrome(title, back) {
  $("#ttl").innerHTML = title || "Format<span>Flow</span>";
  $("#bk").hidden = !back; $("#lg").hidden = !!back; $("#pf").hidden = !!back;
}
function activeTab(t) { document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); }
function showApp(on) { app.hidden = !on; for (const k in frames) frames[k].hidden = on || frames[k]._k !== showApp.cur; }
showApp.cur = null;
function ensureFrame(t) {
  if (frames[t]) return frames[t]; const src = TABS[t][1], f = document.createElement("iframe");
  f.className = "frm"; f.src = src; f._k = t; f.allow = "camera;clipboard-write"; f.hidden = true; $("#main").appendChild(f); frames[t] = f; return f;
}
function tab(t) {
  activeTab(t);
  if (t === "home") { showApp.cur = null; chrome(); home(); showApp(true); return; }
  const [title, src] = TABS[t];
  ensureFrame(t);
  showApp.cur = t; chrome(title, t === "tax"); showApp(false);
}
function home() {
  const T = (k, t, s, go) => `<button class="tile" data-go="${go}"><div class="ic">${I[k]}</div><div class="t"><b>${t}</b><small>${s}</small></div>${CH}</button>`;
  app.innerHTML = `
  <div class="hero"><h2>Your files, handled.</h2><p>PDF tools that run on your phone. Nothing leaves your device.</p></div>
  <div class="lab">TOOLS</div>
  <div class="list">
    ${T("img", "Images to PDF", "Photos or scans into one PDF", "img")}
    ${T("merge", "Merge PDFs", "Combine PDFs in any order", "merge")}
    ${T("comp", "Compress PDF", "Make a PDF small enough to email or upload", "comp")}
    ${T("pages", "Split, rotate, delete", "Fix the pages of a PDF", "pages")}
    ${T("img", "Photo & signature", "Exact size and KB for portals", "photo")}
    ${T("drop", "FormatFlow Drop", "Send files between your phone, PC and browser", "t:drop")}
    ${T("tax", "Advance tax", "FY 2026-27 amount and instalments", "t:tax")}
  </div>
  <div class="hint" style="text-align:center;margin-bottom:8px">FormatFlow ${APP_VERSION}</div>`;

  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { ffSound.select(); const g = b.dataset.go; g.startsWith("t:") ? goTab(g.slice(2)) : go(g); });
  app.scrollTop = 0;
}
/* Profile: name, email, sounds, version, sign out */
async function profileTool() {
  app.innerHTML = `<div class="pfhead"><div class="av" id="av">?</div><div><h2 id="pn" style="margin:0;font-size:21px">…</h2><div class="hint" id="pe" style="margin:2px 0 0"></div></div></div>
  <div class="card"><div class="kv"><span>Name</span><b id="kn"></b></div><div class="kv"><span>Email</span><b id="ke"></b></div><div class="kv"><span>App version</span><b>${APP_VERSION}</b></div></div>
  <div class="card"><label for="nm">Your name</label><input id="nm" type="text" autocomplete="name" placeholder="What should we call you?"><button class="pri" id="sv" style="width:100%;margin-top:10px">Save name</button><p class="hint" id="ms" style="margin:8px 0 0"></p></div>
  <div class="card"><div class="kv"><span>Sounds</span><button id="snd"></button></div></div>
  <button id="so" style="width:100%;margin-top:6px">Sign out</button>`;
  const { data } = await ffSB.auth.getSession(), u = data.session && data.session.user; if (!u) return;
  const md = u.user_metadata || {}, show = n => { const nm = (n || "").trim(); $("#pn").textContent = nm || "No name yet"; $("#kn").textContent = nm || "Not set"; $("#av").textContent = (nm || u.email || "?")[0].toUpperCase(); };
  $("#pe").textContent = u.email; $("#ke").textContent = u.email; $("#nm").value = md.full_name || md.name || ""; show($("#nm").value);
  $("#sv").onclick = async () => { const n = $("#nm").value.trim(), m = $("#ms"); m.textContent = "Saving…"; const { error } = await ffSB.auth.updateUser({ data: { full_name: n } }); m.textContent = error ? "Could not save. Check your connection." : "Saved."; if (!error) { show(n); ffSound.select(); } };
  const sn = $("#snd"); const sl = () => sn.textContent = ffSound.on() ? "On" : "Off"; sl(); sn.onclick = () => { ffSound.set(!ffSound.on()); sl(); ffSound.select(); };
  $("#so").onclick = () => ffSB.auth.signOut();
}
/* Photo and signature for portals: exact pixel size and a maximum file size */
function photoTool() {
  const b = shell("Photo & signature", "Resize a photo or signature to the size a portal asks for.");
  const PRE = { p: [413, 531], s: [200, 230], g: [140, 60] }; let key = "p", img = null, zoom = 1, ox = 0, oy = 0;
  b.innerHTML = `<div class="card"><div style="display:flex;gap:10px"><button class="pri" id="cam" style="flex:1">📷 Take photo</button><button id="gal" style="flex:1">Choose</button></div></div>
  <div class="card"><label>Size</label><div class="seg" id="pr"><button data-k="p" class="on">Photo</button><button data-k="s">Small photo</button><button data-k="g">Signature</button><button data-k="c">Custom</button></div>
  <p class="hint" id="pd" style="margin:0">413 × 531 px (3.5 × 4.5 cm)</p>
  <div id="cu" hidden style="display:none;gap:10px;margin-top:8px"><div style="flex:1"><label>Width px</label><input id="cw" type="text" inputmode="numeric" value="300"></div><div style="flex:1"><label>Height px</label><input id="ch" type="text" inputmode="numeric" value="300"></div></div>
  <label for="kb">Under (KB)</label><input id="kb" type="text" inputmode="numeric" value="50"></div>
  <div class="card" id="cv" hidden style="text-align:center"><canvas id="pv" style="max-width:100%;touch-action:none;border-radius:10px;background:#fff"></canvas><p class="hint">Drag to move. Use the slider to zoom.</p><input id="zm" type="range" min="1" max="4" step="0.01" value="1" style="width:100%"></div>
  <button class="pri" id="mk" style="width:100%" disabled>Create</button><p class="hint"></p><div id="out"></div>`;
  const pv = $("#pv", b), size = () => key === "c" ? [Math.max(20, +$("#cw", b).value || 300), Math.max(20, +$("#ch", b).value || 300)] : PRE[key];
  function draw() {
    if (!img) return; const [W, H] = size(); pv.width = W; pv.height = H; const g = pv.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    const s = Math.max(W / img.width, H / img.height) * zoom, w = img.width * s, h = img.height * s;
    ox = Math.min(Math.max(ox, (W - w) / 2), (w - W) / 2); oy = Math.min(Math.max(oy, (H - h) / 2), (h - H) / 2);
    g.drawImage(img, (W - w) / 2 + ox, (H - h) / 2 + oy, w, h);
  }
  const load = async f => { if (!f) return; try { img = await createImageBitmap(f, { imageOrientation: "from-image" }); } catch (e) { $("#out", b).innerHTML = `<div class="msg err">That file is not a picture.</div>`; return; } zoom = 1; ox = oy = 0; $("#zm", b).value = 1; $("#cv", b).hidden = false; $("#mk", b).disabled = false; draw(); };
  $("#cam", b).onclick = async () => load((await pick("image/*", false, true))[0]);
  $("#gal", b).onclick = async () => load((await pick("image/*", false))[0]);
  if (SHARED.length) load(SHARED.shift());
  $("#pr", b).onclick = e => { const x = e.target.closest("button"); if (!x) return; key = x.dataset.k; [...$("#pr", b).children].forEach(c => c.classList.toggle("on", c === x)); $("#cu", b).style.display = key === "c" ? "flex" : "none"; $("#pd", b).textContent = key === "c" ? "Type the exact size the portal asks for." : `${PRE[key][0]} × ${PRE[key][1]} px`; ox = oy = 0; draw(); };
  $("#cu", b).oninput = () => { ox = oy = 0; draw(); };
  $("#zm", b).oninput = e => { zoom = +e.target.value; draw(); };
  let drag = null; pv.onpointerdown = e => { drag = [e.clientX, e.clientY, ox, oy]; pv.setPointerCapture(e.pointerId); };
  pv.onpointermove = e => { if (!drag) return; const k = pv.width / pv.getBoundingClientRect().width; ox = drag[2] + (e.clientX - drag[0]) * k; oy = drag[3] + (e.clientY - drag[1]) * k; draw(); };
  pv.onpointerup = () => drag = null;
  $("#mk", b).onclick = async () => {
    draw(); const want = Math.max(5, +$("#kb", b).value || 50) * 1024; let lo = .2, hi = .95, best = null;
    for (let i = 0; i < 8; i++) { const q = (lo + hi) / 2, bl = await new Promise(r => pv.toBlob(r, "image/jpeg", q)); if (bl.size <= want) { best = bl; lo = q; } else hi = q; }
    const low = best || await new Promise(r => pv.toBlob(r, "image/jpeg", .2)); const [W, H] = size();
    await done($("#out", b), (key === "g" ? "signature" : "photo") + ".jpg", low, `${W} × ${H} px, ${sz(low.size)}.` + (low.size > want ? ` It could not be made smaller than ${sz(want)} at this size.` : ""));
  };
}

const TOOLS = { img: imagesTool, merge: mergeTool, comp: compressTool, pages: pagesTool, photo: photoTool, profile: profileTool };
function go(t) { history.pushState({ t }, ""); runTool(t); }
function runTool(t) { showApp.cur = null; activeTab("home"); chrome(TITLES[t], true); showApp(true); TOOLS[t](); app.scrollTop = 0; }
function goTab(t) { history.pushState({ tab: t }, ""); tab(t); }
addEventListener("popstate", () => { const s = history.state || {}; s.t ? runTool(s.t) : s.tab ? tab(s.tab) : tab("home"); });
$("#bk").onclick = () => history.back();
$("#pf").onclick = () => { ffSound.select(); go("profile"); };
document.querySelectorAll("#nav button").forEach(b => b.onclick = () => { const t = b.dataset.tab; if (t === "home") { history.state && (history.state.t || history.state.tab) ? history.pushState({}, "") : 0; tab("home"); } else goTab(t); });
function shell(title, sub) {
  app.innerHTML = `<p class="sub" style="margin:2px 0 14px">${sub}</p><div id="body"></div>`;
  return $("#body");
}
function pick(accept, multiple, capture) {
  return new Promise(res => {
    const i = document.createElement("input"); i.type = "file"; i.accept = accept; i.multiple = !!multiple; if (capture) i.setAttribute("capture", "environment");
    i.onchange = () => res([...i.files]); i.click();
  });
}
const setProg = (el, p, txt) => { el.hidden = false; el.querySelector("i").style.width = p + "%"; if (txt != null) el.nextElementSibling.textContent = txt; };
async function done(box, name, blob, extra) {
  ffSound.done();
  box.innerHTML = `<div class="msg ok"><b>${esc(name)}</b> is ready · ${sz(blob.size)}${extra ? "<br>" + extra : ""}</div>
  <div class="row"><button class="pri" id="sv">Save or share</button><button id="again">Start again</button></div>`;
  $("#sv", box).onclick = () => ffSave(name, blob).catch(e => alert("Could not save: " + (e.message || e)));
  $("#again", box).onclick = () => history.state && history.state.t ? TOOLS[history.state.t]() : home();
}
const reorderList = (arr, render) => (e) => {
  const b = e.target.closest("button[data-a]"); if (!b) return;
  const i = +b.dataset.i, a = b.dataset.a;
  ffSound.tick(i);
  if (a === "up" && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
  if (a === "dn" && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
  if (a === "rm") arr.splice(i, 1);
  render();
};
const ctl = i => `<button data-a="up" data-i="${i}" aria-label="Move up">↑</button><button data-a="dn" data-i="${i}" aria-label="Move down">↓</button><button data-a="rm" data-i="${i}" aria-label="Remove">✕</button>`;

/* ---------- images to PDF ---------- */
function imagesTool() {
  const b = shell("Images to PDF", "Take photos or choose pictures, set the order, get one PDF.");
  let files = [], page = "a4", q = "m";
  b.innerHTML = `<div class="card"><div class="row"><button class="pri" id="cam">📷 Take photo</button><button id="gal">Choose images</button></div><div id="list" style="margin-top:10px"></div></div>
  <div class="card"><label>Page size</label><div class="seg" id="pg"><button data-v="a4" class="on">A4</button><button data-v="fit">Fit to picture</button></div>
  <label>Quality</label><div class="seg" id="ql"><button data-v="s">Small</button><button data-v="m" class="on">Balanced</button><button data-v="h">Best</button></div>
  <label for="nm">File name</label><input id="nm" type="text" value="Scan ${new Date().toISOString().slice(0, 10)}"></div>
  <button class="pri" id="mk" style="width:100%" disabled>Create PDF</button><div class="prog" hidden><i></i></div><p class="hint"></p><div id="out"></div>`;
  const list = $("#list", b), mk = $("#mk", b);
  const render = () => {
    list.innerHTML = files.length ? files.map((f, i) => `<div class="item"><img src="${f.url}" alt=""><div class="n"><b>${esc(f.file.name)}</b><small>${sz(f.file.size)}</small></div>${ctl(i)}</div>`).join("") : `<p class="hint" style="margin:0">No pictures yet. Tap Take photo to scan, or Choose images.</p>`;
    mk.disabled = !files.length; mk.textContent = files.length ? `Create PDF (${files.length} page${files.length > 1 ? "s" : ""})` : "Create PDF";
  };
  const add = fs => { for (const f of fs) files.push({ file: f, url: URL.createObjectURL(f) }); render(); };
  $("#cam", b).onclick = async () => add(await pick("image/*", false, true));
  $("#gal", b).onclick = async () => add(await pick("image/*", true));
  if (SHARED.length) add(SHARED.splice(0));
  list.onclick = reorderList(files, render);
  $("#pg", b).onclick = e => { const x = e.target.closest("button"); if (!x) return; page = x.dataset.v; [...$("#pg", b).children].forEach(c => c.classList.toggle("on", c === x)) };
  $("#ql", b).onclick = e => { const x = e.target.closest("button"); if (!x) return; q = x.dataset.v; [...$("#ql", b).children].forEach(c => c.classList.toggle("on", c === x)) };
  mk.onclick = async () => {
    const prog = $(".prog", b); mk.disabled = true; $("#out", b).innerHTML = "";
    const maxSide = { s: 1400, m: 2000, h: 2800 }[q], jq = { s: .6, m: .8, h: .92 }[q];
    try {
      const pdf = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        setProg(prog, Math.round(i / files.length * 100), `Adding picture ${i + 1} of ${files.length}…`);
        let bmp; try { bmp = await createImageBitmap(files[i].file, { imageOrientation: "from-image" }); } catch (e) { throw new Error(`"${files[i].file.name}" could not be read. Use a JPG or PNG picture.`); }
        const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), h = Math.round(bmp.height * k);
        const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(bmp, 0, 0, w, h); bmp.close && bmp.close();
        const blob = await new Promise(r => c.toBlob(r, "image/jpeg", jq)); const img = await pdf.embedJpg(new Uint8Array(await blob.arrayBuffer()));
        if (page === "a4") { const P = pdf.addPage([595, 842]), m = 20, s = Math.min((595 - 2 * m) / w, (842 - 2 * m) / h), dw = w * s, dh = h * s; P.drawImage(img, { x: (595 - dw) / 2, y: (842 - dh) / 2, width: dw, height: dh }); }
        else { const s = 595 / w, P = pdf.addPage([595, h * s]); P.drawImage(img, { x: 0, y: 0, width: 595, height: h * s }); }
        c.width = c.height = 0;
      }
      setProg(prog, 100, "Finishing…");
      const bytes = await pdf.save(), name = ($("#nm", b).value.trim() || "Scan") + ".pdf";
      prog.hidden = true; $(".hint", b).textContent = ""; await done($("#out", b), name, new Blob([bytes], { type: "application/pdf" }));
    } catch (e) { prog.hidden = true; $("#out", b).innerHTML = `<div class="msg err">${esc(e.message || e)}</div>`; ffSound.fail(); }
    mk.disabled = false;
  };
  render();
}

/* ---------- merge ---------- */
function mergeTool() {
  const b = shell("Merge PDFs", "Pick PDFs, put them in order, get one file.");
  let files = [];
  b.innerHTML = `<div class="card"><button class="pri" id="add" style="width:100%">Choose PDFs</button><div id="list" style="margin-top:10px"></div></div>
  <label for="nm">File name</label><input id="nm" type="text" value="Merged"><div style="height:12px"></div>
  <button class="pri" id="mk" style="width:100%" disabled>Merge</button><div class="prog" hidden><i></i></div><p class="hint"></p><div id="out"></div>`;
  const list = $("#list", b), mk = $("#mk", b);
  const render = () => {
    list.innerHTML = files.length ? files.map((f, i) => `<div class="item"><div class="ic2">📄</div><div class="n"><b>${esc(f.name)}</b><small>${sz(f.size)}</small></div>${ctl(i)}</div>`).join("") : `<p class="hint" style="margin:0">Choose two or more PDFs.</p>`;
    mk.disabled = files.length < 2; mk.textContent = files.length >= 2 ? `Merge ${files.length} PDFs` : "Merge";
  };
  $("#add", b).onclick = async () => { files.push(...(await pick("application/pdf", true))); render(); };
  if (SHARED.length) { files.push(...SHARED.splice(0)); render(); }
  list.onclick = reorderList(files, render);
  mk.onclick = async () => {
    const prog = $(".prog", b); mk.disabled = true; $("#out", b).innerHTML = "";
    try {
      const out = await PDFDocument.create();
      for (let i = 0; i < files.length; i++) {
        setProg(prog, Math.round(i / files.length * 100), `Adding ${files[i].name}…`);
        let src; try { src = await PDFDocument.load(await files[i].arrayBuffer()); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? `"${files[i].name}" has a password. Remove the password first.` : `"${files[i].name}" could not be read as a PDF.`); }
        (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p));
      }
      setProg(prog, 100, "Finishing…"); const bytes = await out.save(); prog.hidden = true; $(".hint", b).textContent = "";
      await done($("#out", b), ($("#nm", b).value.trim() || "Merged") + ".pdf", new Blob([bytes], { type: "application/pdf" }), `${out.getPageCount()} pages`);
    } catch (e) { prog.hidden = true; $("#out", b).innerHTML = `<div class="msg err">${esc(e.message || e)}</div>`; ffSound.fail(); }
    mk.disabled = files.length < 2;
  };
  render();
}

/* ---------- compress ---------- */
const LEVELS = { l: { dpi: 150, q: .75, t: "Light" }, m: { dpi: 110, q: .6, t: "Medium" }, s: { dpi: 80, q: .45, t: "Strong" } };
async function compressRun(doc, L, prog, tag) {
  const out = await PDFDocument.create();
  for (let n = 1; n <= doc.numPages; n++) {
    setProg(prog, Math.round((n - 1) / doc.numPages * 100), `${tag}Page ${n} of ${doc.numPages}…`);
    const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 });
    let sc = L.dpi / 72; const side = Math.max(v1.width, v1.height) * sc; if (side > 3200) sc *= 3200 / side;
    const vp = pg.getViewport({ scale: sc }), c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
    await pg.render({ canvasContext: g, viewport: vp }).promise; pg.cleanup();
    const blob = await new Promise(r => c.toBlob(r, "image/jpeg", L.q)); c.width = c.height = 0;
    const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer())), P = out.addPage([v1.width, v1.height]); P.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
  }
  return out.save();
}
const TARGET_STEPS = [{ dpi: 150, q: .75 }, { dpi: 110, q: .6 }, { dpi: 80, q: .45 }, { dpi: 60, q: .35 }, { dpi: 45, q: .28 }];
function compressTool() {
  const b = shell("Compress PDF", "Make a PDF smaller for email or upload.");
  let file = null, lv = "m";
  b.innerHTML = `<div class="card"><button class="pri" id="add" style="width:100%">Choose a PDF</button><div id="info" class="hint" style="margin-top:8px"></div></div>
  <div class="card"><label>How much?</label><div class="seg" id="lv"><button data-v="l">Light</button><button data-v="m" class="on">Medium</button><button data-v="s">Strong</button><button data-v="t">Target</button></div>
  <div id="tg" hidden style="margin:10px 0"><label for="kb">Make it under (KB)</label><input id="kb" type="text" inputmode="numeric" value="200"><p class="hint" style="margin:6px 0 0">Portals often ask for under 200 KB or 1 MB (1024 KB). We try stronger settings until it fits.</p></div>
  <p class="hint" style="margin:0">Pages are turned into pictures, so the text can no longer be selected. Stronger means smaller but less sharp.</p></div>
  <button class="pri" id="mk" style="width:100%" disabled>Compress</button><div class="prog" hidden><i></i></div><p class="hint"></p><div id="out"></div>`;
  const mk = $("#mk", b);
  $("#add", b).onclick = async () => { const f = (await pick("application/pdf", false))[0]; if (f) { file = f; $("#info", b).textContent = `${f.name} · ${sz(f.size)}`; mk.disabled = false; } };
  if (SHARED.length) { file = SHARED.shift(); SHARED.length = 0; $("#info", b).textContent = `${file.name} · ${sz(file.size)}`; mk.disabled = false; }
  $("#lv", b).onclick = e => { const x = e.target.closest("button"); if (!x) return; lv = x.dataset.v; [...$("#lv", b).children].forEach(c => c.classList.toggle("on", c === x)); $("#tg", b).hidden = lv !== "t"; };
  mk.onclick = async () => {
    const prog = $(".prog", b); mk.disabled = true; $("#out", b).innerHTML = "";
    try {
      let doc; try { doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; } catch (e) { throw new Error(e && e.name === "PasswordException" ? "This PDF has a password. Remove the password first." : "This file could not be opened as a PDF."); }
      let bytes, note = "";
      if (lv === "t") {
        const want = Math.max(10, parseInt($("#kb", b).value, 10) || 200) * 1024; let reached = false;
        for (let s = 0; s < TARGET_STEPS.length; s++) { bytes = await compressRun(doc, TARGET_STEPS[s], prog, `Try ${s + 1} of ${TARGET_STEPS.length} · `); if (bytes.length <= want) { reached = true; break; } }
        note = reached ? `Under ${sz(want)}: ` : `Could not get under ${sz(want)} without making it unreadable. Smallest possible: `;
      } else bytes = await compressRun(doc, LEVELS[lv], prog, "");
      setProg(prog, 100, "Finishing…"); prog.hidden = true; $(".hint", b).textContent = "";
      const name = file.name.replace(/\.pdf$/i, "") + " (compressed).pdf", small = bytes.length >= file.size;
      await done($("#out", b), name, new Blob([bytes], { type: "application/pdf" }), small ? `This PDF was already small, so it did not get smaller (${sz(file.size)} → ${sz(bytes.length)}). Try Strong, or keep your original.` : `${note}${sz(file.size)} → ${sz(bytes.length)}, ${Math.round(100 - bytes.length / file.size * 100)}% smaller.`);
    } catch (e) { prog.hidden = true; $("#out", b).innerHTML = `<div class="msg err">${esc(e.message || e)}</div>`; ffSound.fail(); }
    mk.disabled = !file;
  };
}

/* Split, rotate and delete pages: tap pages to select them, then act on the selection */
function pagesTool() {
  const b = shell("Pages", "Split, rotate or delete pages of a PDF.");
  let file = null, src = null, pages = [];      // pages: {n, rot, del, sel}
  b.innerHTML = `<div class="card"><button class="pri" id="add" style="width:100%">Choose a PDF</button><div id="info" class="hint" style="margin-top:8px"></div></div>
  <div id="ed" hidden><p class="hint" style="margin:0 0 8px">Tap pages to select. With nothing selected, the buttons apply to every page.</p>
  <div class="tb"><button id="rr">⟳ Right</button><button id="rl">⟲ Left</button><button id="dl">Delete</button><button id="ko">Keep only</button><button id="sa">Select all</button></div>
  <div id="gr" class="pgrid"></div><button class="pri" id="mk" style="width:100%;margin-top:14px">Save PDF</button><div class="prog" hidden><i></i></div><p class="hint"></p><div id="out"></div></div>`;
  const gr = $("#gr", b), live = () => pages.filter(p => !p.del), act = () => { const s = live().filter(p => p.sel); return s.length ? s : live(); };
  function render() {
    gr.innerHTML = pages.map((p, i) => p.del ? "" : `<div class="pg${p.sel ? " on" : ""}" data-i="${i}"><canvas width="${p.w}" height="${p.h}"></canvas><small>${p.n}</small></div>`).join("");
    gr.querySelectorAll(".pg").forEach(d => { const p = pages[+d.dataset.i], c = d.querySelector("canvas"); c.getContext("2d").drawImage(p.img, 0, 0); c.style.transform = `rotate(${p.rot}deg)`; });
    $("#mk", b).textContent = `Save PDF (${live().length} page${live().length === 1 ? "" : "s"})`; $("#mk", b).disabled = !live().length;
  }
  gr.onclick = e => { const d = e.target.closest(".pg"); if (!d) return; const p = pages[+d.dataset.i]; p.sel = !p.sel; ffSound.tick(+d.dataset.i); render(); };
  $("#rr", b).onclick = () => { act().forEach(p => p.rot = (p.rot + 90) % 360); render(); };
  $("#rl", b).onclick = () => { act().forEach(p => p.rot = (p.rot + 270) % 360); render(); };
  $("#dl", b).onclick = () => { const s = live().filter(p => p.sel); if (!s.length) return; s.forEach(p => { p.del = true; p.sel = false; }); render(); };
  $("#ko", b).onclick = () => { const s = live().filter(p => p.sel); if (!s.length) return; live().filter(p => !p.sel).forEach(p => p.del = true); pages.forEach(p => p.sel = false); render(); };
  $("#sa", b).onclick = () => { const all = live().every(p => p.sel); live().forEach(p => p.sel = !all); render(); };
  async function load(f) {
    file = f; $("#info", b).textContent = `${f.name} · ${sz(f.size)}`; $("#out", b).innerHTML = ""; const prog = $(".prog", b);
    try {
      const data = new Uint8Array(await f.arrayBuffer());
      src = data; const doc = await pdfjsLib.getDocument({ data: data.slice() }).promise;
      if (doc.numPages > 300) throw new Error("This PDF has more than 300 pages. Please use a smaller one.");
      pages = []; $("#ed", b).hidden = false; prog.hidden = false;
      for (let n = 1; n <= doc.numPages; n++) {
        setProg(prog, Math.round(n / doc.numPages * 100), `Preparing page ${n} of ${doc.numPages}…`);
        const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 }), sc = 150 / Math.max(v1.width, v1.height), vp = pg.getViewport({ scale: sc });
        const c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); await pg.render({ canvasContext: g, viewport: vp }).promise; pg.cleanup();
        pages.push({ n, rot: 0, del: false, sel: false, img: c, w: c.width, h: c.height });
      }
      prog.hidden = true; $(".hint", b).textContent = ""; render();
    } catch (e) { prog.hidden = true; $("#ed", b).hidden = true; $("#out", b).innerHTML = `<div class="msg err">${esc(e && e.name === "PasswordException" ? "This PDF has a password. Remove the password first." : (e.message || "This file could not be opened as a PDF."))}</div>`; ffSound.fail(); }
  }
  $("#add", b).onclick = async () => { const f = (await pick("application/pdf", false))[0]; if (f) load(f); };
  $("#mk", b).onclick = async () => {
    const mk = $("#mk", b); mk.disabled = true;
    try {
      const sdoc = await PDFDocument.load(src), out = await PDFDocument.create(), keep = live();
      const cp = await out.copyPages(sdoc, keep.map(p => p.n - 1));
      cp.forEach((pg, i) => { const r = (pg.getRotation().angle + keep[i].rot) % 360; pg.setRotation(PDFLib.degrees(r)); out.addPage(pg); });
      const bytes = await out.save();
      await done($("#out", b), file.name.replace(/\.pdf$/i, "") + " (edited).pdf", new Blob([bytes], { type: "application/pdf" }), `${keep.length} page${keep.length === 1 ? "" : "s"}, ${sz(bytes.length)}.`);
    } catch (e) { $("#out", b).innerHTML = `<div class="msg err">${esc(/encrypt/i.test(e.message) ? "This PDF is protected and can't be edited." : e.message || e)}</div>`; ffSound.fail(); }
    mk.disabled = false;
  };
  if (SHARED.length) load(SHARED.shift());
}
tab("home");

/* Google sign-in return: Chrome finishes, then the phone opens com.akdev.formatflow://auth */
try {
  const P = window.Capacitor && Capacitor.Plugins;
  if (P && P.App) P.App.addListener("appUrlOpen", e => {
    if (!/^com\.akdev\.formatflow:/.test(e.url || "")) return;
    try { P.Browser.close(); } catch (_) {}
    takeAuthUrl(e.url);
  });
} catch (_) {}

/* ---------- share sheet: files sent to FormatFlow from other apps ---------- */
const mimeOf = (n, t) => { const e = (n.split(".").pop() || "").toLowerCase(); return { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", gif: "image/gif" }[e] || (t && t.indexOf("*") < 0 ? t : "application/octet-stream"); };
async function readShared() {
  const P = window.Capacitor && Capacitor.Plugins; if (!NATIVE || !P || !P.SendIntent || !P.Filesystem) return null;
  let r; try { r = await P.SendIntent.checkSendIntentReceived(); } catch (e) { return null; }
  if (!r || !r.url) return null;
  const files = [];
  for (const it of [r, ...(r.additionalItems || [])]) {
    if (!it.url || !it.url.startsWith("file:")) continue;
    try {
      const d = await P.Filesystem.readFile({ path: it.url }), bin = atob(d.data), u = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const name = decodeURIComponent(it.url.split("/").pop()); files.push(new File([u], name, { type: mimeOf(name, it.type) }));
    } catch (e) {}
  }
  return { drop: r.title === "FFDROP-MARK", files };
}
function closeShare() { try { Capacitor.Plugins.SendIntent.finish(); } catch (e) {} }
function sendToDrop() {
  tab("drop"); $("#nav").hidden = true; chrome("Send to my PC", false);
  const f = frames.drop, go = () => f.contentWindow.postMessage({ ffShared: SHARED.slice() }, "*");
  f.contentDocument && f.contentDocument.readyState === "complete" && f.contentDocument.getElementById("devs") ? go() : f.addEventListener("load", go, { once: true });
}

/* A card for files coming in while you are not on the Drop screen */
let dtTimer;
const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
const dlPlugin = () => { const c = window.Capacitor; return c && c.isNativePlatform && c.isNativePlatform() ? (c.Plugins && c.Plugins.DownloadSaver) || (c.registerPlugin && c.registerPlugin("DownloadSaver")) : null; };
async function autoSave(id) {   // straight into the Downloads folder, no share sheet
  const P = dlPlugin(); if (!P) return null;
  try { const g = frames.drop.contentWindow.__got[id], r = await P.save({ name: g.name, mime: g.blob.type || "application/octet-stream", data: await b64(g.blob) }); return { uri: r.uri, mime: g.blob.type || "*/*", P }; } catch (e) { return null; }
}
function dropToast(o) {
  if (o.t === "got") { gotFile(o); return; }
  if (o.t === "fail") { const d = $("#dt"); if (d && !d.classList.contains("ok")) d.classList.remove("show"); return; }
  if (o.t !== "incoming" && o.t !== "progress") return;   // "status" messages are not files
  if (shareActive || showApp.cur === "drop") return;
  const el = toastEl(); clearTimeout(dtTimer); const b = $("b", el), s = $("small", el), bar = $("i", el);
  b.textContent = "Receiving from " + (o.from || "your PC"); s.textContent = (o.label || "a file") + (o.pct ? "  ·  " + o.pct + "%" : ""); bar.style.width = (o.pct || 3) + "%"; $(".dta", el).hidden = true; el.classList.remove("ok"); el.classList.add("show");
}
function toastEl() {
  let el = $("#dt"); if (el) return el;
  el = document.createElement("div"); el.id = "dt";
  el.innerHTML = '<div class="dtx"><b></b><small></small><div class="dtb"><i></i></div><div class="dta"><button class="pri" id="dts">Save / Open</button></div></div><button id="dtc" aria-label="Close">✕</button>';
  document.body.appendChild(el);
  el.onclick = e => { if (e.target.closest("#dts,#dtc")) return; el.classList.remove("show"); goTab("drop"); };
  $("#dtc").onclick = () => el.classList.remove("show");
  $("#dts").onclick = () => {
    if (el._saved) { el._saved.P.open({ uri: el._saved.uri, mime: el._saved.mime }).catch(() => {}); return; }
    try { frames.drop.contentWindow.ffSaveGot(el._id); } catch (e) {} el.classList.remove("show");
  };
  return el;
}
async function gotFile(o) {
  if (shareActive) return;
  const el = toastEl(); clearTimeout(dtTimer); el._id = o.id; el._saved = null; const saved = await autoSave(o.id);
  $("b", el).textContent = saved ? "Saved to Downloads" : "Received " + o.name; $("small", el).textContent = saved ? o.name : "Tap Save / Open to keep it";
  $("i", el).style.width = "100%"; $(".dta", el).hidden = false; $("#dts").textContent = saved ? "Open" : "Save / Open"; el._saved = saved;
  el.classList.add("show", "ok"); ffSound.done(); dtTimer = setTimeout(() => el.classList.remove("show"), 25000);
}
addEventListener("message", e => {
  if (e.data && e.data.ffDrop) { dropToast(e.data.ffDrop); return; }
  if (!(e.data && e.data.ffSent) || !shareActive) return;
  setTimeout(closeShare, 2800);
});
function shareMode(s) {
  shareActive = true; const sp = $("#splash"); if (sp) sp.remove();
  SHARED.length = 0; SHARED.push(...s.files); $("#nav").hidden = true;
  if (s.drop) { sendToDrop(); return; }
  const imgs = s.files.every(f => f.type.startsWith("image/")), pdfs = s.files.every(f => f.type === "application/pdf");
  chrome("FormatFlow", false);
  const T = (k, t, sub, id) => `<button class="tile" data-sh="${id}"><div class="ic">${I[k]}</div><div class="t"><b>${t}</b><small>${sub}</small></div>${CH}</button>`;
  app.innerHTML = `<div class="hero"><h2>${s.files.length} file${s.files.length > 1 ? "s" : ""} received</h2><p>${esc(s.files.map(f => f.name).join(", ").slice(0, 120))}</p></div>
  <div class="lab">WHAT DO YOU WANT TO DO?</div><div class="list">
  ${T("drop", "Send to my PC", "With FormatFlow Drop", "drop")}
  ${imgs ? T("img", "Make a PDF", "Put the pictures into one PDF", "img") + (s.files.length === 1 ? T("img", "Photo & signature", "Exact size and KB", "photo") : "") : ""}
  ${pdfs && s.files.length > 1 ? T("merge", "Merge PDFs", "Combine them into one", "merge") : ""}
  ${pdfs && s.files.length === 1 ? T("comp", "Compress PDF", "Make it smaller", "comp") + T("pages", "Split, rotate, delete", "Fix the pages", "pages") : ""}
  </div><p style="text-align:center;margin-top:20px"><button id="shx">Close</button></p>`;
  app.querySelectorAll("[data-sh]").forEach(b => b.onclick = () => { ffSound.select(); const k = b.dataset.sh; if (k === "drop") sendToDrop(); else { $("#nav").hidden = false; go(k); } });
  $("#shx").onclick = closeShare;
}

/* start-up: same as the Windows app: a soft rising whoosh, then a three-note chime */
(async () => {
  const s = await readShared();
  if (s && s.files.length) { shareMode(s); return; }
  const sp = $("#splash"); if (typeof buildSplash === "function") buildSplash(sp); ffSound.whoosh();
  const t1 = setTimeout(() => ffSound.done(), 2300);
  const end = () => { clearTimeout(t1); if (sp.isConnected) { sp.classList.add("out"); setTimeout(() => sp.remove(), 500); } };
  setTimeout(end, 4700); sp.onclick = end;      // tap to skip
  setTimeout(checkUpdate, 3000);
})();

/* "Update available": compares the installed app with the newest published one (only needed for native changes) */
async function checkUpdate() {
  try {
    const P = window.Capacitor && Capacitor.Plugins; if (!NATIVE || !P || !P.App) return;
    const cur = parseInt((await P.App.getInfo()).build, 10);
    const r = await fetch("https://api.github.com/repos/ak-dev-studio/formatflow/releases/tags/android"); if (!r.ok) return;
    const j = await r.json(), m = /build (\d+)/.exec(j.body || ""), asset = (j.assets || [])[0];
    if (!m || !asset) return;
    const latest = +m[1]; if (!(latest > cur) || localStorage.getItem("ff-skip") === String(latest)) return;
    $("#upd").hidden = false; document.body.classList.add("hasupd");
    $("#updgo").onclick = () => { try { P.Browser.open({ url: asset.browser_download_url }); } catch (e) { location.href = asset.browser_download_url; } };
    $("#updno").onclick = () => { localStorage.setItem("ff-skip", String(latest)); $("#upd").hidden = true; document.body.classList.remove("hasupd"); };
  } catch (e) {}
}
