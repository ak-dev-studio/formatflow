/* Shared helpers for every screen of the app: saving/sharing files, a Home button, and a download shim for the tool pages. */
(function () {
  const cap = window.Capacitor, native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const toB64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
  window.ffSave = async function (name, blob) {
    name = String(name || "file").replace(/[\\/:*?"<>|]+/g, "_");
    if (native) {
      const gp = n => cap.registerPlugin ? cap.registerPlugin(n) : cap.Plugins[n]; const FS = gp("Filesystem"), Share = gp("Share");
      const w = await FS.writeFile({ path: name, data: await toB64(blob), directory: "CACHE" });
      await Share.share({ title: name, dialogTitle: "Save or share " + name, url: w.uri });
    } else {
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }
  };
  // blob downloads inside embedded pages (Drop's Download button)
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[download][href^='blob:']");
    if (!a || !native) return;
    e.preventDefault(); e.stopPropagation();
    fetch(a.href).then(r => r.blob()).then(b => window.ffSave(a.getAttribute("download"), b)).catch(() => {});
  }, true);
  // the tax calculator asks for a "downloads" capability
  window.claude = { use: async () => ({ save: async o => window.ffSave(o.filename, o.data) }) };
  // Home pill on pages that are not the home screen
  if (!/\/(index\.html)?$/.test(location.pathname) || /\/(drop|tools)\//.test(location.pathname)) {
    addEventListener("DOMContentLoaded", () => {
      const b = document.createElement("a"); b.href = location.pathname.replace(/\/(drop|tools)\/.*$/, "/") + "index.html"; b.textContent = "← Home";
      b.style.cssText = "position:fixed;left:10px;bottom:10px;z-index:99;background:#3b4fd8;color:#fff;font:700 14px system-ui,sans-serif;padding:10px 16px;border-radius:22px;text-decoration:none;box-shadow:0 4px 14px #0004;margin-bottom:env(safe-area-inset-bottom)";
      document.body.appendChild(b);
    });
  }
})();
