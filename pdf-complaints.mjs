import {pdfDrawing,width,wrap,serialize} from "./pdf-report.mjs?v=presisi3-20261230";
import {programs,labels,displayStamp,displayDate} from "./complaints.mjs?v=manual-20261230";

const L=30,R=565,A=R-L,B=793,navy="#142F45",teal="#075F5E",muted="#465E70",gold="#D9A244";
const pale="#E0F1EE",white="#ffffff",light="#F3F7F9",rust="#873C18",lineColor="#ccd9df";
const codes=Object.keys(programs);
const scopeLabels={all:"Semua status",open:"Belum selesai",done:"Selesai",review:"Perlu cek"};

// Share the locally embedded fonts and PDF writer with attendance reports.
export function complaintPdf(report,scope="open"){
  if(!report?.items.length||!Object.hasOwn(scopeLabels,scope))throw Error("Tidak ada referensi untuk jenjang ini.");
  const {groups,cutoff,latest,first,last}=report;
  const regional=report.level==="polres",level=regional?"Polres":"Polda";
  const stamp=cutoff||latest.slice(0,16);
  const who=regional?groups.length+" Polres jajaran":"Polda Jawa Timur";
  const choose=items=>items.filter(x=>scope==="all"||x.state===scope);
  const selected=choose(report.items);
  const manual=report.items.filter(r=>r.manualAt).length;
  const stats=groups.filter(u=>u.open>0).length;
  const title="Rekap keluhan Quick Wins "+who;
  const pages=[],links=[],locations=new Map();
  const indexSize=39,indexCount=regional?Math.ceil(groups.length/indexSize):0;
  let p,y;
  function center(t,x,base,size=9,bold=false,color=navy){
    p.text(String(t),x-width(String(t),size,bold)/2,base,size,bold,color);
  }
  function fit(t,x,base,size,max,bold,color){
    p.text(t,x,base,Math.min(size,size*max/Math.max(1,width(t,size,bold))),bold,color);
  }
  function start(heading,sub,summary){
    p=pdfDrawing();pages.push(p);
    p.rect(L,23,3,10,gold);
    p.text("POLDA JAWA TIMUR",L+10,32,8.8,true,navy);
    p.text("QUICK WINS",L+121,32,8.6,true,teal);
    p.right((cutoff?"BATAS REKAP    ":"LAPORAN TERAKHIR    ")+displayStamp(stamp),R,32,8.4,true,muted);
    p.line(L,41,R,lineColor);
    fit(heading,L,68,17.3,A,true,navy);
    fit(sub,L,86,9.1,A,false,muted);
    y=98;
    if(summary){
      p.rect(L,y,A,42,navy);p.rect(L,y,3,42,gold);
      const metrics=[["Total",report.total],["Selesai",report.done],["Belum selesai",report.open],["Perlu cek",report.review]];
      metrics.forEach(([label,n],i)=>{
        const x=L+14+i*A/4;
        p.text(String(n),x,y+19,14.5,true,white);
        p.text(label,x,y+33,8.5,true,white);
      });
      y+=50;
    }
  }
  function columns(entries,height=21){
    p.rect(L,y,A,height,navy);
    for(const [t,x] of entries)p.text(t,L+x,y+height/2+3,8,true,white);
    y+=height;
  }
  function index(chunk){
    start(title,stats+" satuan dengan keluhan belum selesai. Pilih nama satuan untuk rincian. Filter rincian: "+scopeLabels[scope]+".",true);
    const xx=[L+13,L+29,L+210,L+257,L+310,L+354,L+398,L+441,L+478,L+516];
    p.rect(L,y,A,30,navy);p.rect(L+286,y,134,30,teal);
    ["No.","Satuan","Total","Selesai","","","","Sisa","Cek","Hal."].forEach((t,i)=>{
      if(i===1)p.text(t,xx[i],y+18,8.2,true,white);
      else if(t)center(t,xx[i],y+18,8,true,white);
    });
    center("Belum selesai per program",xx[5],y+11,8,true,white);
    codes.forEach((c,i)=>center("QW "+c,xx[i+4],y+24,7.9,true,white));y+=30;
    function figures(group,mid,total=false){
      const vals=[group.total,group.done,...codes.map(c=>group.items.filter(x=>x.code===c&&x.state==="open").length),group.open,group.review];
      vals.forEach((n,i)=>center(String(n),xx[i+2],mid,8.65,total||i===5,total?white:i===5&&n?rust:navy));
    }
    const rowH=Math.min(21,558/chunk.length);
    for(const [i,g] of chunk.entries()){
      const mid=y+rowH/2+3;
      const idx=pages.length-1;
      const nums=locations.get(g.id);
      if(!g.open&&!g.review&&g.done)p.rect(L,y,A,rowH,pale);
      else if(i%2)p.rect(L,y,A,rowH,light);
      center(groups.indexOf(g)+1,xx[0],mid,8.2,false,muted);
      fit(g.name,xx[1],mid,8.5,159,true,nums?teal:navy);
      figures(g,mid);
      if(nums){
        const a=nums[0]+indexCount,b=nums.at(-1)+indexCount;
        center(a===b?a+1:(a+1)+"-"+(b+1),xx[9],mid,7.8,true,teal);
        links.push({page:idx,dest:a,top:y,bottom:y+rowH});
      }else center("-",xx[9],mid);
      y+=rowH;
    }
    p.rect(L,y,A,19,navy);
    p.text("Jumlah seluruh satuan",xx[1],y+13,8.4,true,white);figures(report,y+13,true);y+=34;
    p.text(manual?"Sisa mengikuti kolom Penyelesaian, termasuk koreksi manual. Cek menandai status yang perlu diverifikasi.":"Sisa mencakup status Diterima, Ditindaklanjuti, dan Belum selesai. Cek menandai status yang perlu diverifikasi.",L,y,8.35,false,muted);
    p.text("Total 0 berarti tidak ada keluhan teridentifikasi dalam data terpilih.",L,y+14,8.35,false,muted);
  }
  const groupTitle=regional?"Rincian keluhan Polres":title;
  function detail(){
    start(groupTitle,"Rincian: "+scopeLabels[scope]+"   /   "+selected.length+" referensi   /   Tanggal kegiatan "+displayDate(first)+" - "+displayDate(last),!regional&&pages.length===0);
    columns([["No.",6],[regional?"QW":"Tanggal",32],[regional?"Tanggal":"Referensi",regional?61:101],...(regional?[["Referensi",121]]:[]),["Status Excel",259],["Penyelesaian",336],["Kategori masalah",416]]);
  }
  function section(g,heading,rows){
    if(!rows.length)return;
    const layout=rows.map((x,i)=>{
      const fields=[[regional?x.code:displayDate(x.day),32,regional?27:65],...(regional?[[displayDate(x.day),61,57]]:[]),
        [x.ref,regional?121:101,regional?135:155],[x.status||"Kosong",259,74],[labels[x.state]+(x.manualAt?" (manual)":""),336,77],[x.category,416,114]];
      const cells=fields.map(([t,x,w])=>{
        const b=x===336,size=x===121||x===101?Math.min(9.15,9.15*w/width(t,9.15)):regional?8.25:8.6;
        return {x,b,size,lines:wrap(t,w,size,b)};
      });
      return {cells,i,state:x.state,h:(regional?16.35:19.1)+10.3*(Math.max(...cells.map(c=>c.lines.length))-1)};
    });
    const full=layout.reduce((a,z)=>a+z.h,25);
    if(!p||y+full>B&&full<=B-119&&y>170)detail();
    function band(more){
      const spot=locations.get(g.id)||[];spot.push(pages.length-1);locations.set(g.id,spot);
      p.rect(L,y+3,A,22,pale);p.rect(L,y+3,3,22,teal);
      fit(heading+(more?" (lanjutan)":""),L+8,y+17,9.25,A-110,true,teal);
      p.right(rows.length+" keluhan",R-8,y+17,8.6,true,teal);y+=25;
    }
    for(const {cells,i,state,h} of layout){
      if(y+h+(i?0:25)>B){detail();band(i>0);}
      else if(!i)band(false);
      if(i%2)p.rect(L,y,A,h,light);
      center(i+1,L+12,y+h/2+3,8,false,muted);
      for(const c of cells){
        const color=!c.b?navy:state==="open"?rust:state==="done"?teal:muted;
        c.lines.forEach((t,j)=>p.text(t,L+c.x,y+h/2+3+(j-(c.lines.length-1)/2)*10.3,c.size,c.b,color));
      }
      y+=h;
    }
    p.line(L,y,R,lineColor);
  }
  for(const g of groups){
    const rows=choose(g.items);
    if(regional)section(g,g.name,rows);
    else for(const c of codes)section(g,(groups.length>1?g.name+"  /  ":"")+"QW "+c+"    "+programs[c],rows.filter(x=>x.code===c));
  }
  if(!regional&&!pages.length){
    start(title,"Rincian: "+scopeLabels[scope],true);
    p.text("Tidak ada keluhan yang sesuai dengan filter rincian.",L,y+20,10,true,teal);
  }
  if(!regional&&!manual&&y<750){
    p.text("Status Diterima menunjukkan keluhan sudah masuk dan belum tercatat selesai.",L,y+23,9,false,muted);
  }
  if(regional){
    const details=pages.splice(0);
    for(let i=0;i<groups.length;i+=indexSize)index(groups.slice(i,i+indexSize));
    pages.push(...details);
  }
  pages.forEach((page,i)=>{
    page.line(L,802,R,lineColor);
    const back=regional&&i>=indexCount;
    if(back){
      page.text("Indeks satuan",L,818,8.4,true,teal);
      const group=groups.findIndex(g=>locations.get(g.id)?.includes(i-indexCount));
      links.push({page:i,dest:Math.max(0,Math.floor(group/indexSize)),top:803,bottom:827});
    }
    page.text("Lembar Keluhan   /   Laporan terakhir "+displayStamp(latest)+(manual?"   /   "+manual+" status manual dalam rekap":""),L+(back?88:0),818,8,false,muted);
    page.right("Hal. "+(i+1)+" / "+pages.length,R,818,8.2,true,navy);
  });
  const filename="Rekap_Keluhan_"+level+"_Jatim_"+stamp.replace(/[-:]/g,"").replace("T","_")+"_"+scopeLabels[scope].replaceAll(" ","_")+".pdf";
  return {filename,bytes:serialize(pages.map(pg=>pg.commands.join("\n")),links,title),pages:pages.length};
}
