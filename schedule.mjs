// Sumber aturan: BATAS LAPORAN GIAT QW, acuan operator 18/12/2026;
// dokumen merujuk jadwal Posko 10/12/2026. Jadwal berbeda dari status realisasi.
// H+1 tanggal kegiatan, jam batas tidak tercantum; tema pekan bukan jadwal eksklusif.
// Tidak menyimpulkan kewajiban/kelengkapan satuan dari kode yang tidak muncul.
// Mulai 30/12/2026, rincian pengampu menggantikan jadwal dasar hanya untuk tugas
// terkait. Tidak ada perubahan kriteria absen atau kewenangan tiap jenjang.
const DAYS=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const clean=value=>String(value??"").trim().replace(/\s+/g," ");
export const SCHEDULE_RULES=Object.freeze([
  ["1.1","Gatur pagi (pengaturan lalu lintas Senin pagi)","fixed_weekly",1,"Senin pagi"],
  ["1.2","Polisi peduli pendidikan (Polidik)","fixed_weekly",1,"Senin"],
  ["1.3","Polisi peduli pengangguran (Poliran)","fixed_weekly",4,"Kamis"],
  ["1.4","Kumpul bersama masyarakat","fixed_weekly",3,"Rabu"],
  ["1.5","Green Policing","fixed_weekly",5,"Jumat pagi"],
  ["1.6","Jumat keliling (Jumling)","fixed_weekly",5,"Jumat"],
  ["1.7","Subuh keliling (Suling)","fixed_weekly",6,"Sabtu subuh"],
  ["1.8","Minggu kasih","fixed_weekly",0,"Minggu"],
  ["1.9","Patroli siaga reserse (Pagar)","daily",null,"setiap malam"],
  ["1.10","Patroli Sabhara","daily",null,"2 laporan (pagi dan malam)"],
  ["1.11","Patroli polisi perairan","daily",null,"setiap hari"],
  ["1.12","Pencegahan ekstremisme pada anak","flexible_weekly",null,"1 kali seminggu, hari menyesuaikan"],
  ["1.13","Polisi peduli pangan","flexible_weekly",null,"1 kali seminggu, hari menyesuaikan"],
  ["1.14","DIMTAQ (Disiplin Iman dan Taqwa)","monthly",null,"1 kali sebulan untuk internal (Propam) dan eksternal (Samapta); DIMTAQ eksternal paling lama 1 × 24 jam setelah diamankan"],
  ["2.1","Pemberantasan dan pemulihan kawasan narkoba","event"],
  ["2.2","Pembinaan kawasan bersama BNN dan Pemda","event"],
  ["2.3","Rujukan rehabilitasi pengguna","event"],
  ["2.4","Penyuluhan bahaya narkoba","event"],
  ["3.1","Penegakan hukum judi dan penipuan di ruang digital","event"],
  ["3.2","Layanan aduan korban penipuan daring","event"],
  ["3.3","Edukasi anti judi daring dan penipuan","event"],
  ["3.4","Patroli siber","event"],
  ["4.1","Pamapta hadir dan penanganan ke TKP","event"],
  ["4.2","Petugas Yanmas menerima laporan dan aduan di SPKT","event"],
  ["4.3","Respons cepat panggilan 110","event"],
  ["4.4","Layanan ramah perempuan dan anak","event"],
  ["5.1","SP2HP berkala kepada pelapor","event"],
  ["5.2","Layanan informasi perkara","event"],
  ["5.3","Gelar perkara atas pengaduan masyarakat","event"],
  ["5.4","Keadilan restoratif untuk perkara ringan","event"],
  ["6.1","Layanan SIM, SKCK, dan tilang tanpa pungli","event"],
  ["6.2","Copot hari itu juga","event"],
  ["6.3","Kanal pengaduan Propam/Dumas","event"],
  ["7.1","Satu desa satu Bhabinkamtibmas","event"],
  ["7.2","Penataan personel","event"],
  ["7.3","Polsek siaga 24 jam","event"],
  ["7.4","Perkara ringan dan rembuk masyarakat","event"],
  ["8.1","Penanganan BBM ilegal dan kejahatan ekonomi","event"],
  ["8.2","Penanganan TPPO, korupsi, penyelundupan, pencucian uang, dan kejahatan lainnya","event"],
  ["8.3","Penyuluhan KUHP baru kepada masyarakat","event"],
  ["8.4","Olah TKP ilmiah dan identifikasi korban","event"]
].map(([code,activity,type,weekday=null,note=""])=>Object.freeze({code,activity,type,weekday,note,deadline:"H+1"})));
const byCode=new Map(SCHEDULE_RULES.map(item=>[item.code,item]));
// Tanggal diterimanya pembaruan dari operator. Tanggal berlaku resmi tidak disebutkan.
// Kode tetap unik di pembanding dan pemilih. Satu kode bisa memiliki dua tugas.
export const SATKER_START="2026-12-30";
const satkerRules=Object.freeze([
  ["Ditsamapta","1.10","daily","Patroli Sabhara","2 laporan per hari","20.00","08.00"],
  ["Ditsamapta","1.14","daily","DIMTAQ","1 laporan per hari","20.00"],
  ["Ditsamapta","2.1","flexible_weekly","Patroli kawasan narkoba"],
  ["Ditpolairud","1.11","daily",null,"1 laporan per hari","20.00"],
  ["Ditintelkam","6.1","daily",null,"1 kegiatan per hari","20.00"],
  ["Bidpropam","1.14","monthly","DIMTAQ internal","1 laporan per bulan"],
  ["Ditbinmas","1.3","fixed_weekly"],
  ["Ditbinmas","2.2","flexible_weekly"],
  ["Ditbinmas","2.4","flexible_weekly"],
  ["Ditbinmas","3.3","flexible_weekly"],
  ["Ditbinmas","8.3","flexible_weekly"],
  ["Biro SDM","1.13","flexible_weekly"]
].map(([owner,code,type,activity,note,cutoff,nextTime])=>{
  const base=byCode.get(code);
  return Object.freeze({...base,owner,type,activity:activity||base.activity,
    note:note||(type==="fixed_weekly"?"1 kali seminggu, "+base.note:"1 kali seminggu, hari menyesuaikan"),
    deadline:cutoff||base.deadline,nextTime});
}));
// Daftar Presisi dari operator, 30/12. Hanya masukkan ketentuan yang jelas.
// Entri tanpa frekuensi terverifikasi tetap mengikuti acuan sebelumnya.
const dailyNotes=new Map([
  ["2.3",""],["3.1",""],["3.2",""],
  ["5.1","beberapa kegiatan dapat ditambahkan secara bertahap dalam satu laporan"],
  ["5.2",""],["5.3","1 kegiatan per hari"],["5.4","1 kegiatan per hari"],
  ["6.2",""],["6.3",""],["7.1",""],["7.2",""],["7.3",""],["7.4",""],
  ["8.1",""],["8.2","2 laporan per hari"]
]);
function applyUpdate(base){
  switch(base.code){
    case "1.1":return {...base,activity:"Pengaturan lalu lintas (Gatur) oleh Ka/Waka"};
    case "1.2":return {...base,note:"Senin pagi"};
    case "1.9":return {...base,nextTime:"08.00"};
    case "4.1":case "4.2":case "4.3":
      return {...base,type:"fixed_weekly",weekday:5,deadline:"20.00",note:"Jumat"};
  }
  if(dailyNotes.has(base.code))return {...base,type:"daily",note:dailyNotes.get(base.code)};
  const tasks=satkerRules.filter(r=>r.code===base.code);
  if(base.code==="2.1"){
    const general=Object.freeze({...base,type:"daily"});
    return {...general,tasks:Object.freeze([general,...tasks])};
  }
  if(tasks.length<2)return tasks[0]||base;
  return {...base,type:"by_owner",deadline:null,note:"",tasks:Object.freeze(tasks)};
}
const currentCatalogue=Object.freeze(SCHEDULE_RULES.map(base=>Object.freeze(applyUpdate(base))));
function catalogue(day){return day>=SATKER_START?currentCatalogue:SCHEDULE_RULES;}
export function classifyCadence(code,day=todayWIB(),owner=""){
  const entry=catalogue(day).find(rule=>rule.code===code);
  const rule=owner&&entry?.tasks?entry.tasks.find(task=>task.owner===owner):entry;
  const type=rule?.type||"unknown";
  return {type,slot:({daily:"day",fixed_weekly:"weekday",flexible_weekly:"week",monthly:"month",event:"event",by_owner:"owner"})[type]||"unknown"};
}
function validDate(value){
  const str=clean(value);
  const iso=str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:\D|$)/);
  const local=str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\D|$)/);
  const match=iso||local;
  if(!match)return "";
  const yyyy=Number(iso?match[1]:match[3]),mm=Number(match[2]),dd=Number(iso?match[3]:match[1]);
  const d=new Date(Date.UTC(yyyy,mm-1,dd));
  if(d.getUTCFullYear()!==yyyy||d.getUTCMonth()!==mm-1||d.getUTCDate()!==dd)return "";
  return [yyyy,String(mm).padStart(2,"0"),String(dd).padStart(2,"0")].join("-");
}
function isoDate(value){
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value??""))&&validDate(value)===value
    ?new Date(value+"T00:00:00Z"):null;
}

// Kalender lokal. Setiap tanggal menunjuk ke tepat satu pekan dalam satu
// periode. Hanya tanggal dan nomor pekan yang disimpan, tanpa baris laporan.
const calendarIndex=new Map();
const dayMs=86400000;
const monthYear=new Intl.DateTimeFormat("id-ID",{month:"long",year:"numeric",timeZone:"UTC"});
const longDate=new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const toISO=date=>date.toISOString().slice(0,10);
function dateSpan(first,last){
  const sameMonth=first.getUTCMonth()===last.getUTCMonth();
  const start=sameMonth?first.getUTCDate():first.getUTCFullYear()===last.getUTCFullYear()
    ?first.getUTCDate()+" "+monthYear.format(first).split(" ")[0]:longDate.format(first);
  return start+"–"+longDate.format(last);
}
function periodStart(year,month,mode){
  const first=new Date(Date.UTC(year,month,1));
  if(mode==="monday")first.setUTCDate(1+(8-first.getUTCDay())%7);
  return first;
}
export function calendarForDate(dateISO,mode="monday"){
  const date=isoDate(dateISO);
  if(!date||!["monday","month"].includes(mode))return null;
  const key=mode+"/"+dateISO;
  if(!calendarIndex.has(key)){
    const year=date.getUTCFullYear();
    let month=date.getUTCMonth();
    // Days before the first Monday belong to the preceding period.
    if(date<periodStart(year,month,mode))month--;
    const start=periodStart(year,month,mode);
    const end=periodStart(year,month+1,mode);
    const weeks=[];
    for(let time=+start;time<end;time+=7*dayMs){
      const from=new Date(time),to=new Date(Math.min(time+7*dayMs,+end)-dayMs);
      weeks.push(Object.freeze({number:weeks.length+1,from:toISO(from),to:toISO(to),label:dateSpan(from,to)}));
    }
    Object.freeze(weeks);
    const period=monthYear.format(start);
    for(let time=+start;time<end;time+=dayMs){
      const week=weeks[Math.floor((time-start)/(7*dayMs))];
      calendarIndex.set(mode+"/"+toISO(new Date(time)),Object.freeze({mode,period,weeks,week}));
    }
  }
  return calendarIndex.get(key);
}

// Tema Posko hanya menandai fokus kegiatan. Frekuensi dan pembanding tetap.
const weeklyThemes=[
  {code:"2.1",topic:"Narkoba"},
  {code:"1.9",topic:"Premanisme, pemerasan, kejahatan jalanan, tawuran, dan debt collector"},
  {code:"8.1",topic:"BBM ilegal dan kejahatan ekonomi"},
  {code:"3.4",topic:"Judi daring dan penipuan digital"}
];
function themeCalendar(dateISO,mode,excluded){
  const calendar=calendarForDate(dateISO,mode);
  if(!calendar)return null;
  const weeks=calendar.weeks.map(week=>{
    const theme=weeklyThemes[week.number-1];
    return {...week,theme:theme&&!excluded.has(theme.code)?{...theme}:null,excluded:!!theme&&excluded.has(theme.code)};
  });
  return {...calendar,weeks,week:weeks[calendar.week.number-1]};
}
export function weeklyByLevel(weekly,comparisonCodes){
  return Object.fromEntries(["polda","polres","polsek"].map(level=>[
    level,weekly.filter(rule=>comparisonCodes[level]?.includes(rule.code)).map(rule=>rule.code)
  ]));
}
// Shared catalogue for schedule and unit verification; fixed weekly only on its day.
export function rulesForDates(dates){
  // Gabungan tanggal mempertahankan setiap kode yang berlaku setidaknya satu hari.
  const before=new Set(),after=new Set();
  for(const day of dates){
    const date=isoDate(day);
    if(date)(day>=SATKER_START?after:before).add(date.getUTCDay());
  }
  const included=(rule,weekdays)=>weekdays.size&&(rule.type!=="fixed_weekly"||weekdays.has(rule.weekday));
  return SCHEDULE_RULES.flatMap((base,i)=>{
    if(included(currentCatalogue[i],after))return [currentCatalogue[i]];
    return included(base,before)?[base]:[];
  });
}
function tasksFor(rules){
  return rules.flatMap(rule=>rule.tasks||[rule]);
}
function deadlines(tasks){
  const sameDay=tasks.filter(t=>t.deadline!=="H+1");
  const nextMorning=tasks.filter(t=>t.nextTime);
  const hasNextDay=tasks.some(t=>t.deadline==="H+1"||t.nextTime);
  return {sameDay,nextMorning,hasNextDay};
}
export function timeSummary({sameDay,nextMorning,hasNextDay,deadline}){
  const lines=[];
  const format=new Intl.ListFormat("id-ID");
  for(const [tasks,tomorrow] of [[sameDay,false],[nextMorning,true]]){
    if(!tasks.length)continue;
    const clock=tomorrow?tasks[0].nextTime:tasks[0].deadline;
    const codes=tasks.map(t=>"QW "+t.code+(t.code==="1.10"?(tomorrow?" malam":" pagi"):t.code==="1.14"?" (Ditsamapta)":""));
    lines.push("Pukul "+clock+" WIB "+(tomorrow?"keesokan hari (H+1)":"pada hari pelaksanaan")+" untuk "+format.format(codes)+".");
  }
  if(hasNextDay)lines.push("Batas H+1 jatuh pada "+deadline+".");
  return lines.join(" ");
}
function field(row,names){
  if(!row||typeof row!=="object")return "";
  const keys=Object.keys(row);
  for(const wanted of names){
    const name=keys.find(key=>key.trim().toLowerCase()===wanted.toLowerCase());
    if(name!==undefined&&clean(row[name]))return clean(row[name]);
  }
  return "";
}
function codeOf(input){
  const m=clean(input).match(/(?:QW\s*)?([1-8])\s*\.\s*(\d{1,2})(?!\d)/i);
  return m?Number(m[1])+"."+Number(m[2]):"";
}
function clock(value){
  const match=clean(value).match(/(?:^|[ T])(\d{2}):(\d{2})(?::\d{2})?(?:$|\s|[+-])/);
  if(!match||+match[1]>23||+match[2]>59)return "";
  return match[1]+"."+match[2];
}

const dayLabel=date=>DAYS[date.getUTCDay()]+", "+longDate.format(date);
function nextDay(date){const next=new Date(date);next.setUTCDate(next.getUTCDate()+1);return next;}
export function todayWIB(){
  return new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Jakarta"}).format(new Date());
}

// Kalender umum memakai bulan kalender, termasuk pekan dari periode sebelumnya
// pada awal bulan. Tidak ada baris Excel atau pembanding satuan di pratinjau ini.
export function monthPreview(dateISO,mode="monday"){
  const selected=isoDate(dateISO);
  if(!selected||!["monday","month"].includes(mode))return null;
  const year=selected.getUTCFullYear(),month=selected.getUTCMonth();
  const start=new Date(Date.UTC(year,month,1));
  const last=new Date(Date.UTC(year,month+1,0));
  const shifted=offset=>{
    const maxDay=new Date(Date.UTC(year,month+offset+1,0)).getUTCDate();
    const target=new Date(Date.UTC(year,month+offset,Math.min(selected.getUTCDate(),maxDay)));
    return target.getUTCFullYear()>=1000&&target.getUTCFullYear()<=9999?toISO(target):null;
  };
  const days=[],weeks=[],excluded=new Set();
  let current;
  for(let date=start;date<=last;date=nextDay(date)){
    const iso=toISO(date);
    if(!current||iso>current.to){
      const {week,period}=themeCalendar(iso,mode,excluded);
      current={...week,period,firstInMonth:iso};
      weeks.push(current);
    }
    days.push({iso,number:date.getUTCDate(),label:dayLabel(date),week:current});
  }
  const day=days[selected.getUTCDate()-1];
  const rules=tasksFor(rulesForDates([day.iso]));
  return {
    month:monthYear.format(start),offset:(start.getUTCDay()+6)%7,days,weeks,day,
    previous:shifted(-1),next:shifted(1),deadline:dayLabel(nextDay(selected)),
    assignments:day.iso>=SATKER_START?satkerRules:[],
    ...deadlines(rules),
    notes:day.iso>=SATKER_START?rules.filter(r=>dailyNotes.get(r.code)):[],
    fixed:rules.filter(rule=>rule.type==="fixed_weekly"),
    flexible:rules.filter(rule=>rule.type==="flexible_weekly")
  };
}
function latestReport(rows){
  return rows.map(row=>field(row,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"]))
    .map(value=>({date:validDate(value),time:clock(value)}))
    .filter(item=>item.date&&item.time)
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).at(-1);
}
function fixedLabel(rule){
  if(rule.note==="Senin pagi"&&!rule.activity.includes("Senin pagi"))return rule.activity+", Senin pagi";
  if(rule.code==="1.5")return rule.activity+" ("+rule.note+")";
  if(rule.code==="1.7")return rule.activity+", "+rule.note;
  return rule.activity+(rule.owner?" ("+rule.owner+")":"");
}
function themeNote(rule,themes){
  const week=themes.find(w=>w.theme?.code===rule.code);
  if(!week)return "";
  const topic=week.theme.topic;
  if(themes.length>1){
    if(rule.code==="1.9")return ". Tema minggu ke-2: "+topic.toLowerCase();
    const subject=rule.code==="2.1"?"pekan narkoba":topic[0].toLowerCase()+topic.slice(1);
    return " (minggu ke-"+week.number+": tema "+(rule.code==="8.1"?topic:subject)+")";
  }
  const redundant=rule.activity.toLowerCase().includes(topic.toLowerCase());
  return " (tema minggu ke-"+week.number+", "+week.label+(redundant?"":" — "+topic)+")";
}
function formatGroup(list,heading,themes,dueDay,description="",updated=false){
  if(!list.length)return "";
  return "*"+heading+"*\n\n"+(description?description+"\n\n":"")+list.map((v,i)=>{
    let line=(i+1)+". QW "+v.code+" "+(v.type==="fixed_weekly"?fixedLabel(v):v.activity);
    if(v.owner&&v.type!=="fixed_weekly")line+=" ("+v.owner+")";
    if(v.type==="fixed_weekly"){
      if(v.deadline==="H+1")line+=(v.owner?", 1 kali seminggu pada hari "+DAYS[v.weekday]:"")+", paling lambat "+dueDay;
      else line+=", paling lambat "+DAYS[v.weekday]+" pukul "+v.deadline+" WIB";
    }else if(v.type==="flexible_weekly"){
      line+=updated?", "+v.note:", dilaksanakan 1 kali seminggu dengan hari menyesuaikan, paling lambat H+1 setelah pelaksanaan";
    }else if(v.type==="daily"){
      if(v.nextTime&&v.code==="1.10"){
        line+=", "+v.note+". Patroli pagi paling lambat pukul "+v.deadline+" WIB pada hari pelaksanaan dan patroli malam pukul "+v.nextTime+" WIB keesokan harinya (H+1)";
      }else if(v.nextTime){
        line+=", setiap malam, paling lambat pukul "+v.nextTime+" WIB keesokan harinya (H+1)";
      }else if(v.deadline!=="H+1"){
        line+=", "+v.note+", paling lambat pukul "+v.deadline+" WIB pada hari pelaksanaan";
      }else if(v.owner){
        line+=", "+v.note+", paling lambat "+dueDay+" (H+1)";
      }else if(!updated){
        if(v.code==="1.10")line+=" pagi dan malam (2 laporan)";
        if(v.code==="1.9")line+=", dilaksanakan setiap malam";
        line+=", paling lambat "+dueDay+" (H+1)";
      }else if(v.note)line+=", "+v.note;
    }else if(v.type==="monthly"){
      line+=v.owner?", "+v.note+", paling lambat H+1 setelah pelaksanaan":
        ", dilaksanakan 1 kali sebulan untuk internal (Propam) dan eksternal (Samapta), paling lambat H+1 setelah pelaksanaan. Khusus DIMTAQ eksternal, paling lama 1 x 24 jam setelah diamankan";
    }
    if(v.code!=="2.1"||!v.owner)line+=themeNote(v,themes);
    return line+(i===list.length-1?".":";");
  }).join("\n");
}
function deadlineReminder(date,excluded,groups,isToday){
  const previous=new Date(date-dayMs);
  const yesterday=DAYS[previous.getUTCDay()];
  const fixed=catalogue(toISO(previous)).filter(rule=>rule.type==="fixed_weekly"&&rule.weekday===previous.getUTCDay());
  const codes=fixed.filter(rule=>rule.deadline==="H+1"&&!excluded.has(rule.code)).map(v=>"QW "+v.code+" "+fixedLabel(v));
  // Jangan masukkan tugas dengan batas hari yang sama ke atensi H+1.
  const morning=groups.daily.filter(v=>v.nextTime);
  const daily=groups.daily.filter(v=>v.deadline==="H+1"&&!v.nextTime).map(v=>"QW "+v.code+(v.code==="1.10"?" (pagi dan malam)":""));
  const flexible=groups.event.length||groups.monthly.length||groups.weekly.some(v=>v.type==="flexible_weekly");
  const friday=groups.weekly.filter(v=>v.deadline!=="H+1");
  if(!codes.length&&!daily.length&&!morning.length&&!flexible&&!friday.length)return "";
  const title="*ATENSI BATAS PELAPORAN"+(isToday?" HARI INI":"")+"*";
  const due=isToday?"hari ini, "+DAYS[date.getUTCDay()]:dayLabel(date);
  const activityDay=isToday?yesterday:dayLabel(previous);
  const messages=[];
  const confirm="Untuk kegiatan yang telah melewati batas waktu pelaporan, mohon dilakukan pengecekan dan konfirmasi kembali terhadap kelengkapan pelaporan masing-masing satuan."+
    (flexible?" Khusus kegiatan yang tidak memiliki jadwal hari tetap, agar dilakukan konfirmasi atas pelaksanaannya dan tidak langsung dinyatakan terlambat apabila belum ada laporan.":"");
  if(toISO(date)>=SATKER_START){
    const listing=new Intl.ListFormat("id-ID");
    if(codes.length)messages.push("Mohon cek laporan "+listing.format(codes)+" untuk kegiatan hari "+activityDay+" yang batas pelaporannya berakhir "+due+".");
    if(morning.length){
      const labels=morning.map(v=>"QW "+v.code+(v.code==="1.10"?" patroli malam":""));
      messages.push("Laporan "+listing.format(labels)+" untuk kegiatan hari "+activityDay+" paling lambat pukul "+morning[0].nextTime+" WIB pada "+due+".");
    }
    if(friday.length)messages.push("Batas laporan mingguan "+listing.format(friday.map(v=>"QW "+v.code))+" jatuh pada "+due+" pukul "+friday[0].deadline+" WIB.");
    if(daily.length||flexible)messages.push("Mohon periksa pula kelengkapan laporan kegiatan dengan batas H+1.");
    return [title,messages.join(" "),confirm].join("\n\n");
  }
  if(codes.length){
    messages.push("Mohon perhatian khusus terhadap pelaporan kegiatan hari "+activityDay+", yaitu "+codes.join("; ")+", yang batas pelaporannya berakhir "+due+".");
  }else if(!fixed.length){
    messages.push((isToday?"Hari ini":"Pada hari "+due)+" tidak terdapat batas pelaporan kegiatan mingguan dengan hari tetap dari pelaksanaan hari "+yesterday+".");
  }
  if(daily.length||flexible){
    const list=flexible?[...daily,"serta kegiatan lain"].join(", "):new Intl.ListFormat("id-ID").format(daily);
    messages.push("Pastikan "+(messages.length?"pula ":"")+"kelengkapan laporan "+(daily.length?list:"kegiatan")+" yang dilaksanakan pada hari "+activityDay+" karena batas pelaporannya adalah "+(isToday?"hari ini":due)+".");
  }
  return [title,messages.join(" "),confirm].join("\n\n");
}
export function getScheduleFromExcel(dateISO,dataRows,options={}){
  const date=isoDate(dateISO);
  if(!date)return {supported:false,warning:"Tanggal kegiatan tidak valid.",groups:null,text:"",date:dateISO};
  if(!Array.isArray(dataRows))return {supported:false,warning:"Sheet Data tidak tersedia.",groups:null,text:"",date:dateISO};
  const rows=dataRows.filter(row=>validDate(field(row,["Tanggal kegiatan","Tanggal"]))===dateISO);
  if(!rows.length)return {supported:false,warning:"Tidak ada laporan kegiatan pada tanggal ini. Jadwal tidak dapat diberi waktu pembanding.",groups:null,text:"",date:dateISO};
  const excluded=new Set(options.excludedCodes||[]);
  const calendar=themeCalendar(dateISO,options.weekMode,excluded);
  const rules=rulesForDates([dateISO]).filter(item=>!excluded.has(item.code));
  const tasks=tasksFor(rules);
  const weekly=[...tasks.filter(x=>x.type==="fixed_weekly"),...tasks.filter(x=>x.type==="flexible_weekly")];
  const daily=tasks.filter(x=>x.type==="daily");
  const monthly=tasks.filter(x=>x.type==="monthly");
  const event=tasks.filter(x=>x.type==="event");
  const observed=new Set(rows.map(row=>codeOf(field(row,["Kode","Subkode","Sub Kode"]))).filter(Boolean));
  const unresolved=[...observed].filter(code=>!byCode.has(code));
  const groups={weekly,daily,monthly,event,unconfirmedStage:[],unresolved};
  const reported=latestReport(rows);
  const day=DAYS[date.getUTCDay()];
  const total=rules.length;
  const {sameDay,nextMorning,hasNextDay}=deadlines(tasks);
  const next=nextDay(date),deadline=dayLabel(next),dueDay=DAYS[next.getUTCDay()];
  const today=todayWIB()===dateISO;
  const themes=!calendar||options.themeMode==="none"?[]:options.themeMode==="all"?calendar.weeks:[calendar.week];
  // Sisipkan kegiatan insidental sesuai urutan katalog dalam pengingat harian.
  const reminders=tasks.filter(rule=>rule.type==="daily"||rule.type==="event");
  const timestamp=reported?"berdasarkan data pelaporan Quick Wins hingga "+
    (reported.date===dateISO?"":dayLabel(isoDate(reported.date))+" ")+"pukul "+reported.time+" WIB, ":"";
  const noFixed=date.getUTCDay()===2?(today?"Hari ini":"Hari Selasa")+" tidak ada kegiatan mingguan dengan hari tetap.":"";
  const timing=sameDay.length||nextMorning.length
    ? ", dengan memperhatikan batas pelaporan masing-masing kegiatan."+(hasNextDay?" Untuk kegiatan tanpa batas waktu khusus, pelaporan paling lambat H+1 setelah pelaksanaan.":"")
    : ", dengan memperhatikan batas waktu masing-masing kegiatan, yaitu paling lambat H+1 setelah pelaksanaan.";
  const sections=[
    "Mohon izin mengingatkan Komandan, "+timestamp+"berikut jadwal kegiatan dan pelaporan "+(reported?"":"Quick Wins ")+
      "pada hari "+(today?"ini, ":"")+dayLabel(date)+timing,
    formatGroup(weekly,"PROGRAM MINGGUAN",themes,dueDay,noFixed,dateISO>=SATKER_START),
    formatGroup(reminders,"PROGRAM HARIAN",themes,dueDay,"",dateISO>=SATKER_START),
    formatGroup(monthly,"PROGRAM BULANAN",themes,dueDay),
    deadlineReminder(date,excluded,groups,today)
  ].filter(Boolean);
  sections.push("Mohon kiranya masing-masing satuan dapat melengkapi pelaporan Quick Wins sesuai jadwal dan batas waktu yang telah ditentukan. Tanggal kegiatan pada dashboard agar diisi sesuai tanggal pelaksanaan kegiatan, bukan tanggal pengiriman laporan. Terima kasih, Komandan.");
  return {
    text:total?sections.join("\n\n"):"",supported:true,
    warning:(!total?"Semua kegiatan dalam narasi dikecualikan. ":"")+(unresolved.length?"Kode teramati di luar katalog: "+unresolved.join(" ")+".":""),
    day,date:dateISO,groups,calendar,latest:reported?.time||"",deadline,sameDay,nextMorning,hasNextDay,updated:dateISO>=SATKER_START,
    weeklyCount:weekly.length,dailyCount:daily.length,dailyReportingCount:reminders.length,monthlyCount:monthly.length,eventCount:event.length,unmarkedCount:unresolved.length,total
  };
}
