import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {getScheduleFromExcel,classifyCadence,SCHEDULE_RULES,rulesForDates,timeSummary,calendarForDate,weeklyByLevel,monthPreview} from "../schedule.mjs";
const report=(day,time="07:00",code="1.9",reportDay=day)=>({"Tanggal kegiatan":day,"Tanggal lapor (WIB)":reportDay+" "+time,"Kode":code});
const codes=list=>list.map(x=>x.code);
const generate=(day,options={})=>getScheduleFromExcel(day,[report(day)],options);
const ranges=(group,count)=>Array.from({length:count},(_,i)=>group+"."+(i+1));
const expectedEvents=[...ranges(2,4),...ranges(3,4),...ranges(4,4),...ranges(5,4),...ranges(6,3),...ranges(7,4),...ranges(8,4)];
test("baseline before satker update has 41 unique subcodes, all H+1",()=>{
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
test("Friday reporting groups include incident-driven activities without extra NIHIL paragraph",()=>{
 const r=generate("2026-12-18");
 assert.equal(r.deadline,"Sabtu, 19 Desember 2026");
 assert.match(r.text,/paling lambat H\+1 setelah pelaksanaan/);
 assert.match(r.text,/Green Policing \(Jumat pagi\)/);
 assert.match(r.text,/Patroli Sabhara pagi dan malam \(2 laporan\), paling lambat Sabtu/);
 assert.match(r.text,/DIMTAQ.*1 kali sebulan.*Propam.*Samapta.*1 x 24 jam/);
 assert.doesNotMatch(r.text,/PROGRAM SETIAP ADA KEGIATAN/);
 assert.doesNotMatch(r.text,/NIHIL/);
 assert.doesNotMatch(r.text,/pukul 20\.00|pukul 08\.00|wajib setiap hari|telah terlewati/);
 const event=r.text.split("*PROGRAM HARIAN*")[1].split("*PROGRAM BULANAN*")[0];
 for(const code of expectedEvents)assert.ok(event.includes("QW "+code+" "));
 assert.equal(r.dailyCount,3);assert.equal(r.dailyReportingCount,30);assert.equal(r.weeklyCount,4);assert.equal(r.monthlyCount,1);assert.equal(r.eventCount,27);
 assert.ok(r.text.endsWith("tanggal pengiriman laporan. Terima kasih, Komandan."));
});
test("only the active theme is highlighted, all other activities remain available",()=>{
 const r=generate("2026-12-18");
 assert.match(r.text,/tema minggu ke-2, 14–20 Desember 2026 — Premanisme/);
 assert.doesNotMatch(r.text,/tema minggu ke-[134]/);
 assert.equal(r.calendar.week.theme.code,"1.9");
 assert.deepEqual(codes(r.groups.event),expectedEvents);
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
 assert.match(app,/getScheduleFromExcel\(day,dataRows,\{\s*excludedCodes:excludedNarrativeCodes,weekMode:weekMode\.value/);
 assert.match(app,/schedule.dailyReportingCount/);
 assert.match(app,/renderSummary\(\);renderSchedule\(\);renderList\(\);renderNarrative\(\)/);
});


test("all 27 event codes are included in daily reporting on all seven days",()=>{
 for(let i=13;i<=19;i++){
 const r=generate("2026-12-"+i);assert.equal(r.dailyReportingCount,30);
 const daily=r.text.split("*PROGRAM HARIAN*")[1].split("*PROGRAM BULANAN*")[0];
 for(const code of ["1.9","1.10","1.11",...expectedEvents])assert.ok(daily.includes("QW "+code+" "));
 }
 const r=generate("2026-12-18",{excludedCodes:expectedEvents});
 assert.equal(r.dailyReportingCount,3);assert.doesNotMatch(r.text,/NIHIL/);
});

test("weekly index covers a whole calendar decade including leap days in both modes",()=>{
 for(const mode of ["monday","month"]){
  for(let t=Date.UTC(2024,0,1);t<Date.UTC(2034,0,1);t+=86400000){
   const date=new Date(t).toISOString().slice(0,10);
   const {week,weeks}=calendarForDate(date,mode);
   assert.equal(weeks.filter(x=>x.from<=date&&x.to>=date).length,1,date);
   assert.equal(weeks[week.number-1],week);
   assert.ok(week.from<=date&&week.to>=date);
   assert.ok([4,5].includes(weeks.length));
   if(mode==="monday"){
    assert.equal(new Date(week.from).getUTCDay(),1);
    assert.equal(new Date(week.to).getUTCDay(),0);
    assert.ok(Number(weeks[0].from.slice(-2))<=7);
   }else assert.equal(week.number,Math.ceil(new Date(t).getUTCDate()/7));
  }
 }
 assert.equal(calendarForDate("2026-02-29"),null);
 assert.equal(calendarForDate("2026-12-18","invalid"),null);
 assert.equal(calendarForDate("2028-02-29","month").week.number,5);
});
test("four themes match Monday–Sunday windows, including New Year and a fifth week",()=>{
 const cases=[
   ["2026-12-06",5,null],["2026-12-07",1,"2.1"],["2026-12-13",1,"2.1"],
   ["2026-12-14",2,"1.9"],["2026-12-20",2,"1.9"],["2026-12-21",3,"8.1"],
   ["2026-12-27",3,"8.1"],["2026-12-28",4,"3.4"],["2027-01-01",4,"3.4"],
   ["2027-01-03",4,"3.4"],["2027-01-04",1,"2.1"]
 ];
 for(const [date,n,code] of cases){
   const r=generate(date);
   assert.equal(r.calendar.week.number,n);
   assert.equal(r.calendar.week.theme?.code??null,code);
   const notes=r.text.split("\n").filter(line=>line.includes("tema minggu ke-"));
   assert.equal(notes.length,code?1:0);
   if(code)assert.ok(notes[0].includes("QW "+code+" ")&&notes[0].includes("ke-"+n));
   assert.equal(r.eventCount,date<"2026-12-30"?27:3);
 }
 assert.equal(generate("2027-01-02").calendar.week.label,"28 Desember 2026–3 Januari 2027");
});
test("Sunday template keeps Saturday H+1 and all 30 daily reminders in their proper sections",()=>{
 const r=generate("2026-12-27");
 assert.equal(r.deadline,"Senin, 28 Desember 2026");
 assert.deepEqual(codes(r.groups.weekly),["1.8","1.12","1.13"]);
 const sections=r.text.split(/\*PROGRAM [^*]+\*|\*ATENSI BATAS PELAPORAN[^*]*\*/);
 const [,weekly,daily,monthly,attention]=sections;
 const listed=part=>Array.from(part.matchAll(/^\d+\. QW ([\d.]+) /gm),m=>m[1]);
 assert.equal(sections.length,5);
 assert.deepEqual(listed(weekly),["1.8","1.12","1.13"]);
 assert.deepEqual(listed(daily),["1.9","1.10","1.11",...expectedEvents]);
 assert.deepEqual(listed(monthly),["1.14"]);
 assert.doesNotMatch(r.text,/SETIAP ADA KEGIATAN|Dilaporkan setiap kali kegiatan dilaksanakan|NIHIL/);
 assert.match(weekly,/Minggu kasih, paling lambat Senin/);
 assert.match(daily,/QW 8\.1 .*tema minggu ke-3, 21–27 Desember 2026/);
 assert.match(attention,/Sabtu.*berakhir .*Minggu/);
 assert.match(attention,/QW 1\.7 Subuh keliling/);
 assert.match(attention,/QW 1\.9, QW 1\.10 \(pagi dan malam\), QW 1\.11/);
 assert.doesNotMatch(weekly,/1\.7 /);
 assert.equal(r.dailyReportingCount,30);
});
test("previous-day reminders do not treat Tuesday as a scheduled activity or cross day boundaries",()=>{
 const expected=[["1.7"],["1.8"],["1.1","1.2"],[],["1.4"],["1.3"],["1.5","1.6"]];
 for(let i=0;i<7;i++){
  const note=generate("2026-12-"+(13+i)).text.split("*ATENSI")[1];
  assert.deepEqual(Array.from(note.matchAll(/QW (1\.[1-8])\b/g),m=>m[1]),expected[i]);
 }
 assert.match(generate("2027-01-01").text,/Kamis.*berakhir .*Jumat/);
});
test("dates use activity date even if reported next week, and filters cover theme and attention",()=>{
 const r=getScheduleFromExcel("2026-12-27",[report("27-12-2026","00:03","8.1","2026/12/28")]);
 assert.equal(r.calendar.week.theme.code,"8.1");
 assert.match(r.text,/Senin, 28 Desember 2026 pukul 00\.03/);
 const filtered=generate("2026-12-27",{excludedCodes:["8.1","1.7","1.10"]});
 assert.doesNotMatch(filtered.text,/tema minggu|QW 8\.1\b|QW 1\.7\b|QW 1\.10\b/);
 assert.equal(filtered.calendar.week.theme,null);
 assert.equal(generate("2026-12-27").calendar.week.theme.code,"8.1");
 const off=generate("2026-12-27",{themeMode:"none"});
 assert.doesNotMatch(off.text,/tema minggu/);
 assert.match(off.text,/QW 8\.1 /);
 assert.equal(off.calendar.week.theme.code,"8.1");
 const alt=generate("2026-12-27",{weekMode:"month"});
 assert.equal(alt.calendar.week.theme.code,"3.4");
 assert.equal(alt.calendar.week.from,"2026-12-22");
 assert.equal(generate("2026-12-29",{weekMode:"month"}).calendar.week.theme,null);
 assert.deepEqual(off.groups,alt.groups);
});
test("weekly level overview respects each comparator, exclusions and cadence",()=>{
 const levels={polda:["1.13","1.7","8.1"],polres:["1.8","1.12","1.13","1.14"],polsek:["1.12","1.10"]};
 const r=generate("2026-12-27",{excludedCodes:["1.13"]});
 assert.deepEqual(weeklyByLevel(r.groups.weekly,levels),{polda:[],polres:["1.8","1.12"],polsek:["1.12"]});
});

test("full template lists all four themes, while respecting exclusions and Tuesday / Wednesday wording",()=>{
 const all=generate("2026-12-22",{themeMode:"all"}).text;
 assert.match(all,/tidak ada kegiatan mingguan dengan hari tetap/);
 assert.match(all,/QW 1\.1 Gatur pagi .*QW 1\.2 Polisi peduli pendidikan/);
 assert.match(all,/Tema minggu ke-2: premanisme/);
 assert.match(all,/minggu ke-1: tema pekan narkoba/);
 assert.match(all,/minggu ke-3: tema BBM ilegal dan kejahatan ekonomi/);
 assert.match(all,/minggu ke-4: tema judi daring dan penipuan digital/);
 const wed=generate("2026-12-23",{themeMode:"all",excludedCodes:["8.1","1.9"]}).text;
 assert.match(wed,/tidak terdapat batas pelaporan kegiatan mingguan .*Selasa/);
 assert.doesNotMatch(wed,/minggu ke-[23]|QW 8\.1|QW 1\.9/);
 const filtered=generate("2026-12-22",{excludedCodes:["1.1","1.2","1.12","1.13"]}).text;
 assert.doesNotMatch(filtered,/PROGRAM MINGGUAN|tidak terdapat batas pelaporan|QW 1\.[12]\b/);
});

test("month preview includes spillover days, the fifth week and New Year without Excel",()=>{
 const dec=monthPreview("2026-12-27");
 assert.equal(dec.next,"2027-01-27");
 const jan=monthPreview(dec.next);
 assert.equal(jan.previous,"2026-12-27");
 assert.equal(jan.days.length,31);
 assert.equal(jan.offset,4);
 assert.equal(jan.days[0].week.period,"Desember 2026");
 assert.equal(jan.days[2].week.theme.code,"3.4");
 assert.equal(jan.days[3].week.number,1);
 assert.deepEqual(jan.weeks.map(x=>x.from),["2026-12-28","2027-01-04","2027-01-11","2027-01-18","2027-01-25"]);
 assert.deepEqual(jan.weeks.map(x=>x.theme.code),["3.4","2.1","1.9","8.1","3.4"]);
 const march=monthPreview("2027-03-31");
 assert.equal(march.day.week.number,5);
 assert.equal(march.day.week.theme,null);
 assert.equal(monthPreview("2027-04-04").day.week.from,"2027-03-29");
 assert.equal(monthPreview("2027-04-05").day.week.theme.code,"2.1");
 assert.equal(monthPreview("2027-12-31").deadline,"Sabtu, 1 Januari 2028");
});

test("all months stay aligned to activity dates and deadlines across future years",()=>{
 for(const mode of ["monday","month"]){
  for(let y=2027;y<=2036;y++){
   for(let month=0;month<12;month++){
    const first=new Date(Date.UTC(y,month,1));
    const r=monthPreview(first.toISOString().slice(0,10),mode);
    assert.equal(r.days.length,new Date(Date.UTC(y,month+1,0)).getUTCDate());
    assert.equal(r.offset,(first.getUTCDay()+6)%7);
    for(const day of r.days){
     assert.equal(day.week.from,calendarForDate(day.iso,mode).week.from);
     assert.ok(day.iso>=day.week.from&&day.iso<=day.week.to);
    }
    const selected=r.days[14].iso;
    const preview=monthPreview(selected,mode);
    const report=generate(selected,{weekMode:mode});
    assert.equal(preview.day.week.theme?.code,report.calendar.week.theme?.code);
    assert.equal(preview.deadline,report.deadline);
    assert.deepEqual(codes([...preview.fixed,...preview.flexible]),codes(report.groups.weekly));
   }
  }
 }
 assert.equal(monthPreview("2027-01-31").next,"2027-02-28");
 assert.equal(monthPreview("2028-01-31").next,"2028-02-29");
 assert.equal(monthPreview("2027-02-29"),null);
 assert.equal(monthPreview("2027-01-01","invalid"),null);
});

test("calendar buttons and preview are independent from unit reports",()=>{
 const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
 const app=readFileSync(new URL("../app.js",import.meta.url),"utf8");
 assert.ok(html.indexOf('id="calendarBtn"')<html.indexOf('id="results"'));
 for(const id of ["calendarBtn","browseCalendar","previousMonth","nextMonth","calendarDate","calendarToday"]){
  assert.ok(html.includes('id="'+id+'"'));
 }
 const render=app.slice(app.indexOf("function renderMonth("),app.indexOf("function openMonth("));
 assert.match(render,/monthPreview\(iso,weekMode.value\)/);
 assert.doesNotMatch(render,/dateSelect|dataRows|result\.|refresh\(|renderSchedule\(|localStorage/);
});

test("old split preferences cannot revive an event section, even with filters or a fifth week",()=>{
 for(const themeMode of ["active","none","all"]){
  for(const date of ["2026-12-27","2027-01-01","2027-03-30"]){
   const excludedCodes=["1.10","4.1","8.1"];
   const r=generate(date,{themeMode,excludedCodes,separateEvents:true});
   assert.equal(r.text,generate(date,{themeMode,excludedCodes}).text);
   const newSchedule=date>="2026-12-30";
   const count=newSchedule?22:27;
   assert.equal(r.dailyReportingCount,count);
   assert.doesNotMatch(r.text,/SETIAP ADA KEGIATAN|Dilaporkan setiap kali|NIHIL|QW (?:1\.10|4\.1|8\.1)\b/);
   const daily=r.text.split("*PROGRAM HARIAN*")[1].split("*PROGRAM BULANAN*")[0];
   const items=[...daily.matchAll(/^(\d+)\. QW ([\d.]+) /gm)];
   const weekly=newSchedule?["2.2","2.4","3.3","4.1","4.2","4.3","8.3"]:[];
   const shifts=newSchedule?["1.14"]:[];
   assert.deepEqual(items.map(m=>m[2]),["1.9","1.11",...shifts,...expectedEvents.filter(x=>![...weekly,...excludedCodes].includes(x))]);
   assert.deepEqual(items.map(m=>Number(m[1])),Array.from({length:count},(_,i)=>i+1));
  }
 }
 const onlyEvent=generate("2026-12-27",{excludedCodes:codes(SCHEDULE_RULES).filter(c=>c!=="6.3")});
 assert.match(onlyEvent.text,/\*PROGRAM HARIAN\*\n\n1\. QW 6\.3 /);
 assert.doesNotMatch(onlyEvent.text,/PROGRAM MINGGUAN|PROGRAM BULANAN|PROGRAM SETIAP/);
 for(const file of ["index.html","app.js"]){
  assert.doesNotMatch(readFileSync(new URL("../"+file,import.meta.url),"utf8"),/separateEvents|Pisahkan kegiatan insidental/);
 }
});

test("six satker and eleven assignments are date-scoped without changing the 41-code catalogue",()=>{
 const last=generate("2026-12-29"),first=generate("2026-12-30");
 assert.deepEqual(monthPreview("2026-12-29").assignments,[]);
 assert.match(last.text,/DIMTAQ.*internal .*eksternal/);
 assert.deepEqual(codes(last.groups.daily),["1.9","1.10","1.11"]);
 assert.equal(first.updated,true);
 const tasks=monthPreview("2026-12-30").assignments;
 const owners=["Ditsamapta","Ditpolairud","Ditintelkam","Bidpropam","Ditbinmas","Biro SDM"];
 assert.deepEqual([...new Set(tasks.map(t=>t.owner))],owners);
 assert.deepEqual(owners.map(owner=>codes(tasks.filter(t=>t.owner===owner))),[
  ["1.10","1.14"],["1.11"],["6.1"],["1.14"],["1.3","2.2","2.4","3.3","8.3"],["1.13"]
 ]);
 assert.equal(tasks.length,11);
 assert.equal(new Set(codes(tasks)).size,10);
 assert.equal(first.total,31);
 assert.equal(rulesForDates(["2026-12-29","2026-12-30"]).filter(x=>x.code==="1.14").length,1);
 assert.deepEqual(generate("2026-12-29"),last);
});
test("same-day deadlines are isolated from H+1 and monthly DIMTAQ",()=>{
 const r=generate("2026-12-30");
 const [,weekly,daily,monthly,attention]=r.text.split(/\*PROGRAM [^*]+\*|\*ATENSI BATAS PELAPORAN[^*]*\*/);
 assert.deepEqual(codes(r.groups.daily),["1.9","1.10","1.11","1.14","2.1","2.3","3.1","3.2","5.1","5.2","5.3","5.4","6.1","6.2","6.3","7.1","7.2","7.3","7.4","8.1","8.2"]);
 assert.equal(r.dailyReportingCount,24);
 assert.equal(r.eventCount,3);
 assert.deepEqual(codes(r.sameDay),["1.10","1.11","1.14","6.1"]);
 assert.match(daily,/1\.10 .*Ditsamapta.*2 laporan per hari.*pagi.*20\.00.*malam.*08\.00/);
 assert.match(daily,/1\.11 .*Ditpolairud.*1 laporan per hari.*20\.00 WIB/);
 assert.match(daily,/1\.14 DIMTAQ \(Ditsamapta\).*1 laporan per hari.*20\.00 WIB/);
 assert.match(daily,/6\.1 Layanan SIM, SKCK, dan tilang tanpa pungli \(Ditintelkam\).*1 kegiatan per hari.*20\.00 WIB/);
 assert.equal((daily.match(/20\.00 WIB/g)||[]).length,4);
 assert.doesNotMatch(attention,/QW (1\.11|1\.14|6\.1)\b/);
 assert.match(monthly,/QW 1\.14 DIMTAQ internal \(Bidpropam\).*1 laporan per bulan/);
 assert.doesNotMatch(monthly,/20\.00 WIB|Ditsamapta|eksternal/);
 assert.match(weekly,/1\.13 .*Biro SDM.*1 kali seminggu/);
 assert.equal(classifyCadence("1.14","2026-12-30").type,"by_owner");
 assert.equal(classifyCadence("1.14","2026-12-30","Ditsamapta").type,"daily");
 assert.equal(classifyCadence("1.14","2026-12-30","Bidpropam").type,"monthly");
 assert.equal(classifyCadence("1.14","2026-12-30","other").type,"unknown");
});
test("new weekly tasks leave daily reminders across New Year, weekdays and themes",()=>{
 const flexible=["1.12","1.13","2.2","2.4","3.3","8.3"];
 for(const date of ["2026-12-30","2026-12-31","2027-01-01","2027-01-02","2027-01-03","2027-01-04","2027-01-05","2028-02-29"]){
  const r=generate(date);
  const [,weekly,daily]=r.text.split(/\*PROGRAM [^*]+\*/);
  assert.deepEqual(codes(monthPreview(date).flexible),flexible);
  for(const code of flexible){
   assert.ok(weekly.includes("QW "+code+" "));
   assert.ok(!daily.includes("QW "+code+" "));
  }
  assert.equal(weekly.includes("QW 1.3 "),r.day==="Kamis");
  assert.ok(daily.includes("QW 2.3 "));
  assert.deepEqual(weeklyByLevel(r.groups.weekly,{polda:["2.1","2.3"],polres:["8.3","2.2"],polsek:["1.14"]}),{polda:[],polres:["2.2","8.3"],polsek:[]});
 }
 assert.match(generate("2027-01-04").text,/2\.1 Pemberantasan dan pemulihan kawasan narkoba, setiap hari .*tema minggu ke-1/);
 assert.match(generate("2026-12-31").text,/QW 1\.3 .*Ditbinmas.*Kamis/);
});
test("exclusions cover both DIMTAQ assignments and every deadline, without hiding unrelated codes",()=>{
 const date="2027-01-04";
 const r=generate(date,{excludedCodes:["1.14","1.11","6.1","2.1","1.10"]});
 assert.doesNotMatch(r.text,/DIMTAQ|QW (?:1\.14|1\.11|6\.1|2\.1)\b|20\.00 WIB|PROGRAM BULANAN|tema minggu ke-1/);
 assert.equal(r.total,generate(date).total-5);
 const only=generate(date,{excludedCodes:codes(SCHEDULE_RULES).filter(c=>c!=="6.1")});
 assert.match(only.text,/20\.00 WIB/);
 assert.doesNotMatch(only.text,/H\+1|ATENSI|QW 1\./);
 assert.equal(generate(date,{excludedCodes:codes(SCHEDULE_RULES)}).text,"");
});

test("Presisi confirms Monday morning, patrol shift times, activity and report quantities",()=>{
 const monday=generate("2027-01-04");
 assert.match(monday.text,/1\.1 Pengaturan lalu lintas .*Ka\/Waka, Senin pagi/);
 assert.match(monday.text,/1\.2 Polisi peduli pendidikan .*, Senin pagi/);
 assert.match(monday.text,/1\.9 Patroli .*08\.00 WIB keesokan harinya \(H\+1\)/);
 assert.match(monday.text,/1\.10 Patroli .*2 laporan .*pagi .*20\.00 WIB .*malam .*08\.00 WIB keesokan harinya/);
 assert.match(monday.text,/5\.1 SP2HP .*beberapa kegiatan.*satu laporan/);
 for(const code of ["5.3","5.4"])assert.ok(monday.text.split("\n").some(l=>l.includes("QW "+code+" ")&&l.includes("1 kegiatan per hari")));
 assert.match(monday.text,/8\.2 Penanganan .*2 laporan per hari/);
 assert.deepEqual(codes(monthPreview(monday.date).notes),["2.1","5.1","5.3","5.4","8.2"]);
 const dec=generate("2026-12-31");
 assert.deepEqual(codes(dec.nextMorning),["1.9","1.10"]);
 assert.equal(timeSummary(dec),timeSummary(monthPreview(dec.date)));
 assert.match(timeSummary(dec),/20\.00 WIB .*1\.10 pagi.*08\.00 WIB .*1\.9 .*1\.10 malam.*Jumat, 1 Januari 2027/);
 const filtered=generate(dec.date,{excludedCodes:["1.10","1.9","5.1","8.2"]});
 assert.doesNotMatch(filtered.text+timeSummary(filtered),/08\.00 WIB|QW (?:1\.10|1\.9|5\.1|8\.2)\b/);
 assert.match(filtered.text,/QW 1\.11 /);
});

test("Friday SPKT deadlines never carry to Saturday, even over a year boundary",()=>{
 const friday=generate("2027-01-01"),sat=generate("2027-01-02");
 const spkt=["4.1","4.2","4.3"];
 assert.deepEqual(codes(monthPreview(friday.date).fixed),["1.5","1.6",...spkt]);
 assert.deepEqual(codes(friday.groups.event),["3.4","4.4","8.4"]);
 assert.match(friday.text,/Batas laporan mingguan QW 4\.1, QW 4\.2, dan QW 4\.3 .*Jumat, 1 Januari 2027 pukul 20\.00 WIB/);
 assert.doesNotMatch(friday.text.split("*PROGRAM HARIAN*")[1].split("*PROGRAM BULANAN*")[0],/QW 4\.[123]\b/);
 for(const day of ["2026-12-30","2026-12-31","2027-01-02","2027-01-03","2027-01-04","2027-01-05"]){
   const report=generate(day);
   assert.doesNotMatch(report.text+timeSummary(report),/QW 4\.[123]\b/);
   assert.match(report.text,/QW 4\.4 Layanan ramah perempuan dan anak;/);
 }
 for(const code of spkt){
  const rule=friday.sameDay.find(v=>v.code===code);
  assert.equal(rule.weekday,5);
  assert.equal(rule.deadline,"20.00");
  assert.ok(friday.text.split("*PROGRAM HARIAN*")[0].split("\n").some(l=>l.includes("QW "+code+" ")&&l.includes("Jumat pukul 20.00 WIB")));
  const filtered=generate(friday.date,{excludedCodes:[code]});
  assert.ok(!(filtered.text+timeSummary(filtered)).includes("QW "+code+" "));
 }
 assert.match(sat.text,/QW 1\.5 Green Policing .*QW 1\.6 Jumat keliling/);
 assert.match(sat.text,/QW 1\.9 dan QW 1\.10 patroli malam .*Jumat, 1 Januari 2027 .*08\.00 WIB/);
 assert.doesNotMatch(sat.text.split("*ATENSI")[1],/1\.10 pagi/);
 const alone=generate(friday.date,{excludedCodes:codes(SCHEDULE_RULES).filter(c=>c!=="4.2")});
 assert.doesNotMatch(alone.text+timeSummary(alone),/H\+1|Sabtu|4\.1 |4\.3 /);
 assert.match(alone.text,/4\.2 .*Jumat pukul 20\.00 WIB/);
});

test("unverified or omitted entries keep the existing rules, including QW 1.12",()=>{
 const all=Array.from({length:7},(_,i)=>"2027-01-0"+(i+1));
 const current=rulesForDates(all);
 assert.equal(current.length,41);
 for(const code of ["1.4","1.5","1.6","1.7","1.8","1.12","3.4","4.4","8.4"]){
   assert.deepEqual(current.find(r=>r.code===code),SCHEDULE_RULES.find(r=>r.code===code));
 }
 assert.equal(generate("2026-12-29").dailyReportingCount,30);
 assert.match(generate("2026-12-29").text,/QW 1\.11 Patroli polisi perairan, paling lambat Rabu \(H\+1\)/);
 assert.doesNotMatch(generate("2026-12-29").text,/08\.00 WIB|20\.00 WIB|2 laporan per hari/);
 assert.ok(codes(rulesForDates(["2026-12-29","2026-12-31"])).includes("4.1"));
 assert.ok(!codes(rulesForDates(["2026-12-30","2026-12-31"])).includes("4.1"));
});

test("QW 2.1 is exclusively daily with no satker patrol or duplicate weekly reminder",()=>{
 for(const date of ["2026-12-30","2027-01-01","2027-01-04","2027-01-31","2028-02-29"]){
  const r=generate(date),preview=monthPreview(date);
  assert.equal(classifyCadence("2.1",date).type,"daily");
  assert.equal(classifyCadence("2.1",date,"Ditsamapta").type,"unknown");
  assert.equal(preview.assignments.some(t=>t.code==="2.1"),false);
  assert.ok(!codes(preview.flexible).includes("2.1"));
  assert.ok(!codes(r.groups.weekly).includes("2.1"));
  assert.equal(codes(r.groups.daily).filter(c=>c==="2.1").length,1);
  assert.equal((r.text.match(/QW 2\.1 /g)||[]).length,1);
  assert.doesNotMatch(r.text,/patroli kawasan narkoba|2\.1 .*Ditsamapta/i);
  assert.match(r.text,/2\.1 Pemberantasan dan pemulihan kawasan narkoba, setiap hari/);
  assert.equal((r.text.match(/tema minggu ke-1/g)||[]).length,preview.day.week.number===1?1:0);
  const without=generate(date,{excludedCodes:["2.1"]});
  assert.doesNotMatch(without.text,/QW 2\.1 |tema minggu ke-1/);
  assert.equal(without.weeklyCount,r.weeklyCount);
  assert.equal(without.dailyReportingCount,r.dailyReportingCount-1);
 }
});
