import {codes,START,END,dayDate,change} from "./anev.mjs?v=anev-20261230";
import {displayDate,displayStamp} from "./complaints.mjs?v=manual-20261230";

// Only public area labels. Counts, the operator's text and imported files are never bundled.
export const areas=["Bangkalan","Banyuwangi","Batu","Blitar","Blitar Kota","Bojonegoro","Bondowoso","Gresik","Jember",
  "Jombang","Kediri","Kediri Kota","Lamongan","Lumajang","Madiun","Madiun Kota","Magetan","Malang","Malang Kota",
  "Mojokerto","Mojokerto Kota","Nganjuk","Ngawi","Pacitan","Pamekasan","Pasuruan","Pasuruan Kota","Ponorogo",
  "Probolinggo","Probolinggo Kota","Sampang","Sidoarjo","Situbondo","Sumenep","Surabaya","Tanjung Perak","Trenggalek","Tuban","Tulungagung"];
const whole=(values)=>values.length&&values.every(v=>v!=null)?values.reduce((a,b)=>a+b,0):null;
const round=v=>v==null?null:Math.round(v*100)/100;
const num=v=>v==null?"–":round(v).toLocaleString("id-ID");
const percent=v=>v==null?null:num(v)+"%";
const phaseNames=["I","II","III"];
const codeNames=codes.map(code=>"QW "+code);
export const manualKey="laphar.anev.manual.v1";
export function readDraft(storage){
  const saved=JSON.parse(storage.getItem(manualKey)||"null");
  if(!saved||typeof saved.values!=="object"||!saved.values||Array.isArray(saved.values))return null;
  const values=Object.fromEntries(Object.entries(saved.values).filter(([k,v])=>typeof v==="string"&&v.length<=250));
  return {values,stamp:typeof saved.stamp==="string"?saved.stamp:"",full:saved.full===true};
}
export function writeDraft(storage,values,stamp,full){
  if(!Object.keys(values).length)storage.removeItem(manualKey);
  else storage.setItem(manualKey,JSON.stringify({values,stamp,full}));
}
export function numberInput(raw,kind="count",max=999999999){
  let s=String(raw??"").trim();
  if(!s)return null;
  if(kind==="percent")s=s.replace(/\s*%$/,"");
  if(kind==="count"&&/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replaceAll(".","");
  if(!(kind==="count"?/^\d+$/:/^\d+(?:[,.]\d{1,2})?$/).test(s))return NaN;
  const v=Number(s.replace(",","."));
  return v<=max?v:NaN;
}

// Each form also defines its copy and Excel output. Only compute totals from complete parts.
export function manualReport(raw,stamp,includeDate){
  const date=stamp.slice(0,10);
  if(date<START||date>END||stamp.length!==16||!Number.isFinite(Date.parse(stamp+"Z")))return null;
  const day=1+(Date.parse(date)-Date.parse(START))/86400000,full=day-(includeDate?0:1);
  const periods=[1,31,61].filter(from=>from<=day).map((from,i)=>{
    const last=Math.min([30,60,100][i],day);
    return {from,last,n:Math.min(full,last)-from+1,label:"Hari "+from+"–"+last,i};
  });
  const grids=[],warnings=new Set(),invalid=[],cells=new Map();
  function cell(id,kind="count",max=kind==="percent"?100:999999999,auto=null){
    const text=String(raw[id]??"").trim();
    const value=kind==="text"?text||null:numberInput(text,kind,max);
    const bad=Number.isNaN(value);
    if(bad)invalid.push(id);
    const c={id,kind,max,bad,auto,value:bad?null:value??auto};
    cells.set(id,c);
    return c;
  }
  function grid(view,sheet,title,note,head,rows,fold=false){
    grids.push({view,sheet,title,note,head,rows,fold});
  }
  function check(actual,expected,message){
    if(expected!=null&&actual!=null&&actual!==expected)warnings.add(message);
  }
  const phaseHeaders=periods.map(p=>p.label);
  const daily=Array.from({length:day},(_,i)=>[displayDate(dayDate(i+1)),...codes.map(code=>cell("d/"+(i+1)+"/"+code))]);
  const periodTotals=[],averages=[];
  for(const [j,code] of codes.entries()){
    const per=[],means=[];
    for(const p of periods){
      const dates=daily.slice(p.from-1,p.last).map(row=>row[j+1].value);
      const counted=whole(dates),label="QW "+code+" periode "+phaseNames[p.i];
      const total=cell("total/"+code+"/"+p.i,"count",999999999,counted);
      check(total.value,counted,label+" berbeda dari jumlah kegiatan harian.");
      if(total.value!=null&&counted==null&&dates.reduce((sum,v)=>sum+(v??0),0)>total.value)warnings.add(label+" lebih kecil dari jumlah harian yang sudah diisi.");
      per.push(total);
      if(!p.n)continue;
      const complete=whole(dates.slice(0,p.n)),partial=p.last===day&&!includeDate;
      const today=dates.at(-1);
      let base=complete??total.value;
      if(partial&&complete==null){
        base=total.value!=null&&today!=null?total.value-today:null;
        if(base<0)base=null;
      }
      means.push(cell("mean/"+code+"/"+p.i,"decimal",999999999,base==null?null:round(base/p.n)));
    }
    const cumulative=whole(per.map(c=>c.value));
    const overall=cell("sum/"+code,"count",999999999,cumulative);
    check(overall.value,cumulative,"Total QW "+code+" berbeda dari jumlah periode.");
    periodTotals.push(["QW "+code,...per,overall]);
    averages.push(["QW "+code,...means,percent(change(means.at(-2)?.value,means.at(-1)?.value))]);
  }
  grid("summary","06 Rekap","Kegiatan per periode","Isi jumlah kegiatan sampai batas rekap. Total dihitung saat semua periode terisi. Jika hanya tahu total, isi langsung kolom terakhir.",
    ["Program",...phaseHeaders,"Total kegiatan"],periodTotals);
  const levels=codes.map((c,i)=>{
    const counts=["polda","polres","polsek"].map(l=>cell("level/"+c+"/"+l));
    const total=whole(counts.map(f=>f.value));
    const entry=periodTotals[i].at(-1);
    if(entry.value==null&&!entry.bad)entry.auto=entry.value=total;
    check(entry.value,total,"Jumlah per tingkat QW "+c+" berbeda dari total kegiatan.");
    return ["QW "+c,...counts,total,cell("main/"+c)];
  });
  grid("summary","06 Tingkat","Rincian per tingkat","Isi kegiatan satuan sendiri. Hitung laporan utama secara terpisah.",
    ["Program","Polda","Polres","Polsek","Jumlah","Laporan utama"],levels,true);
  const completed=periods.filter(p=>p.n);
  if(full)grid("phases","10 Rata-rata","Rata-rata kegiatan per hari","Rata-rata memakai hari penuh. Untuk periode berjalan, isi rata-rata langsung atau lengkapi data harian agar kegiatan pada hari yang belum penuh dapat dipisahkan.",
    ["Program",...completed.map(p=>"Periode "+phaseNames[p.i]+" · "+p.n+" hari"),"Perubahan"],averages);
  for(const p of periods){
    grid("phases","0"+(p.i+7)+" Harian","Kegiatan harian · "+p.label,"Isi satu baris per tanggal. Rekap periode dihitung otomatis saat seluruh tanggal terisi.",
      ["Tanggal",...codeNames],daily.slice(p.from-1,p.last),true);
  }
  const consistency=[];
  function rank(label,days,key){
    const rows=areas.map((area,j)=>{
      const fields=codes.slice(1).map((c,k)=>{
        const auto=key==="all"?whole(consistency.map(rows=>rows[j][k+1].value)):null;
        const v=cell("days/"+key+"/"+area+"/"+c,"count",days,auto);
        check(v.value,auto,"Jumlah hari "+area+" berbeda dari rincian periode.");
        return v;
      });
      return [area,...fields,whole(fields.map(x=>x.value))];
    });
    const sheet=key==="all"?"11 Konsistensi":"0"+(7+key)+" Polres";
    grid("phases",sheet,label,"Jumlah tanggal berbeda dengan laporan Polres sendiri per kode. Maksimal "+days+" hari per kode. Urutan hasil ekspor mengikuti jumlah hari melapor.",
      ["Polres","6.1","6.2","6.3","Jumlah"],rows,true);
    grids.at(-1).rank=true;
    return rows;
  }
  for(const p of completed)consistency.push(rank("Hari melapor · periode "+phaseNames[p.i],p.n,p.i));
  if(full)rank("Konsistensi 39 Polres · "+full+" hari",full,"all");
  const latest=consistency.at(-1);
  const numComplete=latest?.every(row=>row[4]!=null)?latest.filter(row=>row[4]===completed.at(-1).n*3).length:null;
  const quality=codes.map((code,i)=>{
    const times=periods.map(p=>cell("jam/"+code+"/"+p.i,"percent"));
    const proof=cell("proof/"+code,"percent"),missing=cell("missing/"+code);
    const total=periodTotals[i].at(-1).value;
    if(total!=null&&missing.value>total)warnings.add("Tanpa lampiran QW "+code+" melebihi total kegiatan.");
    return ["QW "+code,...times,proof,missing,cell("detail/"+code,"percent")];
  });
  grid("quality","12 Kelengkapan","Jam selesai dan bukti dukung","Kolom jam, lampiran dan uraian diisi dalam persen. Untuk tanpa lampiran, isi jumlah kegiatan.",
    ["Program",...periods.map(p=>"Jam "+phaseNames[p.i]+" (%)"),"Ada lampiran (%)","Tanpa lampiran","Uraian terisi (%)"],quality);
  const statuses=["Total","Selesai","Belum selesai","Perlu cek"];
  const values=row=>row.slice(1).map(c=>c.value);
  function complaintRow(id,label){
    const status=["done","open","review"].map(s=>cell("case/"+id+"/"+s));
    const total=cell("case/"+id+"/total","count",999999999,whole(status.map(c=>c.value)));
    return [label,total,...status];
  }
  const names=["Polda","Polres","QW 1.14","QW 6.1","QW 6.3"];
  const cases=["polda","polres","1.14","6.1","6.3"].map((id,i)=>complaintRow(id,names[i]));
  const areaCases=areas.map(a=>complaintRow("unit/"+a,a));
  function derive(target,rows,label){
    for(const [k,field] of target.slice(1).entries()){
      const sum=whole(rows.map(r=>r[k+1].value));
      if(sum!=null&&!field.bad){
        if(field.value==null)field.auto=field.value=sum;
        else check(field.value,sum,label+" berbeda pada kolom "+statuses[k]+".");
      }
    }
  }
  derive(cases[1],areaCases,"Rekap Polres dan rincian satuan");
  const totals=complaintRow("all","Jumlah");
  derive(totals,cases.slice(0,2),"Jumlah keluhan dan rincian tingkat");
  derive(totals,cases.slice(2),"Jumlah keluhan dan rincian program");
  for(const row of [totals,...cases,...areaCases]){
    const [total,...status]=values(row),known=status.filter(x=>x!=null);
    if(total==null&&known.length===3&&!row[1].bad)row[1].auto=row[1].value=whole(known);
    if(total!=null&&known.length){
      const gap=total-whole(known);
      if(gap<0||gap>0&&known.length>=2)warnings.add(row[0]+" · Selisih "+Math.abs(gap)+" antara total keluhan dan status yang diisi.");
    }
  }
  grid("cases","04 13 Keluhan","Keluhan masyarakat","Isi rekap gabungan atau rincian per tingkat dan program. Kedua rincian dibandingkan secara terpisah. Selisih tidak otomatis diberi status.",
    ["Uraian",...statuses],[totals,...cases]);
  const confirmed=["yes","no","unknown"].map(s=>cell("confirm/"+s));
  check(whole(confirmed.map(c=>c.value)),cases[1][2].value,"Jumlah konfirmasi berbeda dari keluhan Polres yang selesai.");
  grid("cases","14 Konfirmasi","Konfirmasi pelapor","Khusus keluhan Polres yang sudah selesai. Pisahkan yang belum terkonfirmasi dan yang belum diketahui.",
    ["Satuan","Sudah","Belum","Belum diketahui"],[["Polres",...confirmed]]);
  grid("cases","13 Per Polres","Keluhan per Polres","Isi bila perlu peringkat dan daftar Polres tuntas. Tanda kosong tidak dianggap sudah selesai.",
    ["Polres",...statuses],areaCases,true);
  const complete=cell("consistent","count",areas.length,numComplete);
  if(full)grid("cases","14 Konsistensi","Polres lengkap di periode berjalan","Hitung satuan yang melapor pada ketiga kode setiap hari penuh dalam periode terakhir.",
    ["Periode","Polres lengkap"],[["Periode "+phaseNames[completed.at(-1).i],complete]]);
  const [t,done,open,review]=values(totals);
  const statusesText=open==null?null:num(open)+" belum selesai"+(review==null?"":", "+num(review)+" perlu cek");
  const mean=completed.length?averages[0].at(-2)?.value:null;
  const jamNow=quality.slice(2).filter(r=>r[periods.length].value!=null).map(r=>r[0]+" "+percent(r[periods.length].value)).join(", ");
  const actions=[
    ["Penyelesaian keluhan",statusesText,"Seluruh keluhan selesai dan status diperbarui","Bidpropam dan Sipropam"],
    ["Hasil kepada pelapor",confirmed[1].value==null?null:num(confirmed[1].value)+" belum dikonfirmasi","Seluruh pelapor menerima hasil","Sipropam Polres"],
    ["Konsistensi 6.1–6.3",full&&complete.value!=null?complete.value+" dari 39 Polres lengkap":null,"39 Polres lengkap setiap hari","Sipropam Polres"],
    ["Kegiatan 1.14",mean==null?null:num(mean)+" per hari",null,"Polda, Polres dan Polsek"],
    ["Jam selesai",jamNow||null,"Jam selesai dan uraian hasil terisi","Pengisi laporan"]
  ];
  grid("cases","14 Sasaran","Tindak lanjut menuju hari ke-100","Sesuaikan kondisi, sasaran dan pelaksana dengan arahan terakhir. Kosongkan untuk kembali ke hasil perhitungan atau teks acuan.",
    ["Langkah","Kondisi terakhir","Sasaran 22 Januari 2027","Pelaksana"],actions.map(([name,...cols],i)=>[name,...cols.map((v,j)=>cell("action/"+i+"/"+j,"text",250,v))]),true);
  const tables=[];
  for(const g of grids){
    const rows=g.rows.map(row=>row.map(c=>c&&typeof c==="object"?(c.kind==="percent"?percent(c.value):c.value):c));
    if(g.rank)rows.sort((a,b)=>(b[4]??-1)-(a[4]??-1)||a[0].localeCompare(b[0],"id"));
    g.table={view:g.view,sheet:g.sheet,title:g.title,note:"Isian manual · "+displayStamp(stamp)+". "+g.note,rows:[g.head,...rows]};
    if(g.rows.some(row=>row.some(c=>c?.id&&c.value!=null&&(c.kind!=="text"||raw[c.id])))||
       g.sheet==="14 Sasaran"&&actions.some(row=>row[1]!=null))tables.push(g.table);
  }
  const openUnits=areaCases.filter(row=>row[3].value>0).sort((a,b)=>b[3].value-a[3].value||a[0].localeCompare(b[0],"id"));
  const clearUnits=areaCases.filter(row=>row[1].value>0&&row[1].value===row[2].value&&!row[3].value&&!row[4].value);
  if(openUnits.length)tables.push({sheet:"13 Sisa keluhan",title:"Sisa keluhan terbanyak",note:"Hingga sepuluh Polres berdasarkan isian manual.",rows:[["Polres","Belum selesai"],...openUnits.slice(0,10).map(r=>[r[0],r[3].value])]});
  if(clearUnits.length)tables.push({sheet:"13 Tuntas",title:"Seluruh keluhan selesai",note:"Berdasarkan jumlah dan penyelesaian manual.",rows:[["Polres","Selesai"],...clearUnits.map(r=>[r[0],r[2].value])]});
  return {grids,cells,tables,warnings:[...warnings],invalid,hasData:[...cells.keys()].some(id=>String(raw[id]??"").trim()),
    stats:periodTotals.map(r=>[r[0],r.at(-1).value]),cases:statuses.map((s,i)=>[s,[t,done,open,review][i]])};
}
