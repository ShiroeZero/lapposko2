import test from "node:test";
import assert from "node:assert/strict";
import {analyze} from "../core.mjs";
import {buildPdfReportModel,createPdfReport} from "../pdf-report.mjs";
import fs from "node:fs";
const make=(level,name,parent,code)=>({Tingkat:level,Satuan:name,Polres:parent||"",Polda:"Polda Jawa Timur",Kode:code,"Tanggal kegiatan":"2026-12-21","Tanggal lapor (WIB)":"2026-12-21 07:03","ID laporan utama":name+code,"Laporan sendiri":0});
function fixture(){
  const p=make("Polda","Polda Jawa Timur","","1.9");
  const r=make("Polres","Polres Alfa","Polres Alfa","6.1");
  const s=make("Polsek","Polsek Alfa","Polres Alfa","4.1");
  const r2=make("Polres","Polres Beta","Polres Beta","7.1");
  return analyze({dataRows:[p,r,s,r2],rosterRows:[p,r,s,r2,make("Polsek","Polsek Beta","Polres Beta",""),make("Polsek","Polsek Orphan","Polres Gamma","")],date:"2026-12-21",poldaReferenceCodes:["1.9","4.3"]});
}
test("PDF uses own level codes and all parent groups, including orphan units",()=>{
  const model=buildPdfReportModel(fixture());
  assert.deepEqual(model.polda[0].codes,["4.3"]);
  assert.deepEqual(model.groups[0].codes,["7.1"]);
  assert.deepEqual(model.groups[1].codes,["6.1"]);
  assert.deepEqual(model.groups[1].children[0].codes,["4.1"]);
  assert.equal(model.groups[2].children[0].name,"Polsek Orphan");
  assert.equal(model.time,"07.03");
  assert.equal(model.scope,"Senin, 21 Desember 2026");
});
test("PDF exclusion and hide Polsek settings apply without mutating result",()=>{
  const r=fixture();
  const model=buildPdfReportModel(r,{excludedCodes:new Set(["4.3","7.1"]),hidePolsek:true});
  assert.deepEqual(model.polda[0].codes,[]);
  assert.ok(model.groups.every(g=>g.children.length===0));
  assert.deepEqual(model.completePolres,["Polres Alfa"]);
  assert.deepEqual(r.polda[0].notObserved,["4.3"]);
});
test("PDF scales across dozens of pages, embeds fonts, and has valid xref",()=>{
  const r=fixture(), codes=Array.from({length:8},(_,i)=>Array.from({length:i===0?14:4},(_,j)=>(i+1)+"."+(j+1))).flat();
  r.polres=[];r.polsek=[];r.children=new Map();
  for(let i=0;i<39;i++){
    const name="Polres Uji "+String(i).padStart(2,"0");
    const u={level:"polres",name,notObserved:codes,rowCount:0,registered:true};
    const children=Array.from({length:17},(_,j)=>({name:"Polsek Uji "+i+"-"+j,level:"polsek",polres:name,notObserved:codes,rowCount:0,registered:true}));
    r.polres.push(u);r.polsek.push(...children);r.children.set(name.toLowerCase(),children);
  }
  const pdf=createPdfReport(r),doc=new TextDecoder().decode(pdf.bytes);
  assert.equal(pdf.model.groups.length,39);
  assert.equal(pdf.model.groups.flatMap(g=>g.children).length,663);
  assert.ok(pdf.pages>30);
  assert.equal(pdf.filename,"Laporan_Quick_Wins_Polda_Jatim_21-12-2026_0703.pdf");
  const xref=Number(doc.match(/startxref\n(\d+)/)[1]);
  assert.equal(doc.slice(xref,xref+4),"xref");
  const entries=doc.slice(xref).split("\n").slice(3,3+Number(doc.slice(xref).split("\n")[1].split(" ")[1])-1);
  entries.forEach((line,i)=>assert.ok(doc.slice(Number(line.slice(0,10))).startsWith((i+1)+" 0 obj")));
  assert.match(doc,/\/FontFile2/);
  assert.match(doc,/\/MediaBox \[0 0 595\.28 841\.89\]/);
});
test("PDF is available globally and pre-cached by the service worker",()=>{
  const html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8");
  const app=fs.readFileSync(new URL("../app.js",import.meta.url),"utf8");
  const sw=fs.readFileSync(new URL("../sw.js",import.meta.url),"utf8");
  assert.match(html,/id="downloadPdfBtn"/);
  assert.match(app,/createPdfReport\(result,\{excludedCodes:excludedNarrativeCodes,hidePolsek:hidePolsekInNarrative\}\)/);
  assert.match(sw,/pdf-report\.mjs\?v=pdf-status-20261221/);
  assert.match(sw,/pdf-fonts\.mjs\?v=pdf-20261221/);
});

const pdfHex=s=>Buffer.from(s,"ascii").toString("hex");
test("PDF uses the approved completion sentence and does not print operator filter settings",()=>{
  const r=fixture();
  const pdf=createPdfReport(r,{excludedCodes:new Set(["4.3"]),hidePolsek:true});
  const doc=new TextDecoder().decode(pdf.bytes);
  assert.ok(doc.includes(pdfHex("Belum terdapat Polres yang seluruh subkodenya sudah dilaporkan.")));
  assert.ok(!doc.includes(pdfHex("subkode pembanding laporan sendirinya")));
  assert.ok(!doc.includes(pdfHex("dikecualikan sesuai pengaturan")));
  assert.ok(!doc.includes(pdfHex("disembunyikan sesuai pengaturan")));
  assert.deepEqual(pdf.model.polda[0].codes,[]);
  assert.equal(pdf.model.groups.length,2);
  assert.ok(pdf.model.groups.every(g=>g.children.length===0));
});
test("Verified zero reports get a red bold note beneath the name, without changing missing codes",()=>{
  const p=make("Polda","Polda Jawa Timur","","1.9");
  const r=make("Polres","Polres Aktif","Polres Aktif","6.1");
  const partial=make("Polsek","Polsek Sebagian","Polres Tanpa Laporan Sendiri","4.1");
  const s=make("Polsek","Polsek Aktif","Polres Aktif","4.2");
  const none=make("Polsek","Polsek Uji Kosong","Polres Aktif","");
  const parent=make("Polres","Polres Tanpa Laporan Sendiri","Polres Tanpa Laporan Sendiri","");
  const empty=make("Polres","Polres Kosong","Polres Kosong","");
  const r0=analyze({dataRows:[p,r,partial,s],rosterRows:[p,r,partial,s,none,parent,empty],date:"2026-12-21",poldaReferenceCodes:["1.9","4.3"]});
  const pdf=createPdfReport(r0);
  const active=pdf.model.groups.find(g=>g.name==="Polres Aktif");
  assert.equal(active.absenceNote,"");
  assert.equal(active.children.find(c=>c.name===none.Satuan).absenceNote,"belum ada laporan sama sekali");
  assert.deepEqual(active.children.find(c=>c.name===none.Satuan).codes,["4.1","4.2"]);
  const parentRow=pdf.model.groups.find(g=>g.name===parent.Satuan);
  assert.equal(parentRow.absenceNote,"belum ada laporan sendiri");
  assert.equal(parentRow.children.find(c=>c.name===partial.Satuan).absenceNote,"");
  assert.equal(pdf.model.groups.find(g=>g.name===empty.Satuan).absenceNote,"belum ada laporan sama sekali");
  const doc=new TextDecoder().decode(pdf.bytes);
  const textCommands=doc.match(/BT \/F2 [^\n]+ Tj ET/g)||[];
  assert.ok(textCommands.some(s=>s.includes("0.647 0.176 0.176 rg")&&s.includes(pdfHex("belum ada laporan sama sekali"))));
  assert.ok(textCommands.some(s=>s.includes("1 0.702 0.702 rg")&&s.includes(pdfHex("belum ada laporan sendiri"))));
  assert.ok(textCommands.some(s=>s.includes("1 0.702 0.702 rg")&&s.includes(pdfHex("belum ada laporan sama sekali"))));
});
test("Unknown Excel counts and registered units with actual rows are never called zero-report units",()=>{
  const r=fixture();
  r.date="all";
  const u=r.polsek.find(s=>s.name==="Polsek Beta");
  u.excelOwn={state:"blank",value:null};
  const model=buildPdfReportModel(r);
  assert.equal(model.groups.find(g=>g.name==="Polres Beta").children.find(s=>s.name===u.name).absenceNote,"");
  const orphan=r.polsek.find(s=>s.name==="Polsek Orphan");
  orphan.reportCount=0;
  orphan.rowCount=1;
  const withRow=buildPdfReportModel(r);
  assert.equal(withRow.groups.find(g=>g.name==="Polres Gamma").children.find(s=>s.name===orphan.name).absenceNote,"");
});
