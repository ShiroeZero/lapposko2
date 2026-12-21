import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const css=readFileSync(new URL("../style.css",import.meta.url),"utf8");
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");

test("small-screen viewport and 320–760px responsive rules exist",()=>{
  assert.match(html,/name="viewport" content="width=device-width,initial-scale=1"/);
  assert.match(css,/@media\s*\(max-width:760px\)/);
  assert.match(css,/@media\s*\(max-width:390px\)/);
  assert.match(css,/\.report-layout\{display:flex;flex-direction:column/);
  assert.match(css,/\.narrative-panel\{order:1/);
  assert.match(css,/\.narrative-tabs\{display:grid;grid-template-columns:repeat\(3/);
});
test("mobile list toggle has an accessible disclosure and real click handler",()=>{
  assert.match(html,/id="mobileUnitsToggle"[^>]*aria-expanded="false"[^>]*aria-controls="unitsPanel"/);
  assert.match(html,/class="units-panel is-collapsed" id="unitsPanel"/);
  assert.match(app,/addEventListener\("click",toggleMobileUnits\)/);
  assert.match(app,/setAttribute\("aria-expanded",String\(open\)\)/);
  assert.match(css,/\.units-panel\.is-collapsed\{display:none\}/);
});
test("report remains the primary mobile element with readable copy controls",()=>{
  assert.match(css,/\.narrative-panel \.actions\{order:2/);
  assert.match(css,/\.narrative-panel textarea\{order:3/);
  assert.match(css,/\.narrative-panel textarea\{[^}]*font-size:16px/);
  assert.match(app,/generatePolres\(result,selectedPolres,options\):generatePolda\(result,options\)/);
  assert.match(app,/navigator\.clipboard\?\.writeText/);
});
test("dense data tables become labeled cards and are paged without truncating CSV exports",()=>{
  assert.match(css,/\.status-table thead\{display:none\}/);
  assert.match(css,/\.status-table td::before\{content:attr\(data-label\)/);
  assert.match(app,/cell\.dataset\.label=columns\[i\]/);
  assert.match(app,/td\.dataset\.label=\[/);
  assert.match(app,/const visible=units\.slice\(0,statusVisibleLimit\)/);
  assert.match(app,/statusVisibleLimit\+=40/);
  assert.match(app,/collectStatusUnits\(\)\.forEach\(u=>rows\.push/);
  assert.match(html,/id="statusShowMore"/);
});
test("mobile assets are versioned so browsers receive the new layout",()=>{
  assert.match(html,/style\.css\?v=suramadu-20261221/);
  assert.match(html,/app\.js\?v=pdf-status-20261221/);
});

test("mobile selection returns users to the updated narrative and copy gives local feedback",()=>{
  assert.match(app,/window\.matchMedia\("\(max-width:760px\)"\)/);
  assert.match(app,/resetMobileUnits\(\);\s*\$\("reportTitle"\)\.scrollIntoView/);
  assert.match(app,/\$\("copyBtn"\)\.textContent="Tersalin ✓"/);
  assert.match(app,/\$\("copyBtn"\)\.textContent="Salin Narasi"/);
  assert.match(css,/\.narrative-panel\{scroll-margin-top:76px\}/);
});

test("Polsek missing codes remain visible in responsive Polres details",()=>{
  assert.match(app,/function renderUnitGroup\(unit,query\)/);
  assert.match(app,/function incompletePolsek\(unit\)/);
  assert.match(app,/children=incompletePolsek\(unit\)/);
  assert.match(app,/child\.notObserved\.join\(" "\)/);
  assert.match(app,/summary\.textContent=children\.length\+" Polsek belum lengkap/);
  assert.match(app,/group\.appendChild\(details\)/);
});
test("complete units are filtered out by default, missing codes shown in table and CSV",()=>{
  assert.match(html,/<option value="incomplete" selected>Belum lengkap saja<\/option>/);
  assert.match(html,/<th>Kode belum tercatat<\/th>/);
  assert.match(app,/function needsAttention\(unit\)/);
  assert.match(app,/if\(u\.level!=="polda"&&!needsAttention\(u\) && !\(u\.level==="polres"&&incompletePolsek\(u\)\.length\)\)return false/);
  assert.match(app,/state!=="incomplete"\|\|needsAttention\(u\)/);
  assert.match(app,/u\.notObserved\.join\(" "\)\|\|\(u\.level==="polda"\?"Belum dapat dipastikan":"Lengkap"\)/);
  assert.match(app,/u\.reported\.join\(" "\),u\.notObserved\.join\(" "\)/);
});

test("public interface stays focused on monitoring without technical marketing labels",()=>{
  assert.doesNotMatch(html,/Tanpa VPS|Gratis|Lokal di browser|server aplikasi|Repository sumber|Pemeriksaan berbasis file/i);
  assert.match(html,/LAPHAR <span>QW<\/span>/);
  assert.match(html,/id="fileBadge"/);
  assert.match(html,/id="scheduleNarrative"/);
  assert.match(html,/id="narrative"/);
});

test("night mode toggle is accessible, remembers the preference and supports switching back",()=>{
 assert.match(html,/id="themeToggle"[^>]*aria-pressed="false"/);
 assert.match(html,/localStorage\.getItem\("laphar-theme"\)/);
 assert.match(app,/localStorage\.setItem\("laphar-theme",next\)/);
 assert.match(app,/document\.documentElement\.dataset\.theme=next/);
 assert.match(app,/button\.setAttribute\("aria-pressed",String\(dark\)\)/);
 assert.match(css,/:root\[data-theme="dark"\]/);
 assert.match(css,/\.narrative-panel textarea\{\s*background:#101e32;color:#f0f5fd/);
});

function luminance(hex){
 const str=hex.replace("#","");
 const nums=[0,2,4].map(i=>parseInt(str.slice(i,i+2),16)/255);
 const linear=nums.map(v=>v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
 return linear[0]*0.2126+linear[1]*0.7152+linear[2]*0.0722;
}
function contrast(a,b){
 const x=luminance(a),y=luminance(b);
 return (Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
}
test("dark upload button remains legible against its actual dark CTA background",()=>{
 assert.match(css,/:root\[data-theme="dark"\]\{[^}]*--cta:#2869d9;--cta-text:#ffffff/);
 assert.match(css,/--cta:#2869d9;[\s\S]*?--cta-text:#ffffff/);
 assert.ok(contrast("#2869d9","#ffffff")>=4.5);
 assert.match(css,/\.dropzone \.upload-btn\{[\s\S]*?background:var\(--cta\);color:var\(--cta-text\)/);
});
test("dark control, table, textarea and empty state use contrasting surfaces",()=>{
 assert.match(css,/:root\[data-theme="dark"\]\{\s*color-scheme:dark/);
 assert.match(css,/:root\[data-theme="dark"\] select,/);
 assert.match(css,/:root\[data-theme="dark"\] \.status-table th/);
 assert.match(css,/:root\[data-theme="dark"\] \.notice\.success/);
 assert.match(css,/:root\[data-theme="dark"\] \.theme-toggle/);
 assert.match(css,/:root\[data-theme="dark"\] \.panorama::after/);
 assert.ok(contrast("#101e32","#f0f5fd")>10);
});
test("mobile polish reduces wasted hero space and retains touch targets",()=>{
 assert.match(html,/Pantau pelaporan\.<br><em>Siapkan pengingat\.<\/em>/);
 assert.match(css,/@media\(max-width:760px\)\{\s*\.shell\{padding-left:env\(safe-area-inset-left\)/);
 assert.match(css,/\.intro h1\{font-size:clamp\(27px,8vw,31px\)/);
 assert.match(css,/\.dropzone \.upload-btn\{min-height:48px;min-width:180px/);
 assert.match(css,/\.loaded \.intro,[^{]*\{display:none\}/);
 assert.match(html,/class="upload-icon" aria-hidden="true">\s*<div class="folder-art"/);
});

test("QW 1.9–1.14 exclusion control removed without altering unit reports",()=>{
 assert.doesNotMatch(html,/id="excludeQw19to114"/);
 assert.doesNotMatch(app,/excludeQw19to114/);
 assert.match(app,/generatePolres\(result,selectedPolres,options\):generatePolda\(result,options\)/);
});


test("Workspace controls map to real result panels, preserving the reminder tabs and PDF",()=>{
 const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 for (const [,id] of html.matchAll(/aria-controls="([^"]+)"/g))assert.ok(ids.includes(id),id);
 for (const [,id] of app.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.includes(id),id);
 for(const view of ["overview","narratives","status"])assert.ok(html.includes('aria-controls="'+view+'"'));
 assert.match(app,/\$\(id\)\.hidden=id!==view/);
 assert.match(app,/\$\("optionsPanel"\)\.hidden=!open/);
 assert.match(app,/\$\("pdfScope"\)\.classList\.toggle\("filtered"/);
 assert.match(html,/id="readProgress" role="status" hidden/);
 assert.match(app,/finally\{busy\(false\);\}/);
 assert.match(app,/\$\("fileInput"\)\.disabled=reading/);
});

test("Animations respect the device preference, including JS transitions",()=>{
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)[^]*?animation:none!important;transition:none!important/);
 assert.match(app,/!reduceMotion\.matches && el\.animate/);
 assert.match(css,/\.narrative-tabs::before\{[^}]*translateX/);
 assert.match(app,/style\.setProperty\("--active",isSchedule\?0:isPolres\?2:1\)/);
});
