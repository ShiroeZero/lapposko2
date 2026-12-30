// Read only the few XML parts needed from the reference layout. Never load media,
// macros, hyperlinks, embedded workbooks or external relationships.
const invalid="Gunakan PPTX Anev Program Prioritas dengan susunan 15 slide sesuai acuan.";
async function parts(bytes){
  const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u16=i=>view.getUint16(i,true),u32=i=>view.getUint32(i,true);
  const decoder=new TextDecoder(),contents={};
  const wanted=new Set(["ppt/charts/chart1.xml","ppt/charts/chart2.xml",...[4,13,14].map(i=>"ppt/slides/slide"+i+".xml")]);
  let end=bytes.length-22;
  while(end>=0&&end>=bytes.length-65557&&u32(end)!==0x06054b50)end--;
  if(end<0||end<bytes.length-65557)throw Error(invalid);
  let pos=u32(end+16);
  for(let i=0;i<u16(end+10);i++){
    if(u32(pos)!==0x02014b50)throw Error(invalid);
    const len=u16(pos+28);
    const name=decoder.decode(bytes.subarray(pos+46,pos+46+len));
    if(wanted.has(name)){
      wanted.delete(name);
      const offset=u32(pos+42),size=u32(pos+20),length=u32(pos+24),method=u16(pos+10);
      if(length>2_000_000||size>2_000_000||u32(offset)!==0x04034b50||![0,8].includes(method))throw Error(invalid);
      const start=offset+30+u16(offset+26)+u16(offset+28);
      let src=bytes.subarray(start,start+size);
      if(method===8){
        const reader=new Blob([src]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();
        src=new Uint8Array(length);
        let p=0;
        for(;;){
          const {done,value}=await reader.read();
          if(done)break;
          if(p+value.length>length){await reader.cancel();throw Error(invalid);}
          src.set(value,p);p+=value.length;
        }
        if(p!==length)throw Error(invalid);
      }
      contents[name.split("/").at(-1).split(".")[0]]=decoder.decode(src);
    }
    pos+=46+len+u16(pos+30)+u16(pos+32);
  }
  if(wanted.size)throw Error(invalid);
  return contents;
}
const tags=(s,name)=>Array.from(s.matchAll(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","g")),m=>m[1].trim());
const plain=xml=>tags(xml,"a:t").join(" ").replace(/\s+/g," ");
const integer=s=>s&&/^[\d.]+$/.test(s)?Number(s.replaceAll(".","")):null;
function chart(xml,labels){
  const series=tags(xml,"c:ser");
  const points=(ser,section)=>tags(tags(ser,"c:"+section)[0]||"","c:v");
  if(series.length!==2||points(series[0],"cat").join("|").toLowerCase()!==labels)throw Error(invalid);
  const result=new Map();
  for(const s of series){
    const year=points(s,"tx")[0],values=points(s,"val").map(integer);
    if(!["2025","2026"].includes(year)||values.length!==labels.split("|").length||!values.every(Number.isSafeInteger))throw Error(invalid);
    result.set(year,values);
  }
  if(result.size!==2)throw Error(invalid);
  return result;
}
export function referenceData({slide4,slide13,slide14,chart1,chart2}){
  const text=plain(slide4),cases=plain(slide13),actions=plain(slide14);
  if(!/ANEV PROGRAM 5/i.test(text)||!/REKAP KELUHAN MASYARAKAT/i.test(cases)||!/TINDAK LANJUT MENUJU/i.test(actions))throw Error(invalid);
  const dumas=chart(chart1,"polda|polres|jumlah"),violations=chart(chart2,"disiplin polda|disiplin polres|kkep polda|kkep polres");
  const qr=text.match(/QR Code dari ([\d.]+) menjadi ([\d.]+)/i);
  const warnings=[];
  const annual=["2025","2026"].map((year,i)=>{
    const [a,b,total]=dumas.get(year);
    if(a+b!==total)warnings.push("Slide 4 · Jumlah Dumas "+year+" berbeda dari penjumlahan Polda dan Polres.");
    return [a,b,integer(qr?.[1+i]),...violations.get(year)];
  });
  if(!qr)warnings.push("Angka QR Code perlu dilengkapi.");
  const m=cases.match(/([\d.]+) TOTAL KELUHAN ([\d.]+)(?: \([^)]*\))? SELESAI ([\d.]+)(?: \([^)]*\))? BELUM SELESAI/i);
  const [total,done,open]=m?m.slice(1).map(integer):[null,null,null];
  const old=[text,actions].map(t=>integer(t.match(/([\d.]+) keluhan (?:yang )?belum selesai/i)?.[1]));
  if(!m||old.includes(null))warnings.push("Angka keluhan pada sebagian slide tidak terbaca. Periksa slide 4, 13 dan 14 secara manual.");
  if(m){
    const review=integer(cases.match(/([\d.]+)(?: \([^)]*\))? PERLU CEK/i)?.[1])??0;
    const delta=total-done-open-review;
    if(delta)warnings.push("Slide 13 · Selisih "+Math.abs(delta)+" antara total dan rincian status. Periksa referensinya di Excel.");
    if(old.some(n=>n!=null&&n!==open))warnings.push("Belum selesai pada slide 4, 13 dan 14 berbeda ("+[old[0],open,old[1]].map(v=>v??"–").join(" / ")+"). Gunakan satu batas rekap.");
  }
  return {annual,warnings,total,done,open};
}
export async function readReference(buffer){
  return referenceData(await parts(new Uint8Array(buffer)));
}
