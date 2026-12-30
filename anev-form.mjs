import {manualReport,readDraft,writeDraft,numberInput} from "./anev-manual.mjs?v=isian-20261230";
import {dataset,annualWarnings,fmt} from "./anev-tables.mjs?v=anev-20261230";
import {displayStamp} from "./complaints.mjs?v=manual-20261230";

const $=id=>document.getElementById(id);
function node(tag,txt,cls){
  const n=document.createElement(tag);
  if(txt!=null)n.textContent=txt;
  if(cls)n.className=cls;
  return n;
}
function textTable(rows){
  return rows.map(r=>r.map(v=>fmt(v).replace(/[\t\r\n]/g," ").replace(/^([=+@-])/,"'$1")).join("\t")).join("\n");
}
function message(content,bad=false){
  $("avDraftState").textContent=content;
  $("avDraftState").classList.toggle("av-error",bad);
}
const inputLabel=(c,label)=>label+" · "+(c.kind==="percent"?"0–100%":c.kind==="text"?"Maksimal 250 karakter":c.kind==="decimal"?"Angka dengan maksimal dua desimal":"Bilangan bulat 0–"+c.max);
export function manualForm({stamp,full,fields,annual,render,summaryCards}){
  let values={},original="",saved=null,lastKey="",report=null,autoYears=null;
  const editor=$("avEditor"),inputs=new Map(),derived=[],copies=new Map();
  const yearKey=(i,j)=>"year/"+i+"/"+j;
  try{
    saved=readDraft(window.localStorage);
    if(saved){
      values=saved.values;
      const now=stamp.value;stamp.value=saved.stamp;
      if(!stamp.validity.valid||!stamp.value)stamp.value=now;
      full.checked=saved.full;original=stamp.value;
      message("Draf dipulihkan · "+displayStamp(stamp.value));
    }
  }catch{message("Penyimpanan lokal tidak tersedia. Unduh hasil sebelum menutup halaman.",true);}
  function setYears(manual){
    fields.forEach((pair,i)=>pair.forEach((input,j)=>{
      input.value=(manual?values[yearKey(i,j)]:autoYears?.[i]?.[j])??"";
    }));
  }
  function annualPaste(event){
    const start=event.target;
    const data=event.clipboardData?.getData("text/plain").replace(/\r/g,"").replace(/\n+$/,"");
    if(!data)return;
    const y=fields.findIndex(pair=>pair.includes(start));
    if(y<0)return;
    const x=fields[y].indexOf(start),updates=[];
    event.preventDefault();
    for(const [i,line] of data.split("\n").entries())for(const [j,cell] of line.split("\t").entries()){
      const v=numberInput(cell);
      const target=fields[y+i]?.[x+j];
      if(!target||Number.isNaN(v)){
        message("Tempel maksimal dua kolom angka 2025 dan 2026 tanpa judul, mulai dari baris yang sesuai.",true);return;
      }
      updates.push([target,v]);
    }
    for(const [input,v] of updates)input.value=v??"";
    persist();render();
  }
  function enter(){
    $("avFields").addEventListener("paste",annualPaste);
    autoYears=fields.map(pair=>pair.map(f=>f.value));
    setYears(true);lastKey="";
  }
  function leave(){
    $("avFields").removeEventListener("paste",annualPaste);
    setYears(false);editor.replaceChildren();inputs.clear();copies.clear();derived.length=0;lastKey="";
  }
  function set(id,value){
    if(value.trim())values[id]=value;else delete values[id];
  }
  function persist(){
    fields.forEach((pair,i)=>pair.forEach((input,j)=>set(yearKey(i,j),input.value)));
    if(!stamp.validity.valid||!stamp.value)return;
    if(!original)original=stamp.value;
    try{
      writeDraft(window.localStorage,values,stamp.value,full.checked);
      message(Object.keys(values).length?"Draf tersimpan di browser ini · "+displayStamp(stamp.value):"Isi bagian yang sudah tersedia.");
    }catch{message("Draf tidak tersimpan. Unduh hasil sebelum menutup halaman.",true);}
    $("avClearDraft").disabled=!Object.keys(values).length;
  }
  function inputChanged(event){
    const input=event.target;
    if(!input.dataset.key)return;
    set(input.dataset.key,input.value);
    persist();render();
  }
  function pasteBlock(event){
    const start=event.target;
    if(!start.dataset.key||start.tagName==="TEXTAREA")return;
    const data=event.clipboardData?.getData("text/plain").replace(/\r/g,"").replace(/\n+$/,"");
    if(!data||!/[\n\t]/.test(data))return;
    event.preventDefault();
    const table=start.closest("table"),grid=report.grids.find(g=>g.sheet===table.dataset.sheet);
    const rows=data.split("\n").map(line=>line.split("\t"));
    const y=start.closest("tr").sectionRowIndex,x=start.closest("td").cellIndex;
    const updates=[];
    for(const [r,line] of rows.entries())for(const [col,v] of line.entries()){
      const target=grid.rows[y+r]?.[x+col];
      if(!target?.id){
        if(!v.trim())continue;
        message("Area tempel melewati kolom isian. Salin angka sesuai ukuran tabel tanpa judul atau nama satuan.",true);return;
      }
      updates.push([target.id,v.trim()]);
    }
    for(const [id,v] of updates){inputs.get(id).value=v;set(id,v);}
    persist();render();
  }
  editor.addEventListener("input",inputChanged);
  editor.addEventListener("paste",pasteBlock);
  function gridCard(g){
    const card=node(g.fold?"details":"section",null,"av-card av-form");
    if(g.fold)card.append(node("summary",g.title));
    const head=node("div",null,"av-row");
    head.append(node("div","Slide "+g.sheet.match(/^[\d ]+/)[0].trim().replace(" "," · "),"av-kicker"));
    if(!g.fold)head.append(node("h2",g.title));
    const copy=node("button","Salin tabel","secondary");
    copy.type="button";copy.setAttribute("aria-label","Salin tabel "+g.title);
    copy.onclick=async()=>{
      const data=textTable(report.grids.find(t=>t.sheet===g.sheet).table.rows);
      try{
        await navigator.clipboard.writeText(data);
        copy.textContent="Tersalin";setTimeout(()=>copy.textContent="Salin tabel",1600);
      }catch{
        const area=node("textarea");area.value=data;area.readOnly=true;
        area.setAttribute("aria-label","Salin tabel secara manual");head.append(area);
        area.focus();area.select();area.onblur=()=>area.remove();
      }
    };
    copies.set(g.sheet,copy);
    head.append(copy);
    const box=node("div",null,"av-scroll"),table=node("table");
    table.dataset.sheet=g.sheet;table.setAttribute("aria-label",g.title);
    const header=table.createTHead().insertRow(),body=table.createTBody();
    for(const label of g.head)header.append(node("th",label));
    for(const [r,row] of g.rows.entries()){
      const tr=body.insertRow();
      for(const [i,c] of row.entries()){
        const td=tr.insertCell();
        if(!c?.id){
          td.textContent=fmt(c);
          if(i)derived.push({td,sheet:g.sheet,r,i});
          continue;
        }
        const input=node(c.kind==="text"?"textarea":"input");
        const label=g.title+" · "+row[0]+" · "+g.head[i];
        input.setAttribute("aria-label",label);
        input.title=inputLabel(c,label);
        if(c.kind==="text"){input.rows=2;input.maxLength=250;}
        else{input.inputMode=c.kind==="count"?"numeric":"decimal";input.maxLength=18;}
        input.autocomplete="off";input.value=values[c.id]??"";
        input.dataset.key=c.id;
        inputs.set(c.id,input);td.append(input);
      }
    }
    box.append(table);card.append(head,node("p",g.note),box);return card;
  }
  function draw(view,busy){
    const years=annual();
    report=manualReport(values,stamp.value,full.checked);
    const results=$("avResults");results.replaceChildren();
    $("avAnnual").hidden=view!=="annual";
    $("avAnnualNote").textContent=annualWarnings(years).join(" ");
    const key=[view,stamp.value,full.checked].join("|");
    if(key!==lastKey){
      lastKey=key;editor.replaceChildren();inputs.clear();copies.clear();derived.length=0;
      if(report)for(const g of report.grids)if(g.view===view)editor.append(gridCard(g));
    }
    const warnings=[...report?.warnings||[]];
    const yearsInvalid=fields.flat().some(f=>!f.validity.valid||f.value&&!Number.isSafeInteger(f.valueAsNumber));
    const invalid=yearsInvalid||!!report?.invalid.length;
    if(invalid)warnings.unshift("Periksa isian berwarna merah. Gunakan bilangan bulat untuk jumlah, persen 0–100 dan jumlah hari sesuai periode.");
    if(original&&original!==stamp.value&&Object.keys(values).length)warnings.push("Batas rekap berubah. Periksa kembali angka pada periode berjalan.");
    const anyData=report?.hasData||years.flat().some(v=>v!=null);
    $("avSave").disabled=busy||!report||invalid||!anyData;
    $("avClearDraft").disabled=busy||!Object.keys(values).length;
    $("avChecks").replaceChildren();
    if(warnings.length){
      const box=node("details",null,"av-check");
      box.append(node("summary",warnings[0]+(warnings.length>1?" (+"+(warnings.length-1)+")":"")));
      for(const note of warnings.slice(1))box.append(node("div",note));
      $("avChecks").append(box);
    }
    if(!report)return {tables:[],issues:[]};
    for(const [id,input] of inputs){
      const c=report.cells.get(id);
      input.placeholder=c.auto==null?"–":c.kind==="text"?c.auto:String(c.auto).replace(".",",");
      input.setAttribute("aria-invalid",String(c.bad));
      input.disabled=busy;
    }
    for(const {td,sheet,r,i} of derived)td.textContent=fmt(report.grids.find(g=>g.sheet===sheet).rows[r][i]);
    for(const [sheet,b] of copies)b.disabled=busy||invalid||!report.tables.some(t=>t.sheet===sheet);
    if(view==="summary"||view==="cases"){
      const cards=view==="summary"?report.stats:report.cases;
      if(cards.some(([,v])=>v!=null))results.append(summaryCards(cards));
    }
    const issues=[...warnings,...annualWarnings(years)];
    const tables=years.flat().some(v=>v!=null)?dataset(null,years):[];
    tables.push(...report.tables);
    return {tables,issues};
  }
  function reset(){
    if(!window.confirm("Hapus seluruh draf manual Anev di browser ini, termasuk Program 5? Data impor dan Monitoring Keluhan tetap tersimpan terpisah."))return;
    values={};original="";lastKey="";setYears(true);
    try{writeDraft(window.localStorage,values,stamp.value,full.checked);message("Draf manual telah dihapus.");}
    catch{message("Draf pada layar dikosongkan. Penyimpanan browser tidak dapat diakses.",true);}
    render();
  }
  $("avClearDraft").onclick=reset;
  return {enter,leave,draw,persist};
}
