// LAPHAR Monitoring Quick Wins — Excel Posko as the only source of truth.
// This module does not mutate source rows or infer mandatory QW codes.
import {rulesForDates} from "./schedule.mjs?v=unit-checklist-20261218";

// Provisional Polda-only catalogue: activity codes actually observed in operator's
// Polda-level Excel exports for 12, 13 and 15 Dec 2026. No source rows or
// personnel details are persisted. This is not an official obligation matrix.
export const POLDA_HISTORY_CODES=Object.freeze([
  "1.7","1.9","1.10","1.11","1.13","1.14","2.1","3.2","4.1","4.2","4.3","4.4","5.1","5.2","6.1","6.2","6.3","8.3","8.4"
]);
export function compareCode(a,b) {
  const [x,y]=String(a).split(".").map(Number);
  const [z,w]=String(b).split(".").map(Number);
  return x-z || y-w;
}
export function parseCodes(value) {
  const codes=String(value??"").match(/(?:QW\s*)?[1-8]\s*\.\s*[0-9]{1,2}/gi)||[];
  return [...new Set(codes.map(v=>v.replace(/QW\s*/ig,"").replace(/\s/g,"")))].sort(compareCode);
}
export function normalizeCode(value) {return parseCodes(value)[0]||"";}
export function normalizeDate(value) {
  if(value instanceof Date&&!Number.isNaN(value.getTime()))
    return [value.getFullYear(),String(value.getMonth()+1).padStart(2,"0"),String(value.getDate()).padStart(2,"0")].join("-");
  const v=String(value??"").trim();
  const iso=v.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if(iso)return iso[1]+"-"+iso[2].padStart(2,"0")+"-"+iso[3].padStart(2,"0");
  const local=v.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if(local)return local[3]+"-"+local[2].padStart(2,"0")+"-"+local[1].padStart(2,"0");
  return "";
}
const clean=x=>String(x??"").trim().replace(/\s+/g," ");
const norm=x=>clean(x).toLocaleLowerCase("id");
function field(row,names){
  if(!row||typeof row!=="object")return {present:false,value:undefined};
  const keys=Object.keys(row);
  for(const name of names){
    const key=keys.find(k=>norm(k)===norm(name));
    if(key!==undefined)return {present:true,value:row[key]};
  }
  return {present:false,value:undefined};
}
const get=(row,names)=>field(row,names).value;
export function numericField(row,name){
  const item=field(row,[name]);
  if(!item.present)return {state:"unavailable",value:null};
  if(item.value===undefined||item.value===null||String(item.value).trim()==="")
    return {state:"blank",value:null};
  if(typeof item.value==="boolean")return {state:"invalid",value:null};
  const text=String(item.value).trim();
  if(!/^\d+$/.test(text))return {state:"invalid",value:null};
  return {state:"number",value:Number(text)};
}
function levelOf(value){
  const t=norm(value);
  if(t==="polda")return "polda";
  if(["polres","polresta","polrestabes"].includes(t))return "polres";
  if(t==="polsek")return "polsek";
  return "";
}
function identity(row){
  const level=levelOf(get(row,["Tingkat","Level"]));
  const polda=clean(get(row,["Polda"]));
  const polres=clean(get(row,["Polres","Polres induk","Induk Polres"]));
  const polsek=clean(get(row,["Polsek"]));
  const name=clean(get(row,["Satuan","Nama satuan"]))||
    (level==="polda"?polda:level==="polres"?polres:level==="polsek"?polsek:"");
  return {level,name,polda,polres:level==="polres"?(polres||name):level==="polsek"?polres:""};
}
function unitKey(u) {
  // Polsek with equal names in different Polres are distinct entities.
  return u.level+"|"+(u.level==="polsek"?norm(u.polres)+"|":"")+norm(u.name);
}
const byName=(a,b)=>a.name.localeCompare(b.name,"id",{sensitivity:"base"});
const ownPresent=u=>u.rowCount>0;
const countBy=(arr,test)=>arr.filter(test).length;
const totalBy=(arr,key)=>arr.reduce((sum,u)=>sum+(u[key]||0),0);

export function analyze({dataRows,rosterRows=[],summaryRows=[],date="all",comparison="observed",poldaReferenceCodes=[]}){
  if(!Array.isArray(dataRows)||!dataRows.length)throw Error("Sheet Data kosong atau tidak tersedia.");
  const sourceDates=[...new Set(dataRows.map(r=>normalizeDate(get(r,["Tanggal kegiatan","Tanggal"]))).filter(Boolean))].sort();
  if(!sourceDates.length)throw Error("Tanggal kegiatan tidak ditemukan di sheet Data.");
  const selected=date==="all"||!date?"all":normalizeDate(date);
  if(selected!=="all"&&!sourceDates.includes(selected))throw Error("Tanggal pilihan tidak terdapat pada Data.");
  const hasRoster=Array.isArray(rosterRows)&&rosterRows.some(r=>identity(r).level&&identity(r).name);
  const units=new Map(), warnings=[];
  function upsert(id,isRoster=false) {
    if(!id.level||!id.name)return null;
    const k=unitKey(id);
    if(!units.has(k))units.set(k,{
      ...id,registered:false,codes:new Set(),reportIds:new Set(),missingIds:0,
      rowCount:0,reportCount:0,reported:[],branchCount:0,branchRowCount:0,
      excelOwn:{state:"unavailable",value:null},excelBranch:{state:"unavailable",value:null},
      excelRows:{state:"unavailable",value:null},excelBranchRows:{state:"unavailable",value:null}
    });
    const unit=units.get(k);
    if(isRoster){
      unit.registered=true;
      unit.excelOwn=numericField(isRoster,"Laporan sendiri");
      unit.excelBranch=numericField(isRoster,"Laporan jajaran");
      unit.excelRows=numericField(isRoster,"Baris sendiri");
      unit.excelBranchRows=numericField(isRoster,"Baris jajaran");
    }
    return unit;
  }
  let blankRosterNames=0;
  for(const row of rosterRows){
    if(!upsert(identity(row),row))blankRosterNames++;
  }
  const filtered=dataRows.filter(r=>selected==="all"||normalizeDate(get(r,["Tanggal kegiatan","Tanggal"]))===selected);
  let malformed=0,missingIdRows=0,missingDateRows=0,noParent=0,latest="";
  filtered.forEach((row,i)=>{
    const day=normalizeDate(get(row,["Tanggal kegiatan","Tanggal"]));
    if(!day)missingDateRows++;
    const id=identity(row),unit=upsert(id);
    if(!unit){malformed++;return;}
    if(unit.level==="polsek"&&!unit.polres)noParent++;
    unit.rowCount++;
    const rawId=clean(get(row,["ID laporan utama","ID laporan"]));
    if(rawId)unit.reportIds.add(rawId); else{unit.missingIds++;missingIdRows++;}
    const code=normalizeCode(get(row,["Kode","Subkode","Sub Kode"]));
    if(code)unit.codes.add(code);
    const reportedAt=clean(get(row,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"]));
    if(reportedAt>latest)latest=reportedAt;
  });
  for(const unit of units.values()){
    unit.reportCount=unit.reportIds.size;
    unit.reported=[...unit.codes].sort(compareCode);
  }
  const polda=[...units.values()].filter(u=>u.level==="polda").sort(byName);
  const polres=[...units.values()].filter(u=>u.level==="polres").sort(byName);
  const polsek=[...units.values()].filter(u=>u.level==="polsek").sort(byName);
  const children=new Map();
  for(const unit of polsek){
    const k=norm(unit.polres);
    if(!children.has(k))children.set(k,[]);
    children.get(k).push(unit);
  }
  for(const arr of children.values())arr.sort(byName);
  // Semantics of Posko Excel: Laporan jajaran includes own reports + descendants.
  for(const u of polsek){u.branchCount=u.reportCount;u.branchRowCount=u.rowCount;}
  for(const u of polres){
    const child=children.get(norm(u.name))||[];
    u.branchCount=u.reportCount+totalBy(child,"reportCount");
    u.branchRowCount=u.rowCount+totalBy(child,"rowCount");
  }
  for(const u of polda){
    const own=polres.filter(x=>!u.polda||!x.polda||norm(x.polda)===norm(u.polda));
    const extras=polsek.filter(x=>!own.some(parent=>norm(parent.name)===norm(x.polres)));
    u.branchCount=u.reportCount+totalBy(own,"branchCount")+totalBy(extras,"reportCount");
    u.branchRowCount=u.rowCount+totalBy(own,"branchRowCount")+totalBy(extras,"rowCount");
  }

  // Simpan himpunan kode teramati dari Data terpilih secara independen.
  // Pembanding jadwal di bawah adalah daftar pengecekan, bukan kewajiban satuan.
  const levelCodes = {};
  for(const level of ["polda","polres","polsek"]){
    const source = level==="polda" ? polda : level==="polres" ? polres : polsek;
    levelCodes[level]=[...new Set(source.flatMap(u=>u.reported))].sort(compareCode);
  }
  const all=[...units.values()];
  const checklist=comparison==="schedule";
  const scheduleCodes=checklist?rulesForDates(selected==="all"?sourceDates:[selected]).map(x=>x.code).sort(compareCode):[];
  const comparisonCodes=Object.fromEntries(["polda","polres","polsek"].map(level=>[level,checklist?scheduleCodes:levelCodes[level]]));
  // Historical evidence is a comparator only: do not import its report rows
  // into the selected day's status, and never share it with Polres/Polsek.
  const eligible=new Set(rulesForDates(selected==="all"?sourceDates:[selected]).map(x=>x.code));
  const poldaReferenceActive=!checklist&&poldaReferenceCodes.length>0;
  if(poldaReferenceActive){
    const historical=poldaReferenceCodes.filter(c=>eligible.has(c));
    comparisonCodes.polda=[...new Set([...levelCodes.polda,...historical])].sort(compareCode);
  }
  for(const unit of all){
    unit.notObserved = comparisonCodes[unit.level].filter(code=>!unit.codes.has(code));
  }
  const unknownUnits=all.filter(u=>!u.registered);
  if(!hasRoster)warnings.push("Sheet 'Satuan tanpa laporan' tidak tersedia atau tidak memiliki satuan. Satuan yang belum pernah melapor tidak dapat diidentifikasi lengkap.");
  else if(unknownUnits.length)warnings.push(unknownUnits.length+" satuan pada Data tidak ditemukan di daftar satuan Excel.");
  if(blankRosterNames)warnings.push(blankRosterNames+" baris daftar satuan tanpa jenjang/nama yang dapat dikenali.");
  if(malformed)warnings.push(malformed+" baris Data tidak memiliki jenjang/nama satuan yang dapat dikenali.");
  if(noParent)warnings.push(noParent+" baris Polsek tidak memuat Polres induk.");
  if(missingIdRows)warnings.push(missingIdRows+" baris tidak mempunyai ID laporan utama. Jumlah laporan unik tidak bisa diverifikasi sepenuhnya; status ada/tidaknya baris tetap dapat dibaca.");
  if(missingDateRows)warnings.push(missingDateRows+" baris Data tanpa tanggal kegiatan.");
  if(sourceDates.length>1)warnings.push("Excel memuat tanggal "+sourceDates[0]+" sampai "+sourceDates.at(-1)+". Hasil dapat dipilih untuk semua tanggal atau satu tanggal kegiatan.");
  if(selected==="all"&&hasRoster){
    let ownMismatch=0,branchMismatch=0,rowMismatch=0,blank=0,unavailable=0,invalid=0;
    for(const u of all.filter(x=>x.registered)){
      for(const m of [u.excelOwn,u.excelBranch,u.excelRows,u.excelBranchRows]){
        if(m.state==="blank")blank++;
        else if(m.state==="unavailable")unavailable++;
        else if(m.state==="invalid")invalid++;
      }
      if(u.excelOwn.state==="number"&&u.missingIds===0&&u.excelOwn.value!==u.reportCount)ownMismatch++;
      if(u.excelBranch.state==="number"&&u.excelBranch.value!==u.branchCount&&u.missingIds===0)branchMismatch++;
      if(u.excelRows.state==="number"&&u.excelRows.value!==u.rowCount)rowMismatch++;
    }
    if(ownMismatch)warnings.push(ownMismatch+" selisih nilai Laporan sendiri antara Data dan daftar satuan.");
    if(branchMismatch)warnings.push(branchMismatch+" selisih nilai Laporan jajaran antara Data dan daftar satuan.");
    if(rowMismatch)warnings.push(rowMismatch+" selisih Baris sendiri antara Data dan daftar satuan.");
    if(blank||unavailable||invalid)warnings.push("Kolom hitungan daftar satuan: "+blank+" kosong, "+unavailable+" tidak tersedia, "+invalid+" tidak valid. Ketiganya tidak disamakan dengan nol.");
  }
  const groups={polda,polres,polsek};
  const summary=[];
  for(const level of ["polda","polres","polsek"]){
    const list=groups[level],count=list.length;
    const ownReported=countBy(list,ownPresent);
    const branchReported=countBy(list,u=>u.branchRowCount>0);
    const source=summaryRows.find(row=>levelOf(get(row,["Tingkat"]))===level);
    const excelSummary=source?{
      active:numericField(source,"Satuan aktif"),
      withReport:numericField(source,"Satuan dengan laporan"),
      withoutReport:numericField(source,"Satuan tanpa laporan")
    }:null;
    summary.push({
      level,total:count,
      ownReported,ownMissing:count-ownReported,
      branchReported,branchMissing:count-branchReported,
      excelSummary
    });
    if(selected==="all"&&excelSummary){
      const fields=[[excelSummary.active,count,"Satuan aktif"],[excelSummary.withReport,branchReported,"Satuan dengan laporan"],[excelSummary.withoutReport,count-branchReported,"Satuan tanpa laporan"]];
      for(const [metric,computed,label] of fields)
        if(metric.state==="number"&&metric.value!==computed)
          warnings.push("Ringkasan satuan Excel berbeda pada "+level+" / "+label+": Excel "+metric.value+", hitungan Data "+computed+".");
    }
  }
  return{
    date:selected,dates:sourceDates,latest,selectedRows:filtered.length,comparison:checklist?"schedule":"observed",comparisonCodes,poldaReferenceActive,
    hasRoster,hasSummary:summary.some(x=>!!x.excelSummary),warnings,
    polda,polres,polsek,children,summary,observedCodes:levelCodes,
    stats:{
      poldaReports:totalBy(polda,"reportCount"),
      polresOwnMissing:countBy(polres,u=>!ownPresent(u)),
      polresBranchMissing:countBy(polres,u=>u.branchRowCount===0),
      polsekOwnMissing:countBy(polsek,u=>!ownPresent(u)),
      poldaMissing:countBy(polda,u=>!ownPresent(u)),
      units:all.length,rows:filtered.length
    }
  };
}

function hariTanggal(iso){
  const d=new Date(iso+"T00:00:00Z");
  if(Number.isNaN(d.getTime()))return iso;
  return new Intl.DateTimeFormat("id-ID",{weekday:"long",timeZone:"UTC"}).format(d)+", "+
    new Intl.DateTimeFormat("en-GB",{day:"2-digit",month:"2-digit",year:"numeric",timeZone:"UTC"}).format(d);
}
function tanggalCakupan(result){
  if(result.date!=="all")return hariTanggal(result.date);
  if(result.dates.length===1)return hariTanggal(result.dates[0]);
  return hariTanggal(result.dates[0])+" s.d. "+hariTanggal(result.dates.at(-1));
}
function jam(result) {
  const t=String(result.latest||"");
  const time=t.match(/(?:\s|T)(\d{2}:\d{2})(?::\d{2})?/)?.[1]||
    t.match(/^(\d{2}:\d{2})(?::\d{2})?/)?.[1];
  return time?time.replace(":","."):"tidak tersedia";
}
function pembuka(result,type,options={}){
  const start="Mohon izin mengingatkan Komandan, terkait pelaporan Quick Wins (QW 1 s.d. QW 8) hari "+
    tanggalCakupan(result)+", hingga pukul "+jam(result)+" WIB, ";
  return start+(type==="polda"
    ?(result.comparison==="observed"&&!result.poldaReferenceActive&&result.polda.length===1?"berikut hasil pemeriksaan tingkat Polda Jawa Timur:":"berikut rincian tingkat Polda Jawa Timur yang belum tercatat:")
    :options.hidePolsek
      ?"berikut rincian Polres jajaran Polda Jawa Timur yang belum tercatat:"
      :"berikut rincian Polres dan Polsek jajaran Polda Jawa Timur yang belum tercatat:")+(result.comparison==="schedule"?" Mohon pengecekan sesuai kewenangan masing-masing satuan.":"");
}

const penutup="Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.";

function confirmedMissingOwn(u,result){
  if(!u.registered||u.rowCount>0)return false;
  if(result.date!=="all")return true;
  return u.excelOwn.state==="number"&&u.excelOwn.value===0;
}

function visibleCodes(u,options={}){
  const excluded=options.excludedCodes instanceof Set?options.excludedCodes:new Set(options.excludedCodes||[]);
  return (u.notObserved||[]).filter(code=>!excluded.has(code));
}
function narrativeRelevant(u,result,options={}){
  return visibleCodes(u,options).length>0||(result.comparison!=="schedule"&&confirmedMissingOwn(u,result));
}
function codeSuffix(u,result,options={}){
  const absent = visibleCodes(u,options);
  return (absent.length ? " ("+absent.join(" ")+")" : "")+
    (options.showAbsenceNote!==false&&confirmedMissingOwn(u,result)&&(result.comparison!=="schedule"||absent.length>0)
      ? (u.level==="polsek" || u.branchRowCount===0
          ? " — belum ada laporan sama sekali"
          : " — belum ada laporan sendiri")
      : "");
}

export function generatePolda(result,options={}){
  if(!result)return "";
  if(!result.polda.length)
    return pembuka(result,"polda",options)+"\n\nRincian Polda Jawa Timur belum tersedia.\n\n"+penutup;
  const relevant=result.polda.filter(u=>narrativeRelevant(u,result,options));
  const lines=relevant.map((u,i)=>(i+1)+". "+u.name+codeSuffix(u,result,options));
  const singlePolda=result.comparison==="observed"&&!result.poldaReferenceActive&&result.polda.length===1;
  const body=(lines.length?lines.join("\n"):singlePolda?"":result.poldaReferenceActive?"Tidak ada kode pembanding tingkat Polda yang belum tercatat pada tanggal tersebut.":"Tidak ada rincian lain yang belum tercatat.")
    +(singlePolda?(lines.length?"\n\n":"")+"Rincian kode yang belum dilaporkan pada tingkat Polda belum dapat dipastikan.":"");
  return pembuka(result,"polda",options)+"\n\n"+body+"\n\n"+penutup;
}
export function generatePolres(result,selectedPolres="",options={}){
  if(!result)return "";
  if(!result.hasRoster)
    return pembuka(result,"polres",options)+
      "\n\nRincian Polres dan Polsek belum tersedia.\n\n"+penutup;
  const units=selectedPolres?result.polres.filter(u=>u.name===selectedPolres):result.polres;
  const blocks=[];
  for(const u of units){
    const children=options.hidePolsek?[]:(result.children.get(norm(u.name))||[])
      .filter(s=>narrativeRelevant(s,result,options));
    if(!narrativeRelevant(u,result,options)&&!children.length)continue;
    const lines=[(blocks.length+1)+". "+u.name+codeSuffix(u,result,options)];
    for(const child of children)lines.push("- "+child.name+codeSuffix(child,result,options));
    blocks.push(lines.join("\n"));
  }
  const body=blocks.length?blocks.join("\n\n"):
    "Tidak ada rincian lain yang belum tercatat.";
  return pembuka(result,"polres",options)+"\n\n"+body+"\n\n"+penutup;
}
