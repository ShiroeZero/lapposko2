import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {DAILY_QW, generateDailySchedule} from "../schedule.mjs";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");

test("Saturday, 12 December 2026 preserves user-supplied schedule narrative",()=>{
 const {text,warning,supported,weeklyCount,dailyCount}=generateDailySchedule("2026-12-12","2026-12-12 07:00:00");
 assert.equal(supported,true);
 assert.equal(warning,"");
 assert.equal(weeklyCount,1);
 assert.equal(dailyCount,29);
 assert.match(text,/^Mohon izin mengingatkan Komandan, berdasarkan data pelaporan Quick Wins hingga pukul 07\.00 WIB, berikut QW yang perlu dilaporkan pada hari ini, Sabtu, 12\/12\/2026, sampai batas waktu pukul 20\.00 WIB:/);
 assert.match(text,/\*\*PROGRAM MINGGUAN\*\*\n\n1\. QW 1\.7 Subuh Keliling Bersama Masyarakat \(Suling\) hari Sabtu\./);
 assert.match(text,/\*\*PROGRAM HARIAN\*\*\n\n1\. QW 1\.9 Patroli Siaga Reserse \(Pagar\) pukul 08\.00 WIB keesokan harinya;/);
 assert.match(text,/29\. QW 8\.4 Olah TKP ilmiah dan identifikasi korban\./);
 assert.match(text,/Mohon perhatian khusus terhadap pelaporan QW 1\.7 Subuh Keliling Bersama Masyarakat \(Suling\) yang dijadwalkan pada hari ini, Sabtu, 12 Desember 2026\./);
 assert.ok(text.endsWith("Terima kasih, Komandan"));
 assert.doesNotMatch(text,/keterangan AI|berdasarkan data Excel|file sumber|subkode/i);
});
test("all 29 daily items are unique, preserve codes and original order",()=>{
 assert.equal(DAILY_QW.length,29);
 assert.equal(new Set(DAILY_QW.map(x=>x[0])).size,29);
 assert.deepEqual(DAILY_QW.slice(0,4).map(x=>x[0]),["1.9","1.10","1.11","1.14"]);
 assert.deepEqual(DAILY_QW.slice(-3).map(x=>x[0]),["8.2","8.3","8.4"]);
});
test("Thursday weekly 1.3 comes from user-provided example",()=>{
 const result=generateDailySchedule("2026-12-10","2026-12-10 12:43:00");
 assert.equal(result.supported,true);
 assert.match(result.text,/hari ini, Kamis, 10\/12\/2026/);
 assert.match(result.text,/1\. QW 1\.3 Polisi Peduli Pengangguran \(Poliran\) hari Kamis/);
 assert.doesNotMatch(result.text,/Subuh Keliling Bersama Masyarakat/);
});
test("unknown weekly weekdays do not invent activities or publishing times",()=>{
 const unsupported=generateDailySchedule("2026-12-14","2026-12-14 08:00");
 assert.equal(unsupported.supported,false);
 assert.equal(unsupported.text,"");
 assert.match(unsupported.warning,/Senin/);
 const withoutTime=generateDailySchedule("2026-12-12","");
 assert.equal(withoutTime.supported,true);
 assert.doesNotMatch(withoutTime.text,/hingga pukul tidak tersedia/);
 assert.doesNotMatch(withoutTime.text,/hingga pukul 07\.00 WIB/);
});
test("invalid calendar dates are rejected without schedule fabrication",()=>{
 assert.equal(generateDailySchedule("2026-02-30").supported,false);
 assert.equal(generateDailySchedule("12/12/2026").supported,false);
});
test("schedule is above Polda/Polres narratives, includes independent copy and download",()=>{
 const schedule=html.indexOf('class="schedule-section"');
 const tabs=html.indexOf('id="tabPolda"');
 assert.ok(schedule>0&&tabs>schedule);
 for(const id of ["scheduleNarrative","scheduleWarning","scheduleMeta","copyScheduleBtn","downloadScheduleBtn"])
   assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/renderSummary\(\);renderSchedule\(\);renderList\(\);renderNarrative\(\)/);
 assert.match(app,/generateDailySchedule\(day,result\.latest\)/);
 assert.match(app,/addEventListener\("click",async\(\)=>\{/);
 assert.match(app,/Jadwal-QW-"\+day\+"\.txt"/);
});
