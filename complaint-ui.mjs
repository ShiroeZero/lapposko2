import {localReport,planUpdate,compareReports,revisionOf,setCorrection} from "./complaint-history.mjs?v=manual-20261230";
import {programs,labels,readAnev,combineAnev,polresMessages,summarize,displayStamp,displayDate} from "./complaints.mjs?v=manual-20261230";
import {complaintPdf} from "./pdf-complaints.mjs?v=manual-20261230";

const $=id=>document.getElementById(id);
function element(tag,cls="",text=""){
  const el=document.createElement(tag);
  el.className=cls;
  el.textContent=text;
  return el;
}
function button(text,action,cls=""){
  const el=element("button",cls,text);
  el.type="button";
  el.addEventListener("click",action);
  return el;
}
const frame=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
const pressed=(el,on)=>el.setAttribute("aria-pressed",String(on));
const names={polda:"Polda",polres:"Polres"};
const statuses={all:"Semua",done:"Selesai",open:"Belum selesai",review:"Perlu cek"};

let toastTimer;
function toast(message,success=true){
  const box=$("caseToast");
  clearTimeout(toastTimer);
  box.classList.toggle("success",success);
  box.textContent=message;box.hidden=false;
  toastTimer=setTimeout(()=>{box.hidden=true;box.textContent="";},success?3200:6000);
}

function reference(row,onEdit){
  const entry=element("div","case-item");
  const id=button(row.ref,async()=>{
    try{
      await navigator.clipboard.writeText(row.ref);
      $("caseMessage").textContent="Nomor referensi disalin.";
      id.classList.add("copied");
      setTimeout(()=>id.classList.remove("copied"),1500);
    }catch{
      const range=document.createRange();
      range.selectNodeContents(id);
      const selection=window.getSelection();
      selection.removeAllRanges();selection.addRange(range);
      $("caseMessage").textContent="Nomor referensi dipilih. Gunakan perintah Salin di perangkat.";
    }
  },"case-ref");
  id.title="Salin "+row.ref;
  id.setAttribute("aria-label",id.title);
  const time=element("span","",displayDate(row.day));
  time.title="Waktu lapor "+displayStamp(row.at);
  const state=element("div","case-resolution");
  const trigger=button(labels[row.state],()=>onEdit(row,trigger),"case-pill state-trigger "+row.state);
  trigger.dataset.ref=row.ref;
  trigger.setAttribute("aria-label","Ubah penyelesaian "+row.ref+" · "+labels[row.state]+(row.manualAt?" (manual)":""));
  trigger.setAttribute("aria-haspopup","dialog");
  trigger.title="Ubah penyelesaian · Otomatis "+labels[row.automatic||row.state];
  state.append(trigger);
  if(row.manualAt)state.append(element("small","","Manual"));
  entry.append(element("b","","QW "+row.code),time,id,element("span","",row.category),element("span","",row.status||"Kosong"),state);
  [...entry.children].forEach((cell,i)=>cell.dataset.label=columns[i]);
  return entry;
}
const columns=["Program","Tgl. kegiatan","No. referensi","Kategori masalah","Status Excel","Penyelesaian"];
function unitDetails(group,items,expand,onEdit){
  const el=element("details","case-unit");
  el.dataset.unit=group.id;
  const header=element("summary");
  const sums=summarize(items);
  header.append(element("strong","",group.name));
  const counts=element("span","case-badges");
  if(!items.length)counts.append(element("span","","Tanpa keluhan tercatat"));
  else for(const state of ["done","open","review"]){
    if(state!=="review"||sums.review)counts.append(element("span","case-pill "+state,sums[state]+" "+labels[state].toLowerCase()));
  }
  header.append(counts);
  el.append(header);
  function render(){
    if(!el.open||el.childElementCount>1)return;
    if(!items.length){el.append(element("p","case-empty","Tidak ada keluhan yang tercatat untuk satuan ini pada data terpilih."));return;}
    const list=element("div","case-list");
    const head=element("div","case-item case-columns");
    head.append(...columns.map(label=>element("span","",label)));
    list.append(head,...items.map(row=>reference(row,onEdit)));
    el.append(list);
  }
  el.addEventListener("toggle",render);
  if(expand){el.open=true;render();}
  return el;
}

export function setupComplaints({ensureExcelReader,download}){
  const files=new Map(),errors=new Map();
  let model=null,level="polres",status="all",reading=false;
  const drop=$("caseDrop"),input=$("caseInput"),query=$("caseQuery"),code=$("caseCode"),cutoff=$("caseCutoff");
  const stats=$("caseStats"),results=$("caseResults"),scope=$("caseScope");
  function sync(){
    const cases=location.hash==="#keluhan",daily=location.hash==="#harian",anev=location.hash==="#anev",home=!cases&&!daily&&!anev;
    $("portal").hidden=!home;
    $("workspaceModes").hidden=home;
    $("intro").hidden=home||anev;
    $("anevPanel").hidden=!anev;
    pressed($("anevMode"),anev);
    $("dailyPanel").hidden=$("dailyIntro").hidden=!daily;
    $("complaintPanel").hidden=$("caseIntro").hidden=!cases;
    pressed($("dailyMode"),daily);pressed($("caseMode"),cases);
    document.body.classList.toggle("is-home",home);
    document.body.classList.toggle("loaded",cases?!!model:daily&&!$("results").hidden);
  }
  let tapTimer;
  for(const link of $("portal").querySelectorAll("a")){
    link.addEventListener("click",event=>{
      if(!window.matchMedia("(hover:none) and (prefers-reduced-motion:no-preference)").matches||
          !event.detail||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      clearTimeout(tapTimer);
      for(const a of $("portal").children)a.classList.toggle("chosen",a===link);
      tapTimer=setTimeout(()=>{location.hash=link.hash;},235);
    });
  }
  for(const [id,hash] of [["dailyMode","#harian"],["caseMode","#keluhan"],["anevMode","#anev"]]){
    $(id).addEventListener("click",()=>{location.hash=hash;sync();});
  }
  window.addEventListener("hashchange",()=>{
    clearTimeout(tapTimer);
    for(const a of $("portal").children)a.classList.remove("chosen");
    sync();window.scrollTo({top:0,behavior:"instant"});
  });
  new MutationObserver(sync).observe($("results"),{attributes:true,attributeFilter:["hidden"]});
  sync();
  $("caseHelp").onclick=()=>$("helpBtn").click();
  for(const c of Object.keys(programs))code.add(new Option("QW "+c,c));

  function filter(openIds){
    if(!model)return;
    const report=model[level],needle=query.value.trim().toLowerCase();
    const exact=report.groups.some(g=>g.name.toLowerCase()===needle);
    const groups=report.groups.map(g=>{
      const unitMatch=exact?g.name.toLowerCase()===needle:g.name.toLowerCase().includes(needle);
      const items=g.items.filter(r=>(!code.value||r.code===code.value)&&(unitMatch||r.ref.toLowerCase().includes(needle)));
      return {g,items,unitMatch};
    });
    const totals=summarize(groups.flatMap(g=>g.items));
    const pending=groups.filter(g=>g.items.some(i=>i.state==="open")).length;
    $("caseUnitHeading").textContent=level==="polres"&&report.total&&!code.value&&!needle&&status==="all"
      ?pending+" dari "+report.groups.length+" Polres masih memiliki keluhan belum selesai"
      :"Rincian "+names[level]+(code.value?" · QW "+code.value:"");
    for(const b of stats.children){
      const key=b.dataset.state;
      b.querySelector("strong").textContent=key==="all"?totals.total:totals[key];
      pressed(b,status===key);
      b.hidden=key==="review"&&!report.review;
    }
    const visible=groups.map(({g,items,unitMatch})=>({
      g,items:items.filter(i=>status==="all"||i.state===status),unitMatch
    })).filter(({g,items,unitMatch})=>items.length||(!g.total&&unitMatch&&!code.value&&status==="all"));
    const count=visible.reduce((n,g)=>n+g.items.length,0);
    $("caseCount").textContent=visible.length+" satuan · "+count+" keluhan";
    $("caseUnits").replaceChildren(...visible.map(({g,items})=>unitDetails(g,items,openIds?.has(g.id)||visible.length===1&&items.length>0,openEditor)));
    if(!visible.length)$("caseUnits").append(element("p","case-empty",!report.total?"Tidak ada keluhan untuk tingkat ini dalam data terpilih.":"Tidak ada hasil. Periksa pilihan status, program, atau kata pencarian."));
  }
  for(const [key,title] of Object.entries(statuses)){
    const b=button("",()=>{status=key;filter();});
    b.dataset.state=key;
    b.append(element("span","",title),element("strong"));
    stats.append(b);
  }
  query.oninput=()=>filter();
  code.onchange=()=>filter();
  function resetFilters(){
    query.value=code.value="";
    status="all";
  }
  function showChanges(){
    const types=$("changeTypes"),list=$("changeList"),period=$("changePeriod");
    types.replaceChildren();list.replaceChildren();list.hidden=true;
    $("changeHeading").textContent="Perubahan keluhan "+names[level]+" dari Excel";
    if(!saved?.previous){
      period.textContent="Ini data awal. Unggah ekspor berikutnya lewat Perbarui untuk melihat perubahan per nomor referensi.";
      return;
    }
    if(model.cutoff){
      period.textContent="Hapus batas rekap untuk membandingkan kedua ekspor lengkap.";
      return;
    }
    const entries=compareReports(saved.previous,model)[level];
    const kinds={added:"Baru masuk",resolved:"Baru selesai",pending:"Masih belum selesai",reopened:"Dibuka kembali",
      absent:"Tidak muncul",check:"Perlu cek",kept:"Tetap selesai"};
    period.textContent="Unggahan "+localDate(saved.previousAt)+" → "+localDate(saved.savedAt)+". Pilih angka untuk melihat referensi di seluruh "+names[level]+".";
    for(const [kind,title] of Object.entries(kinds)){
      const matches=entries.filter(e=>e.kind===kind);
      if(!matches.length&&!["added","resolved","pending"].includes(kind))continue;
      const tab=button("",()=>{
        const opening=tab.getAttribute("aria-pressed")!=="true";
        for(const entry of types.children)pressed(entry,false);
        pressed(tab,opening);list.hidden=!opening;list.replaceChildren();
        if(!opening)return;
        const hint={
          added:"Nomor baru pada ekspor ini, termasuk yang langsung selesai.",
          resolved:"Sebelumnya belum selesai, kini tercatat selesai.",
          pending:"Belum selesai pada kedua ekspor.",
          reopened:"Sebelumnya selesai, kini kembali tercatat belum selesai.",
          absent:"Tidak ada pada ekspor terbaru. Cek kembali sebelum menyimpulkan statusnya.",
          check:"Status belum pasti atau data satuan, program, maupun tanggal berubah.",
          kept:"Selesai pada kedua ekspor."
        };
        list.append(element("p","",hint[kind]));
        for(const {row,old} of matches){
          const item=row||old;
          const line=element("div","change-line");
          const name=old&&row&&row.id!==old.id?old.name+" → "+row.name:item.name;
          const ref=row?button(item.ref,()=>{
            resetFilters();query.value=item.ref;filter();$("caseUnits").scrollIntoView({block:"start"});
          },"case-ref"):element("b","",item.ref);
          const describe=r=>r?(r.state==="review"?"Perlu cek":r.status||labels[r.state]):"Tidak tercantum";
          line.append(element("strong","",name),element("span","","QW "+item.code),ref,
            element("span","",describe(old)+" → "+describe(row)));
          list.append(line);
        }
      });
      tab.dataset.change=kind;
      tab.disabled=!matches.length;
      tab.setAttribute("aria-controls","changeList");pressed(tab,false);
      tab.append(element("strong","",matches.length),element("span","",title));types.append(tab);
    }
  }
  const copies=[
    {control:$("copyThanks"),area:$("caseThanks"),key:"thanks",units:"done",title:"Ucapan terima kasih"},
    {control:$("copyReminder"),area:$("caseReminder"),key:"reminder",units:"open",title:"Pengingat"}
  ];
  function showMessages(){
    const messages=polresMessages(model);
    $("caseMessages").hidden=level!=="polres"||!model.polres.total;
    for(const {control,area,key,units} of copies){
      const count=messages[units].length;
      control.querySelector("span").textContent=count+" Polres";
      control.disabled=!count;
      area.value=messages[key];
      area.placeholder=units==="done"?"Belum ada Polres yang seluruh keluhannya selesai.":"Tidak ada tagihan yang tercatat belum selesai.";
    }
    return messages.done;
  }
  for(const {control,area,title} of copies){
    control.onclick=async()=>{
      if(!cutoff.reportValidity()||level!=="polres"||reading)return;
      if(model.cutoff!==cutoff.value)rebuild();
      const text=area.value;
      if(!text)return;
      try{
        await navigator.clipboard.writeText(text);
        toast(title+" untuk "+control.querySelector("span").textContent+" disalin.");
      }catch{
        $("casePreview").open=true;
        area.focus();area.select();area.setSelectionRange(0,text.length);
        toast("Teks dipilih. Gunakan perintah Salin di perangkat.",false);
      }
    };
  }
  const slideDialog=$("slideDialog"),canvas=$("slideCanvas"),page=$("slideNumber"),note=$("slideNote");
  const slideButtons=[$("copySlide"),$("saveSlidePng"),$("saveSlidePpt")];
  let activeSlide=null,slideSerial=0;
  function lockSlide(on){
    page.disabled=on;
    for(const b of slideButtons)b.disabled=on;
  }
  function redraw(){
    if(!activeSlide)return;
    const {tools,base,info}=activeSlide;
    tools.renderSlide(canvas,base,info,page.value);
    note.textContent="Salin gambar untuk ditempel di PowerPoint. Angka, tabel dan grafik dapat diedit di PPTX.";
  }
  function dismissSlide(){
    slideSerial++;
    activeSlide=null;
    canvas.width=canvas.width; // discard the previous report pixels
    canvas.setAttribute("aria-label","Pratinjau rekap keluhan");
    note.textContent="";
  }
  page.oninput=()=>{page.value=page.value.replace(/[^0-9]/g,"");redraw();};
  $("closeSlide").onclick=()=>slideDialog.close();
  slideDialog.addEventListener("close",()=>{if(!slideDialog.open)dismissSlide();});
  window.addEventListener("hashchange",()=>slideDialog.close());
  $("casePpt").onclick=async()=>{
    if(reading||!cutoff.reportValidity())return;
    if(model.cutoff!==cutoff.value)rebuild();
    if(!model.polres.total&&!model.polda.total)return;
    const serial=++slideSerial;
    lockSlide(true);
    note.textContent="Menyiapkan pratinjau…";
    slideDialog.showModal();
    try{
      const tools=await import("./complaint-slide.mjs?v=rekap-20261230");
      const art=await tools.loadSlideArt();
      if(serial!==slideSerial||!slideDialog.open)return;
      const info=tools.slideSummary(model),base=document.createElement("canvas");
      tools.slideBackdrop(base,info,art);
      activeSlide={base,info,tools};
      canvas.setAttribute("aria-label",info.cards.map(c=>c.label+" "+c.value).join(". ")+". "+info.source);
      redraw();lockSlide(false);
    }catch(error){
      if(serial===slideSerial)note.textContent="Tidak dapat membuka rekap. "+error.message;
    }
  };
  for(const b of slideButtons)b.onclick=async()=>{
    if(!activeSlide)return;
    const current=activeSlide,{tools,base,info}=current;
    const ppt=b.id==="saveSlidePpt",copy=b.id==="copySlide";
    lockSlide(true);
    note.textContent=copy?"Menyalin gambar…":"Menyiapkan file…";
    try{
      if(ppt){
        const file=await tools.makePowerPoint(base,info,page.value);
        if(current!==activeSlide)return;
        download(file,info.filename+".pptx");
      }else{
        const png=new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error("PNG gagal dibuat.")),"image/png"));
        if(copy){
          if(!navigator.clipboard?.write||!window.ClipboardItem)throw Error("Clipboard gambar tidak didukung.");
          await navigator.clipboard.write([new ClipboardItem({"image/png":png})]);
        }else{
          const file=await png;
          if(current!==activeSlide)return;
          download(file,info.filename+".png");
        }
      }
      if(current===activeSlide)note.textContent=copy?"Gambar disalin. Tempel di PowerPoint.":"Unduhan "+(ppt?"PPTX":"PNG")+" dimulai.";
    }catch(error){
      if(current===activeSlide)note.textContent=copy?"Gambar tidak bisa disalin di browser ini. Pilih Unduh PNG.":"Unduhan gagal. "+error.message;
    }finally{if(current===activeSlide)lockSlide(false);}
  };

  function refresh(openIds){
    $("casePpt").disabled=!model.polres.total&&!model.polda.total;
    showChanges();
    const report=model[level];
    for(const [key,title] of Object.entries(names)){
      const tab=$("case"+title);
      pressed(tab,key===level);
      tab.querySelector("span").textContent=model[key].total;
      $("pdf"+title).disabled=!model[key].total;
    }
    const complete=$("caseComplete");
    const closed=showMessages();
    complete.hidden=level!=="polres"||!closed.length;
    complete.querySelector("summary").textContent=closed.length+" Polres telah menyelesaikan seluruh keluhan tercatat";
    complete.querySelector("div").replaceChildren(...closed.map(g=>button(g.name+" ("+g.total+")",()=>{
      resetFilters();query.value=g.name;filter();
      $("caseUnits").scrollIntoView({block:"start"});
    })));
    const dates=displayDate(report.first)+(report.first===report.last?"":" – "+displayDate(report.last));
    $("caseRange").textContent=report.total?"Kegiatan "+dates+" · Laporan terakhir "+displayStamp(report.latest):"Belum ada referensi untuk tingkat ini.";
    if(status==="review"&&!report.review)status="all";
    filter(openIds);
  }
  for(const [key,title] of Object.entries(names)){
    $("case"+title).onclick=()=>{level=key;resetFilters();refresh();};
    $("pdf"+title).onclick=()=>{
      const feedback=$("caseMessage");
      try{
        if(!cutoff.reportValidity())return;
        if(cutoff.value!==model.cutoff)rebuild();
        const pdf=complaintPdf(model[key],scope.value);
        download(new Blob([pdf.bytes],{type:"application/pdf"}),pdf.filename);
        feedback.textContent="PDF "+title+" · "+scope.selectedOptions[0].text+" · "+pdf.pages+" halaman.";
      }catch(e){feedback.textContent="Gagal membuat PDF. "+e.message;}
    };
  }
  scope.onchange=()=>{$("caseMessage").textContent="";};

  function rebuild(openIds){
    const warnings=$("caseWarnings"),list=$("caseFiles");
    warnings.replaceChildren();list.replaceChildren();
    $("caseMessage").textContent="";
    const warn=t=>warnings.append(element("div","warning",t));
    for(const [name,message] of errors)warn(name+" — "+message);
    const sources=[...files.values()];
    for(const f of sources){
      const line=element("div","case-file");
      const remove=button("Hapus",()=>removeFile(f));
      remove.setAttribute("aria-label","Hapus "+f.name);
      line.append(element("span","",f.name+" · "+f.rows.length+" baris"),remove);list.append(line);
      for(const w of f.warnings)warn(f.name+" — "+w);
    }
    if(!sources.length){cutoff.value="";resetFilters();scope.value="open";}
    const first=!model;
    model=sources.length?combineAnev(sources,cutoff.value,saved?.corrections):null;
    $("caseClearTime").hidden=!cutoff.value;
    $("caseSources").hidden=!model&&!errors.size;
    $("caseSummary").textContent=sources.length+" file sumber"+(errors.size?" · "+errors.size+" dilewati":"");
    $("caseFoot").hidden=$("caseSubtitle").hidden=!!model;
    $("caseChoose").textContent=model?"Perbarui":"Pilih file Excel";
    $("caseAdd").hidden=!model;
    $("caseTitle").textContent=model?"Perbarui sejak 15 Oktober 2026":"Unggah Excel Anev Quick Wins";
    drop.setAttribute("aria-label",model?"Perbarui dengan ekspor Excel Anev terbaru":"Pilih satu atau beberapa file Excel Anev");
    results.hidden=!model;
    sync();
    if(!model){
      slideDialog.close();
      $("caseUnits").replaceChildren();
      $("caseComplete").querySelector("div").replaceChildren();
      $("caseComplete").open=false;
      $("casePreview").open=false;
      for(const {area} of copies)area.value="";
      $("editRef").textContent=$("editOriginal").textContent=$("editScope").textContent="";
      $("editOptions").replaceChildren();
      $("caseToast").hidden=true;$("caseToast").textContent="";
      return;
    }
    if(first||!model[level].groups.length)level=model.polres.total||!model.polda.total?"polres":"polda";
    for(const message of model.warnings)warn(message);
    if(!model.polres.total&&!model.polda.total)warn("Tidak ada keluhan QW 1.14, 6.1, atau 6.3 pada data dan batas rekap ini.");
    refresh(openIds);
  }
  cutoff.onchange=()=>{
    if(!cutoff.validity.valid||cutoff.value&&cutoff.value.length!==16){cutoff.reportValidity();return;}
    rebuild();
  };
  $("caseClearTime").onclick=()=>{cutoff.value="";rebuild();};
  const panel=$("casePending"),storage=$("caseStorage"),progress=$("caseProgress");
  let saved=null,proposal=null,append=false,unsaved=false,revision="";
  function localDate(iso){
    return new Intl.DateTimeFormat("id-ID",{timeZone:"Asia/Jakarta",day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}).format(new Date(iso))+" WIB";
  }
  function say(note=""){
    const state=unsaved?"Penyimpanan lokal tidak tersedia. Perubahan hanya berlaku di tab ini.":
      saved?"Tersimpan di browser ini · "+localDate(saved.savedAt):"";
    storage.textContent=[note,state].filter(Boolean).join(" ");
    storage.classList.toggle("storage-error",unsaved);
    storage.hidden=!storage.textContent;
  }
  function busy(on,message=""){
    reading=input.disabled=results.inert=$("caseSources").inert=panel.inert=on;
    drop.setAttribute("aria-disabled",String(on));progress.hidden=!on;progress.textContent=message;
  }
  function display(record){
    files.clear();
    for(const f of record?.files||[])files.set(f.name,f);
    saved=record;proposal=null;panel.hidden=true;cutoff.value="";resetFilters();
    if(!saved){
      $("changeTypes").replaceChildren();$("changeList").replaceChildren();$("changePeriod").textContent="";
      $("caseRange").textContent="";$("caseCount").textContent="";$("caseConcern").textContent="";
      $("caseSources").querySelector("details").open=false;
    }
    rebuild();
  }
  const editor=$("caseEditor");
  $("closeEditor").onclick=()=>editor.close();
  editor.addEventListener("click",e=>{
    if(e.target!==editor)return;
    const r=editor.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)editor.close();
  });
  // A queued close event may arrive after the next reference has already opened.
  editor.addEventListener("close",()=>{
    if(!editor.open)$("editOptions").replaceChildren();
  });
  window.addEventListener("hashchange",()=>editor.close());
  function openEditor(row,trigger){
    if(reading||!cutoff.reportValidity())return;
    if(proposal){
      panel.scrollIntoView({block:"center"});
      toast("Pilih data lama atau baru sebelum mengubah status.",false);return;
    }
    if(cutoff.value!==model.cutoff){rebuild();toast("Batas rekap berubah. Pilih ulang referensi.",false);return;}
    const current=row.manualAt?row.state:"auto";
    const options=$("editOptions");
    const ref=model;
    $("editRef").textContent=row.name+" · QW "+row.code;
    $("editRef").append(element("span","",row.ref));
    $("editOriginal").textContent="Status Excel · "+(row.status||"Kosong")+(row.manualAt?" · Diubah manual "+localDate(row.manualAt):"");
    $("editScope").textContent=(model.cutoff?"Khusus batas rekap "+displayStamp(model.cutoff):"Untuk rekap tanpa batas waktu")+
      ". Pilihan tersimpan di browser ini dan berlaku pada rekap, narasi serta PDF.";
    options.replaceChildren();
    for(const state of ["done","open","review","auto"]){
      const choice=button(state==="auto"?"Kembali ke otomatis":labels[state],async()=>{
        editor.close();
        if(state===current||ref!==model||reading||proposal)return;
        const openIds=new Set(Array.from($("caseUnits").querySelectorAll("details[open]"),el=>el.dataset.unit));
        const top=trigger.getBoundingClientRect().top;
        const next=setCorrection(saved,row,model.cutoff,state);
        const ok=await save(next,openIds);
        if(!ok)return;
        const target=Array.from($("caseUnits").querySelectorAll(".state-trigger")).find(el=>el.dataset.ref===row.ref);
        if(target){
          target.focus({preventScroll:true});
          window.scrollBy({top:target.getBoundingClientRect().top-top,behavior:"instant"});
        }
        const label=state==="auto"?labels[row.automatic||row.state]+" (otomatis)":labels[state]+" (manual)";
        toast(row.ref+" · "+label+(unsaved?" · Hanya berlaku di tab ini.":""),!unsaved);
      },"edit-choice "+state);
      if(state==="auto")choice.append(element("small","",labels[row.automatic||row.state]));
      pressed(choice,state===current);
      options.append(choice);
    }
    editor.showModal();
    const rect=trigger.getBoundingClientRect();
    editor.style.setProperty("--edit-left",Math.max(12,rect.left-editor.offsetWidth-12)+"px");
    const top=rect.top+(rect.height-editor.offsetHeight)/2;
    editor.style.setProperty("--edit-top",Math.max(12,Math.min(top,window.innerHeight-editor.offsetHeight-12))+"px");
    options.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  }
  async function save(record,openIds){
    busy(true,"Menyimpan perubahan…");
    try{
      await localReport(record,revision);
      revision=revisionOf(record);unsaved=false;
    }catch(error){
      if(error.message==="stale"){
        busy(false);panel.hidden=true;proposal=null;
        const note="Data berubah di tab lain. Muat ulang halaman sebelum memperbarui kembali.";
        say(note);toast(note,false);
        return;
      }
      if(!record&&revision){
        busy(false);say("Data tersimpan belum berhasil dihapus. Coba lagi di browser ini.");return;
      }
      unsaved=true;
    }
    if(openIds){saved=record;rebuild(openIds);}
    else display(record);
    busy(false);
    say(record?"":"Rekap dan pembanding dihapus dari browser ini.");
    return true;
  }
  async function prepare(sources,partial=false){
    const plan=planUpdate(saved,sources);
    if(plan.blocked){rebuild();say(plan.blocked);return;}
    if(plan.unchanged){rebuild();say("Data sama. Perbandingan terakhir dipertahankan.");return;}
    if(saved&&partial)plan.concerns.push("Sebagian file yang dipilih gagal dibaca.");
    if(plan.concerns.length){
      proposal=plan.next;rebuild();
      $("caseConcern").textContent=plan.concerns.join(" ")+" Data dan PDF sebelumnya masih aktif. Ganti dengan ekspor ini?";
      panel.hidden=false;return;
    }
    await save(plan.next);
  }
  async function removeFile(f){
    if(files.size===1)return clearReport();
    errors.clear();panel.hidden=true;proposal=null;
    await prepare([...files.values()].filter(x=>x.name!==f.name));
  }
  async function clearReport(){
    if(saved&&!window.confirm("Hapus rekap keluhan, koreksi manual dan data pembanding dari browser ini? File Excel asli tetap ada."))return;
    errors.clear();
    if(saved)await save(null);
    else{display(null);say();}
  }
  $("caseReset").onclick=clearReport;
  $("caseCancel").onclick=()=>{panel.hidden=true;proposal=null;errors.clear();rebuild();say("Data sebelumnya dipertahankan.");};
  $("caseAccept").onclick=()=>{if(proposal&&!reading)save(proposal);};
  async function restore(){
    busy(true,"Memuat rekap tersimpan…");
    try{
      const record=await localReport();
      if(record){revision=revisionOf(record);display(record);}
    }catch{unsaved=true;}
    finally{say();busy(false);}
  }
  const ready=restore();
  async function addFiles(batch,extend=false){
    await ready;
    if(!batch.length||reading)return;
    const incoming=new Map(extend?files:[]);
    errors.clear();panel.hidden=true;proposal=null;
    busy(true);
    try{
      for(const [i,file] of batch.entries()){
        progress.textContent="Membaca "+(i+1)+" dari "+batch.length+" file · "+file.name;
        await frame();
        try{
          if(!/\.xlsx?$/i.test(file.name))throw Error("Gunakan file .xlsx atau .xls.");
          await ensureExcelReader();
          const parsed=readAnev(window.XLSX,await file.arrayBuffer(),file.name);
          incoming.set(file.name,parsed);
        }catch(e){errors.set(file.name,e.message||"File tidak terbaca.");}
      }
      if(incoming.size===0){rebuild();say(saved?"Data sebelumnya tetap aktif.":"");return;}
      await prepare([...incoming.values()],errors.size>0);
    }catch{say("Data tidak dapat diperbarui. Periksa kembali Excel Anev.");}
    finally{busy(false);}
  }
  function choose(extend){
    if(reading)return;
    append=extend;
    input.click();
  }
  input.onchange=()=>{const batch=[...input.files];input.value="";addFiles(batch,append);};
  $("caseAdd").onclick=()=>choose(true);
  drop.onclick=()=>choose(false);
  drop.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose(false);}};
  for(const type of ["dragenter","dragover","dragleave","drop"])drop.addEventListener(type,e=>{
    e.preventDefault();
    drop.classList.toggle("drag",type==="dragenter"||type==="dragover");
    if(type==="drop")addFiles([...e.dataTransfer.files]);
  });
}
