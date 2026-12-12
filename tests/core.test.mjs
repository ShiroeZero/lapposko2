import test from "node:test";
import assert from "node:assert/strict";
import {parseCodes,normalizeDate,analyze,generatePolda,generatePolres} from "../core.mjs";

const roster = [
  {Satuan:"Polda Jawa Timur",Tingkat:"Polda",Polda:"Polda Jawa Timur"},
  {Satuan:"Polres Contoh",Tingkat:"Polres",Polres:"Polres Contoh"},
  {Satuan:"Polsek A",Tingkat:"Polsek",Polres:"Polres Contoh",Polsek:"Polsek A"},
  {Satuan:"Polsek B",Tingkat:"Polsek",Polres:"Polres Contoh",Polsek:"Polsek B"}
];
const date="2026-12-12";
const rows=[
  {"Tanggal kegiatan":date,"Tanggal lapor (WIB)":"2026-12-12 08:29","Satuan":"Polda Jawa Timur",Tingkat:"Polda",Kode:"QW1.7","ID laporan utama":"p1"},
  {"Tanggal kegiatan":date,"Tanggal lapor (WIB)":"2026-12-12 08:28","Satuan":"Polres Contoh",Tingkat:"Polres",Polres:"Polres Contoh",Kode:"QW1.5","ID laporan utama":"r1"},
  {"Tanggal kegiatan":date,"Tanggal lapor (WIB)":"2026-12-12 08:27","Satuan":"Polsek A",Tingkat:"Polsek",Polres:"Polres Contoh",Polsek:"Polsek A",Kode:"QW1.6","ID laporan utama":"s1"},
  {"Tanggal kegiatan":date,"Tanggal lapor (WIB)":"2026-12-12 08:27","Satuan":"Polsek A",Tingkat:"Polsek",Polres:"Polres Contoh",Polsek:"Polsek A",Kode:"QW3.1","ID laporan utama":"s1"}
];
const rules={polda:"1.7 6.3",polres:"1.5 2.2",polsek:"1.6 3.1"};
test("normalisasi subkode tidak mencampur 1.1 dan 1.10",()=>{
  assert.deepEqual(parseCodes("QW1.10, QW1.1; QW7.3 QW1.10"),["1.1","1.10","7.3"]);
});
test("normalisasi tanggal YYYY-MM-DD dan DD/MM/YYYY",()=>{
  assert.equal(normalizeDate("2026-12-12"),date);
  assert.equal(normalizeDate("12/12/2026"),date);
});
test("polda, polres dan polsek dipisah; roster menemukan satuan tanpa laporan",()=>{
  const result=analyze({dataRows:rows,rosterRows:roster,date,rules});
  assert.equal(result.polda.length,1);
  assert.equal(result.polres.length,1);
  assert.equal(result.polsek.length,2);
  assert.deepEqual(result.polda[0].missing,["6.3"]);
  assert.deepEqual(result.polres[0].missing,["2.2"]);
  assert.equal(result.polsek.find(x=>x.name==="Polsek B").reportCount,0);
  assert.equal(result.stats.polsekNoReport,1);
  assert.equal(result.polsek.find(x=>x.name==="Polsek A").reportCount,1);
  assert.match(generatePolda(result),/Polda Jawa Timur \(6.3\)/);
  assert.match(generatePolres(result),/Polsek B \(1.6 3.1\) — belum ada laporan sendiri/);
  assert.match(generatePolres(result),/Polres Contoh \(2.2\)/);
  assert.doesNotMatch(generatePolres(result),/QW1.7/);
});
test("tidak menuduh satuan tanpa laporan tanpa roster",()=>{
  const result=analyze({dataRows:rows,rosterRows:[],date,rules});
  assert.equal(result.polsek.length,1);
  assert.ok(result.warnings.some(w=>w.includes("Tidak ada sheet")));
});
test("perbandingan satu tanggal tidak mencampur hari lain",()=>{
  const earlier={...rows[0],"Tanggal kegiatan":"2026-12-11","Kode":"QW6.3"};
  const result=analyze({dataRows:[...rows,earlier],rosterRows:roster,date,rules});
  assert.deepEqual(result.polda[0].missing,["6.3"]);
  assert.equal(result.selectedRows,4);
  assert.deepEqual(result.dates,["2026-12-11","2026-12-12"]);
});
test("output Polres dapat disaring sesuai satu Polres",()=>{
  const result=analyze({dataRows:rows,rosterRows:roster,date,rules});
  assert.match(generatePolres(result,"Polres Contoh"),/Polsek A/);
  assert.doesNotMatch(generatePolres(result,"Polres Tak Ada"),/Polsek A/);
});
test("Polsek dengan nama sama di dua Polres tidak digabung",()=>{
  const rosters=[
    {Satuan:"Polres Satu",Tingkat:"Polres",Polres:"Polres Satu"},
    {Satuan:"Polres Dua",Tingkat:"Polres",Polres:"Polres Dua"},
    {Satuan:"Polsek Gondang",Tingkat:"Polsek",Polres:"Polres Satu"},
    {Satuan:"Polsek Gondang",Tingkat:"Polsek",Polres:"Polres Dua"}
  ];
  const entry={"Tanggal kegiatan":date,"Tanggal lapor (WIB)":"2026-12-12 08:29","Satuan":"Polsek Gondang",Tingkat:"Polsek",Polres:"Polres Satu",Kode:"QW1.6","ID laporan utama":"g1"};
  const r=analyze({dataRows:[entry],rosterRows:rosters,date,rules});
  assert.equal(r.polsek.length,2);
  assert.equal(r.polsek.find(x=>x.polres==="Polres Satu").reportCount,1);
  assert.equal(r.polsek.find(x=>x.polres==="Polres Dua").reportCount,0);
});
