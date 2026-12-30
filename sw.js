// LAPHAR QW PWA shell. Hanya berkas aplikasi publik yang disimpan;
// file Excel yang diunggah pengguna tidak pernah masuk cache service worker.
const SHELL_CACHE="laphar-shell-v35-isian-20261230";
const SCOPE=self.registration.scope;
const shell=[
  "./",
  "./index.html",
  "./manifest.webmanifest?v=brand-20261212",
  "./style.css?v=isian-20261230",
  "./assets/suramadu.webp",
  "./assets/manrope-400.woff",
  "./assets/manrope-700.woff",
  "./app.js?v=isian-20261230",
  "./complaints.mjs?v=manual-20261230",
  "./complaint-history.mjs?v=manual-20261230",
  "./anev-manual.mjs?v=isian-20261230",
  "./anev-form.mjs?v=isian-20261230",
  "./anev.mjs?v=anev-20261230",
  "./anev-ui.mjs?v=isian-20261230",
  "./anev-reference.mjs?v=anev-20261230",
  "./anev-tables.mjs?v=anev-20261230",
  "./complaint-ui.mjs?v=anev-20261230",
  "./complaint-slide.mjs?v=rekap-20261230",
  "./vendor/pptxgen.mjs?v=rekap-20261230",
  "./pptx-zip.mjs?v=rekap-20261230",
  "./assets/rekap-banner.webp",
  "./assets/rekap-footer.webp",
  "./pdf-complaints.mjs?v=manual-20261230",
  "./pdf-report.mjs?v=presisi3-20261230",
  "./pdf-fonts.mjs?v=pdf-20261221",
  "./core.mjs?v=presisi3-20261230",
  "./schedule.mjs?v=presisi3-20261230",
  "./icons/favicon.svg?v=brand-20261212",
  "./icons/favicon-32.png?v=brand-20261212",
  "./icons/favicon.ico?v=brand-20261212",
  "./icons/icon-192.png?v=brand-20261212",
  "./icons/icon-512.png?v=brand-20261212"
];
self.addEventListener("install",event=>{
  event.waitUntil(
    caches.open(SHELL_CACHE).then(cache=>cache.addAll(shell.map(path=>new URL(path,SCOPE).href)))
      .then(()=>self.skipWaiting())
  );
});
self.addEventListener("activate",event=>{
  event.waitUntil(
    caches.keys().then(names=>Promise.all(names.filter(name=>name.startsWith("laphar-shell-")&&name!==SHELL_CACHE)
      .map(name=>caches.delete(name)))).then(()=>self.clients.claim())
  );
});
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET")return;
  const url=new URL(req.url);
  if(url.origin!==self.location.origin || !url.pathname.startsWith(new URL(SCOPE).pathname))return;
  // Pembaruan halaman online diprioritaskan, offline memakai antarmuka terakhir.
  if(req.mode==="navigate"){
    event.respondWith(fetch(req).then(response=>{
      if(response.ok){
        const copy=response.clone();
        event.waitUntil(caches.open(SHELL_CACHE).then(cache=>cache.put(new URL("./",SCOPE).href,copy)));
      }
      return response;
    }).catch(()=>caches.match(new URL("./",SCOPE).href)));
    return;
  }
  // Hanya aset shell; bukan hasil analisis, laporan, maupun file pengguna.
  if(!/\.(?:html|js|mjs|css|webmanifest|png|webp)$/.test(url.pathname))return;
  event.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(response=>{
    if(response.ok){
      const copy=response.clone();
      event.waitUntil(caches.open(SHELL_CACHE).then(cache=>cache.put(req,copy)));
    }
    return response;
  })));
});
