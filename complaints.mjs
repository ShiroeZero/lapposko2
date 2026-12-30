// The exported Keluhan sheet is authoritative for type and reference.
// Dates are WIB wall times. Never interpret an Excel serial in the device zone.
export const programs={
  "1.14":"Disiplin Iman dan Taqwa (DIMTAQ)",
  "6.1":"Layanan SIM, SKCK, dan tilang tanpa pungli",
  "6.3":"Kanal pengaduan Propam/Dumas"
};
export const labels={open:"Belum selesai",done:"Selesai",review:"Perlu cek"};
const text=v=>String(v??"").trim().replace(/\s+/g," ");
const key=v=>text(v).toLowerCase();
const pad=n=>String(n).padStart(2,"0");
export const displayDate=s=>s?s.slice(0,10).split("-").reverse().join("/"):"–";
export const displayStamp=s=>s?displayDate(s)+" "+s.slice(11,16).replace(":",".")+" WIB":"Tidak tersedia";
const times=["waktu (wib)","disimpan (wib)"];
export function excelTime(value,epoch1904=false){
  if(typeof value==="number"){
    if(!(value>0&&value<2958465))return "";
    return new Date(Date.UTC(epoch1904?1904:1899,epoch1904?0:11,epoch1904?1:30)+Math.round(value*86400)*1000).toISOString().slice(0,19);
  }
  const match=text(value).match(/^(\d{1,4})[-/](\d{1,2})[-/](\d{1,4})(?:[ T](\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?)?(?: WIB)?$/i);
  if(!match)return "";
  let [,y,m,d,h="00",min="00",sec="00"]=match;
  if(y.length!==4)[y,d]=[d,y];
  const stamp=y+"-"+pad(m)+"-"+pad(d)+"T"+pad(h)+":"+min+":"+sec;
  const dt=new Date(stamp+"Z");
  return Number.isFinite(+dt)&&dt.toISOString().slice(0,19)===stamp?stamp:"";
}
function stateOf(status){
  if(key(status)==="selesai")return "done";
  if(["diterima","ditindaklanjuti","belum selesai"].includes(key(status)))return "open";
  return "review";
}
function identity(get){
  const lvl=key(get("tingkat"));
  const level=lvl==="polda"?"polda":/^(polres|polresta|polrestabes)$/.test(lvl)?"polres":"";
  const name=text(get("satuan"))||text(get(level));
  return level&&name?{level,name,id:level+"|"+key(name)}:null;
}
const wanted=["keluhan","satuan tanpa laporan","progres","tindak lanjut"];
export function readAnev(XLSX,buffer,name){
  const titles=XLSX.read(buffer,{type:"array",bookSheets:true}).SheetNames;
  const tabs=titles.filter(t=>wanted.includes(key(t)));
  if(!tabs.some(t=>key(t)==="keluhan"))throw Error("Lembar Keluhan tidak tersedia. File ini tidak dihitung.");
  const wb=XLSX.read(buffer,{type:"array",sheets:tabs,dense:true,cellHTML:false,cellText:false});
  const sheets={};
  for(const tab of tabs){
    sheets[tab]=XLSX.utils.sheet_to_json(wb.Sheets[tab],{header:1,raw:true,blankrows:false});
  }
  return parseAnev({name,sheets},!!wb.Workbook?.WBProps?.date1904);
}
export function parseAnev({name,sheets},epoch=false){
  const table=new Map(Object.entries(sheets).map(([t,rows])=>[key(t),rows]));
  const units=new Map(),rows=[],actions=[],warnings=[];
  const time=v=>excelTime(v,epoch);
  let skipped=0;
  for(const tab of wanted){
    const data=table.get(tab);
    if(tab==="keluhan"&&!data?.length)throw Error("Lembar Keluhan tidak tersedia. File ini tidak dihitung.");
    if(!data?.length)continue;
    const header=Array.from(data[0],key);
    if(tab==="keluhan"){
      const missing=["Nomor referensi","Jenis masukan","Kode","Tingkat","Status","Tanggal kegiatan","Tanggal lapor (WIB)"].filter(h=>!header.includes(key(h)));
      if(!header.includes("satuan")&&!header.includes("polres")&&!header.includes("polda"))missing.push("Satuan");
      if(missing.length)throw Error("Kolom yang tidak ditemukan di lembar Keluhan: "+missing.join(", ")+".");
    }
    const indexes=new Map(header.map((h,i)=>[h,i]));
    for(let i=1;i<data.length;i++){
      const get=h=>data[i][indexes.get(h)];
      const ref=text(get("nomor referensi"));
      if(tab==="progres"||tab==="tindak lanjut"){
        const at=time(get(times[tab==="progres"?0:1]));
        if(ref&&at)actions.push({ref,at,before:text(get("status lama")),after:text(get("status baru"))});
        continue;
      }
      const unit=identity(get);
      if(unit)units.set(unit.id,unit);
      if(tab!=="keluhan"||key(get("jenis masukan"))!=="keluhan")continue;
      const code=text(get("kode")).replace(/^qw\s*/i,"");
      if(!Object.hasOwn(programs,code)||key(get("tingkat"))==="polsek")continue;
      const day=time(get("tanggal kegiatan")).slice(0,10),at=time(get("tanggal lapor (wib)"));
      if(!unit||!day||!at||!ref){skipped++;continue;}
      rows.push({...unit,ref,day,at,code,status:text(get("status")),end:time(get("selesai terakhir")).slice(0,10),
        category:text(get("kategori masalah"))||"Tidak tercantum"});
    }
  }
  if(skipped)warnings.push(skipped+" baris tidak dihitung karena referensi, tanggal, waktu lapor, atau satuan tidak lengkap.");
  if(!table.has("satuan tanpa laporan"))warnings.push("Daftar satuan hanya mencakup nama di lembar Keluhan.");
  return {name,units:[...units.values()],rows,actions,warnings};
}
const maxStamp=(a,b)=>a>b?a:b;
const place=u=>u.name.replace(/^polres(?:ta|tabes)?\s+/i,"");
export function summarize(items){
  const totals={total:items.length,done:0,open:0,review:0};
  for(const item of items)totals[item.state]++;
  return totals;
}
// Use the full Polres snapshot. A filtered table must never turn a partial result into an all-clear.
export function polresMessages(report){
  const {groups,cutoff}=report.polres;
  const done=groups.filter(g=>g.total>0&&g.done===g.total);
  const open=groups.filter(g=>g.open>0);
  const period=cutoff?"Rekap s.d. "+displayStamp(cutoff)+".\n\n":"";
  const list=(units,describe)=>units.map((g,i)=>(i+1)+". "+g.name+" "+describe(g)).join("\n");
  return {
    done,open,
    thanks:done.length?period+"Terima kasih kepada Polres jajaran yang telah menyelesaikan seluruh tagihan keluhan Quick Wins.\n\n"+
      list(done,g=>"("+g.done+" tagihan) – selesai."):"",
    reminder:open.length?period+"Mohon izin mengingatkan, Komandan. Berikut sisa tagihan keluhan Quick Wins per Polres.\n\n"+
      list(open,g=>"(sisa "+g.open+" tagihan).")+
      "\n\nMohon masing-masing Polres segera menuntaskan keluhan tersebut dan memperbarui statusnya di Dasbor PBM. Terima kasih, Komandan.":""
  };
}
export function combineAnev(files,cutoff="",corrections=[]){
  // Corrections apply only to the chosen snapshot. Incoming Excel rows remain unchanged.
  const overrides=new Map(corrections.filter(c=>c.cutoff===cutoff).map(c=>[c.ref,c]));
  if(cutoff&&(!excelTime(cutoff)||cutoff.length!==16))throw Error("Pilih batas tanggal dan jam laporan yang valid.");
  const limit=cutoff?cutoff+":59":"",units=new Map(),refs=new Map(),events=new Map(),warnings=[];
  let beyond=0,overlap=0,conflicts=0;
  for(const f of files){
    for(const u of f.units)if(!units.has(u.id))units.set(u.id,{...u,items:[]});
    for(const a of f.actions){
      if(!events.has(a.ref))events.set(a.ref,[]);
      events.get(a.ref).push(a);
    }
    for(const row of f.rows){
      if(limit&&row.at>limit){beyond++;continue;}
      const previous=refs.get(row.ref);
      if(previous){
        overlap++;
        if(["id","code","day","at"].some(k=>previous[k]!==row[k]))previous.conflict=true;
        if(key(previous.status)!==key(row.status))previous.ambiguous=true;
        previous.end=maxStamp(previous.end,row.end);
      }else refs.set(row.ref,{...row});
    }
  }
  for(const row of refs.values()){
    if(row.conflict){conflicts++;continue;}
    const history=(events.get(row.ref)||[]).sort((a,b)=>a.at.localeCompare(b.at));
    const before=history.filter(a=>!limit||a.at<=limit).at(-1);
    const future=limit&&history.find(a=>a.at>limit);
    let status=row.status;
    // Preserve source status separately when showing an earlier reporting window.
    if(future)status=future.before||before?.after||"";
    else if(limit&&row.end&&row.end>limit.slice(0,10))status=before?.after||"";
    else if(row.ambiguous)status=before?.after||"";
    else if(before?.after&&key(before.after)!==key(status))status="";
    if(limit&&row.end===limit.slice(0,10)&&!future&&!before&&limit.slice(11,16)!=="23:59")status="";
    let state=stateOf(status);
    if(row.end&&!future&&(!limit||row.end<limit.slice(0,10))&&state==="open")state="review";
    const item={...row,state,effective:status||"Perlu cek"};
    const edit=overrides.get(row.ref);
    if(edit&&edit.id===row.id&&edit.code===row.code&&edit.at===row.at&&edit.day===row.day&&Object.hasOwn(labels,edit.state)){
      item.automatic=state;
      item.state=edit.state;
      item.manualAt=edit.changedAt;
    }
    units.get(row.id).items.push(item);
  }
  if(overlap)warnings.push(overlap+" baris berulang ditemukan. Setiap nomor referensi dihitung satu kali.");
  if(conflicts)warnings.push(conflicts+" referensi dikeluarkan karena satuan, program, atau tanggal berbeda antarfile.");
  if(beyond)warnings.push(beyond+" baris melewati batas waktu laporan.");
  const out={warnings,cutoff};
  for(const level of ["polda","polres"]){
    const groups=[...units.values()].filter(u=>u.level===level).sort((a,b)=>place(a).localeCompare(place(b),"id"));
    for(const g of groups){
      g.items.sort((a,b)=>a.code.localeCompare(b.code)||a.day.localeCompare(b.day)||a.ref.localeCompare(b.ref));
      Object.assign(g,summarize(g.items));
    }
    const items=groups.flatMap(g=>g.items),counts=summarize(items);
    const dates=items.map(i=>i.day).sort();
    out[level]={level,groups,items,...counts,cutoff,first:dates[0],last:dates.at(-1),latest:items.reduce((s,r)=>maxStamp(s,r.at),"")};
    const uncertain=items.filter(row=>row.state==="review"&&!row.manualAt).length;
    if(uncertain)warnings.push((level==="polres"?"Polres":"Polda")+" memiliki "+uncertain+" referensi yang perlu dicek. Status tidak dikenal, bertentangan, atau riwayat waktu tidak lengkap.");
  }
  return out;
}
