// MONQW LAPHAR - mesin pembanding, tanpa server dan tanpa menyimpan file pengguna.
export const DEFAULT_RULES = Object.freeze({
  polda: "1.5 1.6 1.10 1.13 1.14 2.2 2.3 2.4 3.1 3.3 5.3 5.4 6.2 7.1 7.2 7.4 8.2",
  polres: "1.5 1.6 1.9 1.10 1.11 1.13 2.1 2.2 2.3 2.4 3.1 3.2 3.3 4.1 4.2 4.3 4.4 5.1 5.2 5.3 5.4 6.1 6.2 6.3 7.1 7.2 7.4 8.2 8.3",
  polsek: "1.5 1.6 1.9 1.10 3.1 3.2 4.1 4.2 4.3 4.4 5.1 5.2 5.3 5.4 7.1 7.2 7.3 7.4 8.2"
});
// Acuan DIINFERENSIKAN dari contoh pengingat 11/12/2026; BUKAN jukrah resmi.
// 1.14 pada Polsek bersifat kontekstual, sehingga tidak dinyalakan untuk semua Polsek.

export function compareCode(a, b) {
  const aa = a.split(".").map(Number), bb = b.split(".").map(Number);
  return (aa[0] - bb[0]) || (aa[1] - bb[1]);
}
export function parseCodes(value) {
  const found = String(value || "").match(/(?:QW\s*)?[1-8]\s*[.]\s*[0-9]{1,2}/gi) || [];
  return [...new Set(found.map(v => v.replace(/QW\s*/ig, "").replace(/\s/g, "")))].sort(compareCode);
}
export function normalizeCode(value) {
  return parseCodes(value)[0] || "";
}
export function normalizeDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.getFullYear() + "-" + String(value.getMonth()+1).padStart(2, "0") + "-" + String(value.getDate()).padStart(2,"0");
  }
  const s = String(value || "").trim();
  const iso = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (iso) return iso[1] + "-" + iso[2].padStart(2,"0") + "-" + iso[3].padStart(2,"0");
  const local = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  return local ? local[3] + "-" + local[2].padStart(2,"0") + "-" + local[1].padStart(2,"0") : "";
}
function norm(value) { return String(value || "").trim().replace(/\s+/g," "); }
function key(id) {
  // Nama Polsek bisa sama di beberapa Polres. Identitas harus mencakup Polres induk.
  // Contoh: Polsek Gondang ada di lebih dari satu Polres.
  const parent = id.level === "polsek" ? norm(id.polres).toLowerCase() + "|" : "";
  return id.level + "|" + parent + norm(id.name).toLowerCase();
}
function levelOf(value) {
  const s = norm(value).toLowerCase();
  if (s === "polda") return "polda";
  if (s === "polres" || s === "polresta" || s === "polrestabes") return "polres";
  if (s === "polsek") return "polsek";
  return "";
}
function get(row, names) {
  for (const n of names) if (row[n] !== undefined && row[n] !== null) return row[n];
  return "";
}
function getUnitIdentity(row) {
  const level = levelOf(get(row,["Tingkat","tingkat","Level"]));
  const name = norm(get(row,["Satuan","satuan","Nama Satuan"]));
  const polres = norm(get(row,["Polres","polres","Induk Polres"]));
  const polsek = norm(get(row,["Polsek","polsek"]));
  const polda = norm(get(row,["Polda","polda"])) || "Polda Jawa Timur";
  if (level === "polda") return {level, name: name || polda, polres:"",polda};
  if (level === "polres") return {level, name: name || polres, polres:polres || name,polda};
  if (level === "polsek") return {level, name: name || polsek, polres,polda};
  return {level:"",name:"",polres:"",polda};
}
function sortByName(a,b) { return a.name.localeCompare(b.name,"id",{sensitivity:"base"}); }

export function analyze({dataRows, rosterRows = [], date, rules = DEFAULT_RULES}) {
  if (!Array.isArray(dataRows)) throw new Error("Sheet Data tidak tersedia.");
  const dates = [...new Set(dataRows.map(r=>normalizeDate(get(r,["Tanggal kegiatan","Tanggal Kegiatan","Tanggal"]))).filter(Boolean))].sort();
  const selectedDate = date || dates.at(-1) || "";
  if (!selectedDate) throw new Error("Kolom 'Tanggal kegiatan' tidak ditemukan atau kosong.");
  const reference = {
    polda: parseCodes(rules.polda), polres: parseCodes(rules.polres), polsek: parseCodes(rules.polsek)
  };
  const units = new Map();
  let hasRoster = false;
  function upsert(id) {
    if (!id.level || !id.name) return null;
    const k = key(id);
    if (!units.has(k)) units.set(k,{...id, codes:new Set(), ids:new Set(), rows:0, missing:[]});
    return units.get(k);
  }
  for (const row of rosterRows) {
    const id = getUnitIdentity(row);
    if (upsert(id)) hasRoster = true;
  }
  // Semua satuan yang benar-benar melaporkan juga harus masuk hitungan.
  for (const row of dataRows) upsert(getUnitIdentity(row));
  let selectedRows=0, unknownRows=0, latest="";
  dataRows.forEach((row,i)=>{
    if (normalizeDate(get(row,["Tanggal kegiatan","Tanggal Kegiatan","Tanggal"])) !== selectedDate) return;
    selectedRows++;
    const u = upsert(getUnitIdentity(row));
    if (!u) {unknownRows++;return;}
    const code = normalizeCode(get(row,["Kode","kode","Subkode","Sub Kode"]));
    if (code) u.codes.add(code);
    const id = norm(get(row,["ID laporan utama","ID Laporan Utama","ID laporan"]));
    u.ids.add(id || ("row-" + i));
    u.rows++;
    const at = norm(get(row,["Tanggal lapor (WIB)","Tanggal lapor","Waktu lapor"]));
    if (at && at > latest) latest = at;
  });
  for (const u of units.values()) {
    u.reportCount = u.ids.size;
    u.missing = reference[u.level].filter(c=>!u.codes.has(c));
    u.reported = [...u.codes].sort(compareCode);
  }
  const polda = [...units.values()].filter(u=>u.level==="polda").sort(sortByName);
  const polres = [...units.values()].filter(u=>u.level==="polres").sort(sortByName);
  const polsek = [...units.values()].filter(u=>u.level==="polsek").sort(sortByName);
  const children = new Map();
  for (const u of polsek) {
    const k = u.polres.toLowerCase();
    if (!children.has(k)) children.set(k,[]);
    children.get(k).push(u);
  }
  for (const list of children.values()) list.sort(sortByName);
  const warnings=[];
  if (!hasRoster) warnings.push("Tidak ada sheet 'Satuan tanpa laporan': satuan yang belum mengirim apa pun tidak dapat diidentifikasi lengkap.");
  if (dates.length > 1) warnings.push("File berisi beberapa tanggal; daftar satuan diambil dari roster file, laporan dihitung hanya untuk tanggal pilihan.");
  if (unknownRows) warnings.push(unknownRows + " baris tidak memiliki Tingkat/Satuan yang dapat dikenali.");
  if (!polda.length) warnings.push("Tidak ditemukan entri tingkat Polda dalam file.");
  if (polres.length !== 39) warnings.push("Terdeteksi " + polres.length + " Polres, berbeda dari acuan 39. Periksa daftar satuan pada Excel.");
  return {
    date:selectedDate,dates,latest,selectedRows,reference,hasRoster,warnings,
    polda,polres,polsek,children,
    stats:{
      poldaMissing:polda.reduce((n,u)=>n+u.missing.length,0),
      polresNoReport:polres.filter(u=>u.reportCount===0).length,
      polsekNoReport:polsek.filter(u=>u.reportCount===0).length,
      polresMissing:polres.filter(u=>u.missing.length>0).length,
      polsekMissing:polsek.filter(u=>u.missing.length>0).length
    }
  };
}
function formatDate(iso) {
  const d = new Date(iso+"T00:00:00Z");
  if(Number.isNaN(d.getTime())) return iso;
  const weekday = new Intl.DateTimeFormat("id-ID",{weekday:"long",timeZone:"UTC"}).format(d);
  const full = new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"}).format(d);
  return weekday + ", " + full;
}
function head(result) {
  const time = (result.latest.match(/(\d{2}:\d{2})(?::\d{2})?/) || [,"tidak tersedia"])[1];
  return "Mohon izin mengingatkan Komandan.\n\nBerdasarkan data pelaporan Quick Wins (QW 1 s.d. QW 8) hari " + formatDate(result.date) + ", hingga laporan terakhir pukul " + time + " WIB, berikut rincian yang belum tercatat melaporkan subkode kegiatan berdasarkan pembanding sementara:";
}
const foot = "\n\nMohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.";
function listMissing(u) {
  return u.missing.length ? "(" + u.missing.join(" ") + ")" : "— seluruh subkode pembanding sudah tercatat";
}
export function generatePolda(result) {
  return head(result) + "\n\nTINGKAT POLDA JAWA TIMUR\n\n" +
    (result.polda.length ? result.polda.map(u=>u.name+" "+listMissing(u)).join("\n") : "Data tingkat Polda tidak ditemukan.") +
    foot + "\n\nCatatan: pembanding masih perlu validasi sesuai jukrah dan periode; 'belum tercatat' bukan berarti kegiatan tidak dilaksanakan.";
}
export function generatePolres(result, selectedPolres="") {
  const filtered = selectedPolres ? result.polres.filter(u=>u.name===selectedPolres) : result.polres;
  const blocks = filtered.map((u,i)=>{
    const polsek = result.children.get(u.name.toLowerCase()) || [];
    const details = polsek.map(s=>"• "+s.name+" "+listMissing(s)+(s.reportCount===0?" — belum ada laporan sendiri":"")).join("\n");
    return (i+1)+". "+u.name+" "+listMissing(u)+(u.reportCount===0?" — belum ada laporan sendiri":"")+(details?"\n"+details:"");
  });
  return head(result) + "\n\nPOLRES DAN POLSEK JAJARAN POLDA JAWA TIMUR\n\n" +
    (blocks.join("\n\n") || "Data Polres tidak ditemukan.") +
    foot + "\n\nCatatan: subkode pembanding bersifat sementara; laporan Polres sendiri dan Polsek tidak digabung. Data kosong harus dikonfirmasi kepada satuan terkait.";
}
