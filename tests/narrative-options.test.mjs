import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {generatePolda,generatePolres} from "../core.mjs";
import {getScheduleFromExcel} from "../schedule.mjs";

const unit=(name,level,codes)=>({
 name,level,notObserved:codes,registered:true,rowCount:1,
 branchRowCount:1,excelOwn:{state:"number",value:1}
});
const polresA=unit("Polres Contoh","polres",["1.9","5.1","5.4"]);
const polresB=unit("Polres Anak Saja","polres",[]);
const polsekA=unit("Polsek Contoh","polsek",["1.9","5.4"]);
const polsekB=unit("Polsek Hanya Anak","polsek",["5.1"]);
const data={
 date:"2026-12-15",dates:["2026-12-15"],
 latest:"2026-12-15 13:42:00",hasRoster:true,
 polda:[unit("Polda Contoh","polda",["1.9","5.1"])],
 polres:[polresA,polresB],
 children:new Map([["polres contoh",[polsekA]],["polres anak saja",[polsekB]]])
};

test("without filters legacy narrative content remains unchanged",()=>{
 const result=generatePolres(data);
 assert.match(result,/Polres Contoh \(1\.9 5\.1 5\.4\)/);
 assert.match(result,/- Polsek Contoh \(1\.9 5\.4\)/);
 assert.match(result,/Polres Anak Saja/);
 assert.match(result,/- Polsek Hanya Anak \(5\.1\)/);
 assert.match(result,/Polres dan Polsek jajaran/);
 assert.equal(result,generatePolres(data,"",{excludedCodes:new Set(),hidePolsek:false}));
});

test("specific checked subcodes disappear from Polda and Polres narratives only",()=>{
 const options={excludedCodes:new Set(["1.9","5.4"])};
 const text=generatePolres(data,"",options);
 assert.match(text,/Polres Contoh \(5\.1\)/);
 assert.match(text,/- Polsek Hanya Anak \(5\.1\)/);
 assert.doesNotMatch(text,/\b1\.9\b|\b5\.4\b/);
 const polda=generatePolda(data,options);
 assert.match(polda,/Polda Contoh \(5\.1\)/);
 assert.doesNotMatch(polda,/\b1\.9\b/);
 assert.deepEqual(polresA.notObserved,["1.9","5.1","5.4"]);
 assert.deepEqual(polsekA.notObserved,["1.9","5.4"]);
});

test("Polres-only removes all Polsek, including parent listed solely for its Polsek",()=>{
 const text=generatePolres(data,"",{hidePolsek:true});
 assert.match(text,/rincian Polres jajaran/);
 assert.match(text,/Polres Contoh/);
 assert.doesNotMatch(text,/Polsek/);
 assert.doesNotMatch(text,/Polres Anak Saja/);
});

test("exclusions and Polres-only work together and preserve other entries",()=>{
 const text=generatePolres(data,"",{hidePolsek:true,excludedCodes:["1.9","5.4"]});
 assert.match(text,/Polres Contoh \(5\.1\)/);
 assert.doesNotMatch(text,/Polsek|1\.9|5\.4|Polres Anak Saja/);
});

test("UI contains all 41 subcodes with live controls and no data mutation",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(html,/id="narrativeCodeList"/);
 assert.match(html,/id="hidePolsekNarrative"/);
 assert.match(html,/id="clearNarrativeExclusions"/);
 assert.match(app,/const QW_GROUP_COUNTS=\[14,4,4,4,4,3,4,4\]/);
 assert.equal([14,4,4,4,4,3,4,4].reduce((a,b)=>a+b,0),41);
 assert.match(app,/excludedNarrativeCodes\.add/);
 assert.match(app,/excludedNarrativeCodes\.delete/);
 assert.match(app,/hidePolsekInNarrative=event\.target\.checked/);
 assert.match(app,/generatePolres\(result,selectedPolres,options\)/);
 assert.doesNotMatch(app,/dataRows\s*=\s*dataRows\.filter\(/);
});


test("one shared filter affects all three narratives and can reset without modifying source",()=>{
 const rows=[{"Tanggal kegiatan":"2026-12-15","Tanggal lapor (WIB)":"2026-12-15 07:00","Kode":"1.9"}];
 const options={excludedCodes:new Set(["1.9","5.1"])};
 const defaultSchedule=getScheduleFromExcel(data.date,rows).text;
 assert.match(defaultSchedule,/QW 1\.9 /);
 for(const output of [getScheduleFromExcel(data.date,rows,options).text,generatePolda(data,options),generatePolres(data,"",options)])assert.doesNotMatch(output,/\b1\.9\b|\b5\.1\b/);
 options.excludedCodes.clear();assert.equal(getScheduleFromExcel(data.date,rows,options).text,defaultSchedule);
 assert.deepEqual(polresA.notObserved,["1.9","5.1","5.4"]);
});
test("three tabs and a single filter before them; schedule and unit outputs are exclusive",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.equal((html.match(/id="narrativeCodePicker"/g)||[]).length,1);
 assert.ok(html.indexOf('id="narrativeCodePicker"')<html.indexOf('id="tabSchedule"'));
 assert.equal((html.match(/role="tab"/g)||[]).length,3);
 assert.match(app,/\$\("scheduleTabPanel"\)\.hidden=!isSchedule/);
 assert.match(app,/\$\("unitTabPanel"\)\.hidden=isSchedule/);
 assert.match(app,/renderSchedule\(\);renderNarrative\(\)/);
});


test("unit reminders always use Excel observations, separate from the schedule generator",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(app,/analyze\(\{dataRows,rosterRows,summaryRows,date,comparison:"observed",poldaReferenceCodes:POLDA_HISTORY_CODES\}\)/);
 assert.doesNotMatch(html,/id="comparisonMode"/);
 assert.match(app,/getScheduleFromExcel\(day,dataRows,\{\s*excludedCodes:excludedNarrativeCodes,weekMode:weekMode\.value/);
});
