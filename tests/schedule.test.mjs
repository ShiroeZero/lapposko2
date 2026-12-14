import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getScheduleFromExcel} from "../schedule.mjs";

const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
const report=(day,time,code,activity,other={})=>({
 "Tanggal kegiatan":day,"Tanggal lapor (WIB)":day+" "+time,
 "Kode":code,"Kegiatan":activity,...other
});
const saturday=[
 report("2026-12-12","09:41","QW1.7","Subuh Keliling Bersama Masyarakat (Suling) (Sabtu)"),
 report("2026-12-12","09:12","QW1.7","Subuh Keliling Bersama Masyarakat (Suling) (Sabtu)"),
 report("2026-12-12","10:40","QW1.9","Patroli Siaga Reserse (Pagar) (malam hari)"),
 report("2026-12-12","10:21","QW4.2","Petugas Yanmas Melayani Laporan dan Aduan di SPKT",
   {"Frekuensi pelaporan":"Harian"}),
 report("2026-12-12","10:30","QW6.3","Kanal Pengaduan Propam/Dumas",
   {"Frekuensi pelaporan":"Bulanan"}),
 report("2026-12-11","23:59","QW8.3","Penyuluhan KUHP Baru kepada Masyarakat")
];

test("Excel-only Saturday classification honors explicit frequency fields and Sabtu label",()=>{
 const r=getScheduleFromExcel("2026-12-12",saturday);
 assert.equal(r.supported,true);
 assert.equal(r.total,4);
 assert.equal(r.weeklyCount,1);
 assert.equal(r.dailyCount,1);
 assert.equal(r.monthlyCount,1);
 assert.equal(r.unmarkedCount,1);
 assert.deepEqual(r.groups.weekly.map(x=>x.code),["1.7"]);
 assert.deepEqual(r.groups.daily.map(x=>x.code),["4.2"]);
 assert.deepEqual(r.groups.monthly.map(x=>x.code),["6.3"]);
 assert.deepEqual(r.groups.unmarked.map(x=>x.code),["1.9"]);
 assert.match(r.text,/\*\*PROGRAM MINGGUAN\*\*[\s\S]*1\. QW 1\.7 Subuh Keliling Bersama Masyarakat \(Suling\) \(Sabtu\)/);
 assert.match(r.text,/\*\*PROGRAM HARIAN\*\*[\s\S]*1\. QW 4\.2 Petugas Yanmas/);
 assert.match(r.text,/\*\*PROGRAM BULANAN\*\*[\s\S]*1\. QW 6\.3 Kanal Pengaduan/);
 assert.match(r.text,/\*\*KEGIATAN LAINNYA\*\*[\s\S]*1\. QW 1\.9 Patroli Siaga/);
 assert.doesNotMatch(r.text,/QW 8\.3|QW 8\.4|QW 1\.3/);
 assert.doesNotMatch(r.text,/batas waktu pukul 20\.00 WIB/);
 assert.match(r.text,/hingga pukul 10\.40 WIB/);
});

test("date changes do not inherit Saturday weekly list or times from Friday",()=>{
 const sunday=[report("2026-12-13","11:15","QW7.2","Penataan Personel")];
 const r=getScheduleFromExcel("2026-12-13",[...saturday,...sunday]);
 assert.equal(r.supported,true);
 assert.equal(r.weeklyCount,0);
 assert.equal(r.unmarkedCount,1);
 assert.match(r.text,/hari Minggu, 13\/12\/2026/);
 assert.match(r.text,/hingga pukul 11\.15 WIB/);
 assert.doesNotMatch(r.text,/QW 1\.7|QW 4\.2|QW 6\.3/);
});

test("no source rows -> no fabricated daily/weekly/monthly schedule",()=>{
 const monday=getScheduleFromExcel("2026-12-14",saturday);
 assert.equal(monday.supported,false);
 assert.equal(monday.text,"");
 assert.match(monday.warning,/Tidak ada laporan kegiatan/);
});

test("duplicate codes across units collapse to one, frequency never inferred from timeliness",()=>{
 const rows=[report("2026-12-12","09:00","QW5.1","SP2HP berkala kepada pelapor",{"Status penerimaan":"Tepat waktu"}),
             report("2026-12-12","09:01","QW5.1","SP2HP berkala kepada pelapor",{"Status penerimaan":"Tepat waktu"})];
 const r=getScheduleFromExcel("2026-12-12",rows);
 assert.equal(r.total,1);
 assert.equal(r.unmarkedCount,1);
 assert.equal(r.dailyCount,0);
 assert.equal(r.groups.unmarked[0].reportRows,2);
});

test("monthly and daily names in Kegiatan are accepted only when explicit",()=>{
 const dt="2026-12-12";
 const data=[report(dt,"12:01","QW1.14","DIMTAQ - program bulanan"),
             report(dt,"12:02","QW7.3","Polsek Siaga 24 Jam (harian)")];
 const r=getScheduleFromExcel(dt,data);
 assert.deepEqual(r.groups.monthly.map(x=>x.code),["1.14"]);
 assert.deepEqual(r.groups.daily.map(x=>x.code),["7.3"]);
 assert.deepEqual(r.groups.unmarked,[]);
});

test("invalid date or missing valid activities prevents invented output",()=>{
 assert.equal(getScheduleFromExcel("2026-02-30",saturday).supported,false);
 assert.equal(getScheduleFromExcel("12/12/2026",saturday).supported,false);
 const empty=getScheduleFromExcel("2026-12-12",[report("2026-12-12","10:00","","")]);
 assert.equal(empty.supported,false);
});

test("third narrative stays above unit reminders; date-specific rows drive schedule",()=>{
 assert.ok(html.indexOf('class="schedule-section"')<html.indexOf('id="tabPolda"'));
 assert.match(app,/getScheduleFromExcel\(day,dataRows,\{excludeQw19to114:/);
 assert.match(app,/renderSummary\(\);renderSchedule\(\);renderList\(\);renderNarrative\(\)/);
 for(const id of ["scheduleNarrative","scheduleScope","scheduleWarning","copyScheduleBtn","downloadScheduleBtn"])
  assert.match(html,new RegExp('id="'+id+'"'));
 assert.match(app,/Jadwal-QW-"\+day\+"\.txt"/);
});

test("QW 1.9–1.14 can be omitted from schedule text without mutating the source",()=>{
 const source=[
 report("2026-12-13","07:01","QW1.8","Minggu Kasih"),
 report("2026-12-13","07:02","QW1.9","Patroli Siaga Reserse"),
 report("2026-12-13","07:03","QW1.10","Patroli Sabhara"),
 report("2026-12-13","07:04","QW1.11","Patroli Perairan"),
 report("2026-12-13","07:05","QW1.12","Pencegahan Ekstremisme"),
 report("2026-12-13","07:06","QW1.13","Polisi Peduli Pangan"),
 report("2026-12-13","07:07","QW1.14","DIMTAQ"),
 report("2026-12-13","07:08","QW2.1","Pemulihan Narkoba")
 ];
 const defaultReport=getScheduleFromExcel("2026-12-13",source);
 const filtered=getScheduleFromExcel("2026-12-13",source,{excludeQw19to114:true});
 assert.equal(defaultReport.total,8);
 assert.equal(filtered.total,2);
 assert.match(filtered.text,/QW 1\.8/);
 assert.match(filtered.text,/QW 2\.1/);
 assert.doesNotMatch(filtered.text,/QW 1\.(?:9|10|11|12|13|14)\b/);
 assert.equal(source.length,8);
});
