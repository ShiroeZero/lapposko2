# HANDOVER — LAPHAR Monitoring QW

> **Pembaruan:** 13 Desember 2026 (WIB)  
> **Repository aktif:** https://github.com/ShiroeZero/lapposko2  
> **Website:** https://shiroezero.github.io/lapposko2/  
> **Branch:** `main`  
> **Status saat handover:** tiga narasi sudah tersedia; PWA Android, mode malam, favicon/ikon, dan tata letak mobile sudah diterapkan. **Pekerjaan pembandingan Minggu, 13/12/2026 masih tertunda.**  
> **Aturan paling penting:** **JANGAN mengubah redaksi dua narasi Satker Polda dan Polres–Polsek yang sudah disetujui tanpa permintaan eksplisit pengguna. Jangan mengarang kekurangan atau kewajiban pelaporan.**

## 1. Tujuan proyek

LAPHAR memproses satu file Excel ekspor Posko Quick Wins untuk memantau laporan tingkat Polda, Polres, dan Polsek di Jawa Timur. Tiga keluaran:

1. **Narasi kegiatan Quick Wins** berdasarkan tanggal kegiatan pilihan (`schedule.mjs`).
2. **Narasi pengingat Satker Polda** (`core.mjs`).
3. **Narasi pengingat Polres dan Polsek jajaran** (`core.mjs`).

Tampilan ditujukan terutama untuk **HP Android**, tetap nyaman di desktop. Narasi dapat disalin langsung ke WhatsApp atau diunduh sebagai TXT. Status satuan dapat difilter dan diekspor menjadi CSV.

Tidak ada backend, login, VPS, atau database pada proyek ini. Excel dibaca di browser menggunakan SheetJS dari CDN. **Jangan unggah data laporan internal atau isi Excel operasional ke repository publik.**

## 2. Keputusan pengguna yang wajib dipertahankan

- **Dua narasi satuan sudah dianggap benar.** Format natural, singkat, formal, dan siap dikirim; jangan sisipkan bahasa AI/penjelasan mesin seperti “subkode”, “file sumber”, “pembanding”, atau catatan teknis **di dalam** narasi satuan.
- Narasi Polres memakai nomor `1.`, `2.`, dst.; setiap Polsek memakai **strip biasa `- `**, bukan `* `. Kode yang tidak tercatat ditulis dalam kurung dengan spasi: `- Polsek Contoh (1.14 3.1)`.
- Kelompok yang **tidak memiliki kekurangan teramati** tidak perlu ditampilkan pada narasi pengingat. Polres tetap boleh hadir sebagai induk bila masih ada Polsek di bawahnya yang perlu ditampilkan.
- Label `— belum ada laporan sama sekali` diberikan hanya jika ketidakadaan laporan sendiri terverifikasi; bedakan “tidak ada laporan” dari “tidak ada kode tertentu”.
- Penutup narasi satuan **jangan diganti**:
  
  `Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.`

- Jangan mengubah file Excel asli; jangan menggabungkan **laporan sendiri** dengan **laporan jajaran**; jangan mencampurkan laporan dari tanggal berbeda saat pengguna memilih satu tanggal.
- Pengguna ingin dashboard **mudah dibaca** dan tidak berisi promosi teknis seperti “Gratis”, “Tanpa VPS”, “Lokal di browser”. Istilah teknis boleh ada pada dokumentasi/pemeriksaan internal, bukan narasi WhatsApp.
- Tema gelap/terang: **tombol ikon saja saat idle**; pada desktop, hover/fokus bisa memunculkan teks, sedangkan pada HP tetap ikon kecil.
- **JANGAN tampilkan tombol “Instal App” di website.** PWA tetap dapat dipasang melalui menu Chrome Android.
- Ikon aplikasi/favicon kini berupa dokumen laporan dengan tanda centang; jangan kembali ke placeholder “QW” tanpa permintaan.
- Jika perlu redesign dashboard, **jangan ubah mesin hitung atau tiga narasi** secara tidak sengaja.

## 3. Struktur repository dan tanggung jawab

| File | Tanggung jawab |
| --- | --- |
| `index.html` | Kerangka halaman, tiga blok narasi, tab, unggah Excel, tabel/status, link manifest/favicon. |
| `style.css` | Desain responsif, tabel-kartu mobile, mode malam, tombol tema ikon-only. |
| `app.js` | Pembacaan Excel; state aplikasi; pemilihan tanggal; UI; salin/unduh; status/CSV; service-worker registration. |
| `core.mjs` | Analisis baris laporan, satuan dan jajaran, kode teramati, pembanding, dua narasi satuan. |
| `schedule.mjs` | Narasi kegiatan dari kode/nama kegiatan yang ditemukan di Excel pada tanggal pilihan, klasifikasi frekuensi yang teramati. |
| `manifest.webmanifest` | Metadata PWA, display standalone, start URL `/lapposko2/`, ikon aplikasi. |
| `sw.js` | Cache shell aplikasi; tidak menyimpan file Excel atau hasil analisis pengguna. |
| `icons/` | `favicon.svg`, `favicon-32.png`, `favicon.ico`, `icon-192.png`, `icon-512.png`. |
| `tests/` | Tes sintetik untuk mesin, UI mobile, jadwal, dan PWA. |
| `.github/workflows/verify.yml` | GitHub Actions: Node.js 22, `node --test`. |
| `README.md` | Dokumentasi umum (sebagian bagian masih perlu diperbarui; lihat catatan di bawah). |

**Catatan maintenance:** saat menambah/mengubah modul, sinkronkan query `?v=...` pada `index.html`, impor `app.js`, daftar shell pada `sw.js`, dan tes yang mengikat versi aset. Perbarui versi `SHELL_CACHE` bila perlu agar PWA Android tidak menampilkan berkas lama. Perubahan yang lalu sempat menyebabkan CI gagal karena harapan versi aset di tes berbeda dari kode aktual.

## 4. Cara membaca Excel — perilaku yang saat ini terimplementasi

`app.js::parseFile(file)`:

1. Menerima `.xlsx` atau `.xls`, memuat SheetJS ketika dibutuhkan.
2. Sheet wajib: `Data`; kolom wajib: **`Tanggal kegiatan`**, **`Satuan`**, **`Tingkat`**, **`Kode`**.
3. Sheet pendukung bila ada: **`Satuan tanpa laporan`** (roster seluruh unit beserta angka rekap) dan **`Ringkasan satuan`** (pembanding hitungan).
4. `sheet_to_json` memakai `defval:""`, `raw:false`, `blankrows:false`; data sumber tidak ditimpa.
5. `core.mjs::analyze` menentukan tanggal yang tersedia, mengelompokkan satuan menurut jenjang dan Polres induk, serta menghitung:
   - **Laporan sendiri**: banyaknya `ID laporan utama` unik untuk satuan tersebut.
   - **Baris sendiri**: banyaknya baris kegiatan untuk satuan tersebut; satu ID bisa muncul dalam lebih dari satu baris.
   - **Laporan jajaran**: laporan sendiri ditambah laporan bawahan; untuk Polsek biasanya sama dengan sendiri.
   - **Kode tercatat**: kode yang muncul pada laporan sendiri satuan di tanggal pilihan.
   - **Kode belum tercatat** (`notObserved`): kode pada kumpulan pembanding yang tidak ditemukan pada satuan itu.
6. `0` adalah angka valid; nilai **kosong**, **tidak tersedia**, dan **tidak valid** berbeda. Jangan samakan semuanya dengan nol.
7. Dua narasi satuan dihasilkan oleh `generatePolda` dan `generatePolres`. Hasil yang dipasang di dalam kurung adalah **kode tidak tercatat**, **bukan kode yang sudah masuk**.

**Pembanding `notObserved` yang aktif:**
- Polda: kode dari seluruh tingkat di sheet `Data` pada tanggal/cakupan yang dipilih.
- Polres: kode dari baris laporan tingkat Polres pada tanggal/cakupan tersebut.
- Polsek: kode dari baris laporan tingkat Polsek pada tanggal/cakupan tersebut.

**Peringatan semantik:** “belum tercatat” di atas hanya berarti **tidak ditemukan di laporan sendiri padahal kode tersebut terlihat pada bagian pembanding di Excel yang sama**. Ini **bukan pembuktian bahwa kode itu wajib dilaporkan oleh seluruh satuan**. “Sudah melapor” hanya berarti ada laporan masuk, **bukan seluruh QW sudah lengkap sesuai jukrah**.

## 5. Narasi kegiatan: IMPLEMENTASI AKTUAL dan batasannya

`schedule.mjs::getScheduleFromExcel(dateISO,dataRows)` kini:
- Memilih **baris `Data` untuk satu tanggal saja**; bila UI memilih “Semua tanggal”, `app.js` memakai tanggal kegiatan terbaru untuk narasi kegiatan.
- Mengambil **Kode** dan **Kegiatan**/`Nama kegiatan`, menggabungkan beberapa laporan dengan kode sama menjadi satu entri.
- Menampilkan seksi `PROGRAM MINGGUAN`, `PROGRAM HARIAN`, `PROGRAM BULANAN` hanya jika nama kegiatan atau kolom frekuensi/jadwal menunjukkan penanda eksplisit.
- Jika tidak ada penanda, mengelompokkan di **`KEGIATAN LAINNYA`**.
- Jam pembuka menggunakan **waktu pelaporan paling akhir yang ditemukan untuk tanggal itu**, jika tersedia.
- **Tidak lagi** menggunakan daftar tetap 29 program harian, jadwal mingguan hardcode, atau otomatis memasang tenggat umum 20.00 WIB dari contoh WhatsApp.
- Tidak otomatis menganggap kode yang pernah dilaporkan sebagai **kegiatan yang wajib dilaporkan hari ini**.

**Risiko terbuka penting:** sheet `Data` adalah **laporan kegiatan yang SUDAH masuk**, sedangkan contoh jadwal operasional Kelompok 3 adalah **kegiatan yang PERLU dilaporkan**, termasuk yang mungkin belum muncul dalam Excel. Keduanya belum tentu sama. Selisih narasi **tidak boleh langsung disebut bug, apalagi ditutup dengan mengarang kode/tenggat**. Pengguna menginginkan Excel sebagai acuan, tetapi perlu dicek apakah workbook baru menyediakan metadata jadwal di sheet lain, judul kegiatan, atau informasi lain yang bisa dipercaya. Jangan menjadikan ketiadaan kode di baris laporan sebagai bukti bahwa kode itu bukan kewajiban hari tersebut.

## 6. Pekerjaan tertunda paling baru — Minggu, 13/12/2026

**Status: BELUM DIKERJAKAN / BELUM DIKONKLUSIKAN.**

Pengguna akan membandingkan tiga sumber:
1. **Narasi jadwal Kelompok 3**, sudah dikirim dalam percakapan pada Minggu, 13/12/2026. Pembuka menyebut **hingga 07.00 WIB** dan tenggat umum **20.00 WIB**. Program mingguan adalah **QW 1.8 Minggu Kasih** (Agama Kristen, Katolik, Hindu, Budha, Konghucu), **hari Minggu**. Contoh juga mencantumkan **29 butir PROGRAM HARIAN** (QW 1.9 sampai QW 8.4 menurut daftar yang diberikan, bukan rentang numerik kontigu).
2. **Excel**: pengguna mengunggah `report-2026-12-13.xlsx` dan menyebut snapshot sekitar **11.41 WIB, 13 Desember 2026**. **File ini tidak disalin atau dipublikasikan ke repository.** Buka unggahan asli di percakapan atau minta pengguna mengunggah ulang pada sesi lanjutan bila tidak tersedia.
3. **Narasi yang dibuat aplikasi LAPHAR** pada file/tanggal sama: pengguna menyampaikan bahwa narasinya akan dikirim **sesudah** dua sumber pertama. **Belum diterima pada titik handover.**

**Saat narasi aplikasi diterima, urutan kerja:**
1. Baca file Excel **yang persis diunggah**, seluruh nama sheet, kolom, tanggal, kode, nama kegiatan, dan waktu terbaru. **Jangan menduga isi berdasarkan laporan 12 Desember atau ringkasan sebelumnya.**
2. Pisahkan analisis **jadwal Kelompok 3** dari **laporan yang masuk** dan **narasi aplikasi**; perhatikan waktu snapshot Kelompok 3 (`07.00`) versus Excel (`11.41`) agar perbedaan waktu tidak disalahartikan.
3. Cocokkan **QW 1.8 (Minggu Kasih)**: apakah ada di sumber Excel, bagaimana judulnya, dan bagaimana jadwal mingguan diwakili dalam file.
4. Cocokkan satu per satu 29 item harian, bagian judul, klasifikasi harian/mingguan/bulanan, jam, tenggat, serta penutup. Kelompokkan selisih menjadi **beda sumber, beda timestamp, metadata tidak tersedia, atau bug parser/generator**.
5. Jangan menyatakan Kelompok 3 membuat narasi **manual atau dengan AI** hanya dari gaya bahasanya; itu tidak bisa dibuktikan dari teks.
6. **Jangan mengubah narasi dua unit yang sudah disetujui.** Jika perbaikan diperlukan, prioritaskan hanya generator narasi kegiatan dan tes regresinya; minta keputusan hanya bila aturan pelaporan tidak dapat dipastikan dari Excel.
7. Tidak menulis laporan hasil perbandingan seolah-olah sudah dilakukan: saat handover ini, **narasi aplikasi yang akan dibandingkan belum diberikan**.

## 7. UI yang sudah ada dan arahan desain

- Mobile-first 320–760 px; ringkasan dan daftar status berupa kartu, tidak perlu scroll horizontal.
- Narasi kegiatan berada **di atas** dua tab narasi satuan.
- Panel daftar satuan dapat dibuka/tutup; Polsek yang perlu dicek terkelompok di bawah Polres induknya.
- Tabel status default `Belum lengkap saja`, halaman bertahap **40 satuan**; ekspor CSV tetap mengambil semua hasil filter.
- Pengguna meminta penjelasan dashboard **lebih manusiawi**: `Status sendiri` berarti ada/tidaknya laporan milik unit; `Laporan sendiri (Data)` adalah hitungan dari baris Data; `Nilai Excel sendiri` adalah angka dari sheet roster; `Status jajaran` dan `Laporan jajaran` mencakup bawahan. Pengguna menyatakan narasi sudah benar, tetapi penjelasan tabel membingungkan. **Penyederhanaan kartu/status masih berupa usulan, belum dilaksanakan.**
- Mode malam sudah memiliki palet kontras untuk kartu, textarea, tabel, dan tombol unggah. Pilihan disimpan dalam `localStorage` dengan key `laphar-theme`.
- Tombol tema di kanan atas **ikon-only** saat idle; hover/fokus desktop memunculkan label; HP tetap ikon. Ikon aplikasi/favicon menggunakan motif dokumen dan centang.
- **Tidak ada tombol Instal App di halaman** sesuai instruksi terbaru; pemasangan tetap melalui Chrome **⋮ → Tambahkan ke layar utama**.
- UI tidak boleh menampilkan label promosi “Gratis / Tanpa VPS / Lokal di browser” atau penjelasan panjang tentang perhitungan dalam narasi WhatsApp.

## 8. PWA dan cache

- `manifest.webmanifest` — `display: "standalone"`, `start_url` dan `scope` di `/lapposko2/`.
- `sw.js` mendaftarkan cache shell dengan nama `laphar-shell-v3-no-install-20261212`; menyediakan fallback offline untuk shell.
- PWA **tidak menyimpan file Excel pengguna ke service worker**; pembaca SheetJS masih memerlukan CDN saat pertama dipakai.
- Mengubah source tanpa memperbarui query versi/cache dapat membuat Chrome Android menampilkan halaman atau modul lama. Selalu periksa versi asset di `sw.js` dan jalankan tes.
- Untuk pemasangan: buka https://shiroezero.github.io/lapposko2/ melalui Chrome Android lalu menu `⋮` → `Tambahkan ke layar utama` / `Instal aplikasi`. **Jangan menambahkan tombol instal di header lagi.**

## 9. Testing, deployment, dan guardrails

Perintah pada checkout repo:

```sh
node --test
```

Tes di `tests/` menggunakan data **sintetik**. CI melalui `.github/workflows/verify.yml`; GitHub Pages menerbitkan branch utama. **Pada pemeriksaan sebelum penulisan handover**, commit `8b451d8beb2e471a8cfe384fae7f7bf497e075cb` memiliki **Verify LAPHAR QW: success** dan **Pages deployment: success**.

Sebelum commit perubahan berikutnya:
- [ ] Bandingkan perilaku dengan data yang benar-benar tersedia; jangan memalsukan angka, kode, waktu, dan status.
- [ ] Tes kasus Polsek yang tidak melapor, Polres lengkap dengan Polsek belum lengkap, Polsek dengan nama sama di Polres berbeda.
- [ ] Pastikan `Sudah` bukan berarti lengkap; bedakan laporan sendiri vs jajaran serta nol vs kosong.
- [ ] Jaga penomoran Polres dan **strip Polsek** di WhatsApp.
- [ ] Jangan menambahkan istilah teknis/penjelasan AI ke narasi yang sudah disetujui.
- [ ] Periksa tiga tombol narasi (salin/unduh) dan kode pada tanggal yang dipilih.
- [ ] Jalankan `node --test`; pastikan **semua tes lulus**.
- [ ] Periksa deploy Pages pada **commit terakhir**, jangan menganggap sukses sebelumnya berlaku untuk commit baru.
- [ ] Jangan memasukkan `.xlsx` operasional ke GitHub publik; gunakan data sintetis untuk regression tests.

## 10. Prioritas sesi berikutnya

1. **Terima narasi keluaran aplikasi LAPHAR untuk tanggal Minggu, 13/12/2026** dari pengguna.
2. Bandingkan dengan **Excel `report-2026-12-13.xlsx`** dan jadwal **Kelompok 3** yang sudah dikirim; buat tabel temuan berbukti, dengan perbedaan snapshot waktu dijelaskan.
3. Tentukan apakah ada cara yang sah untuk menurunkan jadwal wajib dari workbook, atau perlu dibedakan secara eksplisit antara **jadwal kewajiban** dan **aktivitas yang sudah masuk**.
4. Bila bug teridentifikasi, perbaiki *sekecil mungkin*, tambah tes regresi, deploy, dan verifikasi hasilnya. **Jangan menyentuh dua narasi satuan tanpa izin.**
5. Setelah logika jadwal benar, baru lanjutkan penyederhanaan istilah pada dashboard pemeriksaan (status sendiri, data/Excel sendiri, jajaran) **tanpa mengubah perhitungan**.

---

**Kontrak handover:** teruskan dari kode repository yang aktif, verifikasi kondisi terkini sebelum mengubah file, dan utamakan data Excel serta instruksi redaksi pengguna daripada asumsi pola atau gaya narasi.


---

## 15. Addendum audit dan status terkini — 15 Desember 2026 (WIB)

**Addendum ini mengesampingkan catatan historis yang menyebut pembandingan 13 Desember masih menunggu atau README lama masih berlaku.** Pemeriksaan narasi 15 Desember telah dibahas dalam percakapan; jangan menganggap angka audit dari percakapan telah menjadi aturan otomatis di kode.

### A. Sumber dan temuan

Operator memberi dua narasi untuk 15 Desember 2026 dan workbook `report-2026-12-15 (13.43).xlsx` (jangan masukkan file mentah ke repo). Narasi tools lain pada 13.40 WIB memakai pembanding sangat luas sampai menyebut QW 8.4 di hampir setiap satuan; narasi LAPHAR pada 13.42 WIB lebih terbatas oleh subkode yang teramati per jenjang. **Perbedaan 2 menit wajib disebut ketika membandingkan snapshot.** Tak satu pun metodologi boleh mengklaim ketidakpatuhan resmi tanpa matriks kewajiban.

**Tidak boleh menyimpulkan** bahwa tidak adanya laporan dari suatu kode pada semua Polsek membuktikan kode itu tidak wajib di Polsek. Ini hanya sinyal untuk menguji cakupan resmi. Angka dari pemeriksaan ad hoc harus diverifikasi ulang dari file yang sama sebelum diulang sebagai angka terkini.

### B. Bukti jadwal dari screenshot operator (belum otomatis diterapkan)

- Mingguan hari khusus: Senin QW 1.1, 1.2; Rabu 1.4; Kamis 1.3; Jumat 1.5, 1.6; Sabtu 1.7; Minggu 1.8.
- Mingguan hari bebas: 1.12 dan 1.13 (jadwal per kartu); ANEV menandai 4.1–4.3 `week` tetapi tab Posko menunjukkan 4.1–4.4 dalam kelompok Harian pada Polres/Polsek.
- Bulanan: 1.14 fleksibel (tampilan periode 7 Des 2026–3 Jan 2027), 2.1 minggu 1, 8.1 minggu 3, 3.4 minggu 4.
- Harian ditunjukkan oleh tab Polres dan Polsek berbeda cakupannya; 6.1–6.3 disebut harian oleh operator, namun `schedule.mjs` belum memasukkannya pada daftar `DAILY`.
- Kartu per-aktivitas 5.1–5.4 tidak mencantumkan jadwal eksplisit meskipun muncul dalam tab Harian Polres/Polsek; jangan samakan kedua bukti ini tanpa verifikasi target.
- Frekuensi belum pasti: 2.2–2.4, 3.1–3.3, 8.4. Konflik kebijakan: 4.1–4.4.

**Peringatan kode:** `schedule.mjs` pada pemeriksaan 15 Des masih memakai 4 harian (1.9,1.10,1.11,8.2), 8 mingguan hari khusus, 5 mingguan hari bebas (termasuk 4.1–4.3), bulanan 1.14 dan stage belum pasti 4.4/8.1. Ini belum mencerminkan semua screenshot baru. `core.mjs` masih menghitung kekurangan berdasarkan kode teramati pada tanggal/jenjang, bukan jendela kewajiban formal.

### C. Rencana teknis yang aman (BELUM DIKERJAKAN)

1. Desain matriks evidence-first terpisah (code × level × role × cadence × window × accepted status × source). Unknown/conflict sebagai nilai sah.
2. Uji kasus sintetis ketika target periodik telah dipenuhi pada hari lain, satuan tanpa laporan, batas mingguan/bulanan 7 Des–3 Jan, multi-subcode per ID, beda tanggal kegiatan/lapor, dan laporan tertolak.
3. Pisahkan hasil **not observed** dari hasil **verified due / verified overdue**; jangan ubah format output 2 & 3 tanpa instruksi operator.
4. Baru setelah validasi dengan operator serta CI hijau, terapkan matriks ke UI dan generator.

### D. Perubahan dokumentasi 15 Desember

- `LICENSE`: MIT License, copyright 2026 ShiroeZero (terbuka untuk penggunaan/pengubahan/redistribusi, tidak mencakup aset/data pihak ketiga).
- `GUARDRAILS.md`: aturan sumber, privasi, kelas jadwal, redaksi narasi, prosedur rilis.
- `README.md`: dipadatkan menjadi profil produk profesional, URL Pages yang benar, batasan saat ini dan roadmap yang jujur.

**Scope perubahan ini dokumentasi saja. Tidak boleh mengklaim klasifikasi lengkap atau penghitungan periodik telah diimplementasikan.**


---

## 16. Fitur kustomisasi narasi — 15 Desember 2026

**Permintaan operator:** (1) daftar ceklis seluruh 41 subkode Quick Wins untuk mengecualikan kode dari narasi pengingat; (2) mode pribadi **Hanya tampilkan Polres**, menghilangkan semua Polsek dari teks. Letakkan kontrol di bawah judul panel narasi pengingat.

**Implementasi:**
- `index.html`: kontrol `narrativeToolsTitle`, `narrativeCodePicker`, `narrativeCodeList`, `clearNarrativeExclusions`, `hidePolsekNarrative`.
- `app.js`: membangkitkan grup 41 kode QW berurutan, menyimpan preferensi dalam `Set` in-memory, memperbarui pratinjau serta teks salin/unduh. Tidak tersimpan antarsesi. Label kegiatan hanya ditambahkan ketika informasi tersedia; kode utuh selalu ditampilkan.
- `core.mjs`: opsi tambahan non-breaking `generatePolda(result,{excludedCodes})` dan `generatePolres(result,selectedPolres,{excludedCodes,hidePolsek})`. Default tanpa opsi harus menghasilkan teks sama seperti sebelumnya. Hanya keluaran narasi yang difilter, bukan data analisis.
- `style.css`: panel ringkas, details scrollable, centang responsif mobile dan dark mode.
- `sw.js`: revisi versi cache serta asset query untuk memastikan pengguna PWA mendapatkan bundle baru.
- `tests/narrative-options.test.mjs`: regresi filter dan Polres-only menggunakan data sintetis.

**JANGAN** mengubah ekspor status CSV, daftar unit, kode teramati dan data sumber sebagai efek opsi ini. **JANGAN** menganggap centang pengecualian sebagai bukti sebuah kegiatan tidak wajib. Opsi ini adalah editor keluaran pengingat saja.


## 17. Koreksi narasi jadwal — 18 Desember 2026

- Satu judul PROGRAM MINGGUAN; pemilihan hari khusus tetap berlaku secara internal.
- QW 6.1–6.3 masuk harian sesuai konfirmasi operator. Daftar pengingat operasional lama Kelompok 3 dipulihkan tanpa 2.1 (bulanan), 4.1–4.3 (konflik, tetap mingguan), dan 4.4 (konflik tahap). 8.4 tetap belum terklasifikasi dan tidak ditambahkan.
- Kode harian tambahan yang belum terverifikasi ditandai provisional di record jadwal dan ditampilkan pada peringatan UI; bukan kewajiban resmi atau dasar menilai keterlambatan. Tidak mengubah core, narasi Polda/Polres/Polsek, atau workbook.
- Cache PWA dan tes regresi diselaraskan.


## 18. Redaksi penutup narasi jadwal — 18 Desember 2026

Atas permintaan operator, hapus paragraf penjelasan jadwal fleksibel dan pengingat operasional dari narasi WhatsApp; penjelasan verifikasi tetap tersedia pada UI. Gabungkan ucapan terima kasih pada akhir paragraf penutup. Tidak mengubah daftar, klasifikasi, data, atau dua narasi satuan.


## 19. Koreksi QW 4 — 18 Desember 2026

Screenshot Posko dari operator memperlihatkan kelompok QW 4 pada agenda tanggal 15, 16, 17 Desember dan empat jenis kegiatan dengan pelaksana Ka SPKT Polda. Untuk narasi jadwal operasional, QW 4.1–4.4 dipindah/ditambahkan ke PROGRAM HARIAN sesuai konfirmasi operator. Slot ANEV sebelumnya (4.1–4.3 week, 4.4 stage) tetap menjadi catatan konflik bukti, bukan dasar narasi jadwal Posko. Tidak menyatakan seluruh satuan wajib melapor setiap hari atau mengubah analisis status. Jumlah pengingat harian 26.


## 20. Panel narasi terpadu dan filter global — 18 Desember 2026

Satu section Narasi Quick Wins, tiga tab Jadwal (default), Satker Polda, Polres/Polsek, satu picker 41 kode sebelum tab. Set pengecualian yang sama dipakai tiga generator dan hasil salin/unduh; tidak memengaruhi data, tabel, daftar satuan, atau CSV. Opsi hanya Polres tetap berlaku hanya pada tab Polres/Polsek. Filter jadwal diterapkan pada daftar dan kalimat perhatian khusus; semua dikecualikan menghasilkan teks kosong dan tombol tidak aktif. Kelas QW 1.14 bulanan tetap sama, tidak menambah verifikasi bulanan.


## 21. Acuan jadwal valid — 18 Desember 2026

Dokumen operator BATAS LAPORAN GIAT QW (merujuk dashboard Posko tanggal 10 Desember 2026) menggantikan klasifikasi pengingat terdahulu: 8 mingguan hari tetap, 2 mingguan fleksibel, 3 harian (1.9–1.11), 1 bulanan (1.14), 27 setiap ada kegiatan (QW2–QW8 seluruhnya). Tema pekan 2.1/1.9/8.1/3.4 tidak membatasi hari pelaksanaan. H+1 atas tanggal kegiatan, tidak ada jam cut-off dalam dokumen. 1.10 dua laporan pagi/malam; 1.14 internal Propam/eksternal Samapta, eksternal paling lama 1x24 jam setelah diamankan. Generator menampilkan empat kelompok, bukan klaim seluruhnya wajib hari ini; filter global tetap berlaku ke semua. Tidak mengubah core/status, karena cakupan per satuan, pemenuhan periodik, status diterima, dan periode yang tepat tidak ditetapkan oleh dokumen. Raw PDF tidak dimasukkan ke repo.


## 22. Laporan harian NIHIL — 18 Desember 2026

Operator menegaskan kegiatan QW2–QW8 tetap dilaporkan harian dengan NIHIL apabila tidak ada kegiatan. Dalam narasi, gabungkan 27 kode event-driven dengan tiga kegiatan harian terjadwal ke PROGRAM HARIAN (30 subkode sebelum filter). Klasifikasi pelaksanaan dari PDF tetap terpisah/utuh (event bukan pelaksanaan wajib harian). QW1.14 tetap bulanan. NIHIL bukan asumsi otomatis dari ketiadaan data; tidak membuat laporan palsu atau menghitung status dari absensi. Dokumen hanya menetapkan H+1 untuk kegiatan; tidak menetapkan jam/tenggat khusus NIHIL. Tidak mengubah perhitungan unit.


## 23. Redaksi narasi — 18 Desember 2026

Atas permintaan operator, hapus kalimat penjelasan input NIHIL dari narasi WhatsApp. Kebijakan pengingat harian 30 subkode, filter, kategori mingguan otomatis per hari, bulanan, dan informasi pada UI tetap dipertahankan.

## 18 Dec 2026 — Complete missing-code checklist on Polda and Polres/Polsek

Operator reported that daily codes disappeared and zero-report Polsek displayed no subcodes. Cause: the old comparison set was populated only by observed codes at the same level. The web now defaults to "Jadwal Quick Wins", derived from the shared schedule rules, with a switch back to "Kode teramati di Excel". On Friday, the set contains 35 codes (30 daily-reporting, four weekly, one monthly). All three levels compare that set to their own recorded codes; zero-report units receive the complete list. The existing exclusion filters and Polres-only option remain effective. "Semua tanggal" uses the union of schedules for activity dates represented by the workbook. This checklist is not evidence of specific unit obligations or monthly/weekly noncompliance; the period and authority still need verification. Raw Excel and true report counts remain untouched.

## 18 Dec 2026 — Excel-only unit narratives (operator correction)

Supersedes the prior default schedule checklist for unit narratives. User requested "sesuaikan dengan excel aja". The web now always selects observed-only comparison for Polda/Polres/Polsek and status exports; the schedule tab remains independent and unchanged. Polda compares codes observed across the selected Excel date scope, Polres/Polsek compare codes observed at their own levels. No schedule-only codes are added. Removed mode selector so the unit mechanism cannot accidentally switch to the schedule checklist. The source workbook remains unchanged, and no source data is committed.

## 18 Dec 2026 — Independent reporting levels (operator correction)

The observed-only comparison now uses Polda own-level codes only, not the union with Polres/Polsek. All levels have independent comparison sets. In a workbook with only one Polda aggregate entity, its own observed codes cannot establish unreported Polda obligations; the Polda narrative and status show that an unreported-code list cannot be determined rather than infer it from subordinate reports or claim completeness. Polda summary counts observed distinct codes. Branch counts remain informational and do not populate own-code comparison. Schedule tab is unchanged.

## 18 Dec 2026 — Restore useful Polda reminders from own historical observed codes

The Polda-level aggregate cannot discover missing codes solely from today's submissions. Consulted three existing operator-provided Posko exports (12, 13 and 15 Dec) to establish a provisional 19-code Polda-only activity catalogue; 18 are eligible on Friday, excluding QW1.7 on Saturday. QW7 codes were not observed at Polda level in these sources. The app compares this reference plus current observed Polda codes to current own reports. Polres and Polsek remain independent current-level comparisons. Historical rows do not affect current counts, source data or completeness. The UI identifies the provisional reference and periodic limitation. Only code identifiers are stored, not raw report data. A verified official role matrix remains necessary for authoritative coverage.

## 21 Dec 2026 — Downloadable PDF report

A global **Unduh Laporan PDF** button above the narrative tabs exports a real A4 PDF from the selected Excel date scope. The navy/gold banner, DejaVu Sans typography, Polda section, complete Polres section, zebra-striped hierarchical detail table, footer and follow-up follow the operator's supplied sample. The PDF includes all regions, even if a single region is selected in the WhatsApp tab; the shared exclusions and Polres-only toggle apply. All calculations reuse the analyzed result and independent reporting-level comparators. The complete Polres section refers to their own reports, not subordinate reports. Missing roster/parent and unavailable comparator are disclosed. Pagination is local and automatic. The two embedded font subsets and license are bundled; no network or server is needed for PDF creation and no source rows are sent out. Tests cover level isolation, filter, orphan units, 663 synthetic Polsek, PDF xref and PWA caching; actual 18 Dec workbook verified 494 rendered table rows against the model (39 Polres, 454 pending Polsek, 1 Polda). PDF sample count is dynamic.

## 21 Dec 2026 — Suramadu interface

Refresh the application at the existing GitHub Pages address. The landing view contains the local Suramadu artwork, upload target, format information, guide and saved theme. On import, the upload area becomes a compact file switcher. The three views (Ringkasan, Narasi, Status satuan) share a date selection and PDF action. Inside Narasi, Atur isi holds the shared subcode exclusions and option to omit Polsek. Active filters appear by the PDF action regardless of view. No new data persistence. The real workbook reader still loads from its existing CDNs, and the local app cache includes the landing artwork and Manrope webfonts under assets/. The CSS and JS honor reduced motion. Theme, mobile, component wiring and PWA checks live in tests/mobile.test.mjs and tests/pwa.test.mjs. The comparison, scheduling, narrative generation and PDF modules are unchanged. Test the filters with synthetic data and check the mobile widths, visible focus, contrast and export actions when changing this layout.

## 21 Dec 2026 — PDF wording and no-report highlight

The empty complete-Polres section now uses exactly "Belum terdapat Polres yang seluruh subkodenya sudah dilaporkan." Operator exclusion counts and Polsek visibility settings are not printed in the official PDF; the filters still apply. Verified zero-report units have a bold red note beneath their name: "belum ada laporan sama sekali"; parents with subordinate reports but no own report instead display "belum ada laporan sendiri". Partially reported units and unknown source counts do not receive this note. Red is adapted to the navy parent rows for contrast. Missing-code lists, independent levels, date scope, and schedule logic are unchanged. Row height accounts for both note and code wrapping. Tests verify the exact text, filters, and zero-report labels.

## 27 Desember 2026 — Kalender dan narasi jadwal

- Jadwal memakai tanggal kegiatan yang dipilih. Pada pilihan semua tanggal, panel ini memakai tanggal kegiatan terbaru dalam Excel. Jam berasal dari laporan terakhir untuk kegiatan tanggal itu. Redaksi “hari ini” mengikuti WIB.
- Kalender lokal membentuk indeks tanggal per periode saat diperlukan. Patokan awal adalah Senin pertama sampai hari sebelum Senin pertama bulan berikutnya. Ini asumsi kalender yang sesuai dengan rentang 7 Desember–3 Januari yang pernah terlihat untuk QW 1.14. Dokumen jadwal hanya merujuk ke dashboard untuk penomoran tema. Rentang tema belum diverifikasi secara langsung. Operator dapat memilih tanggal 1 tiap bulan atau menonaktifkan tema. Hanya preferensi tampilan yang disimpan pada perangkat.
- Pekan 1 sampai 4 menyoroti QW 2.1, 1.9, 8.1, lalu 3.4. Pekan kelima tidak mendapat tema. Mode “Semua pekan” menampilkan keempat catatan sesuai contoh Senin–Minggu. Mode awal hanya menyebut tema aktif beserta tanggalnya. Semua kegiatan tetap tersedia dengan frekuensi masing-masing.
- Sesuai koreksi operator, narasi jadwal kembali ke tiga kelompok. Program Mingguan memuat kegiatan sesuai hari dan dua kegiatan fleksibel. Program Harian menyatukan QW 1.9–1.11 dan seluruh 27 subkode QW 2–8 setiap hari, total 30 sebelum pengecualian. QW 1.14 tetap bulanan. Pengaturan lama untuk memisahkan kegiatan insidental diabaikan. Jadwal ini tidak mengasumsikan tanggal pelaksanaan QW 2–8 atau mengubah perhitungan satuan. Atensi H+1 mengikuti hari sebelumnya dan pengecualian subkode. Tidak ada kesimpulan keterlambatan otomatis.
- Rincian mingguan per jenjang hanya menampilkan irisan antara jadwal dan pembanding jenjang pada tanggal kegiatan. Pemilihan kode satuan, data Excel, isi pengingat per satuan, dan keluaran PDF tetap seperti sebelumnya. Versi impor dan cache PWA diselaraskan.

## Kalender bulanan lintas tahun

Kalender di bilah atas dapat dibuka tanpa Excel dan dimulai pada hari ini dalam WIB. Dari tab Jadwal, tombol Lihat kalender bulanan memakai tanggal kegiatan yang ditampilkan. Panah bulan, pemilih tanggal, dan pilihan pekan hanya mengubah pratinjau. Kalender umum menampilkan jadwal sebelum pengecualian per narasi. Tampilan bulan mencakup setiap tanggal dari tanggal 1 sampai tanggal terakhir, dengan label lanjutan untuk pekan yang dimulai pada periode sebelumnya. Perhitungan tema mengikuti patokan narasi yang dipilih. Tanggal masa depan adalah proyeksi dari aturan yang tersedia dan tidak mengambil perubahan peraturan dari Posko secara otomatis. Perhitungan tidak dibatasi sampai tahun pengujian.

## 29 Desember 2026 — Dua menu utama

- **Absen Input Harian** (#harian) mempertahankan pembacaan Data, jadwal, narasi, pengecualian, dan PDF harian. **Monitoring Keluhan** (#keluhan) memiliki pemilih beberapa file dan ekspor sendiri. Berpindah menu mempertahankan hasil di memori tab sampai muat ulang. File dan hasil tidak disimpan di server atau cache aplikasi.
- Gunakan Excel Anev dengan lembar Keluhan. Filter Jenis masukan = Keluhan pada QW 1.14, 6.1, dan 6.3. QW 6.2 tidak memiliki isian keluhan. File tanpa lembar tersebut memunculkan peringatan. Nama file yang sama akan menggantikan versi sebelumnya setelah sukses dibaca. Referensi yang sama dihitung sekali. Perbedaan identitas, kode atau tanggal lintas file menyebabkan referensi tersebut dikeluarkan dengan peringatan.
- Kelompok Polda dan Polres mengikuti kolom Tingkat dan Satuan. Abaikan Polsek. Daftar satuan dilengkapi dari Satuan tanpa laporan jika tersedia. Satuan tanpa keluhan teridentifikasi tidak dianggap telah menyelesaikan seluruh keluhannya.
- Status Excel pada lembar Keluhan berbeda dari Status penerimaan laporan. Selesai dihitung tuntas. Diterima, Ditindaklanjuti, dan Belum selesai masuk kelompok belum selesai. Status yang tidak dikenal atau meragukan perlu dicek. Batas rekap WIB opsional memakai Tanggal lapor (WIB) sampai akhir menit pilihan dan riwayat Progres atau Tindak lanjut yang tersedia. Tanpa batas, gunakan ekspor lengkap. Data yang tidak tercantum dan perubahan di luar ekspor tidak bisa dipastikan.
- Rincian di layar dapat disaring per tingkat, satuan, nomor referensi, kode, dan status. Pilihan status PDF berlaku untuk rincian tingkat terpilih, awalnya Belum selesai. Ringkasan mencakup semua status pada batas rekap. PDF Polres menyediakan indeks satuan dengan tautan. PDF Polda mengelompokkan rincian per program. Tidak ada identitas pelapor atau isi aduan di PDF.
- Gunakan data sintetis untuk pengujian publik. Jalankan node --test dan periksa kedua menu serta unduhan PDF pada desktop dan HP.

## 30 Desember 2026 — Riwayat pembaruan keluhan

Ketentuan penyimpanan ini menggantikan keterangan 29 Desember untuk Monitoring Keluhan saja. Absen harian tetap di memori tab. Gunakan satu ekspor kumulatif sejak 15 Oktober 2026 dengan **Perbarui**. Beberapa ekspor bulanan dapat dipilih sekaligus sebagai satu rekap. **Tambah file** tetap tersedia untuk melengkapi periode terpisah.

Aplikasi menyimpan data yang diperlukan untuk menghitung ulang rekap, membuat PDF, dan membandingkan dengan rekap sebelumnya di IndexedDB pada profil browser yang sama. Rekap mencakup nomor referensi, kode, satuan, kategori, tanggal, dan riwayat status yang relevan. Tidak ada unggahan ke server, penyimpanan berkas Excel asli, nomor kontak, identitas pelapor, atau isi keluhan. Pengguna profil yang sama dapat membuka rekap. Menutup sesi privat atau membersihkan data situs dapat menghapusnya. Simpan Excel sumber sebagai cadangan. Hapus data membersihkan kedua rekap setelah konfirmasi.

Perbandingan memakai seluruh ekspor, terpisah per tingkat dan nomor referensi. Unggahan pertama menjadi dasar. Referensi baru dengan status Selesai masuk Baru masuk. Baru selesai hanya untuk transisi dari belum selesai menjadi selesai. Referensi yang hilang, berubah identitas atau berstatus tidak pasti perlu dicek. Unggahan identik tidak mengganti pembanding. Berkas kosong atau gagal tidak menimpa rekap. Periode lebih lama, referensi hilang atau gagal baca sebagian meminta konfirmasi. Waktu unggah lokal, waktu lapor, dan batas rekap WIB dibedakan. Batas rekap dan pencarian tidak mengubah penyimpanan.

Halaman utama tanpa penanda URL menampilkan Laporan Harian di kiri dan Keluhan Masyarakat di kanan. Panel melebar saat ditunjuk atau saat fokus papan ketik. Pada layar HP tegak keduanya tersusun atas dan bawah. Animasi mengikuti preferensi pengurangan gerakan perangkat. Logo dan ikon rumah mengembalikan pengguna ke pilihan awal. Tautan #harian dan #keluhan tetap tersedia.

## 30 Desember 2026 — Jadwal enam satker

Acuan pembaruan berupa rincian tugas enam satker yang disampaikan operator pada 30 Desember. Tanggal penerimaan dipakai sebagai awal tampilan jadwal baru karena tanggal mulai resmi belum dicantumkan. Kalender dan narasi sebelum tanggal itu memakai acuan lama. Enam pengampu melaporkan sudah memiliki grup. Keanggotaan seluruh Polres belum terverifikasi.

- Ditsamapta mengampu QW 1.10 pagi dan malam serta QW 1.14 harian paling lambat pukul 20.00 WIB.
- Ditpolairud mengampu QW 1.11 harian dan Ditintelkam mengampu QW 6.1 harian. Batas keduanya pukul 20.00 WIB.
- Bidpropam mengampu QW 1.14 internal bulanan. Satu kode dapat muncul pada dua bagian jadwal. Pengecualian berlaku untuk keduanya. Pembanding Excel tetap menghitung satu kode unik.
- Ditbinmas mengampu QW 1.3, 2.2, 2.4, 3.3 dan 8.3 mingguan. QW 1.3 tetap Kamis mengacu pada ketentuan hari sebelumnya. Biro SDM mengampu QW 1.13 mingguan.
- Hari kegiatan mingguan yang belum pernah ditentukan tetap fleksibel. H+1 tetap mengikuti acuan sebelumnya untuk kegiatan tanpa batas khusus. Tema pekan tidak membatasi frekuensi.
- Perubahan hanya memengaruhi kalender dan jadwal operasional. Pembanding satuan, status, PDF, narasi per jenjang dan rekap keluhan tidak berubah. Satu kode pada data agregat tidak membuktikan kedua pengampu sudah melapor. Tidak ada penilaian tenggat per pengampu dari absennya satu kode.

## 30 Desember 2026 — Penyesuaian daftar Quick Wins Presisi

Jadwal hanya memakai pembaruan yang tegas dari daftar operator. Acuan awal 30 Desember 2026 tetap dipakai. Riwayat sebelumnya mengikuti ketentuan lama.

- QW 1.1 dan 1.2 khusus Senin pagi. QW 1.3 Kamis. QW 1.4–1.8, 1.12, 3.4, 4.4 dan 8.4 tetap seperti sebelumnya. Keterangan satu kali mengenai Kamis untuk 4.4 tidak digunakan sebagai tenggat berulang.
- QW 1.9 dan 1.10 malam paling lambat pukul 08.00 WIB keesokan harinya. QW 1.10 pagi pukul 20.00 WIB pada hari pelaksanaan. Ketentuan jam khusus lainnya tetap. QW 1.14 Ditsamapta harian dan DIMTAQ internal Bidpropam bulanan.
- QW 2.1 hanya Pemberantasan dan Pemulihan Kawasan Narkoba, dilaporkan harian tanpa penugasan khusus Ditsamapta. Tema pekan pertama tidak mengubah frekuensi. QW 2.2, 2.4, 3.3 dan 8.3 tetap mingguan fleksibel.
- QW 4.1–4.3 masuk mingguan dengan tenggat Jumat pukul 20.00 WIB tanpa atensi H+1 hari Sabtu. Kode historis Polda ini hanya menjadi pembanding pada Jumat. Laporan yang benar-benar tercatat di Excel tetap terbaca setiap hari pada jenjangnya.
- QW 5.1 mengizinkan penambahan beberapa kegiatan dalam satu laporan. QW 5.3 dan 5.4 masing-masing satu kegiatan sehari. QW 8.2 dua laporan per hari. Keterangan jumlah pada jadwal tidak mengubah absen per subkode menjadi penilaian jumlah laporan atau sif.

## 30 Desember 2026 — Penyelesaian manual dan narasi keluhan Polres

- Klik label berwarna pada baris keluhan Polda atau Polres. Pilihan Selesai, Belum selesai, dan Perlu cek menandai baris sebagai manual. Kembali ke otomatis memulihkan hasil pembacaan. Rekap, rincian dan PDF mengikuti kolom Penyelesaian. Status Excel dan riwayat perbandingan antarunggahan tetap berdasarkan data sumber.
- Koreksi tersimpan di IndexedDB untuk kombinasi referensi, satuan, program, tanggal kegiatan, waktu lapor dan batas rekap yang sama. Rekap penuh terpisah dari setiap batas waktu. Unggahan ulang mempertahankan koreksi selama identitas, status dan riwayat penanganannya tetap sama. Aplikasi meminta konfirmasi jika koreksi akan hilang. Hapus data juga membersihkan koreksi.
- Pada tab Polres, Salin ucapan terima kasih menampilkan jumlah keluhan yang diselesaikan per satuan dengan sedikitnya satu keluhan dan seluruhnya selesai. Salin pengingat mencantumkan jumlah yang belum selesai per satuan. Perlu cek tidak dihitung sebagai tagihan maupun selesai. Kedua narasi memakai seluruh program keluhan sesuai batas rekap, termasuk koreksi aktif, tanpa terpengaruh filter di tabel atau pilihan PDF.
- Narasi tidak menyertakan nomor referensi atau identitas pelapor. Aplikasi hanya menyalin teks dan tidak mengirimkannya. Pengubahan status tidak menulis ke Dasbor PBM atau file Excel. Jadwal serta narasi absen harian tetap.

## 30 Desember 2026 — Rekap PPT di Monitoring Keluhan

- Setelah data tersedia, tombol Rekap PPT membuka pratinjau 16:9. Nomor slide awal 13 mengikuti contoh operator, dapat diganti atau dikosongkan. Salin gambar dan Unduh PNG menghasilkan gambar 2048 × 1152. Unduh PPTX menghasilkan satu slide dengan angka, tabel dan grafik yang bisa diedit. Header dan dekorasi merupakan latar tetap.
- Rekap menggabungkan Polda dan Polres untuk tiga program keluhan. Batas rekap dan koreksi aktif diterapkan sebelum perhitungan. Tab satuan, pencarian serta pilihan program, status tampilan dan status PDF tidak membatasi slide. Waktu memakai batas yang dipilih atau laporan terakhir, tanggal awal memakai waktu lapor pertama dalam rekap. Waktu aktivasi fitur tidak ditebak.
- Perlu cek tampil terpisah jika ada. Urutan grafik berdasarkan jumlah Belum selesai per Polres lalu nama bila sama, maksimum sepuluh. Satuan tanpa keluhan tercatat tidak disimpulkan tuntas. Jumlah Polres memakai daftar yang tersedia di sumber.
- Ekspor dibangun lokal. Modul vendor/pptxgen.mjs berasal dari distribusi ES PptxGenJS 4.0.1 (MIT, lisensi disertakan). Impor ZIP memakai pptx-zip.mjs untuk menulis arsip tanpa koneksi tambahan. Lembar kerja grafik hanya memuat label satuan dan jumlah agregat. Aset dekoratif tidak memuat angka laporan contoh, file sumber, atau identitas pelapor.

## 30 Desember 2026 — Menu Anev 100 Hari

- Menu ketiga #anev berdampingan dengan #harian dan #keluhan. Panduan menghubungkan sumber data dengan 15 slide. Laporan harian, jadwal, PDF, riwayat dan koreksi Keluhan tetap menggunakan mekanisme sebelumnya.
- Satu ekspor kumulatif report-analysis sejak 15 Oktober 2026 dengan lembar QW1.14, QW6.1, QW6.2, QW6.3, Satuan tanpa laporan, Keluhan, Progres dan Tindak lanjut. Pilih seluruh tingkat dan pelaksana. Aplikasi menampilkan peringatan untuk cakupan waktu, lembar, tingkat, filter Propam dan konflik. Keberadaan satu baris per tingkat tidak menjamin bahwa seluruh filter telah dilepas.
- Batas rekap WIB inklusif sampai akhir menit pilihan. Periode hari ke-1–30, 31–60 dan 61–100 berakhir 22 Januari 2027. Kegiatan memakai tanggal pelaksanaan dan waktu kirim sampai batas rekap. Rata-rata, deret harian dan konsistensi menggunakan hari penuh sampai H-1, dengan opsi menyertakan tanggal rekap. Rata-rata memakai hari kalender dalam cakupan ekspor. Periksa catatan tanggal kosong. Hari melapor untuk 6.1–6.3 memakai tanggal unik laporan Polres sendiri. Ambang warna 60% dipakai untuk penyajian sesuai contoh.
- Kegiatan dikelompokkan berdasarkan kode, ID laporan dan nomor kegiatan. ID laporan utama dihitung tersendiri. Tertolak, status tidak dikenal dan identitas konflik dikeluarkan dari statistik kegiatan. Persentase kualitas memakai isian yang dapat diperiksa, dengan nilai tidak tersedia dicatat terpisah. Kolom Uraian singkat hasil kegiatan diperiksa keterisiannya saja.
- Keluhan memakai perhitungan Monitoring Keluhan dengan batas waktu dan koreksi lokal yang identitas serta riwayatnya masih sama. Filter awal memakai fungsi Propam jika ada kolom Pelaksana. Jika tidak ada, seluruh pelaksana dalam file dihitung dengan peringatan. Pilihan ini tidak membatasi rekap kegiatan. Konfirmasi memakai nilai terakhir kolom Konfirmasi pelapor, khusus keluhan Polres selesai. Belum terkonfirmasi dipisahkan dari riwayat tidak diketahui.
- PPTX acuan opsional untuk membaca grafik Dumas, Disiplin dan KKEP 2025–2026, angka QR Code serta memeriksa konsistensi slide 4, 13 dan 14. Pembacaan memerlukan susunan dan struktur grafik acuan. Angka tahunan dapat disunting. Tidak ada penggantian slide otomatis. Tabel dapat disalin dan bahan Excel diunduh dengan catatan sumber. Seluruh pengolahan bersifat lokal selama halaman terbuka, tanpa menyimpan data Anev ke riwayat Keluhan atau cache aplikasi.

## 30 Desember 2026 — Isian manual Anev

- Menu Anev 100 Hari dibuka dengan Isi manual. Mode Impor Excel / PPTX tetap tersedia. Kedua mode memakai batas rekap pada layar, dengan angka dan sumber yang terpisah. Berpindah mode tidak menyalin hasil impor ke draf.
- Isi rekap periode, tingkat, deret harian, konsistensi 39 Polres, jam selesai, bukti, uraian hasil, Program 5, keluhan, konfirmasi serta pelaksana dan sasaran. Tempel blok angka tanpa judul atau nama satuan mulai dari kolom tujuan. Tab Program 5 menerima dua kolom tahun 2025 dan 2026.
- Tanda pisah menunjukkan nilai yang belum tersedia. Nol harus diisi jika nihil. Isian eksplisit diprioritaskan. Hapus angka pengganti untuk memakai hasil otomatis. Total, persentase dan rata-rata hanya dihitung ketika komponennya tersedia. Periode yang belum berakhir memerlukan data hari penuh atau angka terpisah untuk tanggal rekap. Selisih antarrincian ditandai tanpa menebak status keluhan.
- Satu draf manual tersimpan otomatis di penyimpanan lokal browser pada perangkat yang sama, termasuk batas rekap dan isian tahunan. Hapus draf meminta konfirmasi dan hanya membersihkan kunci draf Anev. Gunakan unduhan Excel untuk menyimpan salinan di luar browser. Draf tidak disinkronkan dengan server atau riwayat Monitoring Keluhan.
- Salin tabel dan Unduh bahan Excel menggunakan angka yang sama. Ekspor manual memuat bagian terisi dan catatan pemeriksaan. Tidak ada perubahan ke jadwal atau penentuan kode kegiatan, narasi dan PDF.
