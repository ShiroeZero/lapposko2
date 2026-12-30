import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {combineAnev} from "../complaints.mjs";
import {slideSummary,makePowerPoint} from "../complaint-slide.mjs";
import {planUpdate,setCorrection} from "../complaint-history.mjs";

const unit=(name,level="polres")=>({id:level+"|"+name,name,level});
const a=unit("Polresta A"),b=unit("Polres B"),c=unit("Polrestabes C"),d=unit("Polres D"),p=unit("Polda Uji","polda");
const row=(u,n,status="Diterima",code="6.3",at="2026-03-01T08:29:30")=>({
  ...u,ref:"PRIVATE-REF-"+n,status,code,at,day:at.slice(0,10),category:"PRIVATE-CATEGORY"
});
const file=(units,rows)=>({name:"test.xlsx",units,rows,actions:[],warnings:[]});
const src=file([p,a,b,c,d],[row(a,1,"Selesai","1.14"),row(b,2),row(b,2),
  row(c,3,"??","6.1"),row(p,4,"Belum selesai","6.1","2026-03-01T11:00:00"),row(p,5,"Selesai")]);

test("Slide reconciles breakdowns across levels, programs and ambiguous references without double counting",()=>{
  const result=slideSummary(combineAnev([src]));
  assert.deepEqual(result.totals,{total:5,done:2,open:2,review:1});
  assert.deepEqual(result.cards.map(c=>c.value),["5","2 (40%)","2 (40%)","1 (20%)"]);
  assert.deepEqual(result.table.slice(1),[
    ["Polda","2","1","1","0"],["4 Polres","3","1","1","1"],["Program 1.14","1","1","0","0"],
    ["Program 6.1","2","0","1","1"],["Program 6.3","2","1","1","0"]]);
  assert.deepEqual(result.cleared,["A"]);
  assert.deepEqual(result.ranking,[{name:"B",value:1}]);
  assert.match(result.source,/laporan terakhir 1 Maret 2026 pukul 11.00 WIB/);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE-/);
});
test("Slide respects the active cutoff, uses manual status and separates automatic snapshots",()=>{
  const cutoff="2026-03-01T08:29";
  const original=planUpdate(null,[src]).next;
  const selected=combineAnev(original.files,cutoff);
  const record=setCorrection(original,selected.polres.items.find(i=>i.state==="review"),cutoff,"done");
  const view=slideSummary(combineAnev(record.files,cutoff,record.corrections));
  assert.deepEqual(view.cards.map(c=>c.value),["4","3 (75%)","1 (25%)"]);
  assert.deepEqual(view.cleared,["A","C"]);
  assert.match(view.source,/data s\.d\. 1 Maret 2026 pukul 08\.29 WIB.+1 koreksi manual/);
  assert.equal(slideSummary(combineAnev(record.files,"",record.corrections)).totals.review,1);
  assert.throws(()=>slideSummary(combineAnev(record.files,"2026-02-28T23:59")),/Tidak ada keluhan/);
});
test("Ranking lists up to ten Polres by remaining count then name, excluding Polda and completed or empty units",()=>{
  const units=Array.from({length:14},(_,i)=>unit("Polres Uji "+String(i).padStart(2,"0")));
  const rows=units.flatMap((u,i)=>Array.from({length:i},(_,n)=>row(u,i+"-"+n)));
  rows.push(row(a,999,"Selesai"),row(b,998,"??"));
  const view=slideSummary(combineAnev([file([...units,a,b],rows)]));
  assert.deepEqual(view.ranking.map(g=>g.value),[13,12,11,10,9,8,7,6,5,4]);
  assert.deepEqual(view.cleared,["A"]);
  assert.equal(view.table[1][1],"–");
  const tie=slideSummary(combineAnev([file([c,b,p],[row(c,1),row(b,2),row(p,3),row(p,4)])]));
  assert.deepEqual(tie.ranking.map(r=>r.name),["B","C"]);
});
test("Partial exports never imply all Polres are complete and a small remaining balance is visible",()=>{
  const only=slideSummary(combineAnev([file([p],[row(p,1)])]));
  assert.equal(only.table[2][1],"–");
  assert.deepEqual(only.ranking,[]);
  assert.match(only.noBars,/Tidak ada keluhan Polres/);
  const rows=Array.from({length:429},(_,i)=>row(a,i,i?"Selesai":"??"));
  const small=slideSummary(combineAnev([file([a],rows)]));
  assert.equal(small.cards[3].value,"1 (0,2%)");
  assert.equal(small.cards[1].value,"428 (99,8%)");
  assert.deepEqual(small.cleared,[]);
  const all=slideSummary(combineAnev([file([a],rows.slice(1))]));
  assert.equal(all.cards[1].value,"428 (100%)");
  assert.match(all.noBars,/sudah selesai/);
});
test("PowerPoint exports a single native table and chart with editable workbook and no individual records",async()=>{
  const info=slideSummary(combineAnev([src]));
  const base={getContext:()=>({measureText:t=>({width:t.length*14})}),
    toDataURL:()=>"data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="};
  const ppt=await makePowerPoint(base,info,"24");
  const bytes=Buffer.from(await ppt.arrayBuffer());
  assert.equal(bytes.readUInt32LE(0),0x04034b50);
  assert.equal(bytes.readUInt32LE(bytes.length-22),0x06054b50);
  const raw=bytes.toString("utf8");
  assert.match(raw,/ppt\/slides\/slide1.xml/);
  assert.match(raw,/<a:tbl>/);
  assert.match(raw,/<a:t>24<\/a:t>/);
  assert.match(raw,/<c:barChart>/);
  assert.match(raw,/ppt\/embeddings\/Microsoft_Excel_Worksheet\d+\.xlsx/);
  assert.doesNotMatch(raw,/PRIVATE-|ppt\/slides\/slide2.xml/);
});
test("Slide tools use the local presentation module and cached artwork",()=>{
  const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
  const sw=read("sw.js");
  for(const part of ["banner","footer"]){
    const art="assets/rekap-"+part+".webp";
    assert.ok(sw.includes(art));
    assert.equal(read(art).slice(0,4),"RIFF");
  }
  assert.doesNotMatch(read("complaint-slide.mjs"),/fetch\(|localStorage|sessionStorage|XMLHttpRequest/);
  assert.match(read("complaint-ui.mjs"),/clipboard\.write\(\[new ClipboardItem/);
  assert.match(read("index.html"),/id="slideCanvas" width="2048" height="1152"/);
});
