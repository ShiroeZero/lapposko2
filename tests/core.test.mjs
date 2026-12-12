import test from "node:test";
import assert from "node:assert/strict";
import {analyze,normalizeDate,numericField,parseCodes,generatePolda,generatePolres} from "../core.mjs";

// Synthetic unit fixtures — do not contain real personnel or unpublished Posko data.
const report=(date,level,name,parent,code,id)=>({
  "Tanggal kegiatan":date,"Tanggal lapor (WIB)":date+" 09:12",
  "Satuan":name,"Tingkat":level,"Polda":"Polda Jawa Timur",
  "Polres":parent||"","Polsek":level==="Polsek"?name:"",
  "Kode":code,"ID laporan utama":id
});
const rows=[
  report("2026-12-12","Polda","Polda Jawa Timur","","QW1.7","P1"),
  report("2026-12-12","Polda","Polda Jawa Timur","","QW6.3","P2"),
  report("2026-12-12","Polres","Polres Alfa","Polres Alfa","QW1.5","R1"),
  report("2026-12-12","Polsek","Polsek Gondang","Polres Alfa","QW3.1","S1"),
  report("2026-12-12","Polsek","Polsek Gondang","Polres Alfa","QW5.4","S1"),
  report("2026-12-12","Polsek","Polsek Kawi","Polres Beta","QW7.1","B1"),
  report("2026-12-11","Polsek","Polsek Lama","Polres Beta","QW2.2","L1")
];
const roster=[
 {Satuan:"Polda Jawa Timur",Tingkat:"Polda",Polda:"Polda Jawa Timur","Laporan sendiri":2,"Laporan jajaran":6,"Baris sendiri":2,"Baris jajaran":7},
 {Satuan:"Polres Alfa",Tingkat:"Polres",Polda:"Polda Jawa Timur",Polres:"Polres Alfa","Laporan sendiri":1,"Laporan jajaran":2,"Baris sendiri":1,"Baris jajaran":3},
 {Satuan:"Polres Beta",Tingkat:"Polres",Polda:"Polda Jawa Timur",Polres:"Polres Beta","Laporan sendiri":0,"Laporan jajaran":2,"Baris sendiri":0,"Baris jajaran":2},
 {Satuan:"Polsek Gondang",Tingkat:"Polsek",Polda:"Polda Jawa Timur",Polres:"Polres Alfa","Laporan sendiri":1,"Laporan jajaran":1,"Baris sendiri":2,"Baris jajaran":2},
 {Satuan:"Polsek Kosong",Tingkat:"Polsek",Polda:"Polda Jawa Timur",Polres:"Polres Alfa","Laporan sendiri":0,"Laporan jajaran":0,"Baris sendiri":0,"Baris jajaran":0},
 {Satuan:"Polsek Kawi",Tingkat:"Polsek",Polda:"Polda Jawa Timur",Polres:"Polres Beta","Laporan sendiri":1,"Laporan jajaran":1,"Baris sendiri":1,"Baris jajaran":1},
 {Satuan:"Polsek Lama",Tingkat:"Polsek",Polda:"Polda Jawa Timur",Polres:"Polres Beta","Laporan sendiri":1,"Laporan jajaran":1,"Baris sendiri":1,"Baris jajaran":1}
];
const summary=[
 {Tingkat:"Polda","Satuan aktif":1,"Satuan dengan laporan":1,"Satuan tanpa laporan":0},
 {Tingkat:"Polres","Satuan aktif":2,"Satuan dengan laporan":2,"Satuan tanpa laporan":0},
 {Tingkat:"Polsek","Satuan aktif":4,"Satuan dengan laporan":3,"Satuan tanpa laporan":1}
];
const evaluate=(date="all",whichRoster=roster)=>analyze({dataRows:rows,rosterRows:whichRoster,summaryRows:summary,date});

test("Excel codes are recorded, never assumed missing mandatory codes",()=>{
  assert.deepEqual(parseCodes("QW1.10 QW1.1 QW7.3 QW1.10"),["1.1","1.10","7.3"]);
  const r=evaluate();
  assert.deepEqual(r.polda[0].reported,["1.7","6.3"]);
  assert.ok(r.polsek.every(u=>!Object.hasOwn(u,"missing")));
});
test("normalizes dates with stable Indonesian Friday/Saturday boundaries",()=>{
  assert.equal(normalizeDate("12/12/2026"),"2026-12-12");
  assert.equal(normalizeDate("2026-12-11"),"2026-12-11");
});
test("exact Posko Laporan jajaran semantics include own plus descendants",()=>{
  const r=evaluate();
  const beta=r.polres.find(u=>u.name==="Polres Beta");
  assert.equal(beta.reportCount,0);
  assert.equal(beta.branchCount,2);
  assert.equal(r.polda[0].reportCount,2);
  assert.equal(r.polda[0].branchCount,6);
  assert.equal(r.stats.polresOwnMissing,1);
  assert.equal(r.stats.polresBranchMissing,0);
  assert.equal(r.summary.find(s=>s.level==="polres").branchReported,2);
  assert.equal(r.summary.find(s=>s.level==="polres").ownReported,1);
  assert.equal(r.warnings.some(w=>w.includes("Ringkasan satuan Excel berbeda")),false);
});
test("duplicate code rows with identical report ID are one report, but two activity rows",()=>{
  const r=evaluate();
  const g=r.polsek.find(u=>u.name==="Polsek Gondang");
  assert.equal(g.reportCount,1);
  assert.equal(g.rowCount,2);
  assert.deepEqual(g.reported,["3.1","5.4"]);
  assert.equal(r.selectedRows,7);
});
test("slicing the date excludes previous-date reports",()=>{
  const r=evaluate("2026-12-12");
  assert.equal(r.selectedRows,6);
  assert.equal(r.stats.polsekOwnMissing,2);
  assert.equal(r.polsek.find(u=>u.name==="Polsek Lama").reportCount,0);
  assert.equal(r.polres.find(u=>u.name==="Polres Beta").branchCount,1);
});
test("numeric zero is not equivalent to blank, missing, or invalid",()=>{
  assert.deepEqual(numericField({"Laporan sendiri":0},"Laporan sendiri"),{state:"number",value:0});
  assert.deepEqual(numericField({"Laporan sendiri":""},"Laporan sendiri"),{state:"blank",value:null});
  assert.deepEqual(numericField({},"Laporan sendiri"),{state:"unavailable",value:null});
  assert.deepEqual(numericField({"Laporan sendiri":"Tidak tersedia"},"Laporan sendiri"),{state:"invalid",value:null});
});
test("unknown roster counts are not accused as definitely absent",()=>{
  const broken=roster.map(u=>u.Satuan==="Polsek Kosong"?{...u,"Laporan sendiri":""}:u);
  const r=evaluate("all",broken);
  assert.doesNotMatch(generatePolres(r),/\* Polsek Kosong — belum ada laporan sama sekali/);
  assert.ok(r.warnings.some(w=>w.includes("kosong")));
});
test("render correct original WhatsApp introduction, numbering, and exact closing",()=>{
  const r=evaluate("2026-12-12");
  const polda=generatePolda(r);
  const polres=generatePolres(r);
  assert.match(polda,/berikut hasil pemeriksaan kekurangan pelaporan tingkat Polda Jawa Timur/);
  assert.doesNotMatch(polres,/Polda Jawa Timur \(1\.7 6\.3\)/);
  assert.match(polres,/\n\n1\. Polres Alfa\n\* Polsek Kosong — belum ada laporan sama sekali/);
  assert.match(polres,/\n\n2\. Polres Beta — belum ada laporan sendiri/);
  assert.match(polres,/\* Polsek Lama — belum ada laporan sama sekali/);
  const tail="Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.";
  assert.match(generatePolda(r),/Subkode yang belum dilaporkan tidak dapat ditentukan/);
  assert.ok(polda.endsWith(tail));
  assert.ok(polres.endsWith(tail));
  assert.doesNotMatch(polres,/\n\nA\. POLRES|\n\nB\. POLSEK|subkode wajib.*belum/);
});
test("no roster -> no unjustified absent-unit narrative",()=>{
  const r=analyze({dataRows:rows,rosterRows:[],summaryRows:[],date:"all"});
  assert.equal(r.hasRoster,false);
  assert.match(generatePolres(r),/Rincian satuan yang belum melapor tidak dapat ditentukan/);
  assert.ok(r.warnings.some(x=>x.includes("tidak tersedia")));
});
test("names shared across Polres stay distinct",()=>{
  const more=[
    ...roster,
    {Satuan:"Polsek Gondang",Tingkat:"Polsek",Polda:"Polda Jawa Timur",Polres:"Polres Beta","Laporan sendiri":0}
  ];
  const r=evaluate("all",more);
  const matches=r.polsek.filter(u=>u.name==="Polsek Gondang");
  assert.equal(matches.length,2);
  assert.equal(matches.find(u=>u.polres==="Polres Alfa").reportCount,1);
  assert.equal(matches.find(u=>u.polres==="Polres Beta").reportCount,0);
});

test("narasi Polda hanya memuat unit yang benar-benar belum melapor",()=>{
  const raw=roster.map(u=>u.Satuan==="Polda Jawa Timur"?{...u,"Laporan sendiri":0,"Laporan jajaran":4}:u);
  const withoutPoldaRows=rows.filter(u=>u.Tingkat!=="Polda");
  const r=analyze({dataRows:withoutPoldaRows,rosterRows:raw,summaryRows:[],date:"2026-12-12"});
  const text=generatePolda(r);
  assert.match(text,/berikut rincian tingkat Polda Jawa Timur yang belum tercatat mengirim laporan sendiri/);
  assert.match(text,/\n\n1\. Polda Jawa Timur — belum ada laporan sendiri\n\n/);
  assert.doesNotMatch(text,/1\.7 6\.3|subkode tercatat/);
});
test("tidak boleh mengarang kekurangan subkode Polda dari subkode yang sudah dilaporkan",()=>{
  const r=evaluate("all");
  assert.deepEqual(r.polda[0].reported,["1.7","6.3"]);
  assert.match(generatePolda(r),/Subkode yang belum dilaporkan tidak dapat ditentukan/);
});

test("Polda reminder is never blank when Polda has reports but mandatory-code source is absent",()=>{
  const result=evaluate("all");
  const narrative=generatePolda(result);
  assert.ok(narrative.length>200);
  assert.match(narrative,/1\. Polda Jawa Timur — tidak ditemukan satuan tingkat Polda yang sama sekali belum melapor/);
  assert.doesNotMatch(narrative,/Polda Jawa Timur \(1\.7 6\.3\)/);
  assert.match(narrative,/Mohon kiranya dilakukan pengecekan dan konfirmasi/);
});
test("Polres reminder does not disappear when roster sheet is absent",()=>{
  const result=analyze({dataRows:rows,rosterRows:[],summaryRows:[],date:"2026-12-12"});
  const narrative=generatePolres(result);
  assert.match(narrative,/Rincian satuan yang belum melapor tidak dapat ditentukan/);
  assert.doesNotMatch(narrative,/Polsek Kosong — belum ada laporan sama sekali/);
});
