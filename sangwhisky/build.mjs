// Construit Sang & Whisky : sangwhisky/dist/play.html (test) et sang-et-whisky/ (site publié).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..");
const rd = f => fs.readFileSync(path.join(here, f), "utf8");
const faces = [["Playfair Display", "playfair-display", ["700-normal", "900-normal", "700-italic"]], ["Special Elite", "special-elite", ["400-normal"]], ["Libre Baskerville", "libre-baskerville", ["400-normal", "700-normal", "400-italic"]]];
const fonts = faces.flatMap(([fam, file, ws]) => ws.map(v => {
  const [w, st] = v.split("-");
  const b = fs.readFileSync(path.join(here, "fonts", `${file}-latin-${v}.woff2`)).toString("base64");
  return `@font-face{font-family:"${fam}";font-weight:${w};font-style:${st};font-display:swap;src:url(data:font/woff2;base64,${b}) format("woff2")}`;
})).join("\n");
const safe = s => s.replace(/<\/script/gi, "<\\/script");
const page = rd("game.html")
  .replace("/*__FONTS__*/", () => fonts)
  .replace("/*__CONTENT__*/", () => safe(rd("content.js")))
  .replace("/*__ENGINE__*/", () => safe(rd("engine.js")));
fs.mkdirSync(path.join(here, "dist"), { recursive: true });
fs.writeFileSync(path.join(here, "dist/play.html"), "<meta charset=\"utf-8\">\n" + page);
const out = path.join(repo, "sang-et-whisky");
fs.mkdirSync(out, { recursive: true });
const body = page.replace(/^<title>.*?<\/title>\n<meta name="claude:viewport-fit-sides"[^>]*>\n/, "");
const buildId = Date.now();
fs.writeFileSync(path.join(out, "index.html"), `<!doctype html>
<html lang="fr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Sang & Whisky</title>
<meta name="theme-color" content="#1c1915">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Sang & Whisky">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<style>body{padding-top:env(safe-area-inset-top,0px)}</style>
</head><body>
${body}
<script>if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js").catch(()=>{});</script>
</body></html>
`);
fs.writeFileSync(path.join(out, "manifest.webmanifest"), JSON.stringify({
  name: "Sang & Whisky", short_name: "Sang & Whisky", description: "Monte dans la pègre d'une ville américaine pendant la Prohibition.",
  id: "./", lang: "fr", start_url: "./index.html", scope: "./", display: "standalone", orientation: "any",
  background_color: "#1c1915", theme_color: "#1c1915",
  icons: [{ src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" }, { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }],
}, null, 1));
fs.writeFileSync(path.join(out, "sw.js"), `// Garde le jeu en cache pour jouer hors connexion.
const P="sang-et-whisky-";const C=P+"${buildId}";const F=["./","index.html","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png"];
self.addEventListener("install",e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith(P)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{if(e.request.method!=="GET")return;e.respondWith(caches.match(e.request,{ignoreSearch:true,cacheName:C}).then(r=>r||fetch(e.request)))});
`);
for (const f of ["icon-192.png", "icon-512.png", "apple-touch-icon.png"]) fs.copyFileSync(path.join(here, "icons", f), path.join(out, f));
console.log(`OK : sangwhisky/dist/play.html (${Math.round(page.length / 1024)} Ko) et sang-et-whisky/`);
