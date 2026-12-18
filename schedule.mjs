// Narasi pengingat jadwal QW: pisahkan JADWAL dari REALISASI.
// Jadwal QW 1.1-1.8 berdasar paparan kegiatan dan jadwal Posko yang
// diberikan operator. Daftar harian mengikuti contoh pengingat Kelompok 3,
// masih perlu verifikasi per subkode terhadap ketentuan resmi.
// Kelas slot ANEV: 1.9–1.11 = day, 1.12–1.13 = week, 1.14 = stage.
// Mingguan 1.12/1.13 tidak memiliki hari khusus dan ditampilkan sebagai
// agenda pekan berjalan; QW 1.14 tidak dilabeli harian/mingguan karena
// pelaporannya bulanan dan modul bulanan belum diaktifkan.
// Data Excel hanya memasok waktu laporan terkini dan variasi nama kegiatan.

// Klasifikasi pengingat operasional: ANEV 13/12, Posko dan konfirmasi operator 18/12.
// QW 4.1–4.4 mengikuti agenda Posko, bukan slot agregasi ANEV.
const SLOT_CLASS={
  "1.1":"weekday","1.2":"weekday","1.3":"weekday","1.4":"weekday",
  "1.5":"weekday","1.6":"weekday","1.7":"weekday","1.8":"weekday",
  "1.9":"day","1.10":"day","1.11":"day","1.12":"week","1.13":"week",
  "1.14":"stage","4.1":"day","4.2":"day","4.3":"day",
  "4.4":"day","8.1":"stage","8.2":"day",
  "6.1":"day","6.2":"day","6.3":"day"
};
export function classifyCadence(code){
  const slot=SLOT_CLASS[code]||"unknown";
  return {slot,type:slot==="day"?"daily":slot==="weekday"?"fixed_weekly":
    slot==="week"?"flexible_weekly":code==="1.14"?"monthly":
    slot==="stage"?"unconfirmed_stage":"unknown"};
}

const DAYS=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const clean=value=>String(value??"").trim().replace(/\s+/g," ");
const WEEKLY=[
  ["1.1","Pengaturan Lalu Lintas Senin Pagi",1],
  ["1.2","Polisi Peduli Pendidikan (Polidik)",1],
  ["1.3","Polisi Peduli Pengangguran (Poliran)",4],
  ["1.4","Kumpul Bersama Masyarakat",3],
  ["1.5","Green Policing",5],
  ["1.6","Jumat Keliling (Jumling)",5],
  ["1.7","Subuh Keliling Bersama Masyarakat (Suling)",6],
  ["1.8","Minggu Kasih",0]
];
// Kelas mingguan ANEV dan jadwal Posko dipertahankan.
const FLEXIBLE_WEEKLY=[
 ["1.12","Pencegahan Ekstremisme pada Anak"],
 ["1.13","Polisi Peduli Pangan"]
];
// Daftar pengingat operasional Kelompok 3 (13/12), dikoreksi agar tidak
// menduplikasi kelas mingguan/bulanan. QW 4.1–4.4 dan 6.1–6.3 harian
// mengikuti agenda Posko dan konfirmasi operator 18/12. Kode lainnya tetap tentatif.
const DAILY=[
  ["1.9","Patroli Siaga Reserse (Pagar)"],
  ["1.10","Patroli Sabhara"],
  ["1.11","Patroli Polisi Perairan"],
  ["2.2","Pembinaan Kawasan Bersama BNN dan Pemda"],
  ["2.3","Rujukan Rehabilitasi Pengguna"],
  ["2.4","Penyuluhan Bahaya Narkoba"],
  ["3.1","Penegakan Hukum Judi dan Penipuan di Ruang Digital"],
  ["3.2","Layanan Aduan Korban Penipuan Daring"],
  ["3.3","Edukasi Anti Judi Daring dan Penipuan"],
  ["4.1","Pamapta Hadir dan Penanganan ke TKP"],
  ["4.2","Petugas Yanmas Menerima Laporan dan Aduan di SPKT"],
  ["4.3","Respons Cepat Panggilan 110"],
  ["4.4","Layanan Ramah Perempuan dan Anak"],
  ["5.1","SP2HP Berkala kepada Pelapor"],
  ["5.2","Layanan Informasi Perkara"],
  ["5.3","Gelar Perkara atas Pengaduan Masyarakat"],
  ["5.4","Keadilan Restoratif untuk Perkara Ringan"],
  ["6.1","Layanan SIM, SKCK, dan Tilang tanpa Pungli"],
  ["6.2","Copot Hari Itu Juga"],
  ["6.3","Kanal Pengaduan Propam/Dumas"],
  ["7.1","Satu Desa Satu Bhabinkamtibmas"],
  ["7.2","Penataan Personel"],
  ["7.3","Polsek Siaga 24 Jam"],
  ["7.4","Perkara Ringan dan Rembuk Masyarakat"],
  ["8.2","Penanganan TPPO, Korupsi, Penyelundupan, Pencucian Uang, dan Kejahatan Lainnya"],
  ["8.3","Penyuluhan KUHP Baru kepada Masyarakat"]
];
const MONTHLY=[["1.14","DIMTAQ"]];
const UNCONFIRMED_STAGE=["8.1"];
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
function latestClock(rows){
  return rows.map(row=>clock(field(row,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"])))
    .filter(Boolean).sort().at(-1)||"";
}
const allDaily=DAILY.map(([code,activity])=>({code,activity,provisional:classifyCadence(code).type!=="daily"}));
const allWeekly=WEEKLY.map(([code,activity,weekday])=>({code,activity,weekday}));
const flexibleWeekly=FLEXIBLE_WEEKLY.map(([code,activity])=>({code,activity,flexible:true}));
const monthly=MONTHLY.map(([code,activity])=>({code,activity}));
function formatGroup(list,heading){
  if(!list.length)return "";
  return "**"+heading+"**\n\n"+list.map((v,i)=>(i+1)+". QW "+v.code+" "+v.activity+
    (i===list.length-1?".":";")).join("\n");
}

export function getScheduleFromExcel(dateISO,dataRows,options={}){
  const date=isoDate(dateISO);
  if(!date)return {supported:false,warning:"Tanggal kegiatan tidak valid.",groups:null,text:"",date:dateISO};
  if(!Array.isArray(dataRows))return {supported:false,warning:"Sheet Data tidak tersedia.",groups:null,text:"",date:dateISO};
  const rows=dataRows.filter(row=>validDate(field(row,["Tanggal kegiatan","Tanggal"]))===dateISO);
  if(!rows.length)return {supported:false,warning:"Tidak ada laporan kegiatan pada tanggal ini. Jadwal tidak dapat diberi waktu pembanding.",groups:null,text:"",date:dateISO};
  const excluded=options.excludedCodes instanceof Set?options.excludedCodes:new Set(options.excludedCodes||[]);
  const weekly=[...allWeekly.filter(item=>item.weekday===date.getUTCDay()),...flexibleWeekly].filter(item=>!excluded.has(item.code));
  const daily=allDaily.filter(item=>!excluded.has(item.code));
  const observed=new Set(rows.map(row=>codeOf(field(row,["Kode","Subkode","Sub Kode"]))).filter(Boolean));
  const unresolved=[...observed].filter(code=>classifyCadence(code).type==="unknown");
  const groups={weekly,daily,monthly,unconfirmedStage:UNCONFIRMED_STAGE,unresolved};
  const day=DAYS[date.getUTCDay()];
  const dateText=day+", "+String(date.getUTCDate()).padStart(2,"0")+"/"+
    String(date.getUTCMonth()+1).padStart(2,"0")+"/"+date.getUTCFullYear();
  const reported=latestClock(rows);
  const sections=[
    "Mohon izin mengingatkan Komandan, "+
      (reported?"berdasarkan pelaporan Quick Wins hingga pukul "+reported+" WIB, ":"")+
      "berikut kegiatan Quick Wins yang dijadwalkan pada hari "+dateText+":",
    formatGroup(weekly,"PROGRAM MINGGUAN"),
    formatGroup(daily,"PROGRAM HARIAN")
  ].filter(Boolean);
  if(weekly.some(x=>!x.flexible)){
    sections.push("Mohon perhatian khusus terhadap pelaporan "+
      weekly.filter(x=>!x.flexible).map(item=>"QW "+item.code+" "+item.activity).join(" dan ")+
      " yang dijadwalkan pada hari "+day+", "+
      new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(date)+".");
  }
  sections.push("Mohon kiranya masing-masing satuan melakukan pengecekan dan melengkapi pelaporan Quick Wins sesuai jadwal dan ketentuan yang berlaku. Terima kasih, Komandan.");
  return {
    text:weekly.length||daily.length?sections.join("\n\n"):"",supported:true,
    warning:(!weekly.length&&!daily.length?"Semua kegiatan dalam narasi dikecualikan. ":"")+"Jadwal mingguan mengikuti Excel ANEV/Posko; QW 4.1–4.4 harian mengikuti agenda Posko (slot ANEV berbeda); QW 6.1–6.3 harian sesuai konfirmasi operator. Daftar harian tambahan mengacu pengingat Kelompok 3 dan masih perlu verifikasi ketentuan per satuan: "+allDaily.filter(x=>x.provisional).map(x=>x.code).join(" ")+". "+(unresolved.length?"Kode teramati dengan kelas belum terverifikasi: "+unresolved.join(" ")+".":""),
    day,date:dateISO,groups,latest:reported,
    weeklyCount:weekly.length,dailyCount:daily.length,
    monthlyCount:monthly.length,unmarkedCount:unresolved.length,total:weekly.length+daily.length+monthly.length
  };
}
