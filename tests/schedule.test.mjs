import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getScheduleFromExcel,classifyCadence} from "../schedule.mjs";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const report=(day,time,code,activity)=>({
  "Tanggal kegiatan":day,"Tanggal lapor (WIB)":day+" "+time,
  "Kode":code,"Kegiatan":activity
});
const fixture=[
 report("2026-12-12","09:41","QW1.7","Subuh Keliling Bersama Masyarakat (Suling)"),
 report("2026-12-12","10:40","QW1.9","Patroli Siaga Reserse"),
 report("2026-12-13","11:40","QW1.8","Minggu Kasih"),
 report("2026-12-13","11:50","QW2.1","Pemulihan Narkoba"),
 report("2026-12-14","08:02","QW1.1","Gatur pagi"),
 report("2026-12-14","08:10","QW1.2","Polisi Peduli Pendidikan"),
 report("2026-12-15","12:01","QW3.1","Penegakan hukum judi")
];
test("weekly agenda follows fixed weekday, not only codes already reported",()=>{
 const saturday=getScheduleFromExcel("2026-12-12",fixture);
 const sunday=getScheduleFromExcel("2026-12-13",fixture);
 const monday=getScheduleFromExcel("2026-12-14",fixture);
 const tuesday=getScheduleFromExcel("2026-12-15",fixture);
 assert.deepEqual(saturday.groups.weekly.map(x=>x.code),["1.7","1.12","1.13"]);
 assert.deepEqual(sunday.groups.weekly.map(x=>x.code),["1.8","1.12","1.13"]);
 assert.deepEqual(monday.groups.weekly.map(x=>x.code),["1.1","1.2","1.12","1.13"]);
 assert.deepEqual(tuesday.groups.weekly.map(x=>x.code),["1.12","1.13"]);
 assert.match(saturday.text,/PROGRAM MINGGUAN[\s\S]*QW 1\.7/);
 assert.match(sunday.text,/QW 1\.8 Minggu Kasih/);
 assert.match(tuesday.text,/PROGRAM MINGGUAN/);
});
test("weekly schedule covers all seven weekdays",()=>{
 const inputDays=[
  ["2026-12-13",["1.8","1.12","1.13"]],["2026-12-14",["1.1","1.2","1.12","1.13"]],
  ["2026-12-15",["1.12","1.13"]],["2026-12-16",["1.4","1.12","1.13"]],
  ["2026-12-17",["1.3","1.12","1.13"]],["2026-12-18",["1.5","1.6","1.12","1.13"]],
  ["2026-12-19",["1.7","1.12","1.13"]]
 ];
 for(const [day,codes] of inputDays){
  const r=getScheduleFromExcel(day,[report(day,"07:00","QW2.1","Pencegahan Narkoba")]);
  assert.deepEqual(r.groups.weekly.map(x=>x.code),codes);
  assert.equal(r.groups.daily.some(x=>x.code==="2.1"),false);
 }
});
test("only daily and weekly sections; monthly remains separate",()=>{
 const r=getScheduleFromExcel("2026-12-13",fixture);
 assert.equal(r.weeklyCount,3);
 assert.equal(r.dailyCount,26);
 assert.equal(r.monthlyCount,1);
 assert.equal(r.unmarkedCount,1);
 assert.match(r.text,/PROGRAM MINGGUAN/);
 assert.match(r.text,/PROGRAM HARIAN/);
 assert.doesNotMatch(r.text,/KEGIATAN LAINNYA|PROGRAM BULANAN/);
 assert.doesNotMatch(r.text,/QW 1\.14|QW 8\.4/);
 assert.match(r.text,/QW 8\.3/);
 assert.match(r.warning,/Jadwal mingguan mengikuti Excel ANEV/);
 assert.doesNotMatch(r.text,/batas waktu pukul 20\.00 WIB/);
});
test("last report time is read from file but never guessed as a closing time",()=>{
 const r=getScheduleFromExcel("2026-12-13",fixture);
 assert.match(r.text,/hingga pukul 11\.50 WIB/);
 assert.doesNotMatch(r.text,/pukul 20\.00 WIB/);
 assert.doesNotMatch(r.text,/hingga pukul 08\.10 WIB/);
});
test("all QW 1.9–1.13 remain in their Excel ANEV cadence groups",()=>{
 const r=getScheduleFromExcel("2026-12-13",fixture);
 assert.deepEqual(r.groups.daily.slice(0,3).map(x=>x.code),["1.9","1.10","1.11"]);
 assert.deepEqual(r.groups.weekly.map(x=>x.code),["1.8","1.12","1.13"]);
 assert.deepEqual(r.groups.monthly.map(x=>x.code),["1.14"]);
 assert.doesNotMatch(r.text,/QW 1\.14/);
 assert.match(r.warning,/masih perlu verifikasi/);
});
test("does not create a dated report without source rows",()=>{
 assert.equal(getScheduleFromExcel("2026-02-30",fixture).supported,false);
 assert.equal(getScheduleFromExcel("2026-12-16",fixture).supported,false);
 assert.equal(getScheduleFromExcel("2026-12-13",[]).supported,false);
});
test("schedule is part of the three-tab narrative workspace",()=>{
 assert.ok(html.indexOf('id="tabSchedule"')<html.indexOf('class="schedule-section"'));
 assert.match(html,/id="scheduleTabPanel"/);
 assert.match(html,/id="unitTabPanel"/);
 assert.match(app,/getScheduleFromExcel\(day,dataRows,\{excludedCodes:excludedNarrativeCodes\}\)/);
 assert.match(app,/renderSummary\(\);renderSchedule\(\);renderList\(\);renderNarrative\(\)/);
 assert.match(html,/id="scheduleNarrative"/);
 assert.match(html,/Narasi Quick Wins/);
});

test("operational reminders include provisional codes without upgrading their cadence",()=>{
 assert.equal(classifyCadence("4.2").type,"daily");
 assert.equal(classifyCadence("1.7").type,"fixed_weekly");
 assert.equal(classifyCadence("1.10").type,"daily");
 assert.equal(classifyCadence("1.14").type,"monthly");
 assert.equal(classifyCadence("4.4").type,"daily");
 assert.equal(classifyCadence("2.1").type,"unknown");
 assert.equal(classifyCadence("6.1").type,"daily");
 assert.equal(classifyCadence("6.2").type,"daily");
 assert.equal(classifyCadence("6.3").type,"daily");
 assert.equal(classifyCadence("2.2").type,"unknown");
 const r=getScheduleFromExcel("2026-12-13",fixture);
 assert.deepEqual(r.groups.daily.map(x=>x.code),["1.9","1.10","1.11","2.2","2.3","2.4","3.1","3.2","3.3","4.1","4.2","4.3","4.4","5.1","5.2","5.3","5.4","6.1","6.2","6.3","7.1","7.2","7.3","7.4","8.2","8.3"]);
 assert.deepEqual(r.groups.monthly.map(x=>x.code),["1.14"]);
 assert.ok(r.groups.unresolved.includes("2.1"));
 assert.doesNotMatch(r.text,/KEGIATAN LAINNYA|PROGRAM BULANAN/);
});

test("Friday has one weekly heading and restores all three Propam daily reminders even if unreported",()=>{
 const r=getScheduleFromExcel("2026-12-18",[report("2026-12-18","07:00","QW1.9","Patroli")]);
 assert.equal((r.text.match(/\*\*PROGRAM MINGGUAN\*\*/g)||[]).length,1);
 assert.doesNotMatch(r.text,/PROGRAM MINGGUAN ·|QW 2\.1 |QW 8\.4 /);
 for(const code of ["6.1","6.2","6.3"]){
  assert.ok(r.groups.daily.some(x=>x.code===code&&!x.provisional));
  assert.ok(r.text.includes("QW "+code+" "));
 }
 assert.ok(r.groups.daily.some(x=>x.code==="2.2"&&x.provisional));
 assert.equal(new Set([...r.groups.weekly,...r.groups.daily].map(x=>x.code)).size,r.weeklyCount+r.dailyCount);
});


test("schedule copy omits explanatory paragraph and keeps thanks in closing paragraph",()=>{
 const r=getScheduleFromExcel("2026-12-18",[report("2026-12-18","07:00","QW1.9","Patroli")]);
 assert.doesNotMatch(r.text,/Kegiatan mingguan dengan jadwal fleksibel|Daftar harian merupakan pengingat operasional/);
 assert.ok(r.text.endsWith("ketentuan yang berlaku. Terima kasih, Komandan."));
 assert.doesNotMatch(r.text,/\n\nTerima kasih, Komandan/);
 assert.match(r.warning,/masih perlu verifikasi/);
});


test("all QW4 activities appear exclusively in daily reminders every weekday",()=>{
 for(let n=13;n<=19;n++){
  const day="2026-12-"+n;
  const r=getScheduleFromExcel(day,[report(day,"07:00","QW1.9","Patroli")]);
  const codes=["4.1","4.2","4.3","4.4"];
  assert.deepEqual(r.groups.daily.filter(x=>x.code.startsWith("4.")).map(x=>x.code),codes);
  assert.ok(r.groups.weekly.every(x=>!codes.includes(x.code)));
  assert.ok(r.groups.daily.filter(x=>codes.includes(x.code)).every(x=>!x.provisional));
  for(const code of codes) assert.equal(classifyCadence(code).type,"daily");
  assert.equal(r.groups.unconfirmedStage.includes("4.4"),false);
  assert.match(r.warning,/slot ANEV berbeda/);
 }
});


test("schedule exclusions apply to all groups including special weekday emphasis without modifying default",()=>{
 const day="2026-12-18",rows=[report(day,"07:00","QW1.9","Patroli")];
 const baseline=getScheduleFromExcel(day,rows);
 const excluded=new Set(["1.5","1.6","4.1","6.1","1.12"]);
 const r=getScheduleFromExcel(day,rows,{excludedCodes:excluded});
 for(const code of excluded){assert.ok(!r.text.includes("QW "+code+" "));assert.ok(![...r.groups.weekly,...r.groups.daily].some(x=>x.code===code));}
 assert.doesNotMatch(r.text,/Mohon perhatian khusus/);
 assert.equal(r.weeklyCount,baseline.weeklyCount-3);
 assert.equal(r.dailyCount,baseline.dailyCount-2);
 assert.equal(getScheduleFromExcel(day,rows).text,baseline.text);
 const all=getScheduleFromExcel(day,rows,{excludedCodes:[...baseline.groups.weekly,...baseline.groups.daily].map(x=>x.code)});
 assert.equal(all.text,"");assert.match(all.warning,/Semua kegiatan/);
});
