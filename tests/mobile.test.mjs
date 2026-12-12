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
  assert.match(css,/\.tabs\{display:grid;grid-template-columns:repeat\(2/);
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
  assert.match(app,/generatePolres\(result,selectedPolres\):generatePolda\(result\)/);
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
  assert.match(html,/style\.css\?v=mobile-first-20261212/);
  assert.match(html,/app\.js\?v=mobile-first-20261212/);
});

test("mobile selection returns users to the updated narrative and copy gives local feedback",()=>{
  assert.match(app,/window\.matchMedia\("\(max-width:760px\)"\)/);
  assert.match(app,/resetMobileUnits\(\);\s*\$\("reportTitle"\)\.scrollIntoView/);
  assert.match(app,/\$\("copyBtn"\)\.textContent="Tersalin ✓"/);
  assert.match(app,/\$\("copyBtn"\)\.textContent="Salin Narasi"/);
  assert.match(css,/\.narrative-panel\{scroll-margin-top:76px\}/);
});
