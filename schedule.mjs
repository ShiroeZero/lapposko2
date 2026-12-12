// Jadwal narasi kegiatan Quick Wins, berdasarkan teks contoh yang diberikan
// pengguna. Bukan laporan masuk Excel dan bukan daftar kewajiban universal.
// Tambahkan hari lain hanya setelah jadwalnya diberikan/terverifikasi.

export const DAILY_QW = Object.freeze([
  ["1.9","Patroli Siaga Reserse (Pagar) pukul 08.00 WIB keesokan harinya"],
  ["1.10","Patroli Sabhara P. Pagi pukul 20.00 WIB dan P. Malam pukul 08.00 WIB keesokan harinya"],
  ["1.11","Patroli Polisi Perairan pukul 20.00 WIB"],
  ["1.14","DIMTAQ pukul 20.00 WIB"],
  ["2.1","Pemberantasan dan pemulihan kawasan narkoba"],
  ["2.2","Pembinaan kawasan bersama BNN dan Pemda"],
  ["2.3","Rujukan rehabilitasi pengguna"],
  ["2.4","Penyuluhan bahaya narkoba"],
  ["3.1","Penegakan hukum judi dan penipuan di ruang digital"],
  ["3.2","Layanan aduan korban penipuan daring"],
  ["3.3","Edukasi anti judi daring dan penipuan"],
  ["4.1","Pamapta hadir dan penanganan ke TKP"],
  ["4.2","Petugas Yanmas menerima laporan dan aduan di SPKT"],
  ["4.3","Respons cepat panggilan 110"],
  ["4.4","Layanan ramah perempuan dan anak"],
  ["5.1","SP2HP berkala kepada pelapor"],
  ["5.2","Layanan informasi perkara"],
  ["5.3","Gelar perkara atas pengaduan masyarakat"],
  ["5.4","Keadilan restoratif untuk perkara ringan"],
  ["6.1","Layanan SIM, SKCK, dan tilang tanpa pungli"],
  ["6.2","Copot hari itu juga"],
  ["6.3","Kanal pengaduan Propam/Dumas"],
  ["7.1","Satu desa satu Bhabinkamtibmas"],
  ["7.2","Penataan personel"],
  ["7.3","Polsek siaga 24 jam"],
  ["7.4","Perkara ringan dan rembuk masyarakat"],
  ["8.2","Penanganan TPPO, korupsi, penyelundupan, pencucian uang, dan kejahatan lainnya"],
  ["8.3","Penyuluhan KUHP baru kepada masyarakat"],
  ["8.4","Olah TKP ilmiah dan identifikasi korban"]
]);

const DAYS = Object.freeze(["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"]);
// Hanya jadwal mingguan yang secara eksplisit disebut dalam contoh pengguna.
// Jangan menambahkan jadwal mingguan Senin/Selasa/Rabu/Jumat/Minggu dengan asumsi.
const WEEKLY = Object.freeze({
  4: Object.freeze([["1.3","Polisi Peduli Pengangguran (Poliran) hari Kamis"]]),
  6: Object.freeze([["1.7","Subuh Keliling Bersama Masyarakat (Suling) hari Sabtu"]])
});

function parseDate(dateISO){
  if(typeof dateISO!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(dateISO))return null;
  const [y,m,d]=dateISO.split("-").map(Number);
  const dt=new Date(Date.UTC(y,m-1,d));
  if(dt.getUTCFullYear()!==y||dt.getUTCMonth()!==m-1||dt.getUTCDate()!==d)return null;
  return dt;
}
function fullDate(date){
  return new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(date);
}
function wibTime(value){
  const match=String(value||"").match(/(?:\s|T)(\d{2}):(\d{2})(?::\d{2})?/);
  const fallback=String(value||"").match(/^(\d{2}):(\d{2})(?::\d{2})?/);
  const parts=match||fallback;
  if(!parts)return null;
  const h=Number(parts[1]),m=Number(parts[2]);
  return h<=23&&m<=59?parts[1]+"."+parts[2]:null;
}
export function generateDailySchedule(dateISO,latestTime){
  const date=parseDate(dateISO);
  if(!date)return {text:"",warning:"Tanggal kegiatan tidak valid atau belum dipilih.",supported:false};
  const day=date.getUTCDay();
  const weekly=WEEKLY[day];
  if(!weekly){
    return {
      text:"",
      warning:"Jadwal PROGRAM MINGGUAN untuk hari "+DAYS[day]+
        " belum tersedia dalam contoh yang diberikan. Narasi jadwal tidak dibuat agar tidak ada kegiatan yang dikarang.",
      supported:false
    };
  }
  const dd=String(date.getUTCDate()).padStart(2,"0");
  const mm=String(date.getUTCMonth()+1).padStart(2,"0");
  const y=date.getUTCFullYear();
  const d=DAYS[day];
  const latest=wibTime(latestTime);
  // Jika waktu pelaporan tidak ada, jangan mencetak 'hingga pukul' yang tidak terbukti.
  const intro="Mohon izin mengingatkan Komandan, "+
    (latest?"berdasarkan data pelaporan Quick Wins hingga pukul "+latest+" WIB, ":"")+
    "berikut QW yang perlu dilaporkan pada hari ini, "+d+", "+dd+"/"+mm+"/"+y+
    ", sampai batas waktu pukul 20.00 WIB:";
  const weeklyText=weekly.map(([code,label],i)=>(i+1)+". QW "+code+" "+label+".").join("\n");
  const dailyText=DAILY_QW.map(([code,label],i)=>(i+1)+". QW "+code+" "+label+(i===DAILY_QW.length-1?".":";")).join("\n");
  const attention=day===6
    ? "Mohon perhatian khusus terhadap pelaporan QW 1.7 Subuh Keliling Bersama Masyarakat (Suling) yang dijadwalkan pada hari ini, "+d+", "+fullDate(date)+"."
    : "Mohon perhatian khusus terhadap pelaporan QW 1.3 Polisi Peduli Pengangguran (Poliran) yang dijadwalkan pada hari ini, "+d+", "+fullDate(date)+".";
  const ending=[
    "Untuk kegiatan yang telah melewati batas waktu pelaporan, mohon dilakukan pengecekan dan konfirmasi kembali terhadap kelengkapan pelaporan masing-masing satuan.",
    "Mohon kiranya masing-masing satuan dapat melengkapi pelaporan Quick Wins sesuai jadwal dan batas waktu yang telah ditentukan.",
    "Terima kasih, Komandan"
  ];
  const text=[intro,"**PROGRAM MINGGUAN**",weeklyText,"**PROGRAM HARIAN**",dailyText,attention,...ending].join("\n\n");
  return {text,warning:"",supported:true,day:d,date:dateISO,weeklyCount:weekly.length,dailyCount:DAILY_QW.length};
}
