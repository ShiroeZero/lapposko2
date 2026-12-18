// Sumber aturan: BATAS LAPORAN GIAT QW, acuan operator 18/12/2026;
// dokumen merujuk jadwal Posko 10/12/2026. Jadwal berbeda dari status realisasi.
// H+1 tanggal kegiatan, jam batas tidak tercantum; tema pekan bukan jadwal eksklusif.
// Tidak menyimpulkan kewajiban/kelengkapan satuan dari kode yang tidak muncul.
// Kelas pelaksanaan tetap 4; QW2–8 masuk pengingat PELAPORAN harian dengan NIHIL bila tidak ada kegiatan, sesuai arahan operator 18/12.
const DAYS=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const clean=value=>String(value??"").trim().replace(/\s+/g," ");
export const SCHEDULE_RULES=Object.freeze([
  ["1.1","Gatur Pagi (Pengaturan Lalu Lintas Senin Pagi)","fixed_weekly",1,"Senin pagi"],
  ["1.2","Polisi Peduli Pendidikan (Polidik)","fixed_weekly",1,"Senin"],
  ["1.3","Polisi Peduli Pengangguran (Poliran)","fixed_weekly",4,"Kamis"],
  ["1.4","Kumpul Bersama Masyarakat","fixed_weekly",3,"Rabu"],
  ["1.5","Green Policing","fixed_weekly",5,"Jumat pagi"],
  ["1.6","Jumat Keliling (Jumling)","fixed_weekly",5,"Jumat"],
  ["1.7","Subuh Keliling (Suling)","fixed_weekly",6,"Sabtu subuh"],
  ["1.8","Minggu Kasih","fixed_weekly",0,"Minggu"],
  ["1.9","Patroli Siaga Reserse (Pagar)","daily",null,"setiap malam; tema minggu ke-2: premanisme, pemerasan, kejahatan jalanan, tawuran, debt collector"],
  ["1.10","Patroli Sabhara","daily",null,"2 laporan (pagi dan malam)"],
  ["1.11","Patroli Polisi Perairan","daily",null,"setiap hari"],
  ["1.12","Pencegahan Ekstremisme pada Anak","flexible_weekly",null,"1 kali seminggu, hari menyesuaikan"],
  ["1.13","Polisi Peduli Pangan","flexible_weekly",null,"1 kali seminggu, hari menyesuaikan"],
  ["1.14","DIMTAQ (Disiplin Iman dan Taqwa)","monthly",null,"1 kali sebulan untuk internal (Propam) dan eksternal (Samapta); DIMTAQ eksternal paling lama 1 × 24 jam setelah diamankan"],
  ["2.1","Pemberantasan dan Pemulihan Kawasan Narkoba","event",null,"tema minggu ke-1: narkoba"],
  ["2.2","Pembinaan Kawasan Bersama BNN dan Pemda","event"],
  ["2.3","Rujukan Rehabilitasi Pengguna","event"],
  ["2.4","Penyuluhan Bahaya Narkoba","event"],
  ["3.1","Penegakan Hukum Judi dan Penipuan di Ruang Digital","event"],
  ["3.2","Layanan Aduan Korban Penipuan Daring","event"],
  ["3.3","Edukasi Anti Judi Daring dan Penipuan","event"],
  ["3.4","Patroli Siber","event",null,"tema minggu ke-4: judi daring dan penipuan digital"],
  ["4.1","Pamapta Hadir dan Penanganan ke TKP","event"],
  ["4.2","Petugas Yanmas Menerima Laporan dan Aduan di SPKT","event"],
  ["4.3","Respons Cepat Panggilan 110","event"],
  ["4.4","Layanan Ramah Perempuan dan Anak","event"],
  ["5.1","SP2HP Berkala kepada Pelapor","event"],
  ["5.2","Layanan Informasi Perkara","event"],
  ["5.3","Gelar Perkara atas Pengaduan Masyarakat","event"],
  ["5.4","Keadilan Restoratif untuk Perkara Ringan","event"],
  ["6.1","Layanan SIM, SKCK, dan Tilang tanpa Pungli","event"],
  ["6.2","Copot Hari Itu Juga","event"],
  ["6.3","Kanal Pengaduan Propam/Dumas","event"],
  ["7.1","Satu Desa Satu Bhabinkamtibmas","event"],
  ["7.2","Penataan Personel","event"],
  ["7.3","Polsek Siaga 24 Jam","event"],
  ["7.4","Perkara Ringan dan Rembuk Masyarakat","event"],
  ["8.1","Penanganan BBM Ilegal dan Kejahatan Ekonomi","event",null,"tema minggu ke-3: BBM ilegal dan kejahatan ekonomi"],
  ["8.2","Penanganan TPPO, Korupsi, Penyelundupan, Pencucian Uang, dan Kejahatan Lainnya","event"],
  ["8.3","Penyuluhan KUHP Baru kepada Masyarakat","event"],
  ["8.4","Olah TKP Ilmiah dan Identifikasi Korban","event"]
].map(([code,activity,type,weekday=null,note=""])=>Object.freeze({code,activity,type,weekday,note,deadline:"H+1"})));
const byCode=new Map(SCHEDULE_RULES.map(item=>[item.code,item]));
export function classifyCadence(code){
  const type=byCode.get(code)?.type||"unknown";
  return {type,slot:({daily:"day",fixed_weekly:"weekday",flexible_weekly:"week",monthly:"month",event:"event"})[type]||"unknown"};
}
function validDate(value){
  const str=clean(value);
  const iso=str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\D|$)/);
  const local=str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D|$)/);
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
// Shared catalogue for schedule and unit verification; fixed weekly only on its day.
export function rulesForDates(dates){
  const weekdays=new Set(dates.map(isoDate).filter(Boolean).map(d=>d.getUTCDay()));
  if(!weekdays.size)return [];
  return SCHEDULE_RULES.filter(item=>item.type!=="fixed_weekly"||weekdays.has(item.weekday));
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

const dayLabel=date=>DAYS[date.getUTCDay()]+", "+new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(date);
function nextDay(date){const next=new Date(date);next.setUTCDate(next.getUTCDate()+1);return next;}
function latestReport(rows){
  return rows.map(row=>field(row,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"]))
    .map(value=>({date:validDate(value),time:clock(value)}))
    .filter(item=>item.date&&item.time)
    .sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)).at(-1);
}
function formatGroup(list,heading){
  if(!list.length)return "";
  return "**"+heading+"**\n\n"+list.map((v,i)=>(i+1)+". QW "+v.code+" "+v.activity+
    (v.note?" ("+v.note+")":"")+(i===list.length-1?".":";")).join("\n");
}
export function getScheduleFromExcel(dateISO,dataRows,options={}){
  const date=isoDate(dateISO);
  if(!date)return {supported:false,warning:"Tanggal kegiatan tidak valid.",groups:null,text:"",date:dateISO};
  if(!Array.isArray(dataRows))return {supported:false,warning:"Sheet Data tidak tersedia.",groups:null,text:"",date:dateISO};
  const rows=dataRows.filter(row=>validDate(field(row,["Tanggal kegiatan","Tanggal"]))===dateISO);
  if(!rows.length)return {supported:false,warning:"Tidak ada laporan kegiatan pada tanggal ini. Jadwal tidak dapat diberi waktu pembanding.",groups:null,text:"",date:dateISO};
  const excluded=new Set(options.excludedCodes||[]);
  const rules=rulesForDates([dateISO]).filter(item=>!excluded.has(item.code));
  const weekly=rules.filter(x=>x.type==="flexible_weekly"||x.type==="fixed_weekly"&&x.weekday===date.getUTCDay());
  const daily=rules.filter(x=>x.type==="daily");
  const monthly=rules.filter(x=>x.type==="monthly");
  const event=rules.filter(x=>x.type==="event");
  const observed=new Set(rows.map(row=>codeOf(field(row,["Kode","Subkode","Sub Kode"]))).filter(Boolean));
  const unresolved=[...observed].filter(code=>!byCode.has(code));
  const groups={weekly,daily,monthly,event,unconfirmedStage:[],unresolved};
  const reported=latestReport(rows);
  const day=DAYS[date.getUTCDay()];
  const total=weekly.length+daily.length+monthly.length+event.length;
  const deadline=dayLabel(nextDay(date));
  const sections=[
    "Mohon izin mengingatkan Komandan, berikut jadwal dan ketentuan pelaporan Quick Wins untuk hari "+dayLabel(date)+". "+
      (reported?"Laporan terakhir untuk tanggal kegiatan tersebut tercatat "+dayLabel(isoDate(reported.date))+" pukul "+reported.time+" WIB. ":"")+
      "Kegiatan yang dilaksanakan pada tanggal tersebut dilaporkan paling lambat H+1 ("+deadline+"), dengan tanggal yang diisi sesuai tanggal pelaksanaan kegiatan.",
    formatGroup(weekly,"PROGRAM MINGGUAN"),
    formatGroup([...daily,...event],"PROGRAM HARIAN"),
    formatGroup(monthly,"PROGRAM BULANAN")
  ].filter(Boolean);
  sections.push("Mohon kiranya masing-masing satuan melakukan pengecekan dan melengkapi pelaporan Quick Wins sesuai jadwal dan ketentuan yang berlaku. Terima kasih, Komandan.");
  return {
    text:total?sections.join("\n\n"):"",supported:true,
    warning:(!total?"Semua kegiatan dalam narasi dikecualikan. ":"")+"Acuan jadwal Posko 10 Desember 2026 dari dokumen operator. Batas laporan H+1 tanpa jam tertentu dalam dokumen. QW2–8: pelaporan harian, NIHIL bila tidak ada kegiatan (arahan operator). Jadwal bukan bukti kewajiban atau keterlambatan tiap satuan."+(unresolved.length?" Kode teramati di luar katalog: "+unresolved.join(" ")+".":""),
    day,date:dateISO,groups,latest:reported?.time||"",deadline,
    weeklyCount:weekly.length,dailyCount:daily.length,dailyReportingCount:daily.length+event.length,monthlyCount:monthly.length,eventCount:event.length,unmarkedCount:unresolved.length,total
  };
}
