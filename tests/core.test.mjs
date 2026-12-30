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
  assert.doesNotMatch(generatePolres(r),/- Polsek Kosong — belum ada laporan sama sekali/);
  assert.ok(r.warnings.some(w=>w.includes("kosong")));
});

test("observed-only codes come from exactly the selected Excel dates",()=>{
  const all=evaluate("all");
  const day=evaluate("2026-12-12");
  assert.deepEqual(all.observedCodes.polda,["1.7","6.3"]);
  assert.deepEqual(day.observedCodes.polda,["1.7","6.3"]);
  assert.deepEqual(day.observedCodes.polres,["1.5"]);
  assert.deepEqual(day.observedCodes.polsek,["3.1","5.4","7.1"]);
  assert.ok(!day.polda[0].notObserved.includes("2.2"));
  assert.ok(!day.polda[0].notObserved.includes("8.4"));
  assert.deepEqual(day.polda[0].notObserved,[]);
});
test("Polda narration lists only absent codes, never reported codes",()=>{
  const r=evaluate("2026-12-12");
  const nar=generatePolda(r);
  assert.match(nar,/^Mohon izin mengingatkan Komandan, terkait pelaporan Quick Wins \(QW 1 s\.d\. QW 8\) hari Sabtu, 12\/12\/2026, hingga pukul 09\.12 WIB,/);
  assert.match(nar,/Rincian kode yang belum dilaporkan pada tingkat Polda belum dapat dipastikan/);
  assert.doesNotMatch(nar,/Polda Jawa Timur \(1\.7|Polda Jawa Timur \(6\.3/);
  assert.doesNotMatch(nar,/subkode wajib|pembanding sementara/i);
  const closing="Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.";
  assert.ok(nar.endsWith(closing));
});
test("Polres/Polsek narrative formats missing codes in original numbered hierarchy",()=>{
  const r=evaluate("2026-12-12");
  const nar=generatePolres(r);
  assert.match(nar,/\n\n1\. Polres Alfa\n- Polsek Gondang \(7\.1\)\n- Polsek Kosong \(3\.1 5\.4 7\.1\) — belum ada laporan sama sekali/);
  assert.match(nar,/\n\n2\. Polres Beta \(1\.5\) — belum ada laporan sendiri\n- Polsek Kawi \(3\.1 5\.4\)/);
  assert.match(nar,/- Polsek Lama \(3\.1 5\.4 7\.1\) — belum ada laporan sama sekali/);
  assert.doesNotMatch(nar,/A\. POLRES|B\. POLSEK|- Polsek Gondang \(3\.1/);
});
test("Polda with no records still has a source-derived missing-code narrative",()=>{
  const withoutPolda=rows.filter(r=>r.Tingkat!=="Polda");
  const changed=roster.map(r=>r.Satuan==="Polda Jawa Timur"?{...r,"Laporan sendiri":0,"Laporan jajaran":4}:r);
  const r=analyze({dataRows:withoutPolda,rosterRows:changed,summaryRows:[],date:"2026-12-12"});
  assert.deepEqual(r.polda[0].notObserved,[]);
  assert.match(generatePolda(r),/Polda Jawa Timur — belum ada laporan sendiri/);
  assert.match(generatePolda(r),/belum dapat dipastikan/);
});
test("no roster -> no unjustified claims about absent Polres",()=>{
  const r=analyze({dataRows:rows,rosterRows:[],summaryRows:[],date:"all"});
  assert.equal(r.hasRoster,false);
  assert.match(generatePolres(r),/Rincian Polres dan Polsek belum tersedia/);
});
test("zero, empty and unavailable keep separate meanings; no invented code when universe is empty",()=>{
  assert.deepEqual(numericField({"Laporan sendiri":0},"Laporan sendiri"),{state:"number",value:0});
  assert.deepEqual(numericField({"Laporan sendiri":""},"Laporan sendiri"),{state:"blank",value:null});
  assert.deepEqual(numericField({},"Laporan sendiri"),{state:"unavailable",value:null});
  assert.deepEqual(numericField({"Laporan sendiri":"N/A"},"Laporan sendiri"),{state:"invalid",value:null});
  const r=analyze({dataRows:[report("2026-12-12","Polda","Polda Jawa Timur","","","Z1")],rosterRows:[roster[0]],summaryRows:[],date:"all"});
  assert.deepEqual(r.observedCodes.polda,[]);
  assert.deepEqual(r.polda[0].notObserved,[]);
});
test("same Polsek name across different Polres is counted distinctly",()=>{
  const extra=[...roster,{Satuan:"Polsek Gondang",Tingkat:"Polsek",Polda:"Polda Jawa Timur",Polres:"Polres Beta","Laporan sendiri":0}];
  const r=evaluate("all",extra);
  const arr=r.polsek.filter(u=>u.name==="Polsek Gondang");
  assert.equal(arr.length,2);
  assert.equal(arr.find(u=>u.polres==="Polres Alfa").reportCount,1);
  assert.equal(arr.find(u=>u.polres==="Polres Beta").reportCount,0);
});
test("unit reported codes and missing codes do not intersect",()=>{
  const r=evaluate("all");
  for(const unit of [...r.polda,...r.polres,...r.polsek]){
    const seen=new Set(unit.reported);
    assert.ok(unit.notObserved.every(c=>!seen.has(c)));
  }
});

test("narasi WhatsApp murni, tanpa istilah teknis atau kalimat buatan",()=>{
  const r=evaluate("2026-12-12");
  const polda=generatePolda(r),polres=generatePolres(r);
  for(const narrative of [polda,polres]){
    assert.match(narrative,/^Mohon izin mengingatkan Komandan, terkait pelaporan Quick Wins/);
    assert.doesNotMatch(narrative,/\bsubkode\b|berdasarkan data|file sumber|pembanding|Excel|\bAI\b|kecerdasan buatan/i);
    assert.match(narrative,/hingga pukul 09\.12 WIB,/);
    assert.ok(narrative.endsWith("Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan."));
  }
  assert.match(polda,/Rincian kode yang belum dilaporkan pada tingkat Polda belum dapat dipastikan/);
  assert.match(polres,/\n- Polsek Gondang \(7\.1\)/);
});

test("narasi tidak menampilkan Polsek lengkap dan tetap menyertakan kode Polsek belum lengkap",()=>{
  const dt="2026-12-12";
  const input=[
    report(dt,"Polda","Polda Jawa Timur","","QW1.7","p"),
    report(dt,"Polres","Polres Alfa","Polres Alfa","QW1.7","r1"),
    report(dt,"Polres","Polres Beta","Polres Beta","QW1.7","r2"),
    report(dt,"Polsek","Polsek Lengkap","Polres Alfa","QW1.7","s1"),
    report(dt,"Polsek","Polsek Lengkap","Polres Alfa","QW3.1","s1"),
    report(dt,"Polsek","Polsek Kurang","Polres Alfa","QW1.7","s2"),
    report(dt,"Polsek","Polsek Lengkap Dua","Polres Beta","QW1.7","s3"),
    report(dt,"Polsek","Polsek Lengkap Dua","Polres Beta","QW3.1","s3")
  ];
  const inventory=[
    {Tingkat:"Polda",Satuan:"Polda Jawa Timur",Polda:"Polda Jawa Timur","Laporan sendiri":1},
    {Tingkat:"Polres",Satuan:"Polres Alfa",Polres:"Polres Alfa","Laporan sendiri":1},
    {Tingkat:"Polres",Satuan:"Polres Beta",Polres:"Polres Beta","Laporan sendiri":1},
    {Tingkat:"Polsek",Satuan:"Polsek Lengkap",Polres:"Polres Alfa","Laporan sendiri":1},
    {Tingkat:"Polsek",Satuan:"Polsek Kurang",Polres:"Polres Alfa","Laporan sendiri":1},
    {Tingkat:"Polsek",Satuan:"Polsek Lengkap Dua",Polres:"Polres Beta","Laporan sendiri":1}
  ];
  const result=analyze({dataRows:input,rosterRows:inventory,date:dt});
  assert.deepEqual(result.polsek.find(x=>x.name==="Polsek Kurang").notObserved,["3.1"]);
  assert.deepEqual(result.polsek.find(x=>x.name==="Polsek Lengkap").notObserved,[]);
  const narrative=generatePolres(result);
  assert.match(narrative,/\n\n1\. Polres Alfa\n- Polsek Kurang \(3\.1\)\n\n/);
  assert.doesNotMatch(narrative,/Polsek Lengkap/);
  assert.doesNotMatch(narrative,/Polres Beta/);
});

test("Polsek rows use hyphen, Polres retain numbering and unchanged missing-code content",()=>{
  const narrative=generatePolres(evaluate("2026-12-12"));
  assert.match(narrative,/\n\n1\. Polres Alfa\n- Polsek Gondang \(7\.1\)/);
  assert.match(narrative,/\n- Polsek Kosong \(3\.1 5\.4 7\.1\) — belum ada laporan sama sekali/);
  assert.match(narrative,/\n\n2\. Polres Beta/);
  assert.doesNotMatch(narrative,/\n\* Polsek/);
});



test("QW 1.9–1.14 are not excluded from unit narratives",()=>{
 const data=[
  report("2026-12-12","Polda","Polda Jawa Timur","","QW1.9","P1"),
  report("2026-12-12","Polres","Polres Alfa","Polres Alfa","QW1.9","R1"),
  report("2026-12-12","Polres","Polres Beta","Polres Beta","QW1.14","R2"),
  report("2026-12-12","Polsek","Polsek Satu","Polres Alfa","QW1.9","S1"),
  report("2026-12-12","Polsek","Polsek Dua","Polres Beta","QW1.14","S2")
 ];
 const rosterRows=[
  {Tingkat:"Polda",Satuan:"Polda Jawa Timur",Polda:"Polda Jawa Timur","Laporan sendiri":1},
  {Tingkat:"Polres",Satuan:"Polres Alfa",Polres:"Polres Alfa","Laporan sendiri":1},
  {Tingkat:"Polres",Satuan:"Polres Beta",Polres:"Polres Beta","Laporan sendiri":1},
  {Tingkat:"Polsek",Satuan:"Polsek Satu",Polres:"Polres Alfa","Laporan sendiri":1},
  {Tingkat:"Polsek",Satuan:"Polsek Dua",Polres:"Polres Beta","Laporan sendiri":1}
 ];
 const r=analyze({dataRows:data,rosterRows,date:"2026-12-12"});
 assert.match(generatePolres(r),/1\.14/);
 assert.match(generatePolres(r),/1\.9/);
 assert.doesNotMatch(generatePolda(r),/1\.14/);
 assert.deepEqual(r.observedCodes.polda,["1.9"]);
 assert.deepEqual(r.observedCodes.polres,["1.9","1.14"]);
});


test("Friday checklist lists all 35 scheduled codes even if the file only contains Propam codes",()=>{
  const date="2026-12-18";
  const input=[report(date,"Polres","Polres Alfa","Polres Alfa","6.1","R1")];
  const r=analyze({dataRows:input,rosterRows:roster,date,comparison:"schedule"});
  const expected=["1.5","1.6","1.9","1.10","1.11","1.12","1.13","1.14","2.1","2.2","2.3","2.4","3.1","3.2","3.3","3.4","4.1","4.2","4.3","4.4","5.1","5.2","5.3","5.4","6.1","6.2","6.3","7.1","7.2","7.3","7.4","8.1","8.2","8.3","8.4"];
  assert.deepEqual(r.comparisonCodes.polda,expected);
  assert.deepEqual(r.comparisonCodes.polres,expected);
  assert.deepEqual(r.comparisonCodes.polsek,expected);
  assert.deepEqual(r.observedCodes.polsek,[]);
  assert.deepEqual(r.polda[0].notObserved,expected);
  assert.deepEqual(r.polsek[0].notObserved,expected);
  assert.deepEqual(r.polres[0].notObserved,expected.filter(c=>c!=="6.1"));
  assert.ok(generatePolda(r).includes("("+expected.join(" ")+")"));
  assert.ok(generatePolres(r).includes("- Polsek Kosong ("+expected.join(" ")+")"));
  assert.ok(!generatePolres(r,"Polres Alfa",{hidePolsek:true}).includes("6.1"));
  const options={excludedCodes:expected};
  assert.doesNotMatch(generatePolda(r,options),/Polda Jawa Timur \(/);
  assert.doesNotMatch(generatePolres(r,"",options),/Polsek Kosong/);
});
test("schedule comparison changes by weekday and retains observed-only mode for filtered Excel",()=>{
  const saturday=evaluate("2026-12-12");
  const r=analyze({dataRows:rows,rosterRows:roster,date:"2026-12-12",comparison:"schedule"});
  assert.ok(r.comparisonCodes.polsek.includes("1.7"));
  assert.ok(!r.comparisonCodes.polsek.includes("1.5"));
  assert.ok(r.comparisonCodes.polsek.includes("4.4"));
  assert.ok(r.comparisonCodes.polsek.includes("8.4"));
  assert.deepEqual(r.observedCodes,saturday.observedCodes);
  assert.equal(r.selectedRows,saturday.selectedRows);
  const observed=analyze({dataRows:rows,rosterRows:roster,date:"2026-12-12",comparison:"observed"});
  assert.deepEqual(observed.polsek[0].notObserved,saturday.polsek[0].notObserved);
});

test("all three reporting levels keep independent code sets, even with completely different codes",()=>{
 const date="2026-12-18";
 const data=[report(date,"Polda","Polda Jawa Timur","","1.11","p1"),
   report(date,"Polres","Polres Alfa","Polres Alfa","6.1","r1"),
   report(date,"Polsek","Polsek Gondang","Polres Alfa","7.3","s1")];
 const r=analyze({dataRows:data,rosterRows:roster,date,comparison:"observed"});
 assert.deepEqual(r.observedCodes,{polda:["1.11"],polres:["6.1"],polsek:["7.3"]});
 assert.deepEqual(r.polda[0].notObserved,[]);
 assert.deepEqual(r.polres.find(u=>u.name==="Polres Beta").notObserved,["6.1"]);
 assert.deepEqual(r.polsek.find(u=>u.name==="Polsek Kosong").notObserved,["7.3"]);
 assert.doesNotMatch(generatePolda(r),/6\.1|7\.3|lengkap semua/);
 assert.match(generatePolda(r),/belum dapat dipastikan/);
 assert.match(generatePolres(r),/Polsek Kosong \(7\.3\)/);
 assert.doesNotMatch(generatePolres(r),/Polsek Kosong \(6\.1/);
});

test("Polda historical reference is scheduled and isolated from other levels",async()=>{
 const {POLDA_HISTORY_CODES}=await import("../core.mjs");
 const date="2026-12-18";
 const data=[report(date,"Polda","Polda Jawa Timur","","1.11","p1"),
   report(date,"Polda","Polda Jawa Timur","","6.3","p2"),
   report(date,"Polres","Polres Alfa","Polres Alfa","7.1","r1"),
   report(date,"Polsek","Polsek Gondang","Polres Alfa","7.3","s1")];
 const r=analyze({dataRows:data,rosterRows:roster,date,poldaReferenceCodes:POLDA_HISTORY_CODES});
 assert.deepEqual(r.observedCodes.polda,["1.11","6.3"]);
 assert.equal(r.comparisonCodes.polda.length,18);
 assert.equal(r.polda[0].notObserved.length,16);
 assert.ok(r.polda[0].notObserved.includes("4.1"));
 assert.ok(r.polda[0].notObserved.includes("8.4"));
 assert.ok(!r.polda[0].notObserved.includes("1.7"));
 assert.ok(!r.polda[0].notObserved.some(code=>code.startsWith("7.")));
 assert.match(generatePolda(r),/Polda Jawa Timur \(1\.9 1\.10/);
 assert.doesNotMatch(generatePolda(r),/belum dapat dipastikan|7\.1|7\.3/);
 assert.doesNotMatch(generatePolda(r,{excludedCodes:["4.1","8.4"]}),/\b4\.1\b|\b8\.4\b/);
 assert.deepEqual(r.comparisonCodes.polres,["7.1"]);
 assert.deepEqual(r.comparisonCodes.polsek,["7.3"]);
});

test("Friday SPKT only changes the historical checklist, preserving separately observed unit reports",async()=>{
 const {POLDA_HISTORY_CODES}=await import("../core.mjs");
 function sample(date){
   return analyze({dataRows:[
    report(date,"Polda","Polda Jawa Timur","","1.10","P1"),
    report(date,"Polda","Polda Jawa Timur","","4.2","P2"),
    report(date,"Polres","Polres Alfa","Polres Alfa","4.3","R1"),
    report(date,"Polsek","Polsek Gondang","Polres Alfa","7.1","S1")
   ],date,rosterRows:roster,poldaReferenceCodes:POLDA_HISTORY_CODES});
 }
 for(const date of ["2026-12-31","2027-01-01","2027-01-02"]){
  const r=sample(date);
  assert.deepEqual(r.observedCodes.polda,["1.10","4.2"]);
  assert.deepEqual(r.comparisonCodes.polres,["4.3"]);
  assert.deepEqual(r.comparisonCodes.polsek,["7.1"]);
  assert.deepEqual(r.polda[0].notObserved.filter(k=>/^4\.[123]$/.test(k)),date==="2027-01-01"?["4.1","4.3"]:[]);
  assert.ok(r.polda[0].notObserved.includes("4.4"));
 }
});
