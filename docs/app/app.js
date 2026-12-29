"use strict";
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
const sz = n => n < 1024 ? n + " B" : n < 1048576 ? (n / 1024).toFixed(0) + " KB" : (n / 1048576).toFixed(2) + " MB";
const app = $("#app");
if (window.pdfjsLib) pdfjsLib.GlobalWorkerOptions.workerSrc = "lib/pdf.worker.min.js";
const { PDFDocument } = PDFLib;

/* ---------- account (one sign-in for the whole app; Drop reads it from here) ---------- */
window.ffSB = supabase.createClient(DROP_CFG.url, DROP_CFG.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } });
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
  const on = !!(s && s.user); $("#gate").hidden = on;
  if (on && signedIn !== true && showApp.cur === null && !(history.state && history.state.t)) home();
  signedIn = on;
});
ffSB.auth.getSession().then(({ data }) => { $("#gate").hidden = !!data.session; });

/* ---------- shell ---------- */
const I = {
  img:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="M4 18l5-5 4 4 3-3 4 4"/></svg>',
  merge:'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="10" height="13" rx="2"/><rect x="10" y="8" width="10" height="13" rx="2"/></svg>',
  comp:'<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 20h14"/></svg>',
  drop:'<svg viewBox="0 0 24 24"><path d="M7 7h11l-3-3M17 17H6l3 3"/></svg>',
  tax:'<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M8 16h2M12 16h2"/></svg>',
  type:'<svg viewBox="0 0 24 24"><rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h0M10 10h0M14 10h0M18 10h0M7 14h10"/></svg>'
};
const CH = '<svg class="chev" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg>';
const TABS = { drop: ["FormatFlow Drop", "drop/index.html"], tax: ["Advance tax", "tools/advtax.html"] };
const APP_VERSION = "1.3";
const frames = {};
const TITLES = { img: "Images to PDF", merge: "Merge PDFs", comp: "Compress PDF" };
function chrome(title, back) {
  $("#ttl").innerHTML = title || "Format<span>Flow</span>";
  $("#bk").hidden = !back; $("#lg").hidden = !!back;
}
function activeTab(t) { document.querySelectorAll("#nav button").forEach(b => b.classList.toggle("on", b.dataset.tab === t)); }
function showApp(on) { app.hidden = !on; for (const k in frames) frames[k].hidden = on || frames[k]._k !== showApp.cur; }
showApp.cur = null;
function tab(t) {
  activeTab(t);
  if (t === "home") { showApp.cur = null; chrome(); home(); showApp(true); return; }
  const [title, src] = TABS[t];
  if (!frames[t]) { const f = document.createElement("iframe"); f.className = "frm"; f.src = src; f._k = t; f.allow = "camera;clipboard-write"; $("#main").appendChild(f); frames[t] = f; }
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
    ${T("drop", "FormatFlow Drop", "Send files between your phone, PC and browser", "t:drop")}
    ${T("tax", "Advance tax", "FY 2026-27 amount and instalments", "t:tax")}
  </div>
  <div class="acct"><span id="who"></span><button id="snd"></button><button id="so">Sign out</button></div>
  <div class="hint" style="text-align:center;margin-bottom:8px">FormatFlow ${APP_VERSION}</div>`;

  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { ffSound.select(); const g = b.dataset.go; g.startsWith("t:") ? goTab(g.slice(2)) : go(g); });
  ffSB.auth.getSession().then(({ data }) => { const w = $("#who"); if (w) w.textContent = data.session ? "Signed in as " + data.session.user.email : ""; });
  const sn = $("#snd"); const sl = () => sn.textContent = ffSound.on() ? "Sounds on" : "Sounds off"; sl(); sn.onclick = () => { ffSound.set(!ffSound.on()); sl(); ffSound.select(); };
  $("#so").onclick = () => ffSB.auth.signOut();
  app.scrollTop = 0;
}
const TOOLS = { img: imagesTool, merge: mergeTool, comp: compressTool };
function go(t) { history.pushState({ t }, ""); runTool(t); }
function runTool(t) { showApp.cur = null; activeTab("home"); chrome(TITLES[t], true); showApp(true); TOOLS[t](); app.scrollTop = 0; }
function goTab(t) { history.pushState({ tab: t }, ""); tab(t); }
addEventListener("popstate", () => { const s = history.state || {}; s.t ? runTool(s.t) : s.tab ? tab(s.tab) : tab("home"); });
$("#bk").onclick = () => history.back();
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
function compressTool() {
  const b = shell("Compress PDF", "Make a PDF smaller for email or upload.");
  let file = null, lv = "m";
  b.innerHTML = `<div class="card"><button class="pri" id="add" style="width:100%">Choose a PDF</button><div id="info" class="hint" style="margin-top:8px"></div></div>
  <div class="card"><label>How much?</label><div class="seg" id="lv"><button data-v="l">Light</button><button data-v="m" class="on">Medium</button><button data-v="s">Strong</button></div>
  <p class="hint" style="margin:0">Pages are turned into pictures, so the text can no longer be selected. Stronger means smaller but less sharp.</p></div>
  <button class="pri" id="mk" style="width:100%" disabled>Compress</button><div class="prog" hidden><i></i></div><p class="hint"></p><div id="out"></div>`;
  const mk = $("#mk", b);
  $("#add", b).onclick = async () => { const f = (await pick("application/pdf", false))[0]; if (f) { file = f; $("#info", b).textContent = `${f.name} · ${sz(f.size)}`; mk.disabled = false; } };
  $("#lv", b).onclick = e => { const x = e.target.closest("button"); if (!x) return; lv = x.dataset.v; [...$("#lv", b).children].forEach(c => c.classList.toggle("on", c === x)) };
  mk.onclick = async () => {
    const prog = $(".prog", b), L = LEVELS[lv]; mk.disabled = true; $("#out", b).innerHTML = "";
    try {
      let doc; try { doc = await pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise; } catch (e) { throw new Error(e && e.name === "PasswordException" ? "This PDF has a password. Remove the password first." : "This PDF could not be read."); }
      const out = await PDFDocument.create();
      for (let n = 1; n <= doc.numPages; n++) {
        setProg(prog, Math.round((n - 1) / doc.numPages * 100), `Page ${n} of ${doc.numPages}…`);
        const pg = await doc.getPage(n), v1 = pg.getViewport({ scale: 1 });
        let sc = L.dpi / 72; const side = Math.max(v1.width, v1.height) * sc; if (side > 3200) sc *= 3200 / side;
        const vp = pg.getViewport({ scale: sc }), c = document.createElement("canvas"); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
        const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: g, viewport: vp }).promise; pg.cleanup();
        const blob = await new Promise(r => c.toBlob(r, "image/jpeg", L.q)); c.width = c.height = 0;
        const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer())), P = out.addPage([v1.width, v1.height]); P.drawImage(img, { x: 0, y: 0, width: v1.width, height: v1.height });
      }
      setProg(prog, 100, "Finishing…"); const bytes = await out.save(); prog.hidden = true; $(".hint", b).textContent = "";
      const name = file.name.replace(/\.pdf$/i, "") + " (compressed).pdf";
      const small = bytes.length >= file.size;
      await done($("#out", b), name, new Blob([bytes], { type: "application/pdf" }), small ? `This PDF was already small, so it did not get smaller (${sz(file.size)} → ${sz(bytes.length)}). Try Strong, or keep your original.` : `${sz(file.size)} → ${sz(bytes.length)} (${Math.round((1 - bytes.length / file.size) * 100)}% smaller)`);
    } catch (e) { prog.hidden = true; $("#out", b).innerHTML = `<div class="msg err">${esc(e.message || e)}</div>`; ffSound.fail(); }
    mk.disabled = !file;
  };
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

/* start-up: same as the Windows app: a soft rising whoosh, then a three-note chime */
ffSound.whoosh();
setTimeout(() => ffSound.done(), 2300);
setTimeout(() => { const s = $("#splash"); if (s) { s.classList.add("out"); setTimeout(() => s.remove(), 500); } }, 2500);
