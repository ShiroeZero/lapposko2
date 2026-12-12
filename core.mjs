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
function dateLabel(iso){
  if(!iso)return "tanggal tidak tersedia";
  const d=new Date(iso+"T00:00:00Z");
  if(Number.isNaN(d.getTime()))return iso;
  return new Intl.DateTimeFormat("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(d);
}
function scope(result){
  if(result.date!=="all")return "tanggal kegiatan "+dateLabel(result.date);
  if(result.dates.length===1)return "tanggal kegiatan "+dateLabel(result.dates[0]);
  return "rentang tanggal kegiatan "+dateLabel(result.dates[0])+" sampai "+dateLabel(result.dates.at(-1));
}
function intro(result) {
  const stamp=result.latest.match(/(?:\s|T)(\d{2}:\d{2})(?::\d{2})?/)?.[1]||
    result.latest.match(/^(\d{2}:\d{2})(?::\d{2})?/)?.[1]||"tidak tersedia";
  return "Mohon izin mengingatkan Komandan.\n\nBerdasarkan file Excel pelaporan Quick Wins (QW 1 s.d. QW 8) untuk "+scope(result)+", dengan waktu laporan terakhir yang tercatat pukul "+stamp+" WIB, berikut hasil pemeriksaan berdasarkan data yang terdapat dalam file:";
}
const closing="\n\nMohon kiranya dilakukan pengecekan serta konfirmasi kepada satuan terkait terhadap data pelaporan tersebut. Terima kasih, Komandan.";
const disclaimer="\n\nCatatan: status 'belum melapor' berarti tidak ada laporan sendiri pada cakupan Excel yang dipilih. Pemeriksaan ini tidak memakai pembanding subkode wajib maupun data hari sebelumnya.";
function detail(u){return u.name+": "+u.reportCount+" laporan sendiri"+(u.reported.length?" (subkode tercatat: "+u.reported.join(" ")+")":" (belum ada subkode tercatat)");}
export function generatePolda(result){
  if(!result)return "";
  let text=intro(result)+"\n\nTINGKAT POLDA JAWA TIMUR\n\n";
  if(!result.polda.length)text+="Tidak ditemukan satuan tingkat Polda pada file.";
  else text+=result.polda.map(detail).join("\n");
  if(!result.hasRoster)text+="\n\nDaftar satuan belum lengkap karena sheet daftar satuan tidak tersedia.";
  return text+closing+disclaimer;
}
export function generatePolres(result,selectedPolres=""){
  if(!result)return "";
  const units=selectedPolres?result.polres.filter(u=>u.name===selectedPolres):result.polres;
  const polresNames=new Set(units.map(u=>u.name.toLocaleLowerCase("id")));
  const polsek=result.polsek.filter(u=>polresNames.has(u.polres.toLocaleLowerCase("id")));
  const polresAbsent=units.filter(u=>u.reportCount===0);
  const polsekAbsent=polsek.filter(u=>u.reportCount===0);
  let text=intro(result)+"\n\nTINGKAT POLRES DAN POLSEK JAJARAN\n\n";
  text+="Polres: "+units.filter(u=>u.reportCount>0).length+" dari "+units.length+" sudah memiliki laporan sendiri; "+polresAbsent.length+" belum memiliki laporan sendiri.\n";
  text+="Polsek: "+polsek.filter(u=>u.reportCount>0).length+" dari "+polsek.length+" sudah memiliki laporan sendiri; "+polsekAbsent.length+" belum memiliki laporan sendiri.\n\n";
  text+="A. POLRES TANPA LAPORAN SENDIRI\n";
  text+=polresAbsent.length?polresAbsent.map((u,i)=>(i+1)+". "+u.name).join("\n"):"Tidak ada Polres tanpa laporan sendiri pada daftar satuan yang tersedia.";
  text+="\n\nB. POLSEK TANPA LAPORAN SENDIRI\n";
  const grouped=new Map();
  for(const u of polsekAbsent){
    if(!grouped.has(u.polres))grouped.set(u.polres,[]);
    grouped.get(u.polres).push(u.name);
  }
  if(grouped.size)text+=[...grouped].sort((a,b)=>a[0].localeCompare(b[0],"id")).map(([name,names],i)=>(i+1)+". "+name+" ("+names.length+" Polsek): "+names.sort((a,b)=>a.localeCompare(b,"id")).join(", ")).join("\n");
  else text+="Tidak ada Polsek tanpa laporan sendiri pada daftar satuan yang tersedia.";
  if(!result.hasRoster)text+="\n\nPERINGATAN: File tidak memiliki daftar satuan lengkap. Nama satuan yang tidak pernah mengirim laporan mungkin tidak terdeteksi.";
  return text+closing+disclaimer;
}
