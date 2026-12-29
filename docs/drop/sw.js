const SHELL = "ffd-shell-v1", SHARE = "ffd-share";
const FILES = ["./", "./index.html", "./config.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== SHARE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method === "POST" && u.pathname.endsWith("/share")) {            // files shared from the phone's Share menu
    e.respondWith((async () => {
      const fd = await r.formData(), list = fd.getAll("files").filter(f => f instanceof File);
      const c = await caches.open(SHARE);
      await Promise.all((await c.keys()).map(k => c.delete(k)));
      await Promise.all(list.map((f, i) => c.put("./shared/" + i, new Response(f, { headers: { "x-name": encodeURIComponent(f.name), "content-type": f.type || "application/octet-stream" } }))));
      return Response.redirect("./?shared=" + list.length, 303);
    })());
    return;
  }
  if (r.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { const cp = res.clone(); caches.open(SHELL).then(c => c.put(r, cp)).catch(() => {}); return res; }).catch(() => caches.match(r).then(m => m || caches.match("./"))));
});
