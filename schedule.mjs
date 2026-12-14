// Narasi kegiatan diambil HANYA dari sheet Data pada Excel yang diunggah.
// Sheet laporan masuk tidak selalu menyertakan frekuensi; tanpa penanda
// eksplisit kegiatan tidak diklaim sebagai harian, mingguan, atau bulanan.

const DAYS=["Minggu","Senin","Selasa","Rabu","Kamis","Jumat","Sabtu"];
const clean=v=>String(v??"").trim().replace(/\s+/g," ");
const sortCode=(a,b)=>{
  const [am,an]=a.code.split(".").map(Number),[bm,bn]=b.code.split(".").map(Number);
  return am-bm||an-bn;
};
function validDate(value){
  const str=clean(value);
  const match=str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:\D|$)/) ||
    str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D|$)/);
  if(!match)return "";
  const year=match[1].length===4?Number(match[1]):Number(match[3]);
  const month=match[1].length===4?Number(match[2]):Number(match[2]);
  const day=match[1].length===4?Number(match[3]):Number(match[1]);
  const dt=new Date(Date.UTC(year,month-1,day));
  if(dt.getUTCFullYear()!==year||dt.getUTCMonth()!==month-1||dt.getUTCDate()!==day)return "";
  return [year,String(month).padStart(2,"0"),String(day).padStart(2,"0")].join("-");
}
function isoDate(iso){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(iso??"")))return null;
  return validDate(iso)===iso?new Date(iso+"T00:00:00Z"):null;
}
function value(row,keys){
  if(!row||typeof row!=="object")return "";
  const names=Object.keys(row);
  for(const key of keys){
    const k=names.find(name=>name.trim().toLowerCase()===key.toLowerCase());
    if(k!==undefined&&clean(row[k]))return clean(row[k]);
  }
  return "";
}
function codeOf(value){
  const match=clean(value).match(/(?:QW\s*)?([1-8])\s*\.\s*(\d{1,2})(?!\d)/i);
  return match?Number(match[1])+"."+Number(match[2]):"";
}
function frequency(row,activity){
  const explicit=value(row,[
    "Frekuensi","Frekuensi pelaporan","Periode pelaporan","Siklus pelaporan",
    "Jenis pelaporan","Kategori pelaporan","Periode kegiatan","Jadwal kegiatan"
  ]);
  const str=explicit||activity;
  if(/\b(bulanan|per bulan|setiap bulan|tiap bulan)\b/i.test(str))return "monthly";
  if(/\b(mingguan|per minggu|setiap minggu|tiap minggu)\b/i.test(str))return "weekly";
  if(/\b(harian|per hari|setiap hari|tiap hari)\b/i.test(str))return "daily";
  const weekdays=[...str.matchAll(/\b(minggu|senin|selasa|rabu|kamis|jumat|jum'at|sabtu)\b/gi)]
    .map(x=>x[1].toLowerCase().replace("'",""));
  if(weekdays.length)return "weekly";
  return "unmarked";
}
function reportedClock(value){
  const str=clean(value);
  const match=str.match(/(?:^|[ T])(\d{2}):(\d{2})(?::\d{2})?(?:$|\s|[+-])/);
  if(!match)return "";
  const h=Number(match[1]),m=Number(match[2]);
  return h<=23&&m<=59?match[1]+"."+match[2]:"";
}
function fullDate(dt){
  return new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(dt);
}
function formattedTime(rows){
  const times=rows.map(r=>reportedClock(value(r,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"]))).filter(Boolean).sort();
  return times.at(-1)||"";
}

export function getScheduleFromExcel(dateISO,dataRows,options={}){
  const date=isoDate(dateISO);
  if(!date)return {supported:false,warning:"Tanggal kegiatan tidak valid.",groups:null,text:"",date:dateISO};
  if(!Array.isArray(dataRows))return {supported:false,warning:"Sheet Data tidak tersedia.",groups:null,text:"",date:dateISO};
  const rows=dataRows.filter(row=>validDate(value(row,["Tanggal kegiatan","Tanggal"]))===dateISO);
  if(!rows.length)return {supported:false,warning:"Tidak ada laporan kegiatan pada tanggal ini.",groups:null,text:"",date:dateISO};

  // Satu kode kegiatan ditampilkan sekali walaupun dilaporkan oleh banyak satuan.
  const codes=new Map(),warnings=[];
  for(const row of rows){
    const code=codeOf(value(row,["Kode","Subkode","Sub Kode"]));
    if(options.excludeQw19to114===true&&/^1\.(?:9|10|11|12|13|14)$/.test(code))continue;
    const activity=value(row,["Kegiatan","Nama kegiatan"]);
    if(!code||!activity)continue;
    if(!codes.has(code))codes.set(code,new Map());
    const choices=codes.get(code);
    choices.set(activity,(choices.get(activity)||0)+1);
  }
  const groups={weekly:[],daily:[],monthly:[],unmarked:[]};
  for(const [code,names] of codes){
    const ordered=[...names].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],"id"));
    const activity=ordered[0][0];
    // Bila suatu kode memiliki nama tidak konsisten, jangan diam-diam
    // mencampurkannya menjadi beberapa kegiatan.
    if(ordered.length>1)warnings.push("Nama kegiatan "+code+" memiliki "+ordered.length+" variasi dalam Excel; nama yang paling sering muncul digunakan.");
    const associated=rows.filter(r=>codeOf(value(r,["Kode","Subkode","Sub Kode"]))===code);
    const explicit=associated.map(r=>frequency(r,activity));
    const counts={weekly:0,daily:0,monthly:0,unmarked:0};
    for(const f of explicit)counts[f]++;
    const marked=["weekly","daily","monthly"].filter(x=>counts[x]>0);
    const cadence=marked.length===1?marked[0]:"unmarked";
    if(marked.length>1)warnings.push("Frekuensi kegiatan "+code+" tidak konsisten; ditampilkan sebagai kegiatan lain.");
    groups[cadence].push({code,activity,reportRows:associated.length});
  }
  for(const group of Object.values(groups))group.sort(sortCode);
  const total=Object.values(groups).reduce((sum,list)=>sum+list.length,0);
  if(!total)return {supported:false,warning:"Kode dan nama kegiatan tidak ditemukan pada tanggal ini.",groups,text:"",date:dateISO};

  const dateText=DAYS[date.getUTCDay()]+", "+
    String(date.getUTCDate()).padStart(2,"0")+"/"+
    String(date.getUTCMonth()+1).padStart(2,"0")+"/"+date.getUTCFullYear();
  const reported=formattedTime(rows);
  const intro="Mohon izin mengingatkan Komandan, "+
    (reported?"berdasarkan pelaporan Quick Wins hingga pukul "+reported+" WIB, ":"")+
    "berikut rincian kegiatan Quick Wins pada hari "+dateText+":";
  const sections=[intro];
  const headings=[
    ["weekly","PROGRAM MINGGUAN"],
    ["daily","PROGRAM HARIAN"],
    ["monthly","PROGRAM BULANAN"],
    ["unmarked","KEGIATAN LAINNYA"]
  ];
  for(const [key,heading] of headings){
    if(!groups[key].length)continue;
    const list=groups[key].map((entry,i)=>(i+1)+". QW "+entry.code+" "+entry.activity+(i===groups[key].length-1?".":";")).join("\n");
    sections.push("**"+heading+"**\n\n"+list);
  }
  if(groups.weekly.length){
    sections.push("Mohon perhatian terhadap kelengkapan pelaporan kegiatan mingguan pada hari "+DAYS[date.getUTCDay()]+", "+fullDate(date)+".");
  }
  sections.push(
    "Mohon kiranya masing-masing satuan melakukan pengecekan dan melengkapi pelaporan Quick Wins sesuai jadwal yang berlaku.",
    "Terima kasih, Komandan"
  );
  return {
    text:sections.join("\n\n"),
    warning:warnings.join(" "),
    supported:true,day:DAYS[date.getUTCDay()],date:dateISO,
    groups,latest:reported,
    weeklyCount:groups.weekly.length,dailyCount:groups.daily.length,
    monthlyCount:groups.monthly.length,unmarkedCount:groups.unmarked.length,
    total
  };
}
