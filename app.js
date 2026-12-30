import {setupAnev} from "./anev-ui.mjs?v=isian-20261230";
import {setupComplaints} from "./complaint-ui.mjs?v=anev-20261230";
import {createPdfReport} from "./pdf-report.mjs?v=presisi3-20261230";
import {analyze,generatePolda,generatePolres,POLDA_HISTORY_CODES} from "./core.mjs?v=presisi3-20261230";
import {getScheduleFromExcel,SCHEDULE_RULES,rulesForDates,timeSummary,weeklyByLevel,monthPreview,todayWIB} from "./schedule.mjs?v=presisi3-20261230";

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
    if(meta)meta.setAttribute("content",dark?"#101c30":"#ffffff");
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

const reduceMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
function enter(el){
  if(!reduceMotion.matches && el.animate)el.animate(
    [{opacity:.3,transform:"translateY(7px)"},{opacity:1,transform:"none"}],
    {duration:260,easing:"cubic-bezier(.18,.8,.22,1)"}
  );
}
function openGuide(formatOnly){
  $("guideTitle").textContent=formatOnly?"Format Excel":"Panduan";
  $("guideSteps").hidden=formatOnly;
  $("formatGuide").querySelector("h3").hidden=formatOnly;
  $("guide").showModal();
  $("guide").scrollTop=0;
}
$("helpBtn").addEventListener("click",()=>openGuide(false));
$("formatBtn").addEventListener("click",()=>openGuide(true));
$("closeGuide").addEventListener("click",()=>$("guide").close());
$("guide").addEventListener("click",e=>{
  const r=$("guide").getBoundingClientRect();
  if(e.target===$("guide")&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))$("guide").close();
});
const views=[...document.querySelectorAll(".views button")];
function showView(view){
  for(const button of views){
    const id=button.getAttribute("aria-controls");
    button.setAttribute("aria-pressed",String(id===view));
    $(id).hidden=id!==view;
  }
}
for(const button of views)button.addEventListener("click",()=>showView(button.getAttribute("aria-controls")));
$("optionsToggle").addEventListener("click",()=>{
  const open=$("optionsPanel").hidden;
  $("optionsPanel").hidden=!open;
  $("optionsToggle").setAttribute("aria-expanded",String(open));
});

let dataRows=[],rosterRows=[],summaryRows=[],fileName="",activeTab="schedule",selectedPolres="",result=null;
let statusVisibleLimit=40;
// Opsi bersifat lokal untuk teks narasi; hasil analisis dan data Excel tidak berubah.
const excludedNarrativeCodes=new Set();
let hidePolsekInNarrative=false;
let showAbsenceNote=true;
const QW_GROUP_COUNTS=[14,4,4,4,4,3,4,4];
const QW_ACTIVITY_LABELS=Object.fromEntries(SCHEDULE_RULES.map(x=>[x.code,x.activity]));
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
  $("showAbsenceNote").addEventListener("change",event=>{showAbsenceNote=event.target.checked;if(result)renderNarrative();});
  $("hidePolsekNarrative").addEventListener("change",event=>{
    hidePolsekInNarrative=event.target.checked;
    updateNarrativeOptionCount();
    if(result)renderNarrative();
  });
  updateNarrativeOptionCount();
}
function updateNarrativeOptionCount(){
  const count=excludedNarrativeCodes.size;
  $("narrativeFilterCount").textContent=count+" dari 41 dikecualikan";
  $("clearNarrativeExclusions").disabled=count===0;
  const options=[count?count+" subkode dikecualikan":"",hidePolsekInNarrative?"Polsek disembunyikan":""].filter(Boolean);
  $("optionCount").hidden=!options.length;
  $("optionCount").textContent=options.length?"Aktif":"";
  $("pdfScope").querySelector("span").textContent="PDF mencakup Polda dan seluruh wilayah. "+
    (options.length?options.join(" · ")+". Ubah di Narasi → Atur isi.":"Pengaturan di menu Narasi berlaku untuk PDF.");
  $("pdfScope").classList.toggle("filtered",options.length>0);
  if(options.length)document.querySelector(".workspace-bar").after($("pdfScope"));
  else $("results").append($("pdfScope"));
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
let noticeTimer;
function notice(message,type="success"){
  clearTimeout(noticeTimer);
  const el=$("notice");el.hidden=!message;el.className="notice "+type;el.textContent=message||"";
  if(message){
    enter(el);
    if(type==="success")noticeTimer=setTimeout(()=>{el.hidden=true;},3800);
  }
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
  // Lengkap = seluruh kode pembanding terpilih muncul pada laporan sendiri.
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
    : hasProofOfAbsence(unit)?"Belum ada laporan sendiri":unit.level==="polda"?unit.reported.length+" kode tercatat: "+unit.reported.join(" ")+" · kelengkapan belum dipastikan":"Lengkap";
  if(unit.level==="polres"){
    const pending=incompletePolsek(unit).length;
    if(pending && !needsAttention(unit))details=pending+" Polsek belum lengkap";
    else if(pending)details+=" · "+pending+" Polsek belum lengkap";
  }
  sub.textContent=details;
  if(unit.rowCount===0)sub.classList.add("alert-count");
  btn.append(strong,sub);
  if(unit.level!=="polres")btn.disabled=true;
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
    if(u.level!=="polda"&&!needsAttention(u) && !(u.level==="polres"&&incompletePolsek(u).length))return false;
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
// Save only the operator's calendar preferences, never Excel contents.
const calendarKey="laphar-week-settings";
const weekMode=$("weekMode"),themeMode=$("themeMode");
try{
  const saved=JSON.parse(localStorage.getItem(calendarKey));
  weekMode.value=saved?.mode==="month"?"month":"monday";
  themeMode.value=["all","none"].includes(saved?.themeMode)?saved.themeMode:"active";
}catch{/* Local preferences are optional. */}
for(const control of [weekMode,themeMode])control.addEventListener("change",()=>{
  try{localStorage.setItem(calendarKey,JSON.stringify({mode:weekMode.value,themeMode:themeMode.value}));}catch{}
  renderSchedule();
});

function weekTopic(week){
  if(week.excluded)return "Tema dikecualikan dari narasi";
  return week.theme?"QW "+week.theme.code+" · "+week.theme.topic:"Tidak ada tema yang ditetapkan";
}

// Navigation is local to the preview. It never writes to the Excel date selector.
const monthDialog=$("monthDialog");
function renderAssignments(assignments){
  const details=$("satkerSchedule");
  details.hidden=!assignments.length;
  const grouped=new Map();
  for(const task of assignments){
    if(!grouped.has(task.owner))grouped.set(task.owner,[]);
    grouped.get(task.owner).push(task);
  }
  $("satkerList").replaceChildren(...Array.from(grouped,([owner,tasks])=>{
    const section=document.createElement("section"),title=document.createElement("h3");
    title.textContent=owner;
    section.append(title);
    for(const task of tasks){
      const row=document.createElement("p"),label=document.createElement("strong");
      label.textContent="QW "+task.code+" "+task.activity;
      const detail=document.createElement("span");
      detail.textContent=task.nextTime
        ?task.note+" · pagi paling lambat pukul "+task.deadline+" WIB, malam pukul "+task.nextTime+" WIB keesokan harinya"
        :task.note+(task.deadline==="H+1"?"":" · paling lambat pukul "+task.deadline+" WIB");
      row.append(label,detail);
      section.append(row);
    }
    return section;
  }));
}
function renderMonth(iso){
  const preview=monthPreview(iso,weekMode.value);
  if(!preview)return;
  const {day,days,weeks,month,fixed,flexible}=preview;
  const today=todayWIB();
  $("monthName").textContent=month;
  $("calendarDate").value=day.iso;
  for(const key of ["previous","next"]){
    const button=$(key+"Month");
    button.disabled=!preview[key];
    button.value=preview[key]||"";
  }
  $("monthDays").replaceChildren(...days.map((date,index)=>{
    const button=document.createElement("button");
    button.type="button";
    button.value=date.iso;
    button.textContent=date.number;
    button.setAttribute("aria-label",date.label);
    button.setAttribute("aria-pressed",String(date===day));
    if(date.iso===today)button.setAttribute("aria-current","date");
    if(date.week===day.week)button.className="in-week";
    if(!index)button.style.gridColumnStart=preview.offset+1;
    return button;
  }));
  $("monthTopics").replaceChildren(...weeks.map(week=>{
    const button=document.createElement("button");
    button.type="button";
    button.value=week.firstInMonth;
    button.setAttribute("aria-pressed",String(week===day.week));
    const label=document.createElement("strong");
    label.textContent=(week.period===month?"":"Lanjutan · ")+"Minggu ke-"+week.number+" · "+week.label;
    button.append(label,weekTopic(week));
    return button;
  }));
  $("calendarDay").textContent=day.label;
  $("selectedWeek").textContent="Minggu ke-"+day.week.number+
    (day.week.period===month?"":" periode "+day.week.period)+" · "+weekTopic(day.week);
  $("calendarFixed").textContent=fixed.length
    ?fixed.map(rule=>"QW "+rule.code+" "+rule.activity+(rule.note==="Senin pagi"&&!rule.activity.includes(rule.note)?" (Senin pagi)":"")).join(" · ")
    :"Tidak ada kegiatan mingguan dengan hari tetap.";
  renderAssignments(preview.assignments);
  $("calendarDue").textContent=timeSummary(preview);
  $("calendarQuotas").hidden=!preview.notes.length;
  $("calendarQuotas").textContent=preview.notes.map(task=>"QW "+task.code+(task.code==="2.1"?" "+task.activity:"")+" · "+task.note+".").join(" ");
  const flexibleCodes=new Intl.ListFormat("id-ID").format(flexible.map(rule=>"QW "+rule.code));
  $("calendarRule").textContent=flexibleCodes+" dilaksanakan sekali seminggu dengan hari menyesuaikan. "+
    "Minggu pertama dihitung mulai "+(weekMode.value==="monday"?"Senin pertama":"tanggal 1")+
    " tiap bulan. Cocokkan tema dengan Posko. Kalender umum ini tidak mengubah laporan Excel.";
}
function openMonth(iso){
  renderMonth(iso);
  monthDialog.showModal();
  monthDialog.scrollTop=0;
}
$("calendarBtn").addEventListener("click",()=>openMonth(todayWIB()));
$("browseCalendar").addEventListener("click",()=>openMonth(result.date==="all"?result.dates.at(-1):result.date));
$("closeMonth").addEventListener("click",()=>monthDialog.close());
$("calendarToday").addEventListener("click",()=>renderMonth(todayWIB()));
$("calendarDate").addEventListener("change",e=>{
  if(e.target.validity.valid&&e.target.value)renderMonth(e.target.value);
  else e.target.value=$("monthDays").querySelector('[aria-pressed="true"]').value;
});
for(const id of ["previousMonth","nextMonth"])$(id).addEventListener("click",e=>renderMonth(e.currentTarget.value));
for(const id of ["monthDays","monthTopics"])$(id).addEventListener("click",e=>{
  const button=e.target.closest("button");
  if(!button)return;
  renderMonth(button.value);
  $(id).querySelector('[aria-pressed="true"]').focus({preventScroll:true});
});

function renderCalendar(schedule){
  const calendar=schedule.calendar;
  $("weekCalendar").hidden=!calendar;
  if(!calendar)return;
  const {week,weeks,mode}=calendar;
  $("weekRange").textContent="Minggu ke-"+week.number+" · "+week.label;
  $("weekTopic").textContent=weekTopic(week)+(week.theme&&themeMode.value==="none"?" (tidak disertakan)":"");
  $("weekHelp").textContent=(mode==="monday"
    ?"Pekan berlangsung Senin–Minggu. Tanggal sebelum Senin pertama masuk periode sebelumnya."
    :"Pekan dimulai tanggal 1, 8, 15, 22, dan 29 bila ada.")+
    " Kalender dihitung di perangkat. Cocokkan dengan jadwal tema di Posko.";
  $("weekList").replaceChildren(...weeks.map(item=>{
    const li=document.createElement("li");
    if(item===week)li.setAttribute("aria-current","date");
    const title=document.createElement("strong"),dates=document.createElement("span");
    title.textContent="Minggu ke-"+item.number;
    dates.textContent=item.label;
    li.append(title,dates,weekTopic(item));
    return li;
  }));
  const levels=weeklyByLevel(schedule.groups.weekly,scheduleComparisons);
  $("weeklyLevels").replaceChildren(...["Polda","Polres","Polsek"].map(label=>{
    const row=document.createElement("div"),title=document.createElement("dt"),codes=document.createElement("dd");
    title.textContent=label;
    codes.textContent=levels[label.toLowerCase()].map(code=>"QW "+code).join(" · ")||"Tidak ada kode pembanding";
    row.append(title,codes);
    return row;
  }));
}

let scheduleComparisons={};
function renderSchedule(){
  if(!result)return;
  // "Semua tanggal" tidak berarti jadwal semua hari digabung. Gunakan
  // tanggal kegiatan TERAKHIR yang benar-benar ditemukan pada file.
  const day=result.date==="all"?result.dates.at(-1):result.date;
  for(const rule of rulesForDates([day])){
    const label=$("narrativeCodeList").querySelector('input[value="'+rule.code+'"] + span small');
    if(label)label.textContent=rule.tasks?rule.tasks.map(t=>t.activity+(t.owner?" ("+t.owner+")":"")).join(" · "):rule.activity;
  }
  const schedule=getScheduleFromExcel(day,dataRows,{
    excludedCodes:excludedNarrativeCodes,weekMode:weekMode.value,themeMode:themeMode.value
  });
  const isAll=result.date==="all"&&result.dates.length>1;
  $("scheduleMeta").textContent="Tanggal kegiatan: "+day+(isAll?" (tanggal terbaru dalam Excel)":"");
  renderCalendar(schedule);
  const fixed=schedule.groups?.weekly.filter(rule=>rule.type==="fixed_weekly").length||0;
  $("scheduleScope").textContent=schedule.supported
    ? fixed+" kegiatan khusus hari "+schedule.day+" · "+(schedule.weeklyCount-fixed)+" mingguan fleksibel · "+
      schedule.dailyReportingCount+" pengingat harian · "+schedule.monthlyCount+" bulanan · "+
      timeSummary(schedule)+(schedule.updated?" Acuan Quick Wins Presisi dan satker, 30 Desember 2026.":" Acuan jadwal Posko 10 Desember 2026.")
    : "Tidak ada rincian kegiatan yang dapat dibaca untuk tanggal tersebut.";
  $("scheduleNarrative").value=schedule.text;
  $("scheduleNarrative").scrollTop=0;
  $("scheduleWarning").hidden=!schedule.warning;
  $("scheduleWarning").textContent=schedule.warning;
  $("scheduleNarrative").hidden=!schedule.supported||!schedule.text;
  $("copyScheduleBtn").disabled=!schedule.supported||!schedule.text;
  $("downloadScheduleBtn").disabled=!schedule.supported||!schedule.text;
  $("waScheduleBtn").disabled=!schedule.supported||!schedule.text;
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
  $("narrativeTabs").style.setProperty("--active",isSchedule?0:isPolres?2:1);
  $("scheduleTabPanel").hidden=!isSchedule;
  $("unitTabPanel").hidden=isSchedule;
  $("unitTabPanel").setAttribute("aria-labelledby",isPolres?"tabPolres":"tabPolda");
  if(isSchedule)return;
  $("reportTitle").textContent=isPolres?(hidePolsekInNarrative?"Pengingat Polres jajaran":"Pengingat Polres dan Polsek jajaran"):"Pengingat tingkat Polda";
  $("polresFilterRow").hidden=!isPolres;
  const options={excludedCodes:excludedNarrativeCodes,hidePolsek:hidePolsekInNarrative,showAbsenceNote};
  const narrative=isPolres?generatePolres(result,selectedPolres,options):generatePolda(result,options);
  $("narrative").hidden=false;
  $("narrative").value=narrative;
  $("narrative").scrollTop=0;
  $("copyBtn").textContent="Salin Narasi";
  $("copyBtn").disabled=!narrative;
  $("downloadBtn").disabled=!narrative;
  $("waNarrativeBtn").disabled=!narrative;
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
  $("statusCount").textContent="Menampilkan "+visible.length+" dari "+units.length+" hasil ("+total+" satuan) · "+units.filter(u=>u.rowCount>0).length+" dengan laporan sendiri · "+units.filter(u=>u.branchRowCount>0).length+" dengan laporan jajaran";
  const columns=["Satuan","Polres induk","Status sendiri","Laporan sendiri (Data)","Nilai Excel sendiri","Status jajaran","Laporan jajaran (Data)","Nilai Excel jajaran","Kode belum tercatat"];
  const frag=document.createDocumentFragment();
  for(const u of visible){
    const tr=document.createElement("tr");
    const vals=[u.name,u.polres||"—",u.rowCount>0?"Sudah":hasProofOfAbsence(u)?"Belum":"Tidak tersedia",u.reportCount,excelDisplay(u.excelOwn),u.branchRowCount>0?"Ada":"Tidak ada",u.branchCount,excelDisplay(u.excelBranch),u.notObserved.join(" ")||(u.level==="polda"?"Belum dapat dipastikan":"Lengkap")];
    vals.forEach((value,i)=>{
      const cell=document.createElement("td");cell.textContent=value;cell.dataset.label=columns[i];
      if(i===2&&u.rowCount>0)cell.className="status-ok";
      else if(i===2&&hasProofOfAbsence(u))cell.className="status-no";
      tr.appendChild(cell);
    });
    frag.appendChild(tr);
  }
  body.appendChild(frag);
  $("noMatches").hidden=units.length>0;
  const more=$("statusShowMore");
  more.hidden=units.length<=visible.length;
  if(!more.hidden)more.textContent="Tampilkan "+Math.min(40,units.length-visible.length)+" satuan berikutnya";
}
function exportStatuses(){
  if(!result)return;
  const esc=x=>'"'+String(x??"").replace(/"/g,'""')+'"';
  const rows=[["Cakupan tanggal","Pembanding kode","Tingkat","Satuan","Polres induk","Status sendiri","Laporan sendiri (hitung Data)","Laporan sendiri (Excel utuh)","Status jajaran","Laporan jajaran (hitung Data)","Laporan jajaran (Excel utuh)","Baris sendiri","Baris jajaran","Kode sudah tercatat","Kode belum tercatat"].map(esc).join(";")];
  const scope=result.date==="all"?"Semua tanggal dalam Excel":result.date;
  collectStatusUnits().forEach(u=>rows.push([scope,u.level==="polda"?"Riwayat Polda dan Excel terpilih":"Kode teramati di Excel",u.level,u.name,u.polres||"",u.rowCount>0?"SUDAH":hasProofOfAbsence(u)?"BELUM":"TIDAK TERSEDIA",u.reportCount,excelDisplay(u.excelOwn),u.branchRowCount>0?"ADA":"TIDAK ADA",u.branchCount,excelDisplay(u.excelBranch),u.rowCount,u.branchRowCount,u.reported.join(" "),u.notObserved.join(" ")||(u.level==="polda"?"Belum dapat dipastikan":"")].map(esc).join(";")));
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
    result=analyze({dataRows,rosterRows,summaryRows,date,comparison:"observed",poldaReferenceCodes:POLDA_HISTORY_CODES});
    // The schedule uses only the latest activity date even in the all-dates view.
    scheduleComparisons=result.date==="all"&&result.dates.length>1
      ?analyze({dataRows,date:result.dates.at(-1),comparison:"observed",poldaReferenceCodes:POLDA_HISTORY_CODES}).comparisonCodes
      :result.comparisonCodes;
    $("comparisonHint").textContent="Pembanding Polda: "+result.comparisonCodes.polda.length+" kode sesuai riwayat Polda sendiri (12, 13, 15 Desember) dan data terpilih. Polres: "+result.observedCodes.polres.length+" kode; Polsek: "+result.observedCodes.polsek.length+" kode, masing-masing dari jenjang sendiri. Acuan Polda masih sementara, bukan daftar kewajiban resmi. Mingguan fleksibel dan bulanan belum dinilai berdasarkan periode penuh.";
    $("results").hidden=false;$("emptyState").hidden=true;
    document.body.classList.add("loaded");
    $("statRows").textContent=result.selectedRows.toLocaleString("id-ID");
    $("statPolda").textContent=result.observedCodes.polda.length.toLocaleString("id-ID");
    $("statPolres").textContent=result.stats.polresOwnMissing.toLocaleString("id-ID");
    $("statPolsek").textContent=result.stats.polsekOwnMissing.toLocaleString("id-ID");
    const latest=result.latest.match(/\d{2}:\d{2}/)?.[0]||"tidak tersedia";
    $("fileMeta").textContent=(latest==="tidak tersedia"?"Waktu laporan tidak tersedia":"Laporan terakhir pukul "+latest.replace(":",".")+" WIB")+" · "+result.polres.length+" Polres · "+result.polsek.length+" Polsek";
    enter(document.querySelector(".view:not([hidden])"));
    statusVisibleLimit=40;
    resetMobileUnits();
    renderDateOptions();renderPolresOptions();showWarnings();renderSummary();renderSchedule();renderList();renderNarrative();renderStatuses();
  }catch(e){resetReport();notice("Tidak dapat memeriksa Excel: "+e.message,"error");}
}
const originalTitle=$("fileTitle").textContent;
function resetReport(){
  scheduleComparisons={};
  dataRows=[];rosterRows=[];summaryRows=[];result=null;fileName="";
  document.body.classList.remove("loaded");
  $("results").hidden=true;$("emptyState").hidden=false;
  $("fileTitle").textContent=originalTitle;
  $("fileBadge").hidden=true;
  $("chooseLabel").textContent="Pilih file Excel";
}
function busy(reading){
  $("dropzone").setAttribute("aria-busy",String(reading));
  $("dropzone").setAttribute("aria-disabled",String(reading));
  $("fileInput").disabled=reading;
  $("readProgress").hidden=!reading;
  $("results").inert=reading;
  document.body.classList.toggle("reading",reading);
}
async function parseFile(file){
  if(!file||$("fileInput").disabled)return;
  if(!/\.xlsx?$/i.test(file.name)){notice("Gunakan file .xlsx atau .xls.","error");return;}
  notice("");busy(true);
  try{
    await ensureExcelReader();
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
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
    const size=file.size<1048576?Math.ceil(file.size/1024)+" KB":(file.size/1048576).toLocaleString("id-ID",{maximumFractionDigits:2})+" MB";
    $("fileBadge").textContent=size+" · "+rows.length.toLocaleString("id-ID")+" baris kegiatan";
    $("fileBadge").hidden=false;
    $("chooseLabel").textContent="Ganti file";
    showView("overview");
    refresh("all");
    if(result&&!$("dailyPanel").hidden){
      $("results").inert=false;
      $("workspaceTitle").focus({preventScroll:true});
      window.scrollTo({top:0,behavior:"instant"});
      notice("Excel berhasil dibaca. "+rows.length.toLocaleString("id-ID")+" baris kegiatan diproses.");
    }
  }catch(e){
    resetReport();
    notice("Tidak dapat membaca Excel. "+e.message,"error");
  }finally{busy(false);}
}
$("fileInput").addEventListener("change",e=>{
  const file=e.target.files?.[0];
  e.target.value="";
  parseFile(file);
});
$("dropzone").addEventListener("click",e=>{if(e.target===$("fileInput")||$("fileInput").disabled)return;$("fileInput").click();});
$("dropzone").addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();$("fileInput").click();}});
for(const event of ["dragenter","dragover"])$("dropzone").addEventListener(event,e=>{e.preventDefault();$("dropzone").classList.add("drag");});
for(const event of ["dragleave","drop"])$("dropzone").addEventListener(event,e=>{e.preventDefault();$("dropzone").classList.remove("drag");});
$("dropzone").addEventListener("drop",e=>parseFile(e.dataTransfer.files?.[0]));
$("dateSelect").addEventListener("change",e=>refresh(e.target.value));
const narrativeTabs=[["schedule","tabSchedule"],["polda","tabPolda"],["polres","tabPolres"]];
function selectNarrativeTab(tab){
  const changed=activeTab!==tab;
  activeTab=tab;
  $("searchUnits").value="";
  resetMobileUnits();
  renderList();
  renderNarrative();
  if(changed)enter($(tab==="schedule"?"scheduleTabPanel":"unitTabPanel"));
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

$("downloadPdfBtn").addEventListener("click",()=>{
  if(!result)return;
  try{
    const pdf=createPdfReport(result,{excludedCodes:excludedNarrativeCodes,hidePolsek:hidePolsekInNarrative});
    download(new Blob([pdf.bytes],{type:"application/pdf"}),pdf.filename);
    notice("Laporan PDF ("+pdf.pages+" halaman) siap diunduh.","success");
  }catch(error){notice("PDF tidak dapat dibuat: "+error.message,"error");}
});

for(const [button,area] of [["waScheduleBtn","scheduleNarrative"],["waNarrativeBtn","narrative"]]){
  $(button).addEventListener("click",async()=>{
    const text=$(area).value;if(!text)return;
    if(navigator.share){try{await navigator.share({text});return;}catch(e){if(e.name==="AbortError")return;}}
    const url="https://wa.me/?text="+encodeURIComponent(text);
    if(url.length>8000){try{await navigator.clipboard.writeText(text);notice("Narasi panjang disalin. Tempel di WhatsApp.","success");window.location.href="https://wa.me/";}catch{$(area).focus();$(area).select();notice("Narasi panjang. Salin teks lalu tempel di WhatsApp.","error");}return;}
    window.open(url,"_blank","noopener,noreferrer");
  });
}

setupComplaints({ensureExcelReader,download});
setupAnev({ensureExcelReader,download});
