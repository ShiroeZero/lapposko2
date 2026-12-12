// LAPHAR MONITORING QW
// Single source of truth: uploaded Excel file. No benchmark, previous-day comparison, or mandatory-code list.

export function compareCode(a,b) {
  const [am,an]=a.split(".").map(Number),[bm,bn]=b.split(".").map(Number);
  return am-bm || an-bn;
}
export function parseCodes(value) {
  const matches=String(value??"").match(/(?:QW\s*)?[1-8]\s*[.]\s*[0-9]{1,2}/gi)||[];
  return [...new Set(matches.map(s=>s.replace(/QW\s*/ig,"").replace(/\s/g,"")))].sort(compareCode);
}
export function normalizeCode(value) {return parseCodes(value)[0]||"";}
export function normalizeDate(value) {
  if(value instanceof Date && !Number.isNaN(value.getTime())) {
    return [value.getFullYear(),String(value.getMonth()+1).padStart(2,"0"),String(value.getDate()).padStart(2,"0")].join("-");
  }
  const s=String(value??"").trim();
  const iso=s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if(iso)return iso[1]+"-"+iso[2].padStart(2,"0")+"-"+iso[3].padStart(2,"0");
  const local=s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if(local)return local[3]+"-"+local[2].padStart(2,"0")+"-"+local[1].padStart(2,"0");
  return "";
}
function norm(v){return String(v??"").trim().replace(/\s+/g," ");}
function get(row,fields) {
  for(const key of fields)if(row[key]!==undefined && row[key]!==null)return row[key];
  return "";
}
function levelOf(v){
  const s=norm(v).toLocaleLowerCase("id");
  if(s==="polda")return "polda";
  if(["polres","polresta","polrestabes"].includes(s))return "polres";
  if(s==="polsek")return "polsek";
  return "";
}
function identity(row){
  const level=levelOf(get(row,["Tingkat","tingkat","Level"]));
  const polda=norm(get(row,["Polda","polda"]))||"Polda Jawa Timur";
  const polres=norm(get(row,["Polres","polres","Polres induk","Induk Polres"]));
  const polsek=norm(get(row,["Polsek","polsek"]));
  const named=norm(get(row,["Satuan","satuan","Nama Satuan"]));
  const name=named||(level==="polda"?polda:level==="polres"?polres:polsek);
  return {level,name,polres:level==="polsek"?polres:level==="polres"?(polres||name):"",polda};
}
function unitKey(u){
  const parent=u.level==="polsek"?norm(u.polres).toLocaleLowerCase("id")+"|":"";
  return u.level+"|"+parent+norm(u.name).toLocaleLowerCase("id");
}
function sortUnits(a,b){
  return a.name.localeCompare(b.name,"id",{sensitivity:"base"}) || a.polres.localeCompare(b.polres,"id",{sensitivity:"base"});
}

export function analyze({dataRows,rosterRows=[],date="all"}) {
  if(!Array.isArray(dataRows)||!dataRows.length)throw new Error("Sheet Data kosong atau tidak tersedia.");
  const dates=[...new Set(dataRows.map(row=>normalizeDate(get(row,["Tanggal kegiatan","Tanggal Kegiatan","Tanggal"]))).filter(Boolean))].sort();
  if(!dates.length)throw new Error("Kolom Tanggal kegiatan tidak tersedia.");
  const selectedDate=date==="all"?"all":date||"all";
  if(selectedDate!=="all"&&!dates.includes(selectedDate))throw new Error("Tanggal tersebut tidak ada dalam Excel.");
  const hasRoster=Array.isArray(rosterRows)&&rosterRows.some(row=>identity(row).level&&identity(row).name);
  const map=new Map();
  let malformed=0,unknownParent=0;
  const upsert=id=>{
    if(!id.level||!id.name)return null;
    const k=unitKey(id);
    if(!map.has(k))map.set(k,{...id,codes:new Set(),ids:new Set(),rowCount:0,reportCount:0,reported:[],sheetReported:null});
    return map.get(k);
  };
  for(const row of rosterRows){
    const id=identity(row),u=upsert(id);
    if(u)u.sheetReported=Number(get(row,["Laporan sendiri"]))||0;
  }
  for(const row of dataRows)upsert(identity(row));
  let selectedRows=0,latest="";
  dataRows.forEach((row,i)=>{
    const rowDate=normalizeDate(get(row,["Tanggal kegiatan","Tanggal Kegiatan","Tanggal"]));
    if(selectedDate!=="all"&&rowDate!==selectedDate)return;
    selectedRows++;
    const id=identity(row);
    const u=upsert(id);
    if(!u){malformed++;return;}
    if(u.level==="polsek"&&!u.polres)unknownParent++;
    const code=normalizeCode(get(row,["Kode","kode","Subkode","Sub Kode"]));
    if(code)u.codes.add(code);
    const reportId=norm(get(row,["ID laporan utama","ID Laporan Utama","ID laporan"]));
    u.ids.add(reportId||"baris-"+i);
    u.rowCount++;
    const time=norm(get(row,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"]));
    if(time>latest)latest=time;
  });
  for(const u of map.values()){
    u.reportCount=u.ids.size;
    u.reported=[...u.codes].sort(compareCode);
  }
  const polda=[...map.values()].filter(u=>u.level==="polda").sort(sortUnits);
  const polres=[...map.values()].filter(u=>u.level==="polres").sort(sortUnits);
  const polsek=[...map.values()].filter(u=>u.level==="polsek").sort(sortUnits);
  const children=new Map();
  for(const u of polsek){
    const parent=norm(u.polres).toLocaleLowerCase("id");
    if(!children.has(parent))children.set(parent,[]);
    children.get(parent).push(u);
  }
  for(const list of children.values())list.sort(sortUnits);
  const warnings=[];
  if(!hasRoster)warnings.push("Tidak ada daftar satuan pada sheet 'Satuan tanpa laporan'. Hanya satuan yang muncul dalam Data dapat diidentifikasi; daftar satuan tanpa laporan tidak lengkap.");
  if(dates.length>1)warnings.push("Excel memuat "+dates.length+" tanggal kegiatan ("+dates[0]+" s.d. "+dates.at(-1)+"). Pilih Semua tanggal untuk cakupan seluruh file atau satu tanggal tertentu.");
  if(malformed)warnings.push(malformed+" baris tidak memiliki Tingkat/Satuan yang dapat dikenali.");
  if(unknownParent)warnings.push(unknownParent+" baris Polsek tidak memiliki nama Polres induk.");
  if(polres.length!==39)warnings.push("Dalam Excel terdeteksi "+polres.length+" Polres. Pastikan cakupan satuan sesuai kebutuhan.");
  if(selectedDate==="all"&&hasRoster){
    const mismatch=[...map.values()].filter(u=>u.sheetReported!==null && u.sheetReported!==u.reportCount);
    if(mismatch.length)warnings.push("Ditemukan "+mismatch.length+" perbedaan antara hitungan unik laporan Data dan kolom Laporan sendiri pada sheet daftar satuan. Angka pada aplikasi dihitung dari ID laporan di Data.");
  }
  const countReported=arr=>arr.filter(u=>u.reportCount>0).length;
  return {
    date:selectedDate,dates,latest,selectedRows,hasRoster,warnings,
    polda,polres,polsek,children,
    stats:{
      poldaTotal:polda.length,poldaReported:countReported(polda),poldaNoReport:polda.length-countReported(polda),
      poldaReports:polda.reduce((n,u)=>n+u.reportCount,0),
      polresTotal:polres.length,polresReported:countReported(polres),polresNoReport:polres.length-countReported(polres),
      polsekTotal:polsek.length,polsekReported:countReported(polsek),polsekNoReport:polsek.length-countReported(polsek)
    }
  };
}
// Redaksi pengingat dipertahankan mengikuti contoh asli pengguna.
// Bagian yang menyatakan kekurangan SUBKODE berdasarkan pembanding tidak boleh
// diterbitkan dari Excel berisi laporan masuk saja; hanya status yang terbukti.
function hariDanTanggal(iso) {
  const d = new Date(iso + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return iso;
  const hari = new Intl.DateTimeFormat("id-ID", {weekday:"long",timeZone:"UTC"}).format(d);
  const tanggal = new Intl.DateTimeFormat("en-GB", {day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"}).format(d);
  return hari + ", " + tanggal;
}
function cakupanTanggal(result) {
  if (result.date !== "all") return hariDanTanggal(result.date);
  if (result.dates.length === 1) return hariDanTanggal(result.dates[0]);
  return hariDanTanggal(result.dates[0]) + " s.d. " + hariDanTanggal(result.dates.at(-1));
}
function jamLaporan(result) {
  const text = String(result.latest || "");
  return text.match(/(?:\s|T)(\d{2}:\d{2})(?::\d{2})?/)?.[1] ||
    text.match(/^(\d{2}:\d{2})(?::\d{2})?/)?.[1] || "tidak tersedia";
}
function pembuka(result, jenis) {
  const lead = "Mohon izin mengingatkan Komandan, berdasarkan data pelaporan Quick Wins (QW 1 s.d. QW 8) hari " +
    cakupanTanggal(result) + ", hingga pukul " + jamLaporan(result).replace(":",".") + " WIB, ";
  return lead + (jenis === "polda"
    ? "berikut rincian pelaporan tingkat Polda Jawa Timur berdasarkan data Excel:"
    : "berikut rincian Polres dan Polsek jajaran Polda Jawa Timur yang belum tercatat melapor berdasarkan data Excel:");
}
const penutup = "Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.";

export function generatePolda(result) {
  if (!result) return "";
  const lines = result.polda.length
    ? result.polda.map(u => u.reportCount > 0
      ? u.name + (u.reported.length ? " (" + u.reported.join(" ") + ")" : "")
      : u.name + " — belum ada laporan sama sekali")
    : ["Data pelaporan tingkat Polda tidak tercantum dalam Excel."];
  return pembuka(result,"polda") + "\n\n" + lines.join("\n") + "\n\n" + penutup;
}
export function generatePolres(result,selectedPolres="") {
  if (!result) return "";
  const units = selectedPolres
    ? result.polres.filter(u=>u.name===selectedPolres)
    : result.polres;
  const blocks = [];
  units.forEach(u=>{
    const children = result.children.get(u.name.toLocaleLowerCase("id")) || [];
    const absent = children.filter(s=>s.reportCount===0);
    if (u.reportCount > 0 && absent.length === 0) return;
    const lines=[(blocks.length+1)+". "+u.name+(u.reportCount===0?" — belum ada laporan sama sekali":"")];
    absent.forEach(s=>lines.push("* "+s.name+" — belum ada laporan sama sekali"));
    blocks.push(lines.join("\n"));
  });
  const content = blocks.length
    ? blocks.join("\n\n")
    : "Tidak ditemukan Polres atau Polsek yang belum memiliki laporan sendiri pada data satuan yang tercantum dalam Excel.";
  return pembuka(result,"polres") + "\n\n" + content + "\n\n" + penutup;
}
