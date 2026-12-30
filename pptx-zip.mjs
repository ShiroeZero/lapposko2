// A small, write-only ZIP32 adapter for PptxGenJS. All package names are internal.
// Use STORE for the XML, embedded workbook and already compressed artwork.
const utf8=new TextEncoder();
const table=Uint32Array.from({length:256},(_,c)=>{
  for(let n=0;n<8;n++)c=(c>>>1)^((c&1)?0xedb88320:0);
  return c;
});
function crc32(bytes){
  let sum=0xffffffff;
  for(const b of bytes)sum=(sum>>>8)^table[(sum^b)&255];
  return (sum^0xffffffff)>>>0;
}
function pack(...fields){
  const view=new DataView(new ArrayBuffer(fields.reduce((n,v)=>n+(Array.isArray(v)?4:2),0)));
  let pos=0;
  for(const val of fields){
    if(Array.isArray(val)){view.setUint32(pos,val[0],true);pos+=4;}
    else{view.setUint16(pos,val,true);pos+=2;}
  }
  return new Uint8Array(view.buffer);
}
export default class OfficeArchive{
  entries=new Map();
  folder(){return this;} // Office only needs file entries with their complete paths.
  file(path,text,{base64=false}={}){
    const data=base64?Uint8Array.from(atob(text),v=>v.charCodeAt(0)):utf8.encode(text);
    this.entries.set(path,data);
    return this;
  }
  async generateAsync({type}){
    const files=[],directory=[];
    let offset=0,size=0;
    for(const [path,bytes] of this.entries){
      const name=utf8.encode(path);
      const meta=pack(20,0x800,0,0,33,[crc32(bytes)],[bytes.length],[bytes.length],name.length,0);
      files.push(pack([0x04034b50]),meta,name,bytes);
      directory.push(pack([0x02014b50],20),meta,pack(0,0,0,[0],[offset]),name);
      offset+=30+name.length+bytes.length;
      size+=46+name.length;
    }
    const n=this.entries.size;
    const blob=new Blob([...files,...directory,pack([0x06054b50],0,0,n,n,[size],[offset],0)]);
    if(type==="blob")return blob;
    if(type==="arraybuffer")return blob.arrayBuffer();
    if(type==="base64"){
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let binary="";
      for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
      return btoa(binary);
    }
    throw Error("Format arsip tidak didukung.");
  }
}
