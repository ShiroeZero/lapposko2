import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getScheduleFromExcel,classifyCadence,SCHEDULE_RULES} from "../schedule.mjs";
const report=(day,time="07:00",code="1.9",reportDay=day)=>({"Tanggal kegiatan":day,"Tanggal lapor (WIB)":reportDay+" "+time,"Kode":code});
const codes=list=>list.map(x=>x.code);
const generate=(day,options={})=>getScheduleFromExcel(day,[report(day)],options);
const ranges=(group,count)=>Array.from({length:count},(_,i)=>group+"."+(i+1));
const expectedEvents=[...ranges(2,4),...ranges(3,4),...ranges(4,4),...ranges(5,4),...ranges(6,3),...ranges(7,4),...ranges(8,4)];
test("all 41 source schedule subcodes, uniquely classified, all H+1",()=>{
 assert.deepEqual(codes(SCHEDULE_RULES),[...ranges(1,14),...expectedEvents]);
 assert.equal(new Set(codes(SCHEDULE_RULES)).size,41);
 assert.deepEqual(codes(SCHEDULE_RULES.filter(x=>x.type==="fixed_weekly")),ranges(1,8));
 assert.deepEqual(codes(SCHEDULE_RULES.filter(x=>x.type==="flexible_weekly")),["1.12","1.13"]);
 assert.deepEqual(codes(SCHEDULE_RULES.filter(x=>x.type==="daily")),["1.9","1.10","1.11"]);
 assert.deepEqual(codes(SCHEDULE_RULES.filter(x=>x.type==="monthly")),["1.14"]);
 assert.deepEqual(codes(SCHEDULE_RULES.filter(x=>x.type==="event")),expectedEvents);
 assert.ok(SCHEDULE_RULES.every(x=>x.deadline==="H+1"));
 assert.equal(classifyCadence("9.1").type,"unknown");
});
test("weekly schedule and deadline correct for each of seven weekdays; non-fixed groups always available",()=>{
 const expected=[["1.8"],["1.1","1.2"],[],["1.4"],["1.3"],["1.5","1.6"],["1.7"]];
 const nextDays=["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Minggu"];
 for(let i=0;i<7;i++){
  const date="2026-12-"+(13+i),r=generate(date);
  assert.deepEqual(codes(r.groups.weekly),[...expected[i],"1.12","1.13"]);
  assert.ok(r.deadline.startsWith(nextDays[i]+", "));
  assert.deepEqual(codes(r.groups.daily),["1.9","1.10","1.11"]);
  assert.deepEqual(codes(r.groups.monthly),["1.14"]);
  assert.deepEqual(codes(r.groups.event),expectedEvents);
  assert.equal(new Set([...codes(r.groups.weekly),...codes(r.groups.daily),...codes(r.groups.monthly),...codes(r.groups.event)]).size,r.total);
 }
});
test("Friday reporting groups include incident-driven activities and NIHIL without asserting daily execution",()=>{
 const r=generate("2026-12-18");
 assert.equal(r.deadline,"Sabtu, 19 Desember 2026");
 assert.match(r.text,/H\+1 \(Sabtu, 19 Desember 2026\)/);
 assert.match(r.text,/Green Policing \(Jumat pagi\)/);
 assert.match(r.text,/Patroli Sabhara \(2 laporan \(pagi dan malam\)\)/);
 assert.match(r.text,/DIMTAQ.*1 kali sebulan.*Propam.*Samapta.*1 × 24 jam/);
 assert.doesNotMatch(r.text,/PROGRAM SETIAP ADA KEGIATAN/);
 assert.match(r.text,/apabila tidak ada kegiatan, isi laporan NIHIL/);
 assert.doesNotMatch(r.text,/pukul 20\.00|pukul 08\.00|wajib setiap hari|telah terlewati/);
 const event=r.text.split("**PROGRAM HARIAN**")[1].split("**PROGRAM BULANAN**")[0];
 for(const code of expectedEvents)assert.ok(event.includes("QW "+code+" "));
 assert.equal(r.dailyCount,3);assert.equal(r.dailyReportingCount,30);assert.equal(r.weeklyCount,4);assert.equal(r.monthlyCount,1);assert.equal(r.eventCount,27);
 assert.ok(r.text.endsWith("ketentuan yang berlaku. Terima kasih, Komandan."));
});
test("weekly themes are not exclusive calendar constraints",()=>{
 const r=generate("2026-12-18");
 assert.match(r.text,/tema minggu ke-2: premanisme/);
 assert.match(r.text,/tema minggu ke-1: narkoba/);
 assert.match(r.text,/tema minggu ke-4: judi daring dan penipuan digital/);
 assert.match(r.text,/tema minggu ke-3: BBM ilegal dan kejahatan ekonomi/);
});
test("report timestamps respect date of report and H+1 across midnight",()=>{
 const r=getScheduleFromExcel("2026-12-31",[report("2026-12-31","23:40"),report("2026-12-31","00:15","1.10","2027-01-01"),report("2026-12-30","23:59")]);
 assert.equal(r.deadline,"Jumat, 1 Januari 2027");
 assert.match(r.text,/Jumat, 1 Januari 2027 pukul 00\.15 WIB/);
 assert.equal(r.latest,"00.15");
 assert.doesNotMatch(r.text,/23\.40|23\.59/);
});
test("invalid dates and dates without rows remain unsupported",()=>{
 assert.equal(getScheduleFromExcel("2026-02-30",[report("2026-02-30")]).supported,false);
 assert.equal(getScheduleFromExcel("2026-12-18",[]).supported,false);
 assert.equal(getScheduleFromExcel("2026-12-18",null).supported,false);
});
test("unknown reported code is surfaced but not classified or scheduled",()=>{
 const r=getScheduleFromExcel("2026-12-18",[report("2026-12-18","07:00","8.99")]);
 assert.deepEqual(r.groups.unresolved,["8.99"]);
 assert.doesNotMatch(r.text,/QW 8\.99/);
 assert.match(r.warning,/8\.99/);
});
test("shared exclusions apply to all four categories and reset without mutating the catalogue",()=>{
 const r=generate("2026-12-18");
 const excluded=["1.5","1.12","1.10","1.14","4.1","6.1","8.4"];
 const filtered=generate("2026-12-18",{excludedCodes:new Set(excluded)});
 for(const code of excluded)assert.ok(!filtered.text.includes("QW "+code+" "));
 assert.equal(filtered.total,r.total-excluded.length);
 assert.doesNotMatch(filtered.text,/PROGRAM BULANAN/);
 assert.equal(generate("2026-12-18",{excludedCodes:codes(SCHEDULE_RULES)}).text,"");
 assert.equal(generate("2026-12-18").text,r.text);
});
test("schedule remains integrated with three tabs and shared filter",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.match(html,/id="scheduleTabPanel"/);assert.match(html,/id="unitTabPanel"/);assert.match(html,/Narasi Quick Wins/);
 assert.match(app,/getScheduleFromExcel\(day,dataRows,\{excludedCodes:excludedNarrativeCodes\}\)/);
 assert.match(app,/schedule.dailyReportingCount/);
 assert.match(app,/renderSummary\(\);renderSchedule\(\);renderList\(\);renderNarrative\(\)/);
});


test("daily reporting includes all 27 insidental activities on all seven days",()=>{
 for(let i=13;i<=19;i++){
 const r=generate("2026-12-"+i);assert.equal(r.dailyReportingCount,30);
 const daily=r.text.split("**PROGRAM HARIAN**")[1].split("**PROGRAM BULANAN**")[0];
 for(const code of ["1.9","1.10","1.11",...expectedEvents])assert.ok(daily.includes("QW "+code+" "));
 }
 const r=generate("2026-12-18",{excludedCodes:expectedEvents});
 assert.equal(r.dailyReportingCount,3);assert.doesNotMatch(r.text,/NIHIL/);
});
