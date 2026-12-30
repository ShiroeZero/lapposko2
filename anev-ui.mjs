import {manualForm} from "./anev-form.mjs?v=isian-20261230";
import {readProgramWorkbook,analyze,START,END,dayDate,codes} from "./anev.mjs?v=anev-20261230";
import {readReference} from "./anev-reference.mjs?v=anev-20261230";
import {annualLabels,annualWarnings,dataset,excelBytes,fmt} from "./anev-tables.mjs?v=anev-20261230";
import {displayDate,displayStamp} from "./complaints.mjs?v=manual-20261230";
import {localReport,planUpdate} from "./complaint-history.mjs?v=manual-20261230";

const $=id=>document.getElementById(id);
function node(tag,text,cls){
  const el=document.createElement(tag);
  if(text!=null)el.textContent=text;
  if(cls)el.className=cls;
  return el;
}
function summaryCards(entries){
  const cards=node("div",null,"av-stats");
  for(const [label,n] of entries){
    const card=node("div");
    card.append(node("span",label),node("strong",fmt(n)));
    cards.append(card);
  }
  return cards;
}
function dataTable(rows,period,title){
  const box=node("div",null,"av-scroll"),table=node("table");
  box.tabIndex=0;box.setAttribute("role","region");box.setAttribute("aria-label",title);
  const head=table.createTHead(),body=table.createTBody();
  for(const [r,row] of rows.entries()){
    const tr=(r?body:head).insertRow();
    for(const [col,value] of row.entries()){
      const td=node(r?"td":"th",fmt(value));
      if(!r)td.scope="col";
      if(period&&r&&col>=1&&col<=3&&value!=null&&value<period.n*.6)td.className="av-low";
      tr.append(td);
    }
  }
  box.append(table);
  return box;
}
function card(t){
  const box=node(t.fold?"details":"section",null,"av-card av-"+t.id);
  if(t.fold)box.append(node("summary",t.title));
  const head=node("div",null,"av-row");
  head.append(node("div","Slide "+t.sheet.match(/^[\d ]+/)?.[0].trim().replace(" "," · "),"av-kicker"));
  if(t.id==="audit")head.firstChild.textContent="Validasi sumber";
  if(!t.fold)head.append(node("h2",t.title));
  const copy=node("button","Salin tabel","secondary");
  copy.type="button";copy.setAttribute("aria-label","Salin tabel "+t.title);
  copy.onclick=async()=>{
    const data=t.rows.map(r=>r.map(v=>fmt(v).replace(/[\t\n]/g," ")).join("\t")).join("\n");
    try{
      await navigator.clipboard.writeText(data);copy.textContent="Tersalin";
      setTimeout(()=>{copy.textContent="Salin tabel";},1800);
    }catch{
      const area=node("textarea");
      area.value=data;area.readOnly=true;area.setAttribute("aria-label","Salin isi tabel");
      copy.replaceWith(area);area.focus();area.select();
    }
  };
  head.append(copy);
  box.append(head,node("p",t.note));
  if(t.period&&t.id!=="all"&&t.rows.length>11&&t.period.complete!=null){
    const pair=node("div",null,"av-pair");
    const incomplete=t.rows.slice(1).filter(r=>r[4]<t.period.n*3)
      .sort((a,b)=>a[4]-b[4]||a[0].localeCompare(b[0],"id")).slice(0,5);
    for(const [title,rows] of [["Lima tertinggi",t.rows.slice(1,6)],["Belum lengkap setiap hari",incomplete]]){
      const cell=node("div");
      cell.append(node("h3",title),rows.length?dataTable([t.rows[0],...rows],t.period,title):node("p","Seluruh Polres dalam daftar tercatat lengkap pada tiga kode."));pair.append(cell);
    }
    const details=node("details");
    details.append(node("summary","Semua Polres"),dataTable(t.rows,t.period,t.title));
    box.append(pair,details);
  }else if(t.rows.length===1)box.append(node("p","Belum ada data dalam cakupan ini."));
  else box.append(dataTable(t.rows,t.period,t.title));
  return box;
}

export function setupAnev({ensureExcelReader,download}){
  let source=null,model=null,reference=null,corrections=[],view="summary",busy=false,tables=[],issues=[];
  const stamp=$("avStamp"),full=$("avFull"),save=$("avSave"),results=$("avResults");
  const notice=text=>{$("avNotice").textContent=text;};
  const now=new Date(Date.now()+7*3600000).toISOString().slice(0,16);
  stamp.value=now.slice(0,10)<START?START+"T00:00":now.slice(0,10)>END?END+"T23:59":now;
  full.checked=now.slice(0,10)>END;
  let manual=true;
  const fields=annualLabels.map((label)=>{
    const row=node("div");row.append(node("span",label));
    const pair=[2025,2026].map(year=>{
      const labelYear=node("label",String(year));
      const input=node("input");input.type="number";input.min="0";input.step="1";input.placeholder=String(year);
      input.setAttribute("aria-label",label+" "+year);
      input.oninput=()=>{if(manual)form.persist();render();};
      labelYear.append(input);row.append(labelYear);return input;
    });
    $("avFields").append(row);return pair;
  });
  const annual=()=>[0,1].map(i=>fields.map(row=>{
    const input=row[i];
    return input.validity.valid&&Number.isSafeInteger(input.valueAsNumber)?input.valueAsNumber:null;
  }));
  const form=manualForm({stamp,full,fields,annual,render,summaryCards});
  form.enter();
  function switchMode(next){
    if(next===manual||busy)return;
    manual=next;
    if(manual)form.enter();else form.leave();
    $("avManualMode").setAttribute("aria-pressed",String(manual));
    $("avImportMode").setAttribute("aria-pressed",String(!manual));
    $("avManualIntro").hidden=!manual;
    $("avPicks").hidden=manual;
    $("avGuide").open=!manual&&!source;
    notice("");refresh();
  }
  $("avManualMode").onclick=()=>switchMode(true);
  $("avImportMode").onclick=()=>switchMode(false);
  function render(){
    for(const b of $("avNav").children)b.setAttribute("aria-pressed",String(b.dataset.view===view));
    if(manual){
      ({tables,issues}=form.draw(view,busy));
      if(view==="annual"&&tables[0]?.id==="annual")results.append(card(tables[0]));
      return;
    }
    const years=annual(),missing=annualWarnings(years);
    $("avAnnualNote").textContent=missing.join(" ");
    $("avAnnual").hidden=view!=="annual";
    const notes=[...reference?.warnings||[],...model?.warnings||[]];
    if(reference?.total!=null&&model?.complaints){
      const t=model.complaints.totals;
      if(["total","done","open"].some(k=>t[k]!==reference[k]))notes.push("Rekap Excel berbeda dari slide 13 acuan. Total Excel "+fmt(t.total)+", total acuan "+fmt(reference.total)+". Periksa batas waktu dan cakupan keduanya.");
    }
    issues=[...notes,...missing];
    if(!model)issues.push("Data kegiatan dan keluhan dari Excel belum tersedia.");
    $("avChecks").replaceChildren();
    if(notes.length){
      const check=node("details",null,"av-check");
      check.append(node("summary",notes.length+" catatan pemeriksaan · "+notes[0]));
      if(notes.length>1){
        const ul=node("ul");
        for(const n of notes.slice(1))ul.append(node("li",n));
        check.append(ul);check.open=notes.length<=4;
      }
      $("avChecks").append(check);
    }
    tables=dataset(model,years,issues);
    save.disabled=busy||!stamp.validity.valid||(!model&&!years.flat().some(v=>v!=null));
    results.replaceChildren();
    if(view==="summary"&&model){
      results.append(summaryCards(codes.map(code=>["QW "+code,model.stats[code].total])));
    }
    if(view==="cases"&&model){
      const c=model.complaints;
      if(c)results.append(summaryCards(c.cards.map(item=>[item.label,item.value])));
      else results.append(node("p","Rincian keluhan belum tersedia. Cek lembar Keluhan, Progres dan Tindak lanjut.","av-card"));
    }
    if(!model&&view!=="annual"){
      const text={
        summary:"Gunakan ekspor Anev sejak hari pertama dan hilangkan filter satker serta pelaksana. File absen harian tidak memuat semua rincian.",
        phases:"Impor Excel Anev untuk melihat rata-rata, data grafik harian dan konsistensi Polres per periode.",
        quality:"Impor lembar kegiatan untuk memeriksa jam selesai dan jumlah lampiran per program.",
        cases:"Impor Excel Anev dengan riwayat keluhan. Hanya jenis masukan Keluhan pada QW 1.14, 6.1 dan 6.3 yang dihitung."
      };
      results.append(node("p",text[view],"av-hint"));
    }
    for(const t of tables)if(t.view===view)results.append(card(t));
  }
  function refresh(){
    model=null;
    if(!stamp.value||!stamp.validity.valid||stamp.value.length!==16){
      $("avDay").textContent="Pilih batas rekap";$("avProgress").value=0;
      $("avPhase").textContent=$("avScope").textContent="";
      notice("Lengkapi tanggal dan jam rekap dalam rentang program.");render();return;
    }
    const day=(Date.parse(stamp.value.slice(0,10))-Date.parse(START))/86400000+1;
    $("avDay").textContent="Hari ke-"+day+" dari 100";$("avProgress").value=day;
    $("avPhase").textContent="Periode "+(day<=30?"I":day<=60?"II":"III")+"  ·  "+(100-day)+" hari tersisa";
    const n=day-(full.checked?0:1);
    $("avScope").textContent="Total sampai "+displayStamp(stamp.value)+". "+(n?"Rata-rata dan konsistensi sampai "+displayDate(dayDate(n))+" ("+n+" hari penuh).":"Belum ada hari penuh.");
    $("avFilter").hidden=manual||source?.propamRows==null;
    if(source&&!manual)model=analyze(source,stamp.value,full.checked,corrections,$("avFunction").value==="propam");
    render();
  }
  async function applyCorrections(){
    corrections=[];
    if(!source?.complaints)return;
    try{
      const saved=await localReport();
      if(!saved?.corrections?.length)return;
      const update=planUpdate(saved,[source.complaints]);
      corrections=(update.unchanged?saved:update.next)?.corrections||[];
    }catch{notice("Riwayat lokal tidak dapat dibaca. Rekap memakai data Excel.");}
  }
  function go(v){
    view=v;render();
  }
  for(const button of $("avNav").children)button.onclick=()=>go(button.dataset.view);
  for(const el of [stamp,full,$("avFunction")])el.onchange=()=>{notice("");if(manual)form.persist();refresh();};
  window.addEventListener("hashchange",async()=>{
    if(location.hash==="#anev"&&!manual&&source&&!busy){await applyCorrections();refresh();}
  });
  function loading(value){
    busy=value;
    for(const id of ["avManualMode","avImportMode","avClearDraft","avRead","avChoose","avFull","avStamp","avSave","avFunction"])$(id).disabled=value;
    for(const input of fields.flat())input.disabled=value;
    if(manual)render();
  }
  for(const [button,id] of [["avChoose","avExcel"],["avRead","avPpt"]]){
    const input=$(id);
    $(button).onclick=()=>input.click();
    input.onchange=async()=>{
      const file=input.files[0];input.value="";
      if(!file||busy)return;
      if(manual)switchMode(false);
      loading(true);notice("Menyiapkan data…");
      try{
        if(id==="avPpt"){
          const ref=await readReference(await file.arrayBuffer());
          reference=ref;
          fields.forEach((pair,j)=>pair.forEach((el,i)=>{el.value=ref.annual[i][j]??"";}));
          $("avRefName").textContent=file.name;
          view="annual";notice("Grafik tahunan sudah dibaca. Periksa nilainya sebelum digunakan.");
        }else{
          await ensureExcelReader();
          const next=await readProgramWorkbook(window.XLSX,await file.arrayBuffer(),notice);
          source=next;$("avFunction").value="propam";view="summary";$("avName").textContent=file.name;
          $("avGuide").open=false;notice("");
          await applyCorrections();
        }
      }catch(e){
        notice("File baru tidak digunakan. "+(e?.message||"Periksa format file.")+(source||reference?" Sumber sebelumnya tetap aktif.":""));
      }finally{loading(false);refresh();}
    };
  }
  save.onclick=async()=>{
    if(busy||!stamp.reportValidity())return;
    loading(true);notice("Menyiapkan bahan Anev…");
    try{
      await ensureExcelReader();
      const notes=["Batas rekap "+displayStamp(stamp.value),$("avScope").textContent,manual?"Sumber isian manual. Kolom kosong belum memiliki data.":model?.complaintScope||"Belum ada Excel kegiatan",...issues,
        "Periksa materi, dasar penugasan dan pelaksana pada slide 1–3, 5, 14 dan 15 sebelum penyajian.",
        "Jam dan lampiran menunjukkan keterisian. Kualitas substansi perlu verifikasi."];
      const bytes=excelBytes(window.XLSX,tables,notes);
      download(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}),(manual?"Bahan_Anev_Manual_":"Bahan_Anev_")+stamp.value.replace(/[-:]/g,"").replace("T","_")+".xlsx");
      notice("Bahan Excel disiapkan. Lihat lembar Baca dahulu untuk cakupan dan catatan pemeriksaan.");
    }catch(e){notice("Bahan belum dapat diunduh. "+e.message);}
    finally{loading(false);render();}
  };
  refresh();
}
