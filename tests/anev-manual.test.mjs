import test from "node:test";
import assert from "node:assert/strict";
import {areas,numberInput,manualReport,readDraft,writeDraft} from "../anev-manual.mjs";
import {excelBytes} from "../anev-tables.mjs";
const stamp="2026-12-30T10:00";
const build=(values={},date=stamp,full=false)=>manualReport(values,date,full);
const table=(result,sheet)=>result.tables.find(t=>t.sheet===sheet)?.rows;
test("Manual Anev starts empty and keeps missing numbers, zero and invalid fields distinct",()=>{
  assert.equal(build().hasData,false);assert.deepEqual(build().tables,[]);
  assert.equal(numberInput(""),null);
  assert.equal(numberInput("1.234"),1234);
  assert.equal(numberInput("95,7%","percent",100),95.7);
  for(const v of ["9.1","abc","-1","0.00","1e2"])assert.ok(Number.isNaN(numberInput(v)));
  const r=build({"total/1.14/0":"0","proof/6.1":"101","days/0/Batu/6.1":"31"});
  assert.deepEqual(r.invalid,["days/0/Batu/6.1","proof/6.1"]);
  assert.deepEqual(table(r,"06 Rekap")[1],["QW 1.14",0,null,null,null]);
});
test("Manual totals and means keep the partial day out of the full-day comparison",()=>{
  const v={"total/6.1/0":"300","total/6.1/1":"600","total/6.1/2":"330"};
  const r=build(v);
  assert.equal(r.stats[1][1],1230);
  assert.deepEqual(table(r,"10 Rata-rata")[2],["QW 6.1",10,20,null,null]);
  const updated=build({...v,"d/77/6.1":"10"});
  assert.deepEqual(table(updated,"10 Rata-rata")[2],["QW 6.1",10,20,20,"0%"]);
  assert.equal(table(build(v,stamp,true),"10 Rata-rata")[2][3],19.41);
  assert.equal(build({"level/1.14/polda":"1","level/1.14/polres":"2","level/1.14/polsek":"0"}).stats[0][1],3);
});
test("First and last phases roll over without adding future days",()=>{
  const r=build({"d/1/6.1":"4","d/2/6.1":"5"},"2026-10-16T10:08");
  assert.equal(r.stats[1][1],9);
  assert.equal(table(r,"10 Rata-rata")[2][1],4);
  assert.equal(table(build({"d/1/6.1":"5"},"2026-10-15T10:08"),"10 Rata-rata"),undefined);
  assert.equal(build({},"2027-01-23T20:00"),null);
  assert.equal(build({},"2027-01-22T20:00",true).cells.get("days/2/Batu/6.2").max,40);
});
test("Complaint totals compare levels against programs and do not invent review status",()=>{
  const values={"case/polda/total":"5","case/polres/total":"18","case/all/done":"16","case/all/open":"5"};
  const r=build(values);
  assert.deepEqual(table(r,"04 13 Keluhan")[1],["Jumlah",23,16,5,null]);
  assert.ok(r.warnings.some(s=>s.includes("Selisih 2")));
  const next=build({...values,"case/all/review":"2"});
  assert.equal(next.warnings.length,0);
  assert.ok(!next.tables.some(t=>t.sheet==="13 Tuntas"));
});
test("Rank only named Polres with data and keep all 39 in the count grid",()=>{
  assert.equal(new Set(areas).size,39);
  const r=build({"case/unit/Batu/open":"4","case/unit/Jember/total":"9","case/unit/Jember/done":"9",
    "days/0/Batu/6.1":"1","days/0/Batu/6.2":"0","days/0/Batu/6.3":"3"});
  assert.deepEqual(table(r,"13 Tuntas").slice(1),[["Jember",9]]);
  assert.deepEqual(table(r,"13 Sisa keluhan").slice(1),[["Batu",4]]);
  assert.equal(table(r,"07 Polres").length,40);assert.equal(table(r,"07 Polres")[1][4],4);
  assert.equal(r.cells.get("consistent").value,null);
});
test("The draft persists its cutoff, zero, notes and annual inputs without altering other browser data",()=>{
  const data=new Map([["other","safe"]]);
  const store={setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)};
  const values={"year/1/0":"0","total/6.1/0":"10","action/0/2":"Tim uji"};
  writeDraft(store,values,stamp,true);assert.deepEqual(readDraft(store),{values,stamp,full:true});
  writeDraft(store,{},stamp,true);assert.equal(readDraft(store),null);assert.equal(data.get("other"),"safe");
});
test("Manual Excel without source workbook uses the same values as the on-screen grids",()=>{
  const r=build({"sum/1.14":"42","jam/1.14/0":"60,5","action/2/1":"Catatan uji"});
  const X={utils:{book_new:()=>({}),aoa_to_sheet:rows=>({rows}),book_append_sheet:(wb,s,n)=>wb[n]=s},write:wb=>wb};
  const wb=excelBytes(X,r.tables,["Manual"]);
  assert.deepEqual(wb["06 Rekap"].rows[4],["QW 1.14","–","–","–",42]);
  assert.equal(wb["12 Kelengkapan"].rows[4][1],"60,5%");
  assert.equal(wb["14 Sasaran"].rows[6][2],"Catatan uji");
});
