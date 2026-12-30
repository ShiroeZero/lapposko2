import {combineAnev,labels} from "./complaints.mjs?v=manual-20261230";

const levels=["polres","polda"];
const identity=["id","code","day","at"];
const all=report=>levels.flatMap(level=>report[level].items);

// Persist only fields needed for re-analysis and PDF, never the workbook or complainant details.
function select(source,fields){
  return Object.fromEntries(fields.map(k=>[k,source[k]]));
}
function reduceFiles(files){
  const refs=new Set(files.flatMap(f=>f.rows.map(r=>r.ref)));
  return files.map(f=>({
    name:f.name,warnings:f.warnings.slice(),
    units:f.units.map(u=>select(u,["id","level","name"])),
    rows:f.rows.map(r=>select(r,["id","level","name","ref","day","at","code","status","end","category"])),
    actions:f.actions.filter(a=>refs.has(a.ref)).map(a=>select(a,["ref","at","before","after"]))
  }));
}
export function snapshot(report){
  return all(report).map(row=>select(row,["ref","id","name","level","code","day","at","status","state"]));
}
function classify(previous,current){
  if(!current)return "absent";
  if(!previous)return "added";
  if(identity.some(k=>previous[k]!==current[k]))return "check";
  if(previous.state==="review"||current.state==="review")return "check";
  if(current.state==="done")return previous.state==="done"?"kept":"resolved";
  return previous.state==="done"?"reopened":"pending";
}
export function compareReports(previous,report){
  const result={polres:[],polda:[]};
  for(const level of levels){
    const before=new Map(previous.filter(r=>r.level===level).map(row=>[row.ref,row]));
    for(const item of report[level].items){
      // The change log compares Excel exports only, not the operator's local edits.
      const row=item.manualAt?{...item,state:item.automatic}:item;
      const old=before.get(row.ref);
      result[level].push({kind:classify(old,row),row,old});
      before.delete(row.ref);
    }
    for(const old of before.values())result[level].push({kind:"absent",row:null,old});
  }
  return result;
}
function watermark(files){
  let stamp="";
  for(const f of files)for(const r of [...f.rows,...f.actions])if(r.at>stamp)stamp=r.at;
  return stamp;
}
function signature(files){
  // Ignore file names, duplicate rows and row order on a repeat import.
  const unique=new Set();
  for(const f of files)for(const k of ["units","rows","actions"]){
    for(const row of f[k])unique.add(k+JSON.stringify(row));
  }
  return [...unique].sort().join("\n");
}
export const revisionOf=record=>record?.revision||record?.savedAt||"";

// Edit a single displayed row without changing the import time or comparison baseline.
export function setCorrection(record,row,cutoff,state,now=new Date().toISOString()){
  if(!record||!row?.ref||!["auto",...Object.keys(labels)].includes(state))throw Error("Status tidak valid.");
  const corrections=(record.corrections||[]).filter(c=>c.ref!==row.ref||c.id!==row.id||c.cutoff!==cutoff);
  if(state!=="auto"){
    corrections.push({...select(row,["id","ref","code","day","at"]),cutoff,state,changedAt:now});
  }
  return {...record,corrections,revision:now+"#"+((record.editNumber||0)+1),editNumber:(record.editNumber||0)+1};
}

// Compare the underlying status evidence by reference, not the source file name.
// A different unit, event, status or history must never inherit a stale correction.
function evidence(files,refs){
  const entries=new Map();
  function add(ref,values){
    if(!refs.has(ref))return;
    if(!entries.has(ref))entries.set(ref,new Set());
    entries.get(ref).add(JSON.stringify(values));
  }
  for(const file of files){
    for(const r of file.rows)add(r.ref,[r.id,r.code,r.day,r.at,r.status,r.end]);
    for(const a of file.actions)add(a.ref,[a.at,a.before,a.after]);
  }
  return new Map([...entries].map(([ref,values])=>[ref,[...values].sort().join("\n")]));
}
function carryCorrections(saved,files){
  if(!saved?.corrections?.length)return [];
  const refs=new Set(saved.corrections.map(c=>c.ref));
  const before=evidence(saved.files,refs),after=evidence(files,refs);
  return saved.corrections.filter(c=>after.has(c.ref)&&before.get(c.ref)===after.get(c.ref));
}
export function planUpdate(saved,sources,now=new Date().toISOString()){
  const files=reduceFiles(sources);
  const report=combineAnev(files);
  const current=snapshot(report);
  const latest=watermark(files);
  if(!current.length)return {blocked:"Tidak ada referensi keluhan yang dapat dihitung. Periksa jenis masukan dan periode ekspor."};
  const previous=saved?snapshot(combineAnev(saved.files)):null;
  if(saved&&signature(files)===signature(saved.files))return {unchanged:true};
  const concerns=[];
  if(previous){
    const diff=compareReports(previous,report);
    const entries=levels.flatMap(l=>diff[l]);
    const missing=entries.filter(e=>e.kind==="absent").length;
    const changed=entries.filter(e=>e.row&&e.old&&identity.some(k=>e.row[k]!==e.old[k])).length;
    if(latest<saved.latest)concerns.push("Waktu laporan atau tindak lanjut terakhir lebih lama daripada data tersimpan.");
    if(missing)concerns.push(missing+" referensi sebelumnya tidak muncul. Referensi tersebut tidak dihitung selesai dan tidak disertakan dalam PDF terbaru.");
    if(changed)concerns.push(changed+" referensi berubah satuan, program, atau tanggal. Periksa kembali sumber.");
    if(files.some(f=>f.warnings.some(w=>w.includes("tidak dihitung")))||report.warnings.some(w=>w.includes("dikeluarkan"))){
      concerns.push("Sebagian baris tidak dapat dihitung.");
    }
  }
  const corrections=carryCorrections(saved,files);
  const expired=(saved?.corrections?.length||0)-corrections.length;
  if(expired)concerns.push(expired+" koreksi manual akan dihapus karena data sumber berubah atau referensi tidak muncul lagi.");
  return {next:{files,previous,corrections,savedAt:now,previousAt:saved?.savedAt||"",latest,previousLatest:saved?.latest||""},concerns};
}

// A single transaction replaces both the active sources and their comparison.
// A stale tab must not overwrite a newer snapshot or repopulate after a reset.
const database="lapposko2-monitoring-keluhan";
const storeName="reports", key="active";
function openStore(){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open(database,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(storeName);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(Error("blocked"));
    request.onsuccess=()=>resolve(request.result);
  });
}
export async function localReport(next,expected){
  const db=await openStore();
  try{
    return await new Promise((resolve,reject)=>{
      const write=next!==undefined;
      const tx=db.transaction(storeName,write?"readwrite":"readonly");
      const store=tx.objectStore(storeName),read=store.get(key);
      let conflict=false;
      read.onsuccess=()=>{
        if(!write)return;
        if(revisionOf(read.result)!==(expected||"")){
          conflict=true;tx.abort();return;
        }
        if(next)store.put(next,key);
        else store.delete(key);
      };
      tx.onabort=()=>reject(conflict?Error("stale"):tx.error||Error("not saved"));
      tx.oncomplete=()=>resolve(write?next:read.result||null);
    });
  }finally{db.close();}
}
