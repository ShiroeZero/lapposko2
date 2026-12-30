// PDF report: local browser-only PDF serialization, with embedded DejaVu Sans.
// Use the same selected-date, independent-level comparison as the reminders.
import {fonts} from "./pdf-fonts.mjs?v=pdf-20261221";
import {compareCode} from "./core.mjs?v=presisi2-20261230";

const norm=s=>String(s||"").trim().toLocaleLowerCase("id");
const sortName=(a,b)=>a.name.replace(/^polres(?:tabes|ta)?\s+/i,"").localeCompare(b.name.replace(/^polres(?:tabes|ta)?\s+/i,""),"id",{sensitivity:"base"});
const dateFmt=(iso,short=false)=> {
  const date=new Date(iso+"T00:00:00Z");
  if(!iso||Number.isNaN(date.getTime()))return "Tanggal tidak tersedia";
  const day=new Intl.DateTimeFormat("id-ID",{weekday:"long",timeZone:"UTC"}).format(date);
  return day+", "+new Intl.DateTimeFormat(short?"en-GB":"id-ID",{day:short?"2-digit":"numeric",month:short?"2-digit":"long",year:"numeric",timeZone:"UTC"}).format(date);
};
export function buildPdfReportModel(result,{excludedCodes=[],hidePolsek=false}={}){
  if(!result)throw Error("Unggah Excel terlebih dahulu.");
  const excluded=new Set(excludedCodes);
  const comparison=level=>(result.comparisonCodes[level]||[]).filter(c=>!excluded.has(c));
  const absent=u=>(u.notObserved||[]).filter(c=>!excluded.has(c)).sort(compareCode);
  const ownAbsent=u=>u.registered&&u.rowCount===0&&(result.date!=="all"||(u.excelOwn?.state==="number"&&u.excelOwn.value===0));
  const pending=u=>absent(u).length>0 || (result.comparison!=="schedule"&&ownAbsent(u)&&comparison(u.level).length===0&&excluded.size===0);
  const complete=u=>comparison(u.level).length>0&&u.rowCount>0&&absent(u).length===0;
  const status=u=>absent(u).join(" ") || (complete(u)?"Tidak ada subkode pembanding yang belum tercatat":"Subkode belum dapat dipastikan");
  // Verified zero own reports is distinct from a partially reported code list.
  // Keep the description precise when a parent's subordinate units have reported.
  const absenceNote=u=>ownAbsent(u)
    ?(u.level==="polsek"||u.branchRowCount===0?"belum ada laporan sama sekali":"belum ada laporan sendiri")
    :"";
  const row=u=>({name:u.name,codes:absent(u),status:status(u),absenceNote:absenceNote(u)});
  const sorted=[...result.polres].sort(sortName);
  const groups=[],completePolres=[];
  const parents=new Set(sorted.map(u=>norm(u.name)));
  for(const u of sorted){
    const children=hidePolsek?[]:(result.children.get(norm(u.name))||[]).filter(pending).map(row);
    if(complete(u))completePolres.push(u.name);
    if(pending(u)||children.length)groups.push({...row(u),children});
  }
  const orphanGroups=new Map();
  if(!hidePolsek)for(const u of result.polsek){
    if(!parents.has(norm(u.polres))&&pending(u)){
      const parent=u.polres||"Induk Polres tidak tersedia";
      if(!orphanGroups.has(parent))orphanGroups.set(parent,[]);
      orphanGroups.get(parent).push(row(u));
    }
  }
  for(const [name,children] of orphanGroups)groups.push({name,codes:[],status:"Data induk tidak tersedia",children});
  groups.sort(sortName);
  const dates=result.date==="all"?result.dates:[result.date];
  const first=dates[0],last=dates.at(-1);
  const scope=first===last?dateFmt(first):dateFmt(first)+" s.d. "+dateFmt(last);
  const scopeShort=first===last?dateFmt(first,true):dateFmt(first,true)+" s.d. "+dateFmt(last,true);
  const time=String(result.latest||"").match(/(?:^|[ T])(\d{2}):(\d{2})(?::\d{2})?/)?.slice(1).join(".");
  const notes=[];
  if(!result.hasRoster)notes.push("Daftar satuan Excel tidak lengkap; satuan tanpa laporan di luar Data belum dapat diidentifikasi.");
  if(result.comparison==="schedule")notes.push("Pembanding berupa daftar jadwal, bukan penetapan kewajiban setiap satuan.");
  if(result.comparison==="observed"&&result.polda.length===1&&!result.poldaReferenceActive)notes.push("Pembanding independen tingkat Polda belum tersedia; kelengkapan Polda belum dapat dipastikan.");
  // Operator filter settings affect report selection, not the printed notes.
  if(orphanGroups.size)notes.push("Terdapat Polsek dengan induk yang tidak ditemukan di daftar Polres.");
  return {scope,scopeShort,time,notes,first,last,hidePolsek,completePolres,groups,polda:result.polda.map(u=>({...row(u),status: result.comparison==="observed"&&result.polda.length===1&&!result.poldaReferenceActive&&!absent(u).length?"Subkode belum dapat dipastikan":status(u)}))};
}

const W=595.28,H=841.89,LEFT=42,RIGHT=W-42,CODE_X=238.7,BOTTOM=798;
const navy="#172c3d",gold="#b79753",body="#263744",stripe="#f1f5f7",rule="#dce3e8",white="#ffffff",red="#a52d2d",lightRed="#ffb3b3";
const cp1252="€?‚ƒ„…†‡ˆ‰Š‹Œ?Ž??‘’“”•–—˜™š›œ?žŸ";
function byte(c){const n=c.codePointAt(0);if(n>=32&&n<=126||n>=160&&n<=255)return n;const i=cp1252.indexOf(c);return i>=0?128+i:63;}
const encode=s=>[...String(s)].map(byte);
const width=(s,size,bold=false)=>encode(s).reduce((n,c)=>n+(fonts[+bold].widths[c-32]||600),0)*size/1000;
function wrap(s,max,size,bold=false){
  const lines=[];let line="";
  for(const word of String(s).split(/\s+/).filter(Boolean)){
    if(width(word,size,bold)>max){
      if(line){lines.push(line);line="";}
      for(const c of word){if(line&&width(line+c,size,bold)>max){lines.push(line);line="";}line+=c;}
    }else if(!line||width(line+" "+word,size,bold)<=max)line+=(line?" ":"")+word;
    else{lines.push(line);line=word;}
  }
  if(line)lines.push(line);return lines.length?lines:[""];
}
const fmt=n=>Number(n.toFixed(3));
const rgb=s=>[1,3,5].map(i=>fmt(parseInt(s.slice(i,i+2),16)/255)).join(" ");
const hex=s=>encode(s).map(n=>n.toString(16).padStart(2,"0")).join("");
export {width,wrap};
export function pdfDrawing(){
  const commands=[];
  function rect(x,t,w,h,color){commands.push(rgb(color)+" rg "+fmt(x)+" "+fmt(H-t-h)+" "+fmt(w)+" "+fmt(h)+" re f");}
  function line(x,t,x2,color,weight=.5){commands.push(rgb(color)+" RG "+weight+" w "+fmt(x)+" "+fmt(H-t)+" m "+fmt(x2)+" "+fmt(H-t)+" l S");}
  function text(s,x,baseline,size=10,bold=false,color=body){commands.push("BT /F"+(bold?2:1)+" "+size+" Tf "+rgb(color)+" rg 1 0 0 1 "+fmt(x)+" "+fmt(H-baseline)+" Tm <"+hex(s)+"> Tj ET");}
  function right(s,x,t,size,bold=false,color=body){text(s,x-width(s,size,bold),t,size,bold,color);}
  return {commands,rect,line,text,right};
}
function render(model){
  const pages=[];let commands,y,rect,line,text,right;
  function page(){
    ({commands,rect,line,text,right}=pdfDrawing());pages.push(commands);y=52;
    rect(0,0,W,24,navy);rect(0,24,W,2,gold);
    text("PEMANTAUAN PELAPORAN QUICK WINS",36,17,8,true,white);
    right("POLDA JAWA TIMUR",W-36,17,8,false,white);
    line(36,818,W-36,"#d4dde3");
    const foot=model.scope+" | "+(model.time?"Data s.d. "+model.time+" WIB":"Waktu laporan tidak tersedia");
    const footerLines=wrap(foot,W-145,7.5);
    footerLines.slice(0,2).forEach((s,i)=>text(s,36,828+i*9,7.5));
    right("Halaman "+pages.length,W-36,831,7.5);
  }
  function room(n){if(y+n>BOTTOM)page();}
  function heading(s){room(25);text(s,48,y+11,11,true,navy);y+=22;}
  function para(s,size=10){const lines=wrap(s,RIGHT-48-6,size);const leading=size+4;for(const l of lines){room(leading);text(l,48,y+size,size);y+=leading;}y+=6;}
  function rowLayout(name,status,isHead,absenceNote=""){
    const size=isHead?10:9, leading=isHead?13:12,x=isHead?50:57;
    const left=wrap(name,CODE_X-x-8,size,isHead),right=wrap(status,RIGHT-CODE_X-7,size,isHead);
    const note=absenceNote?wrap(absenceNote,CODE_X-x-8,size,true):[];
    return {size,leading,x,left,right,note,h:10+Math.max(left.length+note.length,right.length)*leading};
  }
  function paintRow(layout,isHead,alt=false){
    const {size,leading,x,left,right,note,h}=layout;
    room(h);
    rect(LEFT,y,RIGHT-LEFT,h,isHead?navy:alt?stripe:white);
    const c=isHead?white:body;
    left.forEach((s,i)=>text(s,x,y+size+5+i*leading,size,isHead,c));
    note.forEach((s,i)=>text(s,x,y+size+5+(left.length+i)*leading,size,true,isHead?lightRed:red));
    right.forEach((s,i)=>text(s,CODE_X,y+size+5+i*leading,size,isHead,c));
    y+=h;line(LEFT,y,RIGHT,isHead?gold:rule);
  }
  page();
  text("LAPORAN PEMANTAUAN QUICK WINS",48,75,19,true,navy);y=78;
  text("POLDA JAWA TIMUR | QW 1 s.d. QW 8",48,88,11,true,navy);y=97;
  for(const s of wrap(model.scope+" • "+(model.time?"s.d. pukul "+model.time+" WIB":"waktu pelaporan tidak tersedia"),RIGHT-48,11,true)){text(s,48,y+11,11,true,navy);y+=14;}
  y+=10;
  para("Mohon izin mengingatkan Komandan, berdasarkan data pelaporan Quick Wins (QW 1 s.d. QW 8) hari "+model.scopeShort+", "+(model.time?"hingga pukul "+model.time+" WIB, ":"")+"berikut rincian tingkat Polda, "+(model.hidePolsek?"dan Polres":"Polres dan Polsek")+" jajaran Polda Jawa Timur yang belum tercatat melaporkan subkode kegiatan berdasarkan pembanding sementara:");
  y+=4;heading("TINGKAT POLDA");
  if(!model.polda.length)para("Rincian Polda Jawa Timur belum tersedia.");
  for(const p of model.polda)paintRow(rowLayout(p.name,p.status,true,p.absenceNote),true);
  y+=12;heading("POLRES TELAH LENGKAP");
  para(model.completePolres.length?model.completePolres.join("; ")+". (Berdasarkan Data Website Posko PBM"+(model.time?" pukul "+model.time:"")+")":"Belum terdapat Polres yang seluruh subkodenya sudah dilaporkan.");
  for(const note of model.notes)para(note,9);
  y+=6;heading("RINCIAN SATUAN DAN SUBKODE BELUM TERCATAT");
  if(!model.groups.length)para("Tidak terdapat rincian subkode pembanding lain yang belum tercatat.");
  model.groups.forEach((g,i)=>{
    const layout=rowLayout((i+1)+". "+g.name,g.status,true,g.absenceNote);
    const children=g.children.map(c=>rowLayout(c.name,c.status,false,c.absenceNote));
    if(i)y+=6;room(layout.h+(children[0]?.h||0));
    paintRow(layout,true);
    children.forEach((r,j)=>paintRow(r,false,j%2===1));
  });
  y+=14;const closing="Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan terhadap subkode yang belum tercatat dilaporkan serta melengkapi pelaporan sesuai ketentuan dan batas waktu yang berlaku. Untuk jadwal yang belum jatuh tempo, agar tetap dilakukan pemantauan. Terima kasih, Komandan.";
  room(22+wrap(closing,RIGHT-54,10).length*14+6);
  heading("TINDAK LANJUT");para(closing);
  return pages.map(p=>p.join("\n"));
}
export function serialize(streams,links=[],title="Laporan Pemantauan Quick Wins Polda Jawa Timur"){
  const objects=[null,"",""];const add=s=>(objects.push(s),objects.length-1);
  const stream=(s,attrs="")=>"<< /Length "+s.length+" "+attrs+" >>\nstream\n"+s+"\nendstream";
  const ids=fonts.map((f,i)=>{
    const binary=atob(f.base64),data=[...binary].map(c=>c.charCodeAt(0).toString(16).padStart(2,"0")).join("")+">";
    const fontFile=add(stream(data,"/Filter /ASCIIHexDecode /Length1 "+binary.length));
    const descriptor=add("<< /Type /FontDescriptor /FontName /"+f.name+" /Flags 32 /FontBBox ["+f.bbox.join(" ")+"] /ItalicAngle 0 /Ascent "+f.ascent+" /Descent "+f.descent+" /CapHeight 730 /StemV "+(i?120:80)+" /FontFile2 "+fontFile+" 0 R >>");
    return add("<< /Type /Font /Subtype /TrueType /BaseFont /"+f.name+" /Encoding /WinAnsiEncoding /FirstChar 32 /LastChar 255 /Widths ["+f.widths.join(" ")+"] /FontDescriptor "+descriptor+" 0 R >>");
  });
  const kids=streams.map(s=>{const content=add(stream(s));return add("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+W+" "+H+"] /Resources << /Font << /F1 "+ids[0]+" 0 R /F2 "+ids[1]+" 0 R >> >> /Contents "+content+" 0 R >>");});
  for(const {page,dest,top,bottom} of links){
    if(!kids[page]||!kids[dest])throw Error("Tujuan halaman tidak tersedia.");
    const link=add("<< /Type /Annot /Subtype /Link /Rect [30 "+fmt(H-bottom)+" 565 "+fmt(H-top)+"] /Border [0 0 0] /Dest ["+kids[dest]+" 0 R /Fit] >>");
    const obj=objects[kids[page]];
    objects[kids[page]]=obj.includes("/Annots [")?obj.replace("/Annots [","/Annots ["+link+" 0 R "):obj.slice(0,-2)+"/Annots ["+link+" 0 R] >>";
  }
  objects[1]="<< /Type /Catalog /Pages 2 0 R >>";
  objects[2]="<< /Type /Pages /Count "+kids.length+" /Kids ["+kids.map(k=>k+" 0 R").join(" ")+"] >>";
  const info=add("<< /Title ("+title.replace(/[^a-zA-Z0-9 .-]/g," ")+") /Creator (LAPPOSKO2) >>");
  let doc="%PDF-1.4\n",offsets=[0];
  for(let i=1;i<objects.length;i++){offsets.push(doc.length);doc+=i+" 0 obj\n"+objects[i]+"\nendobj\n";}
  const xref=doc.length;
  doc+="xref\n0 "+objects.length+"\n0000000000 65535 f \n"+offsets.slice(1).map(n=>String(n).padStart(10,"0")+" 00000 n \n").join("")+"trailer\n<< /Size "+objects.length+" /Root 1 0 R /Info "+info+" 0 R >>\nstartxref\n"+xref+"\n%%EOF\n";
  return new TextEncoder().encode(doc);
}
export function createPdfReport(result,options){
  const model=buildPdfReportModel(result,options),streams=render(model);
  const fileDate=iso=>String(iso).split("-").reverse().join("-");
  const period=model.first===model.last?fileDate(model.first):fileDate(model.first)+"_sd_"+fileDate(model.last);
  const filename="Laporan_Quick_Wins_Polda_Jatim_"+period+(model.time?"_"+model.time.replace(".",""):"")+".pdf";
  return {bytes:serialize(streams),filename,pages:streams.length,model};
}
