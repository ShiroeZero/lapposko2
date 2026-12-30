import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {combineAnev,parseAnev,polresMessages} from "../complaints.mjs";
import {planUpdate,compareReports,setCorrection,revisionOf} from "../complaint-history.mjs";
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
  assert.match(ui,/home=!cases&&!daily&&!anev/);
  assert.match(html,/portal-anev" href="#anev"/);
  assert.match(ui,/\["anevMode","#anev"\]/);
  assert.match(ui,/window\.addEventListener\("hashchange"/);
});

const read=(record,cutoff="")=>combineAnev(record.files,cutoff,record.corrections);
function pdfText(report,scope){
  const raw=new TextDecoder().decode(complaintPdf(report,scope).bytes);
  return Array.from(raw.matchAll(/<([a-f0-9]+)> Tj/gi),m=>Buffer.from(m[1],"hex").toString("latin1")).join(" ");
}
test("Manual resolution changes summary and PDF without modifying Excel or the upload clock and can be undone",()=>{
  const initial=planUpdate(null,[file([row(1,"??"),row(2,"Selesai"),row(3,"Diterima","Polda")])]).next;
  const original=read(initial);
  assert.equal(original.polres.review,1);
  const old={...initial};delete old.corrections;
  assert.equal(revisionOf(old),old.savedAt);
  const first=setCorrection(old,original.polres.items[0],"","open");
  const second=setCorrection(first,original.polda.items[0],"","done");
  assert.notEqual(revisionOf(first),revisionOf(second));
  assert.equal(second.savedAt,old.savedAt);
  const copy=read(JSON.parse(JSON.stringify(second)));
  assert.deepEqual([copy.polres.open,copy.polres.review,copy.polres.done,copy.polda.done],[1,0,1,1]);
  assert.equal(copy.polres.groups[0].open,1);
  assert.equal(copy.polres.items[0].status,"??");
  assert.equal(copy.polres.items[0].automatic,"review");
  assert.equal(copy.warnings.length,0);
  assert.match(pdfText(copy.polres,"open"),/TEST-1 .*\(manual\)/);
  assert.doesNotMatch(pdfText(copy.polres,"review"),/TEST-1/);
  assert.match(pdfText(copy.polda,"done"),/TEST-3 Diterima Selesai \(manual\)/);
  assert.doesNotMatch(pdfText(copy.polda,"open"),/TEST-3/);
  assert.equal(read(old).polres.review,1);
  const reset=setCorrection(second,copy.polres.items[0],"","auto");
  assert.equal(read(reset).polres.review,1);
  assert.equal(read(reset).polda.done,1);
  assert.throws(()=>setCorrection(old,original.polres.items[0],"","invalid"));
});

test("Edits are isolated by cutoff, reference, program and unit",()=>{
  const cutoff="2026-01-15T12:15";
  const ref=read(start).polres.items[0];
  const live=setCorrection(start,ref,"","done");
  const edited=setCorrection(live,ref,cutoff,"review");
  assert.equal(read(edited).polres.items[0].state,"done");
  assert.equal(read(edited,cutoff).polres.items[0].state,"review");
  assert.equal(read(edited,"2026-01-15T12:16").polres.items[0].state,"open");
  assert.equal(read(edited,"2026-01-15T11:59").polres.total,0);
  const reset=setCorrection(edited,ref,cutoff,"auto");
  assert.equal(read(reset,cutoff).polres.items[0].state,"open");
  assert.equal(read(reset).polres.items[0].state,"done");
  for(const k of ["id","ref","code","at","day"]){
    const changed=setCorrection(start,{...ref,[k]:"other"},"","done");
    assert.equal(read(changed).polres.open,2);
  }
});
test("Reimport only carries edits with unchanged evidence and compares the two raw Excel exports",()=>{
  const edited=setCorrection(start,read(start).polres.items[0],"","done");
  assert.ok(planUpdate(edited,edited.files).unchanged);
  const src=file([row(1),row(2,"Selesai"),row(3,"Selesai"),row(4,"Diterima","Polda"),row(5)]);
  const {next,concerns}=planUpdate(edited,[src]);
  assert.deepEqual(concerns,[]);
  assert.equal(read(next).polres.done,3);
  assert.deepEqual(compareReports(next.previous,read(next)).polres.map(e=>e.kind),["pending","resolved","kept","added"]);
  for(const first of [row(1,"Selesai"),row(1,"Diterima","Polda"),row(1,"Diterima","Polres","12:30"),null]){
    const plan=planUpdate(next,[file([first,row(2)].filter(Boolean))]);
    assert.ok(plan.concerns.some(t=>t.includes("1 koreksi manual")));
    assert.equal(plan.next.corrections.length,0);
  }
  src.actions.push({ref:"TEST-1",at:"2026-01-15T12:50:07",before:"Diterima",after:"Ditindaklanjuti"});
  assert.equal(planUpdate(next,[src]).next.corrections.length,0);
});
test("Polres copy lists count resolved vs remaining, excluding Polda, zero rows and uncertain outcomes",()=>{
  const unit=(name,id,status,at)=>{const r=row(id,status,"Polres",at);r[3]="Polres "+name;return r;};
  const src=file([unit("A",1,"Selesai"),unit("A",2,"Selesai"),unit("B",3,"??"),unit("B",4,"Selesai"),
    unit("C",5,"Diterima"),unit("C",5,"Diterima"),unit("C",6,"Selesai"),unit("C",7,"??"),
    unit("D",8,"Ditindaklanjuti"),unit("D",9,"Belum selesai","13:00"),row(10,"Selesai","Polda")]);
  const saved=planUpdate(null,[src]).next;
  const model=read(saved);
  const messages=polresMessages(model);
  assert.deepEqual(messages.done.map(u=>u.name),["Polres A"]);
  assert.deepEqual(messages.open.map(u=>u.name),["Polres C","Polres D"]);
  assert.match(messages.thanks,/Terima kasih.*\n\n1\. Polres A \(2 tagihan\) – selesai\.$/);
  assert.match(messages.reminder,/1\. Polres C \(sisa 1 tagihan\)\.\n2\. Polres D \(sisa 2 tagihan\)\./);
  assert.doesNotMatch(messages.thanks+messages.reminder,/Polda|Polres Uji|Polres B|TEST-|excluded text/);
  const cutoff="2026-01-15T12:00";
  const early=polresMessages(read(saved,cutoff));
  assert.match(early.reminder,/15\/01\/2026 12\.00 WIB/);
  assert.match(early.reminder,/Polres D \(sisa 1 tagihan\)/);
  const manual=setCorrection(saved,model.polres.items.find(i=>i.ref==="TEST-3"),"","done");
  assert.match(polresMessages(read(manual)).thanks,/2\. Polres B \(2 tagihan\)/);
  const empty=polresMessages(combineAnev([file([row(1,"??"),row(2,"Diterima","Polda")])]));
  assert.equal(empty.thanks+empty.reminder,"");
});
test("Settling the last confirmed complaint moves the Polres from reminder to thanks, reset restores its balance",()=>{
  const input=planUpdate(null,[file([row(1,"Diterima"),row(2,"Selesai")])]).next;
  const ref=read(input).polres.items[0];
  const next=setCorrection(input,ref,"","done");
  assert.equal(polresMessages(read(input)).thanks,"");
  assert.equal(polresMessages(read(next)).reminder,"");
  assert.match(polresMessages(read(next)).thanks,/2 tagihan/);
  assert.match(polresMessages(read(setCorrection(next,ref,"","auto"))).reminder,/sisa 1 tagihan/);
});
