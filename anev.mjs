import {excelTime,displayDate,combineAnev,parseAnev} from "./complaints.mjs?v=manual-20261230";
import {slideSummary} from "./complaint-slide.mjs?v=rekap-20261230";

export const START="2026-10-15",END="2027-01-22",codes=["1.14","6.1","6.2","6.3"];
export const levels=["Polda","Polres","Polsek"];
const start=Date.parse(START);
export const dayDate=i=>new Date(start+(i-1)*86400000).toISOString().slice(0,10);
const dayOf=d=>Math.round((Date.parse(d.slice(0,10))-start)/86400000)+1;
const str=v=>String(v??"").trim().replace(/\s+/g," ");
const key=v=>str(v).toLowerCase();
const codeOf=v=>key(v).replace(/^qw\s*/,"");
const levelOf=v=>levels.find(l=>key(v)===key(l))||(/^polresta(bes)?$/i.test(str(v))?"Polres":"");
const byCode=f=>Object.fromEntries(codes.map(c=>[c,f(c)]));
const rowReader=headers=>{
  const idx=new Map(Array.from(headers,(v,i)=>[key(v),i]));
  return r=>h=>r[idx.get(key(h))];
};
const jam="Jam pelaksanaan kegiatan: Jam selesai",bukti="Jumlah lampiran";
const required=["ID laporan","Tanggal kegiatan","Tanggal lapor (WIB)","Satuan","Tingkat","Kode","Status penerimaan"];
const descriptions=["Uraian singkat hasil kegiatan","Uraian hasil","Uraian hasil kegiatan"];
const extras=["Kegiatan ke-","ID laporan utama",jam,bukti,...descriptions,"Pelaksana","Polres","Polda","Polsek"];
const isPropam=v=>/propam|provos|paminal|wabprof|profesi dan pengamanan/i.test(str(v));
const includesField=(headers,h)=>headers.some(v=>key(v)===key(h));
const interests=new Set([...required,...extras,"Nomor referensi","Jenis masukan","Kategori masalah","Status","Selesai terakhir",
  "Waktu (WIB)","Disimpan (WIB)","Status lama","Status baru","Konfirmasi pelapor"].map(key));
const tabs=["keluhan","satuan tanpa laporan","progres","tindak lanjut"];
const isActivity=t=>/^qw\s*(1\.14|6\.[123])$/i.test(str(t));

// Project each wide worksheet to the columns needed for analysis. Never retain free-text reports.
function compact(XLSX,sheet){
  const grid=sheet["!data"]||(Array.isArray(sheet)?sheet:null);
  const rows=grid||XLSX.utils.sheet_to_json(sheet,{header:1,raw:true,blankrows:false});
  const value=v=>grid?v?.v:v;
  const indexes=[];
  (rows[0]||[]).forEach((cell,i)=>{if(interests.has(key(value(cell))))indexes.push(i);});
  const out=[];
  for(const row of rows)if(row)out.push(indexes.map(i=>value(row[i])));
  return out;
}
export async function readProgramWorkbook(XLSX,buffer,progress=()=>{}){
  const opts={type:"array",dense:true,cellHTML:false,cellText:false,cellFormula:false,cellStyles:false};
  const names=XLSX.read(buffer,{...opts,bookSheets:true}).SheetNames;
  const groups=[names.filter(n=>tabs.includes(key(n))),...names.filter(isActivity).map(n=>[n])];
  const sheets={};
  let epoch=false;
  for(const group of groups){
    if(!group.length)continue;
    progress("Membaca "+(group.length===1?group[0]:"satuan dan keluhan")+"…");
    await new Promise(resolve=>setTimeout(resolve,16));
    const wb=XLSX.read(buffer,{...opts,sheets:group});
    epoch=!!wb.Workbook?.WBProps?.date1904;
    for(const t of group)sheets[t]=compact(XLSX,wb.Sheets[t]);
  }
  return prepareData(sheets,epoch);
}
function hasTime(v){
  if(typeof v==="number")return v>=0&&v<1;
  return /^(?:[01]?\d|2[0-3])[:.][0-5]\d(?::[0-5]\d)?(?: WIB)?$/i.test(str(v));
}
function attachment(v){
  return /^\d+$/.test(str(v))?Number(v)>0:null;
}
export function prepareData(sheets,epoch=false){
  const data=new Map(Object.entries(sheets).map(([n,r])=>[key(n),r]));
  const warnings=[],units=new Map(),activities=[],confirmations=[],available=new Set();
  const time=v=>excelTime(v,epoch);
  const roster=data.get("satuan tanpa laporan");
  const register=(level,name)=>{if(level==="Polres"&&name)units.set(key(name),name);};
  if(roster?.length){
    const read=rowReader(roster[0]);
    for(const row of roster.slice(1)){
      const get=read(row);
      register(levelOf(get("Tingkat")),str(get("Satuan")||get("Polres")));
    }
  }else warnings.push("Lembar Satuan tanpa laporan tidak tersedia. Daftar Polres hanya mencakup satuan yang terbaca.");
  for(const [tab,rows] of data){
    if(!isActivity(tab)||!rows?.length)continue;
    const code=codeOf(tab),headers=rows[0],read=rowReader(headers);
    const has=h=>includesField(headers,h);
    const missing=required.filter(h=>!has(h));
    if(missing.length){warnings.push("QW "+code+" dilewati. Kolom yang kurang — "+missing.join(", ")+".");continue;}
    const hasTimeField=has(jam),hasProof=has(bukti),description=descriptions.find(has);
    const unavailable=["ID laporan utama","Kegiatan ke-",jam,bukti].filter(h=>!has(h));
    if(unavailable.length)warnings.push("QW "+code+" tanpa kolom "+unavailable.join(", ")+".");
    available.add(code);
    for(let i=1;i<rows.length;i++){
      const g=read(rows[i]);
      const day=time(g("Tanggal kegiatan")).slice(0,10),at=time(g("Tanggal lapor (WIB)"));
      const level=levelOf(g("Tingkat")),name=str(g("Satuan")),id=str(g("ID laporan"));
      const seq=str(g("Kegiatan ke-")),main=str(g("ID laporan utama")),status=key(g("Status penerimaan"));
      const valid=!!(id&&day&&at&&level&&name&&code===codeOf(g("Kode")));
      if(valid)register(level,name);
      activities.push({code,day,at,level,name,id,seq,main,status,valid,
        propam:str(g("Pelaksana"))?isPropam(g("Pelaksana")):null,
        end:hasTimeField?hasTime(g(jam)):null,proof:hasProof?attachment(g(bukti)):null,
        detail:description?!!str(g(description)).replace(/^[-–]$/,""):null});
    }
  }
  if(!available.size)throw Error(warnings.find(w=>w.includes("dilewati"))||"Pilih ekspor Anev (report-analysis) dengan lembar QW1.14, QW6.1, QW6.2 dan QW6.3. File absen harian tidak memuat rincian ini.");
  const absent=codes.filter(c=>!available.has(c));
  if(absent.length)warnings.push("Lembar program tidak tersedia — "+absent.join(", ")+".");
  let complaints=null,propamRows=null;
  if(data.has("keluhan")){
    try{
      const feedback=data.get("keluhan");
      if(feedback?.length&&includesField(feedback[0],"Pelaksana")){
        const read=rowReader(feedback[0]);
        propamRows=new Set();
        for(const row of feedback.slice(1)){
          const get=read(row);
          if(isPropam(get("Pelaksana")))propamRows.add(str(get("Nomor referensi")));
        }
      }else warnings.push("Kolom Pelaksana pada Keluhan tidak tersedia. Cakupan fungsi perlu diperiksa.");
      complaints=parseAnev({name:"Anev",sheets},epoch);
      complaints.rows=complaints.rows.filter(r=>r.day>=START&&r.day<=END);
      warnings.push(...complaints.warnings);
    }catch(e){warnings.push(e.message);}
  }
  for(const tab of ["keluhan","progres","tindak lanjut"]){
    if(!data.get(tab)?.length)warnings.push("Lembar "+tab+" tidak tersedia. Periksa data keluhan dan riwayat status.");
  }
  const actions=data.get("tindak lanjut");
  if(actions?.length){
    const read=rowReader(actions[0]);
    if(!["Konfirmasi pelapor","Nomor referensi","Disimpan (WIB)"].every(h=>includesField(actions[0],h))){
      warnings.push("Kolom konfirmasi, referensi atau waktu simpan pada Tindak lanjut tidak lengkap.");
    }else for(const row of actions.slice(1)){
      const g=read(row),ref=str(g("Nomor referensi")),at=time(g("Disimpan (WIB)"));
      if(ref&&at)confirmations.push({ref,at,value:key(g("Konfirmasi pelapor")),after:key(g("Status baru"))});
    }
  }
  return {activities,units,available,warnings,complaints,confirmations,propamRows};
}
export function confirmationCounts(items,events,limit){
  const latest=new Map(),result={yes:0,no:0,unknown:0};
  for(const e of events){
    if(e.at>limit)continue;
    const prev=latest.get(e.ref);
    if(!prev||prev.at<e.at)latest.set(e.ref,e);
    else if(prev.at===e.at&&(prev.value!==e.value||prev.after!==e.after))latest.set(e.ref,{...e,value:""});
  }
  for(const item of items){
    if(item.state!=="done"||item.level!=="polres")continue;
    const event=latest.get(item.ref);
    const value=event&&(!event.after||event.after==="selesai")?event.value:"";
    result[value==="sudah"?"yes":value==="belum"?"no":"unknown"]++;
  }
  return result;
}
const ratio=(n,d)=>d?100*n/d:null;
export const change=(a,b)=>a!=null&&b!=null&&a!==0?(b-a)*100/a:null;
function field(rows,k){
  const yes=rows.filter(r=>r[k]===true).length,no=rows.filter(r=>r[k]===false).length;
  return {yes,no,unknown:rows.length-yes-no,pct:ratio(yes,yes+no)};
}

export function analyze(source,cutoff,fullToday=false,corrections=[],onlyPropam=true){
  const date=cutoff.slice(0,10),limit=cutoff+":59";
  if(cutoff.length!==16||!excelTime(cutoff)||date<START||date>END)throw Error("Pilih waktu rekap antara 15 Oktober 2026 dan 22 Januari 2027 dalam WIB.");
  const day=dayOf(date),full=day-(fullToday?0:1);
  const {units,available}=source,warnings=[...source.warnings];
  const audit={rejected:0,unknown:0,invalid:0,outside:0,duplicate:0,conflict:0};
  const seen=new Map();
  for(const row of source.activities){
    if(!row.valid){audit.invalid++;continue;}
    if(row.at>limit||row.day>date||row.day<START){audit.outside++;continue;}
    const id=JSON.stringify([row.code,row.id,row.seq]);
    if(seen.has(id)){
      const prev=seen.get(id);
      if(!prev||JSON.stringify(prev)!==JSON.stringify(row)){if(prev)audit.conflict++;seen.set(id,null);}
      else audit.duplicate++;
    }else seen.set(id,row);
  }
  const rows=[];
  let first=101,last=0,latest="";
  for(const row of seen.values()){
    if(!row)continue;
    const i=dayOf(row.day);
    first=Math.min(first,i);last=Math.max(last,i);
    if(row.at>latest)latest=row.at;
    if(row.status==="tertolak"){audit.rejected++;continue;}
    if(!["tepat waktu","diterima","terlambat"].includes(row.status)){audit.unknown++;continue;}
    rows.push({...row,i});
  }
  if(audit.conflict||audit.unknown||audit.invalid)warnings.push("Ada kegiatan dengan identitas, tanggal atau status yang perlu diperiksa. Baris tersebut dipisahkan dari hitungan.");
  if(!rows.length)warnings.push("Tidak ada kegiatan yang dapat dihitung pada batas rekap ini.");
  if(units.size!==39)warnings.push("Daftar memuat "+units.size+" dari acuan 39 Polres. Periksa cakupan dan penulisan satuan.");
  const levelsSeen=levels.filter(l=>rows.some(r=>r.level===l));
  for(const level of levels)if(!levelsSeen.includes(level))warnings.push("Tidak ada baris kegiatan "+level+" yang dihitung. Periksa filter tingkat dan pelaksana pada ekspor.");
  if(first>1||last<full)warnings.push("Rentang kegiatan tidak mencakup seluruh hari penuh. Rata-rata dan konsistensi di luar cakupan tidak dihitung.");
  if(last>0&&last<day)warnings.push("Tanggal kegiatan terakhir yang terbaca "+displayDate(dayDate(last))+". Periksa pembaruan sebelum memakai angka kumulatif.");
  if(rows.length&&rows.every(r=>r.propam))warnings.push("Seluruh kegiatan yang terbaca berasal dari Propam. Untuk rekap lintas fungsi, ekspor ulang seluruh pelaksana.");
  else if(rows.some(r=>r.propam==null))warnings.push("Pelaksana tidak terbaca pada sebagian kegiatan. Periksa cakupan fungsi pada sumber.");
  const groups=byCode(c=>rows.filter(r=>r.code===c));
  const stats=byCode(c=>{
    const list=groups[c];
    return {total:list.length||null,main:list.length&&list.every(r=>r.main)?new Set(list.map(r=>r.main)).size:null,
      levels:levels.map(l=>list.filter(r=>r.level===l).length||null),proof:field(list,"proof"),detail:field(list,"detail"),end:field(list,"end")};
  });
  const active=c=>available.has(c)&&!!stats[c].total;
  const empty=codes.filter(c=>available.has(c)&&!active(c));
  if(empty.length)warnings.push("Tidak ada kegiatan terhitung untuk QW "+empty.join(", ")+". Angka yang belum teramati ditampilkan dengan tanda pisah.");
  const days=Array.from({length:full},(_,i)=>({date:dayDate(i+1),counts:byCode(c=>active(c)&&i+1>=first&&i+1<=last?0:null)}));
  for(const r of rows)if(r.i<=full)days[r.i-1].counts[r.code]++;
  const incomplete=days.filter(d=>Object.values(d.counts).every(n=>!n)).length;
  if(incomplete)warnings.push(incomplete+" tanggal tanpa kegiatan terhitung pada seluruh kode. Pastikan ekspor mencakup semua tanggal.");
  function period(from,to){
    const end=Math.min(full,to),through=Math.min(day,to);
    const n=Math.max(0,end-from+1),covered=n>0&&first<=from&&last>=end;
    const segment=rows.filter(r=>r.i>=from&&r.i<=through);
    const values=byCode(c=>{
      const data=segment.filter(r=>r.code===c);
      const total=active(c)&&through>=from&&first<=through&&last>=from?data.length:null;
      return {total,mean:covered&&active(c)?data.filter(r=>r.i<=end).length/n:null,end:field(data,"end")};
    });
    const scores=new Map([...units].map(([k,name])=>[k,{name,dates:byCode(()=>new Set())}]));
    if(covered)for(const r of segment)if(r.level==="Polres"&&r.i<=end)scores.get(key(r.name)).dates[r.code].add(r.day);
    const ranking=[...scores.values()].map(({name,dates})=>{
      const counts=codes.slice(1).map(c=>covered&&groups[c].some(r=>r.level==="Polres")?dates[c].size:null);
      return {name,counts,sum:counts.includes(null)?null:counts.reduce((a,b)=>a+b,0)};
    }).sort((a,b)=>(b.sum??-1)-(a.sum??-1)||a.name.localeCompare(b.name,"id"));
    const complete=ranking.length&&ranking.every(r=>r.sum!=null)?ranking.filter(r=>r.sum===3*n).length:null;
    return {from,to,through,end,n,covered,values,ranking,complete};
  }
  const phases=[period(1,30),period(31,60),period(61,100)],all=period(1,100);
  let complaints=null;
  const scoped=onlyPropam&&source.propamRows!=null;
  const complaintScope=scoped?"Pelaksana keluhan yang teridentifikasi sebagai Propam":"Seluruh pelaksana keluhan dalam file";
  if(source.complaints){
    const eligible=source.complaints.rows.filter(r=>r.day<=date);
    const file={...source.complaints,rows:eligible.filter(r=>!scoped||source.propamRows.has(r.ref))};
    if(scoped&&eligible.length>file.rows.length)warnings.push((eligible.length-file.rows.length)+" baris keluhan tidak teridentifikasi sebagai Propam dan tidak masuk pilihan ini.");
    const report=combineAnev([file],cutoff,corrections);
    warnings.push(...report.warnings);
    if(report.polda.total+report.polres.total){
      complaints={...slideSummary(report),confirm:confirmationCounts(report.polres.items,source.confirmations,limit),
        polda:report.polda.groups.length?report.polda.open:null,polres:report.polres.groups.length?report.polres.open:null};
    }else warnings.push("Tidak ada referensi keluhan yang bisa dihitung hingga batas rekap.");
  }
  return {cutoff,day,full,days,phases,all,stats,audit,warnings,complaints,complaintScope,latest,levelsSeen,
    main:rows.length&&rows.every(r=>r.main)?new Set(rows.map(r=>r.main)).size:null,total:rows.length};
}
