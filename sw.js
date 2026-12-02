// Casal Finanças: guarda o app no celular para abrir rápido e funcionar sem internet.
// Os dados financeiros NÃO passam por aqui: ficam no Firebase (com cache próprio do Firestore).
const VERSAO = "casal-financas-v11";
const ARQUIVOS = [
  "./", "./index.html", "./manifest.webmanifest", "./app.js", "./parsers.js", "./extract.js", "./firebase-config.js",
  "./lib/pdf.min.js", "./lib/pdf.worker.min.js",
  "./lib/firebase-app-compat.js", "./lib/firebase-auth-compat.js", "./lib/firebase-firestore-compat.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/maskable-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-32.png"
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSAO).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSAO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // Internet primeiro (pega versão nova do app); sem internet, usa a cópia guardada.
  e.respondWith(
    fetch(req).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSAO).then(c => c.put(req, copia)); }
      return r;
    }).catch(() => caches.match(req).then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});
