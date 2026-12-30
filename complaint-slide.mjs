import {programs,summarize} from "./complaints.mjs?v=manual-20261230";

// One full snapshot for the slide, regardless of the selected tab, search or PDF filter.
// No reference, complaint text, or other individual record enters the slide model.
const W=2048,H=1152;
const navy="#092988",ink="#0c2257",gold="#e2ab30",green="#167945",red="#c22030",white="#ffffff",amber="#985800";
const shortName=name=>name.replace(/^(?:polrestabes|polresta|polres)\s+/i,"").replace(/^Pelabuhan Tanjung Perak$/i,"Tanjung Perak");
const day=stamp=>new Date(stamp.slice(0,10)+"T00:00:00Z").toLocaleDateString("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const when=stamp=>day(stamp)+" pukul "+stamp.slice(11,16).replace(":",".")+" WIB";
const count=n=>n.toLocaleString("id-ID");

function share(values,total){
  // Keep small, nonzero balances visible. Reconcile the rounded parts to 100%.
  const scale=values.some(n=>n>0&&n*100<total)?10:1;
  const target=100*scale;
  const result=values.map(n=>Math.floor(n*target/total));
  const order=values.map((n,i)=>({i,remainder:n*target%total})).sort((a,b)=>b.remainder-a.remainder);
  for(const {i} of order.slice(0,target-result.reduce((a,b)=>a+b,0)))result[i]++;
  return result.map((n,i)=>n===0&&values[i]?"<0,1":n===target&&values[i]!==total?">99,9":count(n/scale));
}

export function slideSummary({polda,polres,cutoff}){
  const items=[...polda.items,...polres.items];
  const totals=summarize(items);
  if(!totals.total)throw Error("Tidak ada keluhan pada batas rekap ini.");
  const keys=["total","done","open",...(totals.review?["review"]:[])];
  const labels=["TOTAL KELUHAN","SELESAI","BELUM SELESAI","PERLU CEK"];
  const colors=[ink,green,red,amber];
  const pc=share(keys.slice(1).map(k=>totals[k]),totals.total);
  const cards=keys.map((k,i)=>({label:labels[i],value:count(totals[k])+(i?" ("+pc[i-1]+"%)":"")}));
  const units=polres.groups.length;
  const levels=[["Polda",polda],[(units?units+" ":"")+"Polres",polres]];
  const rows=[...levels,...Object.keys(programs).map(code=>["Program "+code,summarize(items.filter(r=>r.code===code))])];
  const table=[["URAIAN","TOTAL","SELESAI","BELUM",...(totals.review?["CEK"]:[])],
    ...rows.map(([name,data])=>[name,...keys.map(k=>data.level&&!data.groups.length?"–":count(data[k]))])];
  const cleared=polres.groups.filter(g=>g.total>0&&g.done===g.total).map(g=>shortName(g.name));
  const ranking=polres.groups.filter(g=>g.open>0).map(g=>({name:shortName(g.name),value:g.open}))
    .sort((a,b)=>b.value-a.value||a.name.localeCompare(b.name,"id")).slice(0,10);
  const manual=items.filter(i=>i.manualAt).length;
  const first=items.reduce((s,r)=>r.at<s?r.at:s,items[0].at);
  const stamp=cutoff||[polda.latest,polres.latest].sort()[1];
  const source="Sumber: ekspor aplikasi Posko PBM, "+(cutoff?"data s.d. ":"laporan terakhir ")+when(stamp)+
    ". Keluhan dalam rekap tercatat sejak "+day(first)+(manual?". "+manual+" koreksi manual":"")+".";
  const empty=polres.total?"Belum ada Polres yang seluruh keluhannya selesai.":"Tidak ada keluhan Polres yang tercatat.";
  const noBars=!polres.total?empty:polres.review?"Tidak ada tagihan terkonfirmasi. Masih ada status yang perlu dicek.":"Seluruh keluhan Polres yang tercatat sudah selesai.";
  return {totals,manual,cards,colors,table,cleared,ranking,source,empty,noBars,
    filename:"Rekap_Keluhan_QW_"+stamp.slice(0,16).replace(/[-:]/g,"").replace("T","_")};
}

// Template coordinates are in a 2048 x 1152 widescreen frame. Only the decorative
// header and footer are imported. All numbers, names, chart and times are live.
export async function loadSlideArt(){
  return Promise.all(["banner","footer"].map(part=>new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(Error("Gambar template tidak tersedia. Muat ulang halaman."));
    image.src=new URL("./assets/rekap-"+part+".webp",import.meta.url).href;
  })));
}
function font(ctx,size,bold=false,italic=false){
  ctx.font=(italic?"italic ":"")+(bold?"bold ":"")+size+"px Arial, 'Liberation Sans', sans-serif";
}
function rect(ctx,x,y,w,h,r,fill,stroke="",line=0){
  ctx.beginPath();
  if(r&&ctx.roundRect)ctx.roundRect(x,y,w,h,r);else ctx.rect(x,y,w,h);
  ctx.fillStyle=fill;ctx.fill();
  if(line){ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke();}
}
function metricBoxes(n){
  const gap=n===3?31:22,w=(1908-(n-1)*gap)/n;
  return Array.from({length:n},(_,i)=>({x:70+i*(w+gap),w}));
}
const panels=[
  [70,417,946,310,"Rekap per tingkat dan program"],
  [70,771,946,220,"Polres dengan seluruh keluhan selesai"],
  [1046,417,934,574,"Sisa keluhan terbanyak"]
];
export function slideBackdrop(canvas,info,[banner,footer]){
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext("2d");
  const gradient=ctx.createLinearGradient(0,194,0,1058);
  for(const [p,c] of [[0,"#0a4ca9"],[.21,"#367aca"],[.86,"#64afe0"],[1,"#cbe4f6"]])gradient.addColorStop(p,c);
  ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
  ctx.drawImage(banner,0,0,W,196);
  ctx.drawImage(footer,0,1058,1918,94);
  ctx.save();ctx.translate(W,0);ctx.scale(-1,1);ctx.drawImage(footer,0,0,130,94,0,1058,130,94);ctx.restore();
  ctx.save();ctx.shadowColor="rgba(17,52,107,.24)";ctx.shadowBlur=12;ctx.shadowOffsetY=5;
  for(const {x,w} of metricBoxes(info.cards.length))rect(ctx,x,212,w,161,15,navy,gold,4);
  for(const [x,y,w,h] of panels)rect(ctx,x,y,w,h,14,white,gold,4);
  ctx.restore();
  for(const [x,y,w] of panels)rect(ctx,x+21,y-19,w-42,57,11,navy,gold,3);
  rect(ctx,70,1009,1908,42,0,"#fffffff0");
}

function wrapNames(ctx,info){
  const prefix=info.cleared.length+" Polres: ";
  const words=[prefix.trim(),...info.cleared.map((u,i)=>u+(i===info.cleared.length-1?".":","))];
  for(let size=32;size>=12;size--){
    font(ctx,size,true);
    const lines=[];
    let current="";
    for(const word of words){
      const test=current?current+" "+word:word;
      if(current&&ctx.measureText(test).width>877){lines.push(current);current=word;}
      else current=test;
    }
    lines.push(current);
    if(lines.length*size*1.2<=157||size===12)return {lines,size,prefix};
  }
}
function cellWidths(info){return info.totals.review?[300,142,162,158,142]:[349,185,185,185];}
function tableStyle(info,row,col){
  return {bold:!row||!col||col>1,align:col?"center":"left",color:!row?white:!col?ink:info.colors[col-1],
    fill:!row?navy:row%2?white:"#f1f4fc",size:info.totals.review?26:29};
}
function chartLayout(info,ctx){
  font(ctx,29);
  const label=Math.min(354,Math.max(200,...info.ranking.map(r=>Math.ceil(ctx.measureText(r.name).width)+8)));
  const max=info.ranking[0]?.value||1;
  return {label,x:1090+label,max,span:(1930-1090-label)/1.2,step:468/info.ranking.length};
}

// Position all common text once so PowerPoint and the PNG use identical figures.
function captions(ctx,info,page){
  const result=[];
  function add(text,x,y,w,size,color,bold=false,align="left",italic=false){
    font(ctx,size,bold,italic);
    const px=Math.min(size,size*w/Math.max(1,ctx.measureText(text).width));
    result.push({text,x,y,w,px,color,bold,align,italic});
  }
  const boxes=metricBoxes(info.cards.length);
  info.cards.forEach(({label,value},i)=>{
    const {x,w}=boxes[i];
    add(value,x+12,268,w-24,boxes.length===3?70:57,gold,true,"center");
    add(label,x+10,334,w-20,30,white,true,"center");
  });
  for(const [x,y,w,,title] of panels)add(title,x+47,y+11,w-94,32,white,true);
  if(info.cleared.length){
    const {lines,size,prefix}=wrapNames(ctx,info);
    lines.forEach((line,i)=>{
      const y=900+(i-(lines.length-1)/2)*size*1.2;
      if(i===0){
        font(ctx,size,true);
        const advance=ctx.measureText(prefix).width;
        add(prefix.trim(),102,y,advance,size,green,true);
        add(line.slice(prefix.length),102+advance,y,880-advance,size,ink);
      }else add(line,102,y,880,size,ink);
    });
  }else add(info.empty,103,900,880,30,ink);
  if(!info.ranking.length)add(info.noBars,1076,720,874,28,ink,false,"center");
  add(info.source,86,1031,1875,25,ink,true,"left",true);
  if(page)add(String(page),1914,1126,98,30,white,true,"center");
  return result;
}
function paint(ctx,{text,x,y,w,px,color,bold,align,italic}){
  font(ctx,px,bold,italic);
  ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline="middle";
  ctx.fillText(text,x+(align==="center"?w/2:align==="right"?w:0),y,w);
}
export function renderSlide(canvas,base,info,page){
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext("2d");
  ctx.drawImage(base,0,0);
  for(const line of captions(ctx,info,page))paint(ctx,line);
  const widths=cellWidths(info);
  info.table.forEach((row,r)=>{
    let x=91;
    row.forEach((text,c)=>{
      const style=tableStyle(info,r,c),w=widths[c],y=463+r*41;
      rect(ctx,x,y,w,41,0,style.fill,"#c8d1e6",1.3);
      paint(ctx,{...style,text,x:x+(c?0:14),y:y+22,w:w-(c?0:20),px:style.size});
      x+=w;
    });
  });
  if(!info.ranking.length)return;
  const {x,label,span,max,step}=chartLayout(info,ctx);
  for(let n=0;n<=6;n++)rect(ctx,x+n*span/5,485,n?1.3:3,468,0,n?"#e8e8e8":"#8e949b");
  info.ranking.forEach(({name,value},i)=>{
    const y=485+(i+.5)*step,w=value/max*span,h=Math.min(45,step*.75);
    paint(ctx,{text:name,x:1068,y:y+1,w:label,px:29,color:ink,align:"right"});
    rect(ctx,x-9,y-1,9,2,0,"#8e949b");
    rect(ctx,x+3,y-h/2,w,h,0,red);
    paint(ctx,{text:count(value),x:x+w+19,y:y+1,w:1948-x-w-19,px:29,color:ink,bold:true,align:"left"});
  });
}

const inch=px=>px*7.5/H;
const pt=px=>inch(px)*72;
const color=hex=>hex.slice(1);
const fontFace="Arial";
export async function makePowerPoint(base,info,page){
  const {default:Presentation}=await import("./vendor/pptxgen.mjs?v=rekap-20261230");
  const deck=new Presentation();
  deck.layout="LAYOUT_WIDE";
  deck.author="LAPHAR Quick Wins";
  deck.title="Rekap Keluhan Masyarakat";
  deck.theme={headFontFace:fontFace,bodyFontFace:fontFace,lang:"id-ID"};
  const slide=deck.addSlide(),ctx=base.getContext("2d");
  slide.background={data:base.toDataURL("image/png")};
  for(const t of captions(ctx,info,page)){
    const h=t.px*1.2;
    slide.addText(t.text,{
      x:inch(t.x),y:inch(t.y-h/2),w:inch(t.w),h:inch(h),fontSize:pt(t.px),fontFace,bold:t.bold,
      italic:t.italic,color:color(t.color),margin:0,paraSpaceAfter:0,paraSpaceBefore:0,
      align:t.align,valign:"middle",wrap:false,lang:"id-ID",
      objectName:t.text.slice(0,65)
    });
  }
  const table=info.table.map((row,r)=>row.map((text,c)=>{
    const style=tableStyle(info,r,c);
    return {text,options:{align:style.align,bold:style.bold,fontSize:pt(style.size),
      color:color(style.color),fill:{color:color(style.fill)},margin:[0,0,0,c?0:inch(14)]}};
  }));
  slide.addTable(table,{objectName:"Rekap per tingkat dan program",x:inch(91),y:inch(463),w:inch(904),
    colW:cellWidths(info).map(inch),rowH:inch(41),margin:0,fontFace,autoPage:false,valign:"middle",
    border:{type:"solid",color:"C8D1E6",pt:0.55},paraSpaceBefore:0,paraSpaceAfter:0});
  if(info.ranking.length){
    const {max}=chartLayout(info,ctx);
    const data=info.ranking;
    slide.addChart(deck.ChartType.bar,[{name:"Belum selesai",labels:data.map(r=>r.name),values:data.map(r=>r.value)}],{
      objectName:"Sisa keluhan terbanyak",x:inch(1065),y:inch(473),w:inch(892),h:inch(495),
      barDir:"bar",barGrouping:"clustered",barGapWidthPct:Math.max(33,Math.floor(980/data.length)-66),
      chartColors:[color(red)],showLegend:false,showTitle:false,showValue:true,showCatName:false,
      catAxisOrientation:"maxMin",catAxisLabelFontFace:fontFace,catAxisLabelFontSize:pt(28),
      catAxisLabelColor:color(ink),catAxisLineColor:"8E949B",catAxisLabelPos:"low",
      valAxisMinVal:0,valAxisMaxVal:max*1.2,valAxisLabelPos:"none",valAxisLineShow:false,
      valAxisMajorTickMark:"none",valGridLine:{color:"E5E8EE",size:.5},catAxisLabelRotate:0,
      catAxisMajorTickMark:"out",catAxisMinorTickMark:"none",dataLabelPosition:"outEnd",dataLabelFormatCode:"0",
      dataLabelFontBold:true,dataLabelColor:color(ink),dataLabelFontFace:fontFace,dataLabelFontSize:pt(28)
    });
  }
  return new Blob([await deck.write({outputType:"arraybuffer"})],{type:"application/vnd.openxmlformats-officedocument.presentationml.presentation"});
}
