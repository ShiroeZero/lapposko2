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

test("PWA stays installable from the browser menu without a page install button",()=>{
 assert.doesNotMatch(html,/id="installAppBtn"|id="installHelpDialog"|id="installHelpClose"/);
 assert.doesNotMatch(app,/beforeinstallprompt|installButton|help\.showModal/);
 assert.match(html,/<link rel="manifest"/);
 assert.match(app,/navigator\.serviceWorker\.register/);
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
 assert.match(sw,/\.\/app\.js\?v=isian-20261230/);
 assert.match(sw,/\.\/style\.css\?v=isian-20261230/);
});

test("mobile header retains theme toggle without install button",()=>{
 const css=file("style.css").toString("utf8");
 assert.match(css,/\.header-actions\{display:flex/);
 assert.match(html,/id="themeToggle"/);
 assert.doesNotMatch(html,/id="installAppBtn"/);
});

test("header includes a guide and icon-only theme toggle with desktop hover reveal",()=>{
 assert.doesNotMatch(html,/id="installAppBtn"/);
 assert.match(html,/id="themeToggle"[^>]*aria-label="Aktifkan mode malam"/);
 assert.doesNotMatch(html,/<\/svg>Instal App<\/button>/);
 assert.match(app,/button\.title=dark\?"Aktifkan mode terang":"Aktifkan mode malam"/);
 assert.match(html,/id="helpBtn"[^>]*aria-controls="guide"/);
 assert.match(file("style.css").toString("utf8"),/@media \(hover:hover\) and \(pointer:fine\)/);
 assert.match(file("style.css").toString("utf8"),/\.theme-toggle:is\(:hover,:focus-visible\) \.theme-label/);
 assert.match(file("style.css").toString("utf8"),/@media \(hover:none\),\(pointer:coarse\)/);
});
test("favicon and website branding use a consistent vector and PWA icons",()=>{
 assert.match(html,/favicon\.svg\?v=brand-20261212/);
 assert.match(html,/favicon-32\.png\?v=brand-20261212/);
 assert.match(html,/favicon\.ico\?v=brand-20261212/);
 assert.match(html,/class="brand-icon"><img src="\.\/icons\/favicon\.svg/);
 assert.match(sw,/laphar-shell-v35-isian-20261230/);
 assert.match(sw,/favicon\.ico\?v=brand-20261212/);
 assert.ok(manifest.icons.every(x=>x.src.includes("brand-20261212")));
});

test("Panorama and type assets are local, decodable formats in the app cache",()=>{
 const css=file("style.css").toString("utf8");
 for(const [path,header] of [["assets/suramadu.webp","RIFF"],["assets/manrope-400.woff","wOFF"],["assets/manrope-700.woff","wOFF"]]){
  assert.equal(file(path).toString("ascii",0,4),header);
  assert.ok(sw.includes('"./'+path+'"'));
  assert.ok(css.includes('url("./'+path+'")'));
 }
 assert.ok(file("assets/OFL.txt").toString().includes("SIL OPEN FONT LICENSE"));
});

test("the PWA preloads the exact versions used by HTML and every module",()=>{
 const sources=[html,app,...["core.mjs","anev.mjs","anev-manual.mjs","anev-form.mjs","anev-ui.mjs","anev-tables.mjs","anev-reference.mjs","complaint-ui.mjs","complaint-slide.mjs","vendor/pptxgen.mjs","complaint-history.mjs","complaints.mjs","pdf-complaints.mjs","pdf-report.mjs","schedule.mjs"].map(name=>file(name).toString("utf8"))];
 const versions=new Map();
 for(const source of sources){
   for(const [full,name,version] of source.matchAll(/\.\/([\w-]+\.(?:m?js|css))\?v=([\w-]+)/g)){
     assert.ok(sw.includes('"'+full+'"'),full);
     if(versions.has(name))assert.equal(versions.get(name),version,name);
     versions.set(name,version);
   }
 }
 assert.ok(versions.has("schedule.mjs"));
 assert.match(sw,/\.\/vendor\/pptxgen\.mjs\?v=rekap-20261230/);
 assert.match(sw,/\.\/pptx-zip\.mjs\?v=rekap-20261230/);
 assert.match(sw,/\.\/complaint-slide\.mjs\?v=rekap-20261230/);
});
