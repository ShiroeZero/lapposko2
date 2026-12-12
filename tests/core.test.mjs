import test from "node:test";
import assert from "node:assert/strict";
import {parseCodes,normalizeDate,analyze,generatePolda,generatePolres} from "../core.mjs";

const roster=[
  {Satuan:"Polda Jawa Timur",Tingkat:"Polda","Laporan sendiri":1},
  {Satuan:"Polres Satu",Tingkat:"Polres",Polres:"Polres Satu","Laporan sendiri":1},
  {Satuan:"Polres Dua",Tingkat:"Polres",Polres:"Polres Dua","Laporan sendiri":0},
  {Satuan:"Polsek Gondang",Tingkat:"Polsek",Polres:"Polres Satu","Laporan sendiri":1},
  {Satuan:"Polsek Gondang",Tingkat:"Polsek",Polres:"Polres Dua","Laporan sendiri":0},
  {Satuan:"Polsek A",Tingkat:"Polsek",Polres:"Polres Satu","Laporan sendiri":0}
];
const make=(d,level,name,polres,code,id)=>({
  "Tanggal kegiatan":d,"Tanggal lapor (WIB)":d+" 08:29",
  "Tingkat":level,"Satuan":name,"Polres":polres||"","Kode":code,"ID laporan utama":id
});
const rows=[
  make("2026-12-12","Polda","Polda Jawa Timur","","QW6.3","p1"),
  make("2026-12-12","Polres","Polres Satu","Polres Satu","QW1.5","r1"),
  make("2026-12-12","Polsek","Polsek Gondang","Polres Satu","QW7.3","s1"),
  make("2026-12-12","Polsek","Polsek Gondang","Polres Satu","QW1.7","s1"),
  make("2026-12-11","Polsek","Polsek A","Polres Satu","QW5.4","s2")
];
test("parses only recorded codes, not invented requirements",()=>{
  assert.deepEqual(parseCodes("QW1.10; QW1.1 QW7.3 QW1.10"),["1.1","1.10","7.3"]);
});
test("date formats parse correctly",()=>{
  assert.equal(normalizeDate("2026-12-12"),"2026-12-12");
  assert.equal(normalizeDate("12/12/2026"),"2026-12-12");
});
test("all dates is default and aligns with file-wide roster",()=>{
  const r=analyze({dataRows:rows,rosterRows:roster});
  assert.equal(r.date,"all");
  assert.equal(r.selectedRows,5);
  assert.deepEqual(r.dates,["2026-12-11","2026-12-12"]);
  assert.equal(r.polsek.length,3);
  assert.equal(r.stats.polsekReported,2);
  assert.equal(r.stats.polsekNoReport,1);
  assert.equal(r.stats.polresNoReport,1);
  assert.equal(r.stats.poldaReports,1);
  assert.deepEqual(r.polsek.find(u=>u.polres==="Polres Satu"&&u.name==="Polsek Gondang").reported,["1.7","7.3"]);
  assert.equal(r.polsek.find(u=>u.polres==="Polres Satu"&&u.name==="Polsek Gondang").reportCount,1);
  assert.match(generatePolda(r),/Polda Jawa Timur \(6\.3\)/);
  assert.match(generatePolres(r),/Polres Dua/);
  assert.doesNotMatch(generatePolres(r),/subkode wajib.*belum/i);
});
test("date filtering does not reuse reports from other dates",()=>{
  const r=analyze({dataRows:rows,rosterRows:roster,date:"2026-12-12"});
  assert.equal(r.selectedRows,4);
  assert.equal(r.stats.polsekReported,1);
  assert.equal(r.stats.polsekNoReport,2);
  assert.match(generatePolres(r),/Polsek A/);
});
test("identical Polsek names in different Polres stay separated",()=>{
  const r=analyze({dataRows:rows,rosterRows:roster});
  const same=r.polsek.filter(u=>u.name==="Polsek Gondang");
  assert.equal(same.length,2);
  assert.equal(same.find(u=>u.polres==="Polres Satu").reportCount,1);
  assert.equal(same.find(u=>u.polres==="Polres Dua").reportCount,0);
});
test("no roster means cannot infer unseen units",()=>{
  const r=analyze({dataRows:rows,rosterRows:[]});
  assert.equal(r.hasRoster,false);
  assert.equal(r.stats.polresNoReport,0);
  assert.ok(r.warnings.some(w=>w.includes("Tidak ada daftar satuan")));
  assert.match(generatePolres(r),/Mohon izin mengingatkan Komandan, berdasarkan data pelaporan Quick Wins/);
});
test("discrepancies among Excel sheets surface as warnings",()=>{
  const changed=roster.map(u=>u.Satuan==="Polres Satu"?{...u,"Laporan sendiri":3}:u);
  const r=analyze({dataRows:rows,rosterRows:changed});
  assert.ok(r.warnings.some(w=>w.includes("perbedaan")));
  assert.equal(r.polres.find(u=>u.name==="Polres Satu").reportCount,1);
});

test("narasi mempertahankan pembuka, bentuk daftar, dan penutup asli",()=>{
  const r=analyze({dataRows:rows,rosterRows:roster,date:"2026-12-12"});
  const polda=generatePolda(r);
  const polres=generatePolres(r);
  assert.match(polda,/^Mohon izin mengingatkan Komandan, berdasarkan data pelaporan Quick Wins \(QW 1 s\.d\. QW 8\) hari Sabtu, 12\/12\/2026, hingga pukul 08:29 WIB,/);
  assert.match(polda,/\n\nPolda Jawa Timur \(6\.3\)\n\nMohon kiranya/);
  assert.match(polres,/\n\n2\. Polres Satu\n\* Polsek A — belum ada laporan sama sekali/);
  assert.match(polres,/\n\n1\. Polres Dua — belum ada laporan sama sekali\n\* Polsek Gondang — belum ada laporan sama sekali/);
  const originalEnd="Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.";
  assert.ok(polda.endsWith(originalEnd));
  assert.ok(polres.endsWith(originalEnd));
  assert.doesNotMatch(polres,/\n\nA\. POLRES|\n\nB\. POLSEK|Catatan:|PERINGATAN:/);
  assert.doesNotMatch(polda,/belum tercatat melaporkan subkode/);
});
