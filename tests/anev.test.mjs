import test from "node:test";
import assert from "node:assert/strict";
import {prepareData,analyze,readProgramWorkbook,dayDate,change,confirmationCounts} from "../anev.mjs";
import {annualTable,dataset,annualWarnings} from "../anev-tables.mjs";
import {referenceData,readReference} from "../anev-reference.mjs";
const headers=["ID laporan","ID laporan utama","Kegiatan ke-","Tanggal kegiatan","Tanggal lapor (WIB)","Tingkat","Satuan","Kode","Status penerimaan","Jam pelaksanaan kegiatan: Jam selesai","Jumlah lampiran"];
const row=(n,c="6.1",d=1,l="Polres",name=l+" A",opts={})=>[n,opts.main||n,opts.seq||1,dayDate(d),opts.sent||dayDate(d)+" 12:00",l,name,"QW"+c,opts.status||"Tepat waktu",opts.end,opts.proof];
const book=(r={})=>({
  "Satuan tanpa laporan":[["Tingkat","Satuan"],["Polres","Polres A"],["Polres","Polres B"],["Polsek","Polsek A"]],
  "QW1.14":[headers,row("x","1.14",1,"Polsek"),row("y","1.14",77,"Polda")],
  "QW6.1":[headers,row(1),row(2,"6.1",1),row(3,"6.1",2,"Polsek"),row(4,"6.1",76),row(5,"6.1",77)],
  "QW6.2":[headers,row(6,"6.2",1),row(7,"6.2",76)],
  "QW6.3":[headers,row(8,"6.3",1),row(9,"6.3",76)],
  ...r
});
const run=(data=book(),limit="2026-12-30T14:00",full=false)=>analyze(prepareData(data),limit,full);
const annual=[[5,7,2,1,3,2,4],[2,4,3,3,4,5,6]];
test("Calendar and complete-day denominator stay distinct across months, years and milestones",()=>{
  assert.deepEqual([1,30,31,60,61,77,100].map(dayDate),["2026-10-15","2026-11-13","2026-11-14","2026-12-13","2026-12-14","2026-12-30","2027-01-22"]);
  const r=run();
  assert.deepEqual([r.day,r.full,r.days.length],[77,76,76]);
  assert.deepEqual(r.phases.map(p=>p.n),[30,30,16]);
  assert.equal(r.phases[2].values["6.1"].total,2);
  assert.equal(r.phases[2].values["6.1"].mean,1/16);
  assert.equal(run(book(),undefined,true).phases[2].values["6.1"].mean,2/17);
  assert.equal(run(book(),"2026-10-15T17:00").all.complete,null);
  assert.equal(run(book(),"2027-01-22T23:59",true).full,100);
  for(const d of ["2027-01-23T12:00","2026-10-14T13:00","2026-11-31T00:00",""])assert.throws(()=>run(book(),d));
});
test("Activity, main report, duplicate and own Polres day counts use separate keys",()=>{
  const a=row(1),b=row(1,"6.1",1,"Polres","Polres A",{seq:2});
  const r=run(book({"QW6.1":[headers,a,b,a,row(2,"6.1",2,"Polsek"),row(3,"6.1",3,"Polda")]}));
  assert.deepEqual(r.stats["6.1"].levels,[1,2,1]);
  assert.equal(r.stats["6.1"].total,4);
  assert.equal(r.stats["6.1"].main,3);
  assert.equal(r.audit.duplicate,1);
  assert.deepEqual(r.all.ranking.map(g=>g.counts),[[1,2,2],[0,0,0]]);
  assert.equal(r.all.ranking[0].sum,5);
  assert.equal(r.days[1].counts["6.1"],1);
});
test("Cutoff checks activity dates and sent times separately, and excludes rejected, unknown and conflicting rows",()=>{
  const withOptions=(n,opts)=>row(n,"6.1",1,"Polres","Polres A",opts);
  const r=run(book({"QW6.1":[headers,withOptions(1,{status:"Tertolak"}),withOptions(2,{status:"?"}),
    row(3),row(3,"6.1",2),withOptions(4,{sent:"2026-12-30T14:01"}),withOptions(5,{sent:"2026-12-30T14:00:59"}),row(6,"6.1",78),row(7,"6.2")]}));
  assert.equal(r.stats["6.1"].total,1);
  assert.deepEqual(r.audit,{rejected:1,unknown:1,invalid:1,outside:2,duplicate:0,conflict:1});
});
test("Absent levels, missing program and partial range are flagged, never treated as zero coverage",()=>{
  const data=book();delete data["QW1.14"];delete data["QW6.2"];
  data["QW6.1"]=[headers,row(1)];
  const r=run(data,"2027-01-10T17:00");
  assert.ok(r.warnings.some(s=>s.includes("kegiatan Polsek")));
  assert.equal(r.stats["6.2"].total,null);
  assert.equal(r.days[0].counts["6.2"],null);
  assert.equal(r.phases[2].values["6.3"].mean,null);
  assert.equal(r.all.ranking[0].sum,null);
  assert.throws(()=>prepareData({Data:[headers,row(1)]}),/report-analysis/);
});
test("Zero attachments, zero time, missing proof and absent detail columns differ",()=>{
  const r=run(book({"QW6.1":[headers,...[{end:0,proof:0},{end:"00:00",proof:2},{end:"-",proof:null}].map((v,i)=>row(i+1,"6.1",1,"Polres","Polres A",v))]}));
  const q=r.stats["6.1"];
  assert.deepEqual(q.proof,{no:1,yes:1,unknown:1,pct:50});
  assert.equal(q.end.yes,2);assert.equal(q.detail.pct,null);
});
test("Only completed Polres items with explicit confirmation at the cutoff enter the corresponding counts",()=>{
  const items=["a","b","c","d"].map(ref=>({level:"polres",state:"done",ref}));
  items.push({ref:"f",state:"done",level:"polda"},{ref:"g",state:"review",level:"polres"});
  const events=[["a","sudah",1],["b","belum",1],["b","sudah",3],["d","sudah",1],["d","belum",1]]
    .map(([ref,value,i])=>({ref,value,at:dayDate(i)}));
  assert.deepEqual(confirmationCounts(items,events,dayDate(2)),{yes:1,no:1,unknown:2});
});
test("Shared complaint model reconciles open, done and review across slides 4, 13 and 14",()=>{
  const c=(id,status,code="6.3",kind="Keluhan")=>["R"+id,status,code,kind,"Polres","Polres A",dayDate(2),dayDate(2)+" 06:00"];
  const data=book({"Keluhan":[["Nomor referensi","Status","Kode","Jenis masukan","Tingkat","Satuan","Tanggal kegiatan","Tanggal lapor (WIB)"],
    c(1,"Selesai"),c(1,"Selesai"),c(2,"Diterima"),c(3,"?"),c(4,"Diterima","6.2"),c(5,"Diterima","6.1","Apresiasi")]});
  const r=run(data);
  assert.deepEqual(r.complaints.totals,{total:3,done:1,open:1,review:1});
  const tabs=dataset(r,annual);
  assert.deepEqual(tabs.find(t=>t.id==="cases").rows[1],["Jumlah",3,1,1,1]);
  assert.match(tabs.find(t=>t.id==="targets").rows[1][1],/Polres 1, perlu cek 1/);
  assert.equal(tabs.find(t=>t.id==="all").rows.length,3);
  assert.ok(!JSON.stringify(tabs).includes("R1"));
});
test("Annual Dumas excludes double counting QR and avoids undefined growth",()=>{
  const t=annualTable(annual);
  assert.deepEqual(t[3],["Jumlah Dumas",12,6,-6,"-50%"]);
  assert.equal(t.at(-1)[2],18);
  assert.equal(change(0,7),null);
  assert.equal(annualWarnings([[1,2,4],[2,2,null]]).length,2);
});
test("Workbook projection handles dense SheetJS cells, reads only intended sheets and ignores private text",async()=>{
  const s=book(),X={read:(_,opts)=>opts.bookSheets?{SheetNames:[...Object.keys(s),"Other"]}:{Sheets:Object.fromEntries(opts.sheets.map(t=>[t,{"!data":s[t].map(r=>r.map(v=>({v})))}]))}};
  const src=await readProgramWorkbook(X,new Uint8Array());
  assert.equal(src.activities.length,11);assert.equal(src.units.size,2);
});
test("Anev reference loader warns on discrepancies without creating complaint statuses",async()=>{
  const chart=(labels,values)=>[2025,2026].map(n=>"<c:ser><c:tx><c:v>"+n+"</c:v></c:tx><c:cat>"+labels.map(s=>"<c:v>"+s+"</c:v>").join("")+"</c:cat><c:val>"+values.map(i=>"<c:v>"+i+"</c:v>").join("")+"</c:val></c:ser>").join("");
  const d=referenceData({
    chart1:chart(["Polda","Polres","Jumlah"],[1,2,3]),chart2:chart(["Disiplin Polda","Disiplin Polres","KKEP Polda","KKEP Polres"],[2,4,6,8]),
    slide4:"<a:t>ANEV PROGRAM 5 QR Code dari 1 menjadi 2 5 keluhan yang belum selesai</a:t>",
    slide13:"<a:t>REKAP KELUHAN MASYARAKAT 9 TOTAL KELUHAN 5 (55,6%) SELESAI 3 (33,3%) BELUM SELESAI</a:t>",
    slide14:"<a:t>TINDAK LANJUT MENUJU 5 keluhan belum selesai</a:t>"
  });
  assert.equal(d.warnings.length,2);assert.deepEqual(d.annual[1],[1,2,2,2,4,6,8]);
  await assert.rejects(readReference(new Uint8Array(20)),/PPTX/);
});
test("Propam-only input warns on activity scope and the complaint switch keeps activity totals stable",()=>{
  const input=book();
  for(const sheet of Object.keys(input).filter(n=>n.startsWith("QW"))){
    input[sheet]=input[sheet].map((row,i)=>[...row,i?"Sipropam":"Pelaksana",i?"Terisi":"Uraian singkat hasil kegiatan"]);
  }
  input.Keluhan=[["Nomor referensi","Status","Kode","Jenis masukan","Tingkat","Satuan","Tanggal kegiatan","Tanggal lapor (WIB)","Pelaksana"],
    ...["Bidpropam","Lantas"].map((role,i)=>["F"+i,"Selesai","6.1","Keluhan","Polres","Polres A",dayDate(1),dayDate(1),role])];
  const source=prepareData(input),stamp="2026-12-30T10:08";
  const first=analyze(source,stamp),all=analyze(source,stamp,false,[],false);
  assert.ok(first.warnings.some(w=>w.includes("lintas fungsi")));
  assert.equal(first.stats["1.14"].detail.pct,100);
  assert.equal(first.complaints.totals.total,1);assert.equal(all.complaints.totals.total,2);
  assert.equal(first.total,all.total);
});
