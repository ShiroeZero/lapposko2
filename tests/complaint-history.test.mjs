import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {combineAnev,parseAnev} from "../complaints.mjs";
import {planUpdate,compareReports} from "../complaint-history.mjs";
import {complaintPdf} from "../pdf-complaints.mjs";

const headers=["Jenis masukan","Nomor referensi","Kode","Satuan","Tingkat","Tanggal kegiatan","Tanggal lapor (WIB)","Status","Uraian saran atau keluhan"];
const row=(id,status="Diterima",level="Polres",time="12:00")=>["Keluhan","TEST-"+id,"QW6.3",level+" Uji",level,"2026-01-15","2026-01-15 "+time,status,"excluded text"];
const file=(rows,name="uji.xlsx")=>parseAnev({name,sheets:{Keluhan:[headers,...rows],"Satuan tanpa laporan":[["Satuan","Tingkat"],["Polres Uji","Polres"],["Polda Uji","Polda"]]}});
const start=planUpdate(null,[file([row(1),row(2),row(3,"Selesai"),row(4,"Diterima","Polda")])],"2026-01-15T05:00:01Z").next;
test("First successful import is a baseline and restores current results without any XLSX or narrative",()=>{
  assert.equal(start.previous,null);
  const record=JSON.parse(JSON.stringify(start));
  const restored=combineAnev(record.files);
  assert.equal(restored.polres.open,2);
  assert.equal(restored.polda.open,1);
  assert.ok(!JSON.stringify(record).includes("excluded text"));
  assert.ok(complaintPdf(restored.polres).bytes.length>0);
  assert.ok(complaintPdf(restored.polda).bytes.length>0);
});

test("Each level counts both newly received and existing references without double-counting completed additions",()=>{
  const incoming=file([row(1,"Selesai"),row(2,"Ditindaklanjuti"),row(3,"Selesai"),row(4,"Selesai","Polda"),
    row(5,"Selesai"),row(6,"Diterima","Polda","13:00")],"later.xlsx");
  const {next,concerns}=planUpdate(start,[incoming]);
  assert.deepEqual(concerns,[]);
  const compare=compareReports(next.previous,combineAnev(next.files));
  assert.deepEqual(compare.polres.map(x=>x.kind),["resolved","pending","kept","added"]);
  assert.deepEqual(compare.polda.map(x=>x.kind),["resolved","added"]);
  assert.equal(next.previousAt,start.savedAt);
  assert.equal(next.files.length,1);
  assert.equal(compare.polres[0].old.status,"Diterima");
  assert.equal(compare.polres[0].row.status,"Selesai");
  const repeat=file([row(6,"Diterima","Polda","13:00"),row(5,"Selesai"),row(4,"Selesai","Polda"),row(3,"Selesai"),row(2,"Ditindaklanjuti"),row(1,"Selesai")]);
  assert.ok(planUpdate(next,[repeat]).unchanged);
  assert.ok(planUpdate(next,[incoming,incoming]).unchanged);
  assert.equal(planUpdate(next,[file([row(1)])]).next.previous.length,6);
});
test("Missing rows, conflicting identity and earlier exports require review, never false resolution",()=>{
  const plan=planUpdate(start,[file([row(1,"Diterima","Polres","09:00"),row(3,"Belum selesai","Polres","09:00")])]);
  assert.equal(plan.concerns.length,3);
  const diff=compareReports(plan.next.previous,combineAnev(plan.next.files));
  assert.deepEqual(diff.polres.map(e=>e.kind),["check","check","absent"]);
  assert.equal(diff.polda[0].kind,"absent");
  assert.equal(diff.polda[0].row,null);
  assert.equal(planUpdate(start,[file([])]).next,undefined);
});
test("Later updates track reopened cases, uncertain statuses, no accidental transfer between levels",()=>{
  const {next}=planUpdate(start,[file([row(1,"Selesai","Polda"),row(2,"??"),row(3,"Belum selesai"),row(4,"Diterima","Polda")])]);
  const cmp=compareReports(next.previous,combineAnev(next.files));
  assert.deepEqual(cmp.polres.map(e=>e.kind),["check","reopened","absent"]);
  assert.deepEqual(cmp.polda.map(e=>e.kind),["added","pending"]);
});
test("Keeps history for cutoff reconstruction but does not cache unrelated events, Excel bytes, or contact details",()=>{
  const f=file([row(1,"Selesai")]);
  f.actions.push({ref:"TEST-1",at:"2026-01-15T13:04:22",before:"Diterima",after:"Selesai",memo:"private"},{ref:"OTHER",at:"2026-01-16T11:17:00"});
  f.rows[0].phone="private";
  const {next}=planUpdate(null,[f]);
  assert.equal(next.files[0].actions.length,1);
  assert.ok(!JSON.stringify(next).includes("private"));
  assert.equal(combineAnev(next.files,"2026-01-15T12:20").polres.open,1);
  assert.equal(combineAnev(next.files).polres.done,1);
  const src=readFileSync(new URL("../complaint-history.mjs",import.meta.url),"utf8");
  assert.match(src,/indexedDB\.open/);
  assert.doesNotMatch(src,/fetch\(|localStorage|sendBeacon|XMLHttpRequest/);
});

test("Home offers full-panel links, pointer and keyboard expansion, and reduced-motion fallback",()=>{
  const source=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
  const html=source("index.html"),css=source("style.css"),ui=source("complaint-ui.mjs");
  assert.match(html,/portal-daily" href="#harian"[^>]*Monitoring Laporan Harian[\s\S]+portal-cases" href="#keluhan"[^>]*Monitoring Keluhan Masyarakat/);
  assert.match(css,/\.portal-entry:hover\{flex-grow:1\.55/);
  assert.match(css,/\.portal-entry:hover \.portal-art\{transform:scale\(1\.095\)/);
  assert.match(css,/\.portal-entry:is\(:focus-visible,\.chosen,:active\)/);
  assert.match(css,/prefers-reduced-motion:reduce\)\{\s+\.portal-entry/);
  assert.match(ui,/home=!cases&&!daily/);
  assert.match(ui,/window\.addEventListener\("hashchange"/);
});
