import {programs,labels,readAnev,combineAnev,summarize,displayStamp,displayDate} from "./complaints.mjs?v=keluhan-20261229";
import {complaintPdf} from "./pdf-complaints.mjs?v=keluhan-20261229";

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

function reference(row){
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
  const state=element("strong","case-pill "+row.state,labels[row.state]);
  if(row.effective!==row.status)state.title="Pada batas rekap "+row.effective;
  entry.append(element("b","","QW "+row.code),time,id,element("span","",row.category),element("span","",row.status||"Kosong"),state);
  [...entry.children].forEach((cell,i)=>cell.dataset.label=columns[i]);
  return entry;
}
const columns=["Program","Tgl. kegiatan","No. referensi","Kategori masalah","Status Excel","Penyelesaian"];
function unitDetails(group,items,expand){
  const el=element("details","case-unit");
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
    list.append(head,...items.map(reference));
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
    const cases=location.hash==="#keluhan";
    $("dailyPanel").hidden=$("dailyIntro").hidden=cases;
    $("complaintPanel").hidden=$("caseIntro").hidden=!cases;
    pressed($("dailyMode"),!cases);pressed($("caseMode"),cases);
    document.body.classList.toggle("loaded",cases?!!model:!$("results").hidden);
  }
  for(const [id,hash] of [["dailyMode","#harian"],["caseMode","#keluhan"]]){
    $(id).addEventListener("click",()=>{location.hash=hash;sync();});
  }
  window.addEventListener("hashchange",sync);
  new MutationObserver(sync).observe($("results"),{attributes:true,attributeFilter:["hidden"]});
  sync();
  $("caseHelp").onclick=()=>$("helpBtn").click();
  for(const c of Object.keys(programs))code.add(new Option("QW "+c,c));

  function filter(){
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
    $("caseUnits").replaceChildren(...visible.map(({g,items})=>unitDetails(g,items,visible.length===1&&items.length>0)));
    if(!visible.length)$("caseUnits").append(element("p","case-empty",!report.total?"Tidak ada keluhan untuk tingkat ini dalam data terpilih.":"Tidak ada hasil. Periksa pilihan status, program, atau kata pencarian."));
  }
  for(const [key,title] of Object.entries(statuses)){
    const b=button("",()=>{status=key;filter();});
    b.dataset.state=key;
    b.append(element("span","",title),element("strong"));
    stats.append(b);
  }
  query.oninput=filter;
  code.onchange=filter;
  function resetFilters(){
    query.value=code.value="";
    status="all";
  }
  function refresh(){
    const report=model[level];
    for(const [key,title] of Object.entries(names)){
      const tab=$("case"+title);
      pressed(tab,key===level);
      tab.querySelector("span").textContent=model[key].total;
      $("pdf"+title).disabled=!model[key].total;
    }
    const complete=$("caseComplete");
    const closed=report.groups.filter(g=>g.total>0&&g.done===g.total);
    complete.hidden=level!=="polres"||!closed.length;
    complete.querySelector("summary").textContent=closed.length+" Polres telah menyelesaikan seluruh keluhan tercatat";
    complete.querySelector("div").replaceChildren(...closed.map(g=>button(g.name+" ("+g.total+")",()=>{
      resetFilters();query.value=g.name;filter();
      $("caseUnits").scrollIntoView({block:"start"});
    })));
    const dates=displayDate(report.first)+(report.first===report.last?"":" – "+displayDate(report.last));
    $("caseRange").textContent=report.total?"Kegiatan "+dates+" · Laporan terakhir "+displayStamp(report.latest):"Belum ada referensi untuk tingkat ini.";
    if(status==="review"&&!report.review)status="all";
    filter();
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

  function rebuild(){
    const warnings=$("caseWarnings"),list=$("caseFiles");
    warnings.replaceChildren();list.replaceChildren();
    $("caseMessage").textContent="";
    const warn=t=>warnings.append(element("div","warning",t));
    for(const [name,message] of errors)warn(name+" — "+message);
    const sources=[...files.values()];
    for(const f of sources){
      const line=element("div","case-file");
      const remove=button("Hapus",()=>{files.delete(f.name);errors.delete(f.name);rebuild();});
      remove.setAttribute("aria-label","Hapus "+f.name);
      line.append(element("span","",f.name+" · "+f.rows.length+" baris"),remove);list.append(line);
      for(const w of f.warnings)warn(f.name+" — "+w);
    }
    if(!sources.length){cutoff.value="";resetFilters();scope.value="open";}
    const first=!model;
    model=sources.length?combineAnev(sources,cutoff.value):null;
    $("caseClearTime").hidden=!cutoff.value;
    $("caseSources").hidden=!model&&!errors.size;
    $("caseSummary").textContent=sources.length+" file sumber"+(errors.size?" · "+errors.size+" dilewati":"");
    $("caseTitle").textContent=model?"Excel Anev Quick Wins":"Unggah Excel Anev Quick Wins";
    $("caseFoot").hidden=$("caseSubtitle").hidden=!!model;
    $("caseChoose").textContent=model?"Tambah file":"Pilih file Excel";
    results.hidden=!model;
    sync();
    if(!model){
      $("caseUnits").replaceChildren();
      $("caseComplete").querySelector("div").replaceChildren();
      $("caseComplete").open=false;
      return;
    }
    if(first||!model[level].groups.length)level=model.polres.total||!model.polda.total?"polres":"polda";
    for(const message of model.warnings)warn(message);
    if(!model.polres.total&&!model.polda.total)warn("Tidak ada keluhan QW 1.14, 6.1, atau 6.3 pada data dan batas rekap ini.");
    refresh();
  }
  cutoff.onchange=()=>{
    if(!cutoff.validity.valid||cutoff.value&&cutoff.value.length!==16){cutoff.reportValidity();return;}
    rebuild();
  };
  $("caseClearTime").onclick=()=>{cutoff.value="";rebuild();};
  $("caseReset").onclick=()=>{files.clear();errors.clear();rebuild();};
  async function addFiles(batch){
    if(!batch.length||reading)return;
    const progress=$("caseProgress");
    reading=input.disabled=results.inert=$("caseSources").inert=true;
    drop.setAttribute("aria-disabled","true");
    progress.hidden=false;
    for(const [i,file] of batch.entries()){
      progress.textContent="Membaca "+(i+1)+" dari "+batch.length+" file · "+file.name;
      await frame();
      try{
        if(!/\.xlsx?$/i.test(file.name))throw Error("Gunakan file .xlsx atau .xls.");
        await ensureExcelReader();
        const parsed=readAnev(window.XLSX,await file.arrayBuffer(),file.name);
        files.set(file.name,parsed);errors.delete(file.name);
      }catch(e){
        errors.set(file.name,(e.message||"File tidak terbaca.")+(files.has(file.name)?" Versi sebelumnya masih digunakan.":""));
      }
    }
    reading=input.disabled=results.inert=$("caseSources").inert=false;
    drop.removeAttribute("aria-disabled");
    progress.hidden=true;progress.textContent="";
    rebuild();
  }
  input.onchange=()=>{const batch=[...input.files];input.value="";addFiles(batch);};
  drop.onclick=()=>input.click();
  drop.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();input.click();}};
  for(const type of ["dragenter","dragover","dragleave","drop"])drop.addEventListener(type,e=>{
    e.preventDefault();
    drop.classList.toggle("drag",type==="dragenter"||type==="dragover");
    if(type==="drop")addFiles([...e.dataTransfer.files]);
  });
}
