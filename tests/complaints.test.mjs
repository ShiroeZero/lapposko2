import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseAnev,combineAnev,excelTime,readAnev} from "../complaints.mjs";
import {complaintPdf} from "../pdf-complaints.mjs";

const headers=["Nomor referensi","Jenis masukan","Kode","Tingkat","Satuan","Status","Tanggal kegiatan","Tanggal lapor (WIB)","Kategori masalah","Selesai terakhir","Status penerimaan"];
const row=(ref,status="Diterima",name="Polres Uji",code="QW6.1",type="Keluhan",level="Polres")=>
  [ref,type,code,level,name,status,"31/12/2025","2026-01-01 11:30:42","Pelayanan","","Diterima"];
const roster=[["Satuan","Tingkat"],["Polres Nihil","Polres"],["Polsek Uji","Polsek"]];
const file=(rows,extra={})=>parseAnev({name:"uji.xlsx",sheets:{Keluhan:[headers,...rows],"Satuan tanpa laporan":roster,...extra}});
const polda=row("UJI-001","Belum selesai","Polda Uji","QW1.14","Keluhan","Polda");
const cases=[polda,row("UJI-002","Selesai"),row("UJI-003","Diterima"),row("UJI-004","Ditindaklanjuti","Polresta Uji","QW 6.3")];

test("Only typed complaints for the specified programs and levels count",()=>{
  const {polres,polda}=combineAnev([file([...cases,row("UJI-005","Selesai","Polres Uji","QW6.2"),
    row("UJI-006","Selesai","Polres Uji","6.1","Saran"),row("UJI-007","Selesai","Polsek Uji","6.1","Keluhan","Polsek")])]);
  assert.deepEqual([polres.total,polres.done,polres.open,polres.review],[3,1,2,0]);
  assert.deepEqual([polda.total,polda.open,polda.groups.length],[1,1,1]);
  assert.equal(polres.groups.length,3);
  assert.equal(polres.groups.find(g=>g.name==="Polres Nihil").total,0);
  assert.equal(polres.items.find(i=>i.ref==="UJI-003").state,"open");
  assert.equal(polres.items.find(i=>i.ref==="UJI-004").code,"6.3");
});

test("Sheet selection excludes other program tabs and malformed exports",()=>{
  assert.throws(()=>parseAnev({sheets:{Data:[headers,polda]}}),/Keluhan/);
  assert.throws(()=>parseAnev({sheets:{Keluhan:[["Status"]]}}),/Nomor referensi/);
  assert.throws(()=>readAnev({read:()=>({SheetNames:["Data"]})}),/Keluhan/);
  const XLSX={read:(_,opts)=>{
    if(opts.bookSheets)return {SheetNames:["Data","keluhan ","Progres","QW1"]};
    assert.deepEqual(opts.sheets,["keluhan ","Progres"]);
    return {Sheets:{"keluhan ":[headers,polda],Progres:[]}};
  },utils:{sheet_to_json:(s,opts)=>{assert.ok(opts.raw);return s;}}};
  const result=readAnev(XLSX,[],"uji.xlsx");
  assert.equal(result.rows.length,1);
  assert.equal(result.warnings.length,1);
  assert.match(file([row("")]).warnings[0],/tidak dihitung/);
});

test("WIB times honor the workbook epoch and the full minute of the selected cutoff",()=>{
  assert.equal(excelTime(46023.5),"2026-01-01T12:00:00");
  assert.equal(excelTime(44561.5,true),"2026-01-01T12:00:00");
  assert.equal(excelTime("29/02/2025"),"");
  assert.equal(excelTime("29/02/2024 9.03 WIB"),"2024-02-29T09:03:00");
  const f=file(cases);
  assert.equal(combineAnev([f],"2026-01-01T11:29").polres.total,0);
  assert.equal(combineAnev([f],"2026-01-01T11:30").polres.total,3);
  assert.throws(()=>combineAnev([f],"2026-02-29T12:00"),/valid/);
});

test("Historical resolution honors dated changes without relabeling the Excel status",()=>{
  for(const [tab,date] of [["Progres","Waktu (WIB)"],["Tindak lanjut","Disimpan (WIB)"]]){
    const closed=row("TEST","Selesai");
    closed[9]="2026-01-02";
    const f=file([closed],{[tab]:[["Nomor referensi",date,"Status lama","Status baru"],["TEST","2026-01-02 13:22","Diterima","Selesai"]]});
    const old=combineAnev([f],"2026-01-02T12:00").polres.items[0];
    assert.deepEqual([old.status,old.effective,old.state],["Selesai","Diterima","open"]);
    assert.equal(combineAnev([f],"2026-01-02T13:22").polres.done,1);
    assert.equal(combineAnev([file([closed])],"2026-01-02T12:00").polres.review,1);
  }
});

test("Merging never doubles references or assigns conflicting units by file order",()=>{
  const f=file(cases);
  const repeated=combineAnev([f,f]);
  assert.equal(repeated.polres.total,3);
  assert.equal(repeated.polda.total,1);
  assert.match(repeated.warnings[0],/berulang/);
  const conflict=file([row("UJI-002","Selesai","Polres Lain"),row("UJI-003","Selesai"),row("UJI-008","Ditolak")]);
  for(const files of [[f,conflict],[conflict,f]]){
    const result=combineAnev(files);
    assert.equal(result.polres.review,2);
    assert.equal(result.polres.total,3);
    assert.ok(result.warnings.some(t=>t.includes("dikeluarkan")));
  }
});
function render(report,scope){
  const pdf=complaintPdf(report,scope);
  const raw=new TextDecoder().decode(pdf.bytes);
  const strings=[...raw.matchAll(/<([a-f0-9]+)> Tj/gi)].map(m=>Buffer.from(m[1],"hex").toString("latin1"));
  assert.ok(raw.startsWith("%PDF-1.4"));
  assert.equal((raw.match(/\/Type \/Page /g)||[]).length,pdf.pages);
  return {...pdf,raw,refs:strings.filter(s=>s.startsWith("UJI-")).sort()};
}
test("Separate PDFs preserve references, scope, index and zero-unit rows",()=>{
  const data=combineAnev([file(cases)]);
  const regional=render(data.polres);
  assert.deepEqual(regional.refs,["UJI-003","UJI-004"]);
  assert.ok(regional.raw.includes("/Dest ["));
  assert.match(regional.filename,/Polres/);
  assert.deepEqual(render(data.polres,"done").refs,["UJI-002"]);
  assert.deepEqual(render(data.polres,"all").refs,["UJI-002","UJI-003","UJI-004"]);
  const provincial=render(data.polda);
  assert.deepEqual(provincial.refs,["UJI-001"]);
  assert.equal(provincial.pages,1);
  assert.match(provincial.filename,/Polda/);
  assert.throws(()=>complaintPdf(combineAnev([]).polda),/referensi/);
});

test("A multi-page index and long unit section keep one row per reference",()=>{
  const rows=Array.from({length:150},(_,i)=>row("UJI-"+i,"Diterima","Polres Uji "+Math.min(i,44)));
  const pdf=render(combineAnev([file(rows)]).polres);
  assert.ok(pdf.pages>4);
  assert.equal(pdf.refs.length,rows.length);
  assert.equal(new Set(pdf.refs).size,rows.length);
  assert.ok((pdf.raw.match(/\/Subtype \/Link/g)||[]).length>=45);
});

test("The two workspaces use distinct selectors, multiple Excel uploads and independent PDF buttons",()=>{
  const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const ids=[...html.matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const id of ["dailyMode","caseMode","dailyPanel","complaintPanel","pdfPolda","pdfPolres","caseQuery","caseCode"])assert.ok(ids.includes(id));
  assert.match(html,/id="caseInput"[^>]*multiple/);
  const ui=readFileSync(new URL("../complaint-ui.mjs",import.meta.url),"utf8");
  assert.doesNotMatch(ui,/\.innerHTML|localStorage|sessionStorage|fetch\(/);
  for(const [,id] of ui.matchAll(/\$\("([^"]+)"\)/g))assert.ok(ids.includes(id),id);
});
