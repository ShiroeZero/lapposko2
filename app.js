import {DEFAULT_RULES, analyze, generatePolda, generatePolres, normalizeDate, parseCodes} from "./core.mjs";

const $ = id => document.getElementById(id);
let dataRows = [], rosterRows = [], fileName = "", activeTab = "polda", selectedPolres = "", result = null;
const storeKey = "laphar-qw-benchmark-v1";
function rulesFromForm() {
  return {polda:$("rulePolda").value,polres:$("rulePolres").value,polsek:$("rulePolsek").value};
}
function saveRuleValues(rules) {
  $("rulePolda").value = rules.polda;
  $("rulePolres").value = rules.polres;
  $("rulePolsek").value = rules.polsek;
}
try {
  const saved = JSON.parse(localStorage.getItem(storeKey) || "null");
  saveRuleValues(saved && ["polda","polres","polsek"].every(k=>typeof saved[k]==="string") ? saved : DEFAULT_RULES);
} catch { saveRuleValues(DEFAULT_RULES); }

function notice(message,type="success") {
  const el = $("notice");
  el.hidden = !message;
  el.className = "notice " + type;
  el.textContent = message || "";
}
function showWarnings() {
  const target = $("warnings"); target.replaceChildren();
  const common = ["Pembanding subkode merupakan acuan sementara dari contoh laporan 11/12/2026, belum dikonfirmasi sebagai daftar kewajiban resmi."];
  for (const message of [...common,...result.warnings]) {
    const el = document.createElement("div");
    el.className="warning";
    el.textContent=message;
    target.appendChild(el);
  }
}
function createOption(value,label) {
  const o=document.createElement("option");o.value=value;o.textContent=label;return o;
}
function renderDateOptions() {
  $("dateSelect").replaceChildren(...result.dates.map(d=>createOption(d,d)));
  $("dateSelect").value=result.date;
}
function renderPolresOptions() {
  const select=$("polresFilter");
  select.replaceChildren(createOption("","Semua Polres jajaran"), ...result.polres.map(u=>createOption(u.name,u.name)));
  if(selectedPolres && !result.polres.some(u=>u.name===selectedPolres)) selectedPolres="";
  select.value=selectedPolres;
}
function makeUnitItem(unit) {
  const btn=document.createElement("button");
  btn.className="unit-item" + (selectedPolres===unit.name && activeTab==="polres" ? " selected":"");
  btn.type="button";
  const strong=document.createElement("strong");strong.textContent=unit.name;
  const details=document.createElement("small");
  const child=result.children.get(unit.name.toLowerCase()) || [];
  let description=unit.reportCount+" laporan sendiri · "+unit.missing.length+" subkode belum tercatat";
  if (unit.level==="polres") {
    const absent=child.filter(u=>u.reportCount===0).length;
    description+=" · "+child.length+" Polsek";
    if(absent) description+=" · "+absent+" Polsek tanpa laporan";
  }
  details.textContent=description;
  if(unit.missing.length || unit.reportCount===0) details.classList.add("alert-count");
  btn.append(strong,details);
  if (unit.level==="polres") btn.addEventListener("click",()=>{
    selectedPolres = selectedPolres===unit.name ? "" : unit.name;
    $("polresFilter").value=selectedPolres;
    renderList();
    renderNarrative();
  });
  return btn;
}
function renderList() {
  const list=$("unitList");list.replaceChildren();
  const units=activeTab==="polda" ? result.polda : result.polres;
  const query=$("searchUnits").value.toLowerCase().trim();
  const shown=units.filter(u=>{
    if(!query) return true;
    return u.name.toLowerCase().includes(query) ||
      (result.children.get(u.name.toLowerCase()) || []).some(child=>child.name.toLowerCase().includes(query));
  });
  $("unitCount").textContent=shown.length+" satuan";
  shown.forEach(u=>list.appendChild(makeUnitItem(u)));
  if (!shown.length) {
    const none=document.createElement("p");none.className="caption";none.textContent="Tidak ada satuan yang cocok.";
    list.appendChild(none);
  }
}
function renderNarrative() {
  const polres=activeTab==="polres";
  $("tabPolda").classList.toggle("active",!polres);
  $("tabPolres").classList.toggle("active",polres);
  $("tabPolda").setAttribute("aria-selected",String(!polres));
  $("tabPolres").setAttribute("aria-selected",String(polres));
  $("reportTitle").textContent=polres?"Pengingat Polres & Polsek jajaran":"Pengingat Satker Polda";
  $("polresFilterRow").hidden=!polres;
  $("narrative").value=polres ? generatePolres(result,selectedPolres) : generatePolda(result);
  $("narrative").scrollTop=0;
}

function collectStatusUnits() {
  if(!result)return [];
  const level=$("statusLevel").value;
  const state=$("statusFilter").value;
  const search=$("statusSearch").value.trim().toLocaleLowerCase("id");
  return [...result[level]].filter(u=>{
    if(state==="reported" && u.reportCount===0)return false;
    if(state==="absent" && u.reportCount>0)return false;
    return !search || (u.name+" "+u.polres).toLocaleLowerCase("id").includes(search);
  }).sort((a,b)=>(a.polres||"").localeCompare(b.polres||"","id")||a.name.localeCompare(b.name,"id"));
}
function renderStatuses() {
  const body=$("statusBody");body.replaceChildren();
  if(!result)return;
  const units=collectStatusUnits();
  const total=result[$("statusLevel").value].length;
  $("statusCount").textContent=units.length+" dari "+total+" satuan ditampilkan • "+units.filter(u=>u.reportCount>0).length+" sudah melapor • "+units.filter(u=>u.reportCount===0).length+" belum melapor";
  const frag=document.createDocumentFragment();
  for(const u of units) {
    const row=document.createElement("tr");
    const vals=[u.name,u.polres||"—",u.reportCount>0?"Sudah":"Belum",String(u.reportCount),u.missing.join(" ")||"Lengkap menurut pembanding"];
    vals.forEach((value,i)=>{
      const cell=document.createElement("td");cell.textContent=value;
      if(i===2)cell.className=u.reportCount>0?"status-ok":"status-no";
      row.appendChild(cell);
    });
    frag.appendChild(row);
  }
  body.appendChild(frag);
}
function exportStatuses() {
  if(!result)return;
  const esc=x=>'"'+String(x??"").replace(/"/g,'""')+'"';
  const lines=[["Tanggal","Tingkat","Nama satuan","Polres induk","Status laporan sendiri","Jumlah laporan","Subkode dilaporkan","Subkode belum tercatat (acuan sementara)"].map(esc).join(";")];
  collectStatusUnits().forEach(u=>lines.push([result.date,u.level,u.name,u.polres||"",u.reportCount>0?"SUDAH":"BELUM",u.reportCount,u.reported.join(" "),u.missing.join(" ")].map(esc).join(";")));
  const url=URL.createObjectURL(new Blob(["\ufeff",lines.join("\r\n")],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="Status-Satuan-QW-"+$("statusLevel").value+"-"+result.date+".csv";
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function refresh(date) {
  if(!dataRows.length) return;
  try {
    result=analyze({dataRows,rosterRows,date,rules:rulesFromForm()});
    $("results").hidden=false;$("emptyState").hidden=true;
    $("statRows").textContent=result.selectedRows.toLocaleString("id-ID");
    $("statPolda").textContent=result.stats.poldaMissing.toLocaleString("id-ID");
    $("statPolres").textContent=result.stats.polresNoReport.toLocaleString("id-ID");
    $("statPolsek").textContent=result.stats.polsekNoReport.toLocaleString("id-ID");
    const latest=(result.latest.match(/\d{2}:\d{2}/)||[])[0] || "tidak tersedia";
    $("fileMeta").textContent=fileName+" · laporan terakhir tercatat pukul "+latest+" WIB · "+result.polres.length+" Polres · "+result.polsek.length+" Polsek terdaftar";
    renderDateOptions();renderPolresOptions();showWarnings();renderList();renderNarrative();renderStatuses();
  } catch (error) {
    $("results").hidden=true;
    $("emptyState").hidden=false;
    notice("Tidak dapat memeriksa laporan: "+error.message,"error");
  }
}
async function parseFile(file) {
  if(!file) return;
  if(!/\.xlsx?$/i.test(file.name)) {notice("File harus berformat .xlsx atau .xls.","error");return;}
  if(typeof window.XLSX==="undefined") {notice("Pustaka pembaca Excel gagal dimuat. Periksa koneksi internet atau coba muat ulang halaman.","error");return;}
  notice("Membaca file Excel secara lokal...","success");
  await new Promise(resolve=>setTimeout(resolve,20));
  try {
    const buffer=await file.arrayBuffer();
    const workbook=window.XLSX.read(buffer,{type:"array",dense:true});
    const findSheet=name=>workbook.SheetNames.find(s=>s.toLowerCase().trim()===name.toLowerCase());
    const dataSheet=findSheet("Data");
    if(!dataSheet) throw new Error("Lembar 'Data' tidak ditemukan di Excel.");
    const data=window.XLSX.utils.sheet_to_json(workbook.Sheets[dataSheet],{defval:"",raw:false,blankrows:false});
    if(!data.length) throw new Error("Lembar 'Data' kosong.");
    if(!["Tingkat","Satuan","Kode","Tanggal kegiatan"].every(c=>Object.prototype.hasOwnProperty.call(data[0],c))) {
      throw new Error("Kolom wajib tidak lengkap: Tingkat, Satuan, Kode, Tanggal kegiatan.");
    }
    const rosterSheet=findSheet("Satuan tanpa laporan");
    dataRows=data;
    rosterRows=rosterSheet ? window.XLSX.utils.sheet_to_json(workbook.Sheets[rosterSheet],{defval:"",raw:false,blankrows:false}):[];
    fileName=file.name;selectedPolres="";$("searchUnits").value="";
    $("fileTitle").textContent=file.name;
    $("fileSubtitle").textContent="Berhasil dibaca. Untuk mengganti laporan, pilih Excel lainnya.";
    $("fileBadge").textContent=(file.size/1024/1024).toFixed(2)+" MB · diproses lokal";
    refresh();
    if(result) notice("Excel berhasil dianalisis. Pilih salah satu dari dua narasi di bawah.","success");
  } catch(error) {
    dataRows=[];rosterRows=[];result=null;
    $("results").hidden=true;$("emptyState").hidden=false;
    notice("Gagal membaca file: "+error.message,"error");
  }
}
$("fileInput").addEventListener("change", e=>parseFile(e.target.files?.[0]));
$("dropzone").addEventListener("click",e=>{if(e.target===$("fileInput") || e.target.closest("label")) return; $("fileInput").click();});
$("dropzone").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("fileInput").click();}});
for(const event of ["dragenter","dragover"]) $("dropzone").addEventListener(event,e=>{e.preventDefault();$("dropzone").classList.add("drag");});
for(const event of ["dragleave","drop"]) $("dropzone").addEventListener(event,e=>{e.preventDefault();$("dropzone").classList.remove("drag");});
$("dropzone").addEventListener("drop",e=>parseFile(e.dataTransfer.files?.[0]));
$("dateSelect").addEventListener("change",e=>refresh(e.target.value));
$("tabPolda").addEventListener("click",()=>{activeTab="polda";$("searchUnits").value="";renderList();renderNarrative();});
$("tabPolres").addEventListener("click",()=>{activeTab="polres";$("searchUnits").value="";renderList();renderNarrative();});
$("polresFilter").addEventListener("change",e=>{selectedPolres=e.target.value;renderList();renderNarrative();});
$("searchUnits").addEventListener("input",renderList);
$("saveRules").addEventListener("click",()=>{
  const rules=rulesFromForm();
  if(["polda","polres","polsek"].some(k=>!parseCodes(rules[k]).length)) {
    notice("Setiap tingkatan harus mempunyai sekurangnya satu subkode valid, misalnya 1.5.","error");
    return;
  }
  localStorage.setItem(storeKey,JSON.stringify(rules));
  if(result) refresh(result.date);
  notice("Pembanding diterapkan dan disimpan pada browser. Tetap verifikasi dengan jukrah resmi.","success");
});
$("resetRules").addEventListener("click",()=>{
  saveRuleValues(DEFAULT_RULES);
  localStorage.removeItem(storeKey);
  if(result) refresh(result.date);
  notice("Pembanding kembali ke acuan sementara bawaan.","success");
});
$("copyBtn").addEventListener("click",async()=>{
  const value=$("narrative").value;
  if(!value) return;
  try {
    if(navigator.clipboard?.writeText) await navigator.clipboard.writeText(value);
    else { $("narrative").select(); if(!document.execCommand("copy")) throw new Error("Peramban menolak penyalinan"); }
    notice("Narasi sudah disalin. Tempel ke WhatsApp setelah memverifikasi pembanding.","success");
  } catch(e) { $("narrative").focus();$("narrative").select();notice("Penyalinan otomatis tidak didukung. Narasi telah dipilih; tekan Ctrl+C.","error");}
});
$("downloadBtn").addEventListener("click",()=>{
  if(!result) return;
  const txt=$("narrative").value;
  const name="Narasi-QW-"+activeTab+"-"+result.date+(selectedPolres?"-"+selectedPolres.replace(/[^a-z0-9]+/gi,"-"):"")+".txt";
  const url=URL.createObjectURL(new Blob(["\ufeff",txt],{type:"text/plain;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
});

for(const id of ["statusLevel","statusFilter","statusSearch"]) $(id).addEventListener(id==="statusSearch"?"input":"change",renderStatuses);
$("exportStatus").addEventListener("click",exportStatuses);
