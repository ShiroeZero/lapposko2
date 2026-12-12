import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const file=name=>readFileSync(new URL("../"+name,import.meta.url));
const html=file("index.html").toString("utf8");
const app=file("app.js").toString("utf8");
const sw=file("sw.js").toString("utf8");
const manifest=JSON.parse(file("manifest.webmanifest").toString("utf8"));

test("Android PWA manifest is scoped exactly to the GitHub Pages project",()=>{
 assert.equal(manifest.id,"/lapposko2/");
 assert.equal(manifest.start_url,"/lapposko2/");
 assert.equal(manifest.scope,"/lapposko2/");
 assert.equal(manifest.display,"standalone");
 assert.equal(manifest.short_name,"LAPHAR QW");
 assert.equal(manifest.lang,"id");
 assert.ok(manifest.icons.some(x=>x.sizes==="192x192"&&x.type==="image/png"));
 assert.ok(manifest.icons.some(x=>x.sizes==="512x512"&&x.type==="image/png"));
 assert.ok(manifest.icons.every(x=>x.purpose.includes("maskable")));
 assert.match(html,/<link rel="manifest" href="\.\/manifest\.webmanifest\?v=brand-20261212">/);
});

test("both repository icon files are valid PNGs with correct image dimensions",()=>{
 for(const size of [192,512]){
   const icon=file("icons/icon-"+size+".png");
   assert.equal(icon.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
   assert.equal(icon.toString("ascii",12,16),"IHDR");
   assert.equal(icon.readUInt32BE(16),size);
   assert.equal(icon.readUInt32BE(20),size);
   assert.equal(icon[24],4); // PNG indexed palette, 4 bits per pixel
   assert.equal(icon[25],3); // Indexed color
 }
});

test("PWA install button is backed by Chrome prompt and meaningful fallback",()=>{
 assert.match(html,/id="installAppBtn"/);
 assert.match(html,/id="installHelpDialog"/);
 assert.match(html,/id="installHelpClose"/);
 assert.match(app,/addEventListener\("beforeinstallprompt"/);
 assert.match(app,/await event\.prompt\(\)/);
 assert.match(app,/await event\.userChoice/);
 assert.match(app,/addEventListener\("appinstalled"/);
 assert.match(app,/display-mode: standalone/);
 assert.match(app,/help\.showModal\(\)/);
 assert.match(html,/Tambahkan ke layar utama/);
});

test("service worker caches only app shell, prefers online and avoids Excel file caching",()=>{
 assert.match(app,/navigator\.serviceWorker\.register\("\.\/sw\.js",\{scope:"\.\/"\}\)/);
 assert.match(sw,/self\.addEventListener\("install"/);
 assert.match(sw,/self\.addEventListener\("fetch"/);
 assert.match(sw,/self\.addEventListener\("activate"/);
 assert.match(sw,/req\.mode==="navigate"/);
 assert.match(sw,/url\.origin!==self\.location\.origin/);
 assert.match(sw,/req\.method!=="GET"/);
 assert.doesNotMatch(sw,/cache\.put\([^,]*dataRows|xlsx|xls\b/i);
 assert.match(sw,/\.\/icons\/icon-192\.png\?v=brand-20261212/);
 assert.match(sw,/\.\/icons\/icon-512\.png\?v=brand-20261212/);
 assert.match(sw,/\.\/app\.js\?v=compact-icons-20261212/);
 assert.match(sw,/\.\/style\.css\?v=compact-icons-20261212/);
});

test("install controls work at narrow mobile width and retain night mode",()=>{
 const css=file("style.css").toString("utf8");
 assert.match(css,/\.header-actions\{display:flex/);
 assert.match(css,/\.install-app-btn\{\s*display:inline-flex/);
 assert.match(css,/@media\(max-width:760px\)\{\s*\.header-actions\{gap:6px/);
 assert.match(css,/:root\[data-theme="dark"\] \.install-app-btn/);
 assert.match(css,/\.install-help::backdrop/);
 assert.match(html,/id="themeToggle"/);
});

test("header uses icon-only controls and an accessible desktop hover reveal",()=>{
 assert.match(html,/id="installAppBtn"[^>]*aria-label="Instal LAPHAR di perangkat"/);
 assert.match(html,/id="themeToggle"[^>]*aria-label="Aktifkan mode malam"/);
 assert.doesNotMatch(html,/<\/svg>Instal App<\/button>/);
 assert.match(app,/button\.title=dark\?"Aktifkan mode terang":"Aktifkan mode malam"/);
 assert.match(file("style.css").toString("utf8"),/\.header-actions \.install-app-btn\[hidden\]\{display:none!important\}/);
 assert.match(file("style.css").toString("utf8"),/@media \(hover:hover\) and \(pointer:fine\)/);
 assert.match(file("style.css").toString("utf8"),/\.theme-toggle:is\(:hover,:focus-visible\) \.theme-label/);
 assert.match(file("style.css").toString("utf8"),/@media \(hover:none\),\(pointer:coarse\)/);
});
test("favicon and website branding use a consistent vector and PWA icons",()=>{
 assert.match(html,/favicon\.svg\?v=brand-20261212/);
 assert.match(html,/favicon-32\.png\?v=brand-20261212/);
 assert.match(html,/favicon\.ico\?v=brand-20261212/);
 assert.match(html,/class="brand-icon"><img src="\.\/icons\/favicon\.svg/);
 assert.match(sw,/laphar-shell-v2-icons-20261212/);
 assert.match(sw,/favicon\.ico\?v=brand-20261212/);
 assert.ok(manifest.icons.every(x=>x.src.includes("brand-20261212")));
});
