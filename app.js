import {analyze,generatePolda,generatePolres} from "./core.mjs?v=narrative-options-20261215";
import {getScheduleFromExcel} from "./schedule.mjs?v=global-tabs-20261218";

const $=id=>document.getElementById(id);
function setupPWA(){
  if("serviceWorker" in navigator){
    window.addEventListener("load",()=>{
      navigator.serviceWorker.register("./sw.js",{scope:"./"}).catch(error=>{
        console.warn("Offline shell unavailable:",error);
      });
    });
  }
}
setupPWA();

function setupTheme(){
  const button=$("themeToggle");
  if(!button)return;
  function sync(){
    const dark=document.documentElement.dataset.theme==="dark";
    button.setAttribute("aria-pressed",String(dark));
    button.setAttribute("aria-label",dark?"Aktifkan mode terang":"Aktifkan mode malam");
    button.title=dark?"Aktifkan mode terang":"Aktifkan mode malam";
    button.querySelector(".theme-symbol").innerHTML=dark
      ? '<svg class="theme-glyph" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>'
      : '<svg class="theme-glyph" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.4A8.5 8.5 0 0 1 9.6 3.5 8.5 8.5 0 1 0 20.5 14.4Z"/></svg>';

    button.querySelector(".theme-label").textContent=dark?"Mode terang":"Mode malam";
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta)meta.setAttribute("content",dark?"#0b1424":"#0d2142");
  }
  button.addEventListener("click",()=>{
    const next=document.documentElement.dataset.theme==="dark"?"light":"dark";
    document.documentElement.dataset.theme=next;
    try{localStorage.setItem("laphar-theme",next);}catch(e){}
    sync();
  });
  sync();
}
setupTheme();

let dataRows=[],rosterRows=[],summaryRows=[],fileName="",activeTab="schedule",selectedPolres="",result=null;
let statusVisibleLimit=40;
// Opsi bersifat lokal untuk teks narasi; hasil analisis dan data Excel tidak berubah.
const excludedNarrativeCodes=new Set();
let hidePolsekInNarrative=false;
const QW_GROUP_COUNTS=[14,4,4,4,4,3,4,4];
const QW_ACTIVITY_LABELS={
 "1.1":"Pengaturan lalu lintas Senin pagi","1.2":"Polisi peduli pendidikan",
 "1.3":"Polisi peduli pengangguran","1.4":"Kumpul bersama masyarakat",
 "1.5":"Green Policing","1.6":"Jumat Keliling","1.7":"Subuh Keliling",
 "1.8":"Minggu Kasih","1.9":"Patroli Siaga Reserse","1.10":"Patroli Sabhara",
 "1.11":"Patroli Polisi Perairan","1.12":"Pencegahan ekstremisme pada anak",
 "1.13":"Polisi peduli pangan","1.14":"DIMTAQ",
 "2.1":"Pemberantasan dan pemulihan kawasan narkoba",
 "2.2":"Pembinaan kawasan bersama BNN dan Pemda",
 "2.3":"Rujukan rehabilitasi pengguna","2.4":"Penyuluhan bahaya narkoba",
 "3.1":"Penegakan hukum judi dan penipuan digital",
 "3.2":"Layanan aduan korban penipuan daring",
 "3.3":"Edukasi anti judi daring dan penipuan",
 "3.4":"Patroli siber",
 "4.1":"Pamapta hadir dan penanganan ke TKP",
 "4.2":"Petugas Yanmas menerima laporan dan aduan di SPKT",
 "4.3":"Respons cepat panggilan 110",
 "4.4":"Layanan ramah perempuan dan anak",
 "5.1":"SP2HP berkala kepada pelapor",
 "5.2":"Layanan informasi perkara",
 "5.3":"Gelar perkara atas pengaduan masyarakat",
 "5.4":"Keadilan restoratif untuk perkara ringan",
 "8.1":"Penanganan BBM ilegal dan kejahatan ekonomi",
 "8.2":"Penanganan TPPO, korupsi dan kejahatan lainnya",
 "8.4":"Olah TKP ilmiah dan identifikasi korban"
};
function setupNarrativeOptions(){
  const list=$("narrativeCodeList");
  for(let group=1;group<=QW_GROUP_COUNTS.length;group++){
    const fieldset=document.createElement("fieldset");fieldset.className="narrative-code-group";
    const legend=document.createElement("legend");legend.textContent="QUICK WINS "+group;
    fieldset.appendChild(legend);
    const items=document.createElement("div");items.className="narrative-code-grid";
    for(let n=1;n<=QW_GROUP_COUNTS[group-1];n++){
      const code=group+"."+n;
      const label=document.createElement("label");label.className="narrative-code-option";
      const checkbox=document.createElement("input");checkbox.type="checkbox";checkbox.value=code;
      checkbox.setAttribute("aria-label","Kecualikan QW "+code);
      const span=document.createElement("span");
      const strong=document.createElement("strong");strong.textContent="QW "+code;
      span.appendChild(strong);
      if(QW_ACTIVITY_LABELS[code]){
        const small=document.createElement("small");small.textContent=QW_ACTIVITY_LABELS[code];span.appendChild(small);
      }
      label.append(checkbox,span);items.appendChild(label);
    }
    fieldset.appendChild(items);list.appendChild(fieldset);
  }
  list.addEventListener("change",event=>{
    const input=event.target;
    if(!(input instanceof HTMLInputElement)||input.type!=="checkbox")return;
    if(input.checked)excludedNarrativeCodes.add(input.value);
    else excludedNarrativeCodes.delete(input.value);
    updateNarrativeOptionCount();if(result){renderSchedule();renderNarrative();}
  });
  $("clearNarrativeExclusions").addEventListener("click",()=>{
    excludedNarrativeCodes.clear();
    list.querySelectorAll('input[type="checkbox"]').forEach(input=>{input.checked=false;});
    updateNarrativeOptionCount();if(result){renderSchedule();renderNarrative();}
  });
  $("hidePolsekNarrative").addEventListener("change",event=>{
    hidePolsekInNarrative=event.target.checked;
    if(result)renderNarrative();
  });
  updateNarrativeOptionCount();
}
function updateNarrativeOptionCount(){
  const count=excludedNarrativeCodes.size;
  $("narrativeFilterCount").textContent=count+" dari 41 dikecualikan";
  $("clearNarrativeExclusions").disabled=count===0;
}
setupNarrativeOptions();
function resetMobileUnits(){
  const panel=$("unitsPanel"),toggle=$("mobileUnitsToggle");
  panel.classList.add("is-collapsed");
  toggle.setAttribute("aria-expanded","false");
}
function toggleMobileUnits(){
  const panel=$("unitsPanel"),toggle=$("mobileUnitsToggle");
  const open=panel.classList.toggle("is-collapsed")===false;
  toggle.setAttribute("aria-expanded",String(open));
}
function notice(message,type="success"){
  const el=$("notice");el.hidden=!message;el.className="notice "+type;el.textContent=message||"";
}
function showWarnings(){
  const el=$("warnings");el.replaceChildren();
  for(const message of result.warnings){
    const warn=document.createElement("div");warn.className="warning";warn.textContent=message;el.appendChild(warn);
  }
}
function option(value,label){const el=document.createElement("option");el.value=value;el.textContent=label;return el;}
function renderDateOptions(){
  $("dateSelect").replaceChildren(option("all","Semua tanggal dalam Excel"),...result.dates.map(day=>option(day,day)));
  $("dateSelect").value=result.date;
}
function renderPolresOptions(){
  const select=$("polresFilter");
  select.replaceChildren(option("","Seluruh Polres jajaran"),...result.polres.map(u=>option(u.name,u.name)));
  if(selectedPolres&&!result.polres.some(u=>u.name===selectedPolres))selectedPolres="";
  select.value=selectedPolres;
}
function needsAttention(unit){
  // Lengkap = seluruh kode pembanding yang muncul pada tingkat satuan
  // tersebut di file Excel terpilih sudah muncul pada laporan sendiri.
  // Jangan mengubah data asli maupun menganggap nol sebagai kegagalan.
  return (unit.notObserved||[]).length>0 || hasProofOfAbsence(unit);
}
function incompletePolsek(unit){
  return (result.children.get(unit.name.toLocaleLowerCase("id"))||[]).filter(needsAttention);
}
function renderUnitGroup(unit,query){
  const group=document.createElement("div");
  group.className="unit-group";
  group.appendChild(makeUnitItem(unit));
  if(unit.level!=="polres")return group;
  const children=incompletePolsek(unit);
  if(!children.length)return group;
  const details=document.createElement("details");
  details.className="polsek-details";
  const summary=document.createElement("summary");
  summary.textContent=children.length+" Polsek belum lengkap · lihat rincian";
  details.appendChild(summary);
  const list=document.createElement("div");
  list.className="polsek-rows";
  const parentMatched=unit.name.toLocaleLowerCase("id").includes(query);
  for(const child of children){
    if(query&&!parentMatched&&!child.name.toLocaleLowerCase("id").includes(query))continue;
    const row=document.createElement("div");
    row.className="polsek-row";
    const name=document.createElement("strong");
    name.textContent=child.name;
    const codes=document.createElement("small");
    codes.textContent=(child.notObserved||[]).length
      ? "Belum tercatat: "+child.notObserved.join(" ")
      : "Belum ada laporan sendiri";
    row.append(name,codes);
    list.appendChild(row);
  }
  if(!list.childElementCount)return group;
  details.appendChild(list);
  if(query)details.open=true;
  group.appendChild(details);
  return group;
}
function makeUnitItem(unit){
  const btn=document.createElement("button");
  btn.className="unit-item"+(selectedPolres===unit.name&&activeTab==="polres"?" selected":"");
  btn.type="button";
  const strong=document.createElement("strong");strong.textContent=unit.name;
  const sub=document.createElement("small");
  const children=result.children.get(unit.name.toLocaleLowerCase("id"))||[];
  const count=(unit.notObserved||[]).length;
  let details=count
    ? count+" kode belum tercatat: "+unit.notObserved.join(" ")
    : hasProofOfAbsence(unit)?"Belum ada laporan sendiri":"Lengkap";
  if(unit.level==="polres"){
    const pending=incompletePolsek(unit).length;
    if(pending && !needsAttention(unit))details=pending+" Polsek belum lengkap";
    else if(pending)details+=" · "+pending+" Polsek belum lengkap";
  }
  sub.textContent=details;
  if(unit.rowCount===0)sub.classList.add("alert-count");
  btn.append(strong,sub);
  if(unit.level==="polres")btn.addEventListener("click",()=>{
    selectedPolres=selectedPolres===unit.name?"":unit.name;
    $("polresFilter").value=selectedPolres;
    renderList();renderNarrative();
    if(window.matchMedia("(max-width:760px)").matches){
      resetMobileUnits();
      $("reportTitle").scrollIntoView({
        block:"start",
        behavior:window.matchMedia("(prefers-reduced-motion:reduce)").matches?"auto":"smooth"
      });
    }
  });
  return btn;
}
function renderList(){
  if(!result||activeTab==="schedule")return;
  const list=$("unitList");list.replaceChildren();
  const units=activeTab==="polda"?result.polda:result.polres;
  const q=$("searchUnits").value.trim().toLocaleLowerCase("id");
  const shown=units.filter(u=>{
    if(!needsAttention(u) && !(u.level==="polres"&&incompletePolsek(u).length))return false;
    return !q||u.name.toLocaleLowerCase("id").includes(q)||incompletePolsek(u).some(p=>p.name.toLocaleLowerCase("id").includes(q));
  });
  $("unitCount").textContent=shown.length+" satuan";
  $("mobileUnitsToggle").querySelector("span").textContent=activeTab==="polda"?"Daftar Satker Polda ("+shown.length+")":"Daftar Polres ("+shown.length+")";
  shown.forEach(u=>list.appendChild(renderUnitGroup(u,q)));
  if(!shown.length){
    const empty=document.createElement("p");empty.className="caption";empty.textContent="Satuan tidak ditemukan.";
    list.appendChild(empty);
  }
}
function renderSchedule(){
  if(!result)return;
  // "Semua tanggal" tidak berarti jadwal semua hari digabung. Gunakan
  // tanggal kegiatan TERAKHIR yang benar-benar ditemukan pada file.
  const day=result.date==="all"?result.dates.at(-1):result.date;
  const schedule=getScheduleFromExcel(day,dataRows,{excludedCodes:excludedNarrativeCodes});
  const isAll=result.date==="all"&&result.dates.length>1;
  $("scheduleMeta").textContent="Tanggal kegiatan: "+day+(isAll?" (tanggal terbaru dalam Excel)":"");
  $("scheduleScope").textContent=schedule.supported
    ? schedule.weeklyCount+" kegiatan mingguan untuk hari "+schedule.day+" · "+
      schedule.dailyCount+" kegiatan pengingat harian · "+schedule.monthlyCount+" bulanan teridentifikasi · "+schedule.unmarkedCount+" kode perlu verifikasi. Bulanan tidak masuk pengingat harian."
    : "Tidak ada rincian kegiatan yang dapat dibaca untuk tanggal tersebut.";
  $("scheduleNarrative").value=schedule.text;
  $("scheduleNarrative").scrollTop=0;
  $("scheduleWarning").hidden=!schedule.warning;
  $("scheduleWarning").textContent=schedule.warning;
  $("scheduleNarrative").hidden=!schedule.supported||!schedule.text;
  $("copyScheduleBtn").disabled=!schedule.supported||!schedule.text;
  $("downloadScheduleBtn").disabled=!schedule.supported||!schedule.text;
  $("copyScheduleBtn").textContent="Salin Narasi Jadwal";
}

function renderNarrative(){
  if(!result)return;
  const isSchedule=activeTab==="schedule",isPolres=activeTab==="polres";
  for(const [tab,id] of [["schedule","tabSchedule"],["polda","tabPolda"],["polres","tabPolres"]]){
    const selected=activeTab===tab;
    $(id).classList.toggle("active",selected);
    $(id).setAttribute("aria-selected",String(selected));
    $(id).tabIndex=selected?0:-1;
  }
  $("scheduleTabPanel").hidden=!isSchedule;
  $("unitTabPanel").hidden=isSchedule;
  $("unitTabPanel").setAttribute("aria-labelledby",isPolres?"tabPolres":"tabPolda");
  $("hidePolsekRow").hidden=!isPolres;
  if(isSchedule)return;
  $("reportTitle").textContent=isPolres?(hidePolsekInNarrative?"Pengingat Polres jajaran":"Pengingat Polres dan Polsek jajaran"):"Pengingat tingkat Polda";
  $("polresFilterRow").hidden=!isPolres;
  $("hidePolsekRow").hidden=!isPolres;
  const options={excludedCodes:excludedNarrativeCodes,hidePolsek:hidePolsekInNarrative};
  const narrative=isPolres?generatePolres(result,selectedPolres,options):generatePolda(result,options);
  $("narrative").hidden=false;
  $("narrative").value=narrative;
  $("narrative").scrollTop=0;
  $("copyBtn").textContent="Salin Narasi";
  $("copyBtn").disabled=!narrative;
  $("downloadBtn").disabled=!narrative;
}

function collectStatusUnits(){
  if(!result)return [];
  const level=$("statusLevel").value,state=$("statusFilter").value;
  const q=$("statusSearch").value.trim().toLocaleLowerCase("id");
  return result[level].filter(u=>(state!=="incomplete"||needsAttention(u))&&(state!=="reported"||u.rowCount>0)&&(state!=="absent"||hasProofOfAbsence(u))&&(state!=="branchReported"||u.branchRowCount>0)&&(state!=="branchAbsent"||u.registered&&u.branchRowCount===0&&(result.date!=="all"||u.excelBranch.state==="number"&&u.excelBranch.value===0))&&(!q||(u.name+" "+u.polres).toLocaleLowerCase("id").includes(q)))
    .sort((a,b)=>(a.polres||"").localeCompare(b.polres||"","id")||a.name.localeCompare(b.name,"id"));
}
function excelDisplay(metric){
  if(!metric||metric.state==="unavailable")return "Tidak tersedia";
  if(metric.state==="blank")return "Kosong";
  if(metric.state==="invalid")return "Tidak valid";
  return String(metric.value); // Zero is an actual reported numeric value, not missing data.
}
function hasProofOfAbsence(unit){
  return unit.registered&&unit.rowCount===0&&
    (result.date!=="all"||unit.excelOwn.state==="number"&&unit.excelOwn.value===0);
}

function renderStatuses(){
  const body=$("statusBody");body.replaceChildren();
  if(!result)return;
  const units=collectStatusUnits(),total=result[$("statusLevel").value].length;
  const visible=units.slice(0,statusVisibleLimit);
  $("statusCount").textContent=units.length+" dari "+total+" satuan cocok · "+visible.length+" ditampilkan · "+units.filter(u=>u.rowCount>0).length+" laporan sendiri ada · "+units.filter(u=>u.branchRowCount>0).length+" laporan jajaran ada";
  const columns=["Satuan","Polres induk","Status sendiri","Laporan sendiri (Data)","Nilai Excel sendiri","Status jajaran","Laporan jajaran (Data)","Nilai Excel jajaran","Kode belum tercatat"];
  const frag=document.createDocumentFragment();
  for(const u of visible){
    const tr=document.createElement("tr");
    const vals=[u.name,u.polres||"—",u.rowCount>0?"Sudah":hasProofOfAbsence(u)?"Belum":"Tidak tersedia",u.reportCount,excelDisplay(u.excelOwn),u.branchRowCount>0?"Ada":"Tidak ada",u.branchCount,excelDisplay(u.excelBranch),u.notObserved.join(" ")||"Lengkap"];
    vals.forEach((value,i)=>{
      const cell=document.createElement("td");cell.textContent=value;cell.dataset.label=columns[i];
      if(i===2&&u.rowCount>0)cell.className="status-ok";
      else if(i===2&&hasProofOfAbsence(u))cell.className="status-no";
      tr.appendChild(cell);
    });
    frag.appendChild(tr);
  }
  body.appendChild(frag);
  const more=$("statusShowMore");
  more.hidden=units.length<=visible.length;
  if(!more.hidden)more.textContent="Tampilkan "+Math.min(40,units.length-visible.length)+" satuan berikutnya";
}
function exportStatuses(){
  if(!result)return;
  const esc=x=>'"'+String(x??"").replace(/"/g,'""')+'"';
  const rows=[["Cakupan tanggal","Tingkat","Satuan","Polres induk","Status sendiri","Laporan sendiri (hitung Data)","Laporan sendiri (Excel utuh)","Status jajaran","Laporan jajaran (hitung Data)","Laporan jajaran (Excel utuh)","Baris sendiri","Baris jajaran","Kode sudah tercatat","Kode belum tercatat"].map(esc).join(";")];
  const scope=result.date==="all"?"Semua tanggal dalam Excel":result.date;
  collectStatusUnits().forEach(u=>rows.push([scope,u.level,u.name,u.polres||"",u.rowCount>0?"SUDAH":hasProofOfAbsence(u)?"BELUM":"TIDAK TERSEDIA",u.reportCount,excelDisplay(u.excelOwn),u.branchRowCount>0?"ADA":"TIDAK ADA",u.branchCount,excelDisplay(u.excelBranch),u.rowCount,u.branchRowCount,u.reported.join(" "),u.notObserved.join(" ")].map(esc).join(";")));
  const blob=new Blob(["\ufeff",rows.join("\r\n")],{type:"text/csv;charset=utf-8"});
  download(blob,"Status-Satuan-QW-"+$("statusLevel").value+"-"+result.date+".csv");
}
function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function ensureExcelReader(){
  if(window.XLSX)return;
  const mirrors=[
    "https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js",
    "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"
  ];
  for(const url of mirrors){
    try{
      await new Promise((resolve,reject)=>{
        const script=document.createElement("script");script.src=url;script.async=true;
        script.onload=resolve;script.onerror=()=>reject(Error("sumber Excel tidak dapat diakses"));
        document.head.appendChild(script);
      });
      if(window.XLSX)return;
    }catch{}
  }
  throw Error("kedua sumber pustaka gagal dimuat. Periksa internet atau pemblokir skrip browser.");
}
function renderSummary(){
  const tbody=$("poskoSummaryBody");tbody.replaceChildren();
  const labels={polda:"Polda",polres:"Polres",polsek:"Polsek"};
  for(const s of result.summary){
    const tr=document.createElement("tr");
    const values=[labels[s.level],s.total,s.branchReported,s.branchMissing,s.ownReported,s.ownMissing];
    values.forEach((v,i)=>{
      const td=document.createElement("td");td.textContent=String(v);
      td.dataset.label=["Jenjang","Satuan aktif","Dengan laporan (jajaran)","Tanpa laporan (jajaran)","Dengan laporan sendiri","Tanpa laporan sendiri"][i];
      if(i===0)td.style.fontWeight="750";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }
  $("sourceScope").textContent=result.hasSummary
    ?"Ringkasan Excel dibandingkan dengan Data; perbedaan akan ditandai sebagai peringatan. 'Dengan laporan' memasukkan laporan satuan dan jajaran."
    :"Sheet 'Ringkasan satuan' tidak tersedia; ringkasan dihitung langsung dari Data dan daftar satuan.";
}

function refresh(date="all"){
  if(!dataRows.length)return;
  try{
    result=analyze({dataRows,rosterRows,summaryRows,date});
    $("results").hidden=false;$("emptyState").hidden=true;
    $("statRows").textContent=result.selectedRows.toLocaleString("id-ID");
    $("statPolda").textContent=result.polda.reduce((n,u)=>n+u.notObserved.length,0).toLocaleString("id-ID");
    $("statPolres").textContent=result.stats.polresOwnMissing.toLocaleString("id-ID");
    $("statPolsek").textContent=result.stats.polsekOwnMissing.toLocaleString("id-ID");
    const latest=result.latest.match(/\d{2}:\d{2}/)?.[0]||"tidak tersedia";
    $("fileMeta").textContent=fileName+" · waktu laporan terakhir tercatat "+latest+" WIB · "+result.polres.length+" Polres · "+result.polsek.length+" Polsek terdaftar";
    statusVisibleLimit=40;
    resetMobileUnits();
    renderDateOptions();renderPolresOptions();showWarnings();renderSummary();renderSchedule();renderList();renderNarrative();renderStatuses();
  }catch(e){result=null;$("results").hidden=true;$("emptyState").hidden=false;notice("Tidak dapat memeriksa Excel: "+e.message,"error");}
}
async function parseFile(file){
  if(!file)return;
  if(!/\.xlsx?$/i.test(file.name)){notice("Gunakan file .xlsx atau .xls.","error");return;}
  try{await ensureExcelReader();}catch(e){notice("Pembaca Excel tidak dapat dimuat: "+e.message,"error");return;}
  notice("Sedang memeriksa laporan Excel...","success");
  await new Promise(resolve=>setTimeout(resolve,15));
  try{
    const workbook=window.XLSX.read(await file.arrayBuffer(),{type:"array",dense:true});
    const findSheet=name=>workbook.SheetNames.find(x=>x.toLocaleLowerCase("id").trim()===name.toLocaleLowerCase("id"));
    const dataSheet=findSheet("Data");
    if(!dataSheet)throw new Error("Sheet 'Data' tidak tersedia.");
    const rows=window.XLSX.utils.sheet_to_json(workbook.Sheets[dataSheet],{defval:"",raw:false,blankrows:false});
    if(!rows.length)throw new Error("Sheet 'Data' kosong.");
    const required=["Tanggal kegiatan","Satuan","Tingkat","Kode"];
    if(required.some(x=>!Object.prototype.hasOwnProperty.call(rows[0],x)))throw new Error("Kolom wajib tidak lengkap: "+required.join(", "));
    const rosterSheet=findSheet("Satuan tanpa laporan");
    const summarySheet=findSheet("Ringkasan satuan");
    const inventory=rosterSheet?window.XLSX.utils.sheet_to_json(workbook.Sheets[rosterSheet],{defval:"",raw:false,blankrows:false}):[];
    dataRows=rows;rosterRows=inventory;summaryRows=summarySheet?window.XLSX.utils.sheet_to_json(workbook.Sheets[summarySheet],{defval:"",raw:false,blankrows:false}):[];fileName=file.name;selectedPolres="";
    $("searchUnits").value="";
    $("fileTitle").textContent=file.name;
    $("fileSubtitle").textContent="File berhasil dibaca. Pilih file lain jika ingin memperbarui hasil.";
    $("fileBadge").textContent=(file.size/1024/1024).toFixed(2)+" MB";
    refresh("all");
    if(result)notice("Excel Posko berhasil dibaca: "+rows.length+" baris Data, "+inventory.length+" satuan, "+summaryRows.length+" baris ringkasan. Data asli tidak diubah.","success");
  }catch(e){
    dataRows=[];rosterRows=[];summaryRows=[];result=null;
    $("results").hidden=true;$("emptyState").hidden=false;
    notice("Tidak dapat membaca Excel: "+e.message,"error");
  }
}
$("fileInput").addEventListener("change",e=>parseFile(e.target.files?.[0]));
$("dropzone").addEventListener("click",e=>{if(e.target===$("fileInput")||e.target.closest("label"))return;$("fileInput").click();});
$("dropzone").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("fileInput").click();}});
for(const event of ["dragenter","dragover"])$("dropzone").addEventListener(event,e=>{e.preventDefault();$("dropzone").classList.add("drag");});
for(const event of ["dragleave","drop"])$("dropzone").addEventListener(event,e=>{e.preventDefault();$("dropzone").classList.remove("drag");});
$("dropzone").addEventListener("drop",e=>parseFile(e.dataTransfer.files?.[0]));
$("dateSelect").addEventListener("change",e=>refresh(e.target.value));
const narrativeTabs=[["schedule","tabSchedule"],["polda","tabPolda"],["polres","tabPolres"]];
function selectNarrativeTab(tab){
  activeTab=tab;
  $("searchUnits").value="";
  resetMobileUnits();
  renderList();
  renderNarrative();
}
for(const [tab,id] of narrativeTabs){
  $(id).addEventListener("click",()=>selectNarrativeTab(tab));
  $(id).addEventListener("keydown",event=>{
    const index=narrativeTabs.findIndex(x=>x[0]===tab);
    const next=({ArrowRight:(index+1)%3,ArrowLeft:(index+2)%3,Home:0,End:2})[event.key];
    if(next===undefined)return;
    event.preventDefault();selectNarrativeTab(narrativeTabs[next][0]);$(narrativeTabs[next][1]).focus();
  });
}
$("polresFilter").addEventListener("change",e=>{selectedPolres=e.target.value;renderList();renderNarrative();});
$("searchUnits").addEventListener("input",renderList);
for(const id of ["statusLevel","statusFilter","statusSearch"])$(id).addEventListener(id==="statusSearch"?"input":"change",()=>{statusVisibleLimit=40;renderStatuses();});
$("mobileUnitsToggle").addEventListener("click",toggleMobileUnits);
$("statusShowMore").addEventListener("click",()=>{statusVisibleLimit+=40;renderStatuses();});
$("exportStatus").addEventListener("click",exportStatuses);
$("copyScheduleBtn").addEventListener("click",async()=>{
  const value=$("scheduleNarrative").value;
  if(!value)return;
  try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(value);
    else{
      $("scheduleNarrative").select();
      if(!document.execCommand("copy"))throw Error("Clipboard tidak tersedia");
    }
    $("copyScheduleBtn").textContent="Tersalin ✓";
    notice("Narasi kegiatan disalin.","success");
  }catch{
    $("scheduleNarrative").focus();
    $("scheduleNarrative").select();
    notice("Tekan Ctrl+C untuk menyalin narasi jadwal.","error");
  }
});
$("downloadScheduleBtn").addEventListener("click",()=>{
  if(!result||!$("scheduleNarrative").value)return;
  const day=result.date==="all"?result.dates.at(-1):result.date;
  download(new Blob(["﻿",$("scheduleNarrative").value],{type:"text/plain;charset=utf-8"}),"Jadwal-QW-"+day+".txt");
});
$("copyBtn").addEventListener("click",async()=>{
  const text=$("narrative").value;if(!text)return;
  try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
    else{$("narrative").select();if(!document.execCommand("copy"))throw new Error("Clipboard tidak didukung");}
    $("copyBtn").textContent="Tersalin ✓";
    notice("Narasi disalin ke clipboard.","success");
  }catch{$("narrative").focus();$("narrative").select();notice("Tekan Ctrl+C untuk menyalin teks yang sudah dipilih.","error");}
});
$("downloadBtn").addEventListener("click",()=>{
  if(!result)return;
  const selected=selectedPolres?("-"+selectedPolres.replace(/[^a-z0-9]+/gi,"-")):"";
  download(new Blob(["\ufeff",$("narrative").value],{type:"text/plain;charset=utf-8"}),"Narasi-QW-"+activeTab+"-"+result.date+selected+".txt");
});
