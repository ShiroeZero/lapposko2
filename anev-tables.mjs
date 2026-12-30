import {codes,levels,change,dayDate} from "./anev.mjs?v=anev-20261230";
import {displayDate,displayStamp} from "./complaints.mjs?v=manual-20261230";

export const annualLabels=["Dumas Polda","Dumas Polres","Dumas melalui QR Code","Disiplin Polda","Disiplin Polres","KKEP Polda","KKEP Polres"];
const sum=(...v)=>v.includes(null)?null:v.reduce((a,b)=>a+b,0);
const round=v=>v==null?null:Math.round(v*100)/100;
const pct=v=>v==null?null:round(v).toLocaleString("id-ID")+"%";
export const fmt=v=>v==null?"–":typeof v==="number"?v.toLocaleString("id-ID"):String(v);
export function annualTable(annual){
  const metrics=annual.map(([a,b,q,c,d,e,f])=>[a,b,sum(a,b),q,c,d,sum(c,d),e,f,sum(e,f),sum(c,e),sum(d,f),sum(c,d,e,f)]);
  const names=["Dumas Polda","Dumas Polres","Jumlah Dumas","Dumas melalui QR Code","Disiplin Polda","Disiplin Polres","Jumlah Disiplin","KKEP Polda","KKEP Polres","Jumlah KKEP","Pelanggaran Polda","Pelanggaran Polres","Jumlah pelanggaran"];
  return [["Uraian","2025","2026","Selisih","Perubahan"],...names.map((name,i)=>{
    const [a,b]=metrics.map(v=>v[i]);
    return [name,a,b,a==null||b==null?null:b-a,pct(change(a,b))];
  })];
}
export function annualWarnings(annual){
  const issues=[];
  annual.forEach(([a,b,q,...rest],i)=>{
    if([a,b,q,...rest].includes(null))issues.push("Data "+(2025+i)+" belum lengkap.");
    if(a!=null&&b!=null&&q!=null&&q>a+b)issues.push("Jumlah aduan QR Code "+(2025+i)+" melebihi total Dumas.");
  });
  return issues;
}
const phaseLabel=p=>p.through>=p.from?"Hari "+p.from+"–"+p.through:"Belum mulai";
const range=p=>p.n?displayDate(dayDate(p.from))+" – "+displayDate(dayDate(p.end)):"Belum ada hari penuh";
function ranked(p){
  return [["Satuan","6.1","6.2","6.3","Jumlah"],...p.ranking.map(r=>[r.name,...r.counts,r.sum])];
}
export const qualityHeader=["Program","Jam selesai 1–30","31–60","61–100","Ada lampiran","Tanpa lampiran","Lampiran tak diketahui"];
export function dataset(model,annual,issues=[]){
  const result=[];
  const push=(id,view,sheet,title,note,rows,extra={})=>result.push({id,view,sheet,title,note,rows,...extra});
  push("annual","annual","04 Program 5","Perbandingan dua tahun","QR Code sudah termasuk Dumas. Persentase tidak dihitung jika angka pembanding nol.",annualTable(annual));
  if(model){
    const {stats,audit,phases,all,complaints:c}=model;
    const current=phases.findLast(p=>p.n>0);
    push("totals","summary","06 Rekap","Kegiatan per periode","Total s.d. "+displayStamp(model.cutoff)+". Periode berjalan mencakup kegiatan pada tanggal rekap.",[
      ["Program",...phases.map(phaseLabel),"Total kegiatan","Laporan utama"],
      ...codes.map(code=>["QW "+code,...phases.map(p=>p.values[code].total),stats[code].total,stats[code].main])
    ]);
    push("levels","summary","06 Tingkat","Cakupan per tingkat","Periksa seluruh pelaksana, termasuk Samapta, Lantas, Intelkam serta Itwasda atau Siwas. Tanda pisah berarti data tidak teramati atau belum dapat dihitung.",[
      ["Program",...levels],...codes.map(code=>["QW "+code,...stats[code].levels])
    ]);
    push("audit","summary","Pemeriksaan","Pemeriksaan kegiatan","Satu kegiatan dihitung per ID laporan dan nomor kegiatan pada programnya. Laporan utama dihitung terpisah.",[
      ["Keterangan","Hasil"],["Batas rekap",displayStamp(model.cutoff)],["Tanggal penuh terakhir",model.full?displayDate(dayDate(model.full)):null],
      ["Waktu lapor terakhir dalam cakupan",model.latest?displayStamp(model.latest):null],["Cakupan keluhan",model.complaintScope],["Baris kegiatan terhitung",model.total],["ID laporan utama unik",model.main],
      ["Tertolak",audit.rejected],["Status tidak dikenal",audit.unknown],["Identitas atau tanggal tidak valid",audit.invalid],
      ["Di luar batas rekap",audit.outside],["Duplikat identik",audit.duplicate],["Identitas dengan data berbeda",audit.conflict],
      ...issues.map(x=>["Periksa",x])
    ]);
    push("average","phases","10 Rata-rata","Rata-rata kegiatan per hari","Pembagi per periode adalah "+phases.map(p=>p.n).join(" / ")+" hari penuh. Perubahan membandingkan dua periode terakhir yang sudah memiliki hari penuh.",[
      ["Program","Periode I","Periode II","Periode III","Perubahan"],
      ...codes.map(code=>{
        const avg=phases.map(p=>p.values[code].mean),i=phases.indexOf(current);
        return ["QW "+code,...avg.map(round),pct(change(avg[i-1],avg[i]))];
      })
    ]);
    for(const [index,p] of phases.entries()){
      if(p.through<p.from)continue;
      const name="0"+(7+index);
      const note=range(p)+(p.covered?" · "+p.n+" hari penuh.":" · Cakupan hari penuh belum tersedia.");
      push("phase"+index,"phases",name+" Polres","Periode "+(index+1)+" · "+phaseLabel(p),note+
        (p.complete!=null?" "+p.complete+" dari "+p.ranking.length+" Polres tercatat pada ketiga kode setiap hari.":""),ranked(p),{period:p});
      push("daily"+index,"phases",name+" Harian","Kegiatan harian periode "+(index+1),note,[
        ["Tanggal",...codes.map(c=>"QW "+c)],...model.days.slice(p.from-1,p.end).map(d=>[displayDate(d.date),...codes.map(c=>d.counts[c])])
      ],{fold:true});
    }
    push("all","phases","11 Konsistensi","Konsistensi "+all.ranking.length+" Polres",range(all)+". Satu tanggal per kode per Polres, tanpa laporan Polsek. Warna merah menandai catatan di bawah 60% hari penuh. Maksimum "+all.n*3+" untuk tiga kode.",ranked(all),{period:all});
    push("quality","quality","12 Kelengkapan","Jam selesai dan bukti dukung","Persentase menggunakan baris dengan nilai yang dapat diperiksa. Angka nol pada jumlah lampiran dihitung tanpa bukti. Nilai yang tidak diketahui dipisahkan.",[
      qualityHeader,...codes.map(code=>{
        const q=stats[code].proof;
        return ["QW "+code,...phases.map(p=>pct(p.values[code].end.pct)),pct(q.pct),q.no+q.yes?q.no:null,stats[code].total?q.unknown:null];
      })
    ]);
    push("fields","quality","12 Rincian","Rincian isian","Kolom uraian hanya diperiksa jika tersedia. Isi dan relevansi bukti tetap perlu ditinjau.",[
      ["Program","Isian","Ada","Kosong","Tak diketahui"],...codes.flatMap(code=>[["Jam selesai","end"],["Lampiran","proof"],["Uraian hasil","detail"]].map(([name,k])=>{
        const q=stats[code][k];
        return ["QW "+code,name,q.yes+q.no?q.yes:null,q.yes+q.no?q.no:null,stats[code].total?q.unknown:null];
      }))
    ]);
    if(c){
      const {totals:t,confirm:f}=c;
      push("cases","cases","04 13 Keluhan","Keluhan masyarakat",model.complaintScope+". "+c.source+" Status Perlu cek dipisahkan dari Belum selesai.",[
        ["Uraian","Total","Selesai","Belum selesai","Perlu cek"],["Jumlah",t.total,t.done,t.open,t.review],
        ...c.table.slice(1).map(([label,...ns])=>[label,...ns.map(n=>n==="–"?null:Number(n.replaceAll(".",""))),...(ns.length===3?[ns[0]==="–"?null:0]:[])])
      ]);
      push("ranking","cases","13 Sisa keluhan","Sisa keluhan terbanyak","Maksimal sepuluh Polres dengan keluhan berstatus Belum selesai.",[
        ["Polres","Belum selesai"],...c.ranking.map(r=>[r.name,r.value])
      ]);
      push("cleared","cases","13 Tuntas","Seluruh keluhan selesai",c.cleared.length+" Polres. Satuan tanpa referensi tidak dihitung tuntas.",[
        ["Polres"],...c.cleared.map(n=>[n])
      ],{fold:true});
      push("confirm","cases","14 Konfirmasi","Konfirmasi pelapor di Polres","Hanya keluhan yang sudah selesai. Kolom Konfirmasi pelapor mengikuti tindak lanjut terakhir sampai batas rekap.",[
        ["Sudah","Belum","Belum dapat dipastikan"],[f.yes,f.no,f.unknown]
      ]);
    }
    const now=current?.values["1.14"].mean,prev=phases[phases.indexOf(current)-1]?.values["1.14"].mean;
    const state=c?"Polda "+fmt(c.polda)+", Polres "+fmt(c.polres)+", perlu cek "+fmt(c.totals.review):null;
    push("targets","cases","14 Sasaran","Tindak lanjut menuju hari ke-100","Sasaran mengikuti materi acuan. Konfirmasi kembali target dan pelaksana kepada penanggung jawab.",[
      ["Langkah","Kondisi terakhir","Sasaran 22 Januari 2027","Pelaksana"],
      ["Penyelesaian keluhan",state,"Seluruh keluhan selesai dan status diperbarui","Bidpropam dan Sipropam"],
      ["Hasil kepada pelapor",c?c.confirm.no+" belum dikonfirmasi, "+c.confirm.unknown+" belum dapat dipastikan":null,"Seluruh pelapor menerima hasil","Sipropam Polres"],
      ["Konsistensi 6.1–6.3",current?.complete!=null?current.complete+" dari "+all.ranking.length+" Polres selama "+current.n+" hari penuh":null,"39 Polres lengkap setiap hari","Sipropam Polres"],
      ["Kegiatan 1.14",now!=null?fmt(round(now))+" per hari":null,prev!=null?"Acuan periode sebelumnya "+fmt(round(prev))+" per hari":"Tinjau acuan periode sebelumnya","Polda, Polres dan Polsek"],
      ["Jam selesai",current?["6.2","6.3"].map(code=>code+" ("+fmt(pct(current.values[code].end.pct))+")").join(", "):null,"Jam selesai dan uraian hasil terisi","Pengisi laporan"]
    ]);
  }
  return result;
}
export function excelBytes(XLSX,tables,notes){
  const wb=XLSX.utils.book_new();
  for(const table of [{sheet:"Baca dahulu",title:"Bahan Anev Program Prioritas",note:"Gunakan hasil sesuai cakupan file. Tanda pisah berarti data tidak tersedia.",rows:notes.map(n=>[n])},...tables]){
    const rows=[[table.title],[table.note],[],...table.rows.map(r=>r.map(v=>v==null?"–":v))];
    const sheet=XLSX.utils.aoa_to_sheet(rows);
    sheet["!cols"]=table.rows[0].map((_,i)=>({wch:Math.min(i?48:55,Math.max(16,...table.rows.map(row=>fmt(row[i]).length+3)))}));
    XLSX.utils.book_append_sheet(wb,sheet,table.sheet);
  }
  return XLSX.write(wb,{bookType:"xlsx",type:"array",compression:true});
}
