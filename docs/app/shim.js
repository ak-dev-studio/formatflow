/* Shared helpers for every screen of the app: saving/sharing files, a Home button, and a download shim for the tool pages. */
(function () {
  let T=window; try{T=window.top;T.document}catch(e){T=window}
  const cap = T.Capacitor || window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
  window.ffSave = T !== window && T.ffSave ? (n, b) => T.ffSave(n, b) : async function (name, blob) {
    name = String(name || "file").replace(/[\\/:*?"<>|]+/g, "_");
    if (native) {
      const gp = n => cap.registerPlugin ? cap.registerPlugin(n) : cap.Plugins[n]; const FS = gp("Filesystem"), Share = gp("Share");
      const w = await FS.writeFile({ path: name, data: await toB64(blob), directory: "CACHE" });
      await Share.share({ title: name, dialogTitle: "Save or share " + name, url: w.uri });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }
  };
  { const st = document.createElement("style"); st.textContent = ":root{color-scheme:dark !important}"; (document.head || document.documentElement).appendChild(st); }
  // blob downloads inside embedded pages (Drop's Download button)
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[download][href^='blob:']");
    if (!a || !native) return;
    e.preventDefault(); e.stopPropagation();
    fetch(a.href).then(r => r.blob()).then(b => window.ffSave(a.getAttribute("download"), b)).catch(() => {});
  }, true);
  // the tax calculator asks for a "downloads" capability
  window.claude = { use: async () => ({ save: async o => window.ffSave(o.filename, o.data) }) };
})();
