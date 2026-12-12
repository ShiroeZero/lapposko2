# LAPHAR Monitoring Quick Wins — Polda Jawa Timur

Website gratis untuk membaca satu Excel ekspor Posko dan membuat **dua narasi pengingat WhatsApp**:
- **Satker Polda**: subkode yang tidak tercatat pada laporan Polda dalam file yang diunggah.
- **Polres/Polsek jajaran**: subkode yang tidak tercatat menurut satuan masing-masing, disusun per Polres beserta Polsek di bawahnya. Satuan tanpa laporan sendiri juga diberi keterangan.

## Penting: arti "belum tercatat"

**Tidak ada daftar kewajiban QW bawaan, tidak ada pembanding laporan sebelumnya, dan tidak ada kode tambahan dari luar Excel.**

Aplikasi mengumpulkan kode yang **benar-benar muncul di sheet Data pada tanggal yang dipilih**:
1. **Untuk Polda**, kumpulan kode berasal dari seluruh baris Data dalam file yang sama (karena hanya ada satu satuan tingkat Polda).
2. **Untuk Polres**, kumpulan kode berasal dari laporan tingkat Polres dalam file itu.
3. **Untuk Polsek**, kumpulan kode berasal dari laporan tingkat Polsek dalam file itu.

Kemudian, untuk setiap satuan, aplikasi menampilkan kode dari kumpulan tersebut yang **tidak ditemukan pada laporan sendiri** satuan itu. Contohnya, apabila sebuah kode muncul pada Polres lain dalam file, tetapi tidak muncul pada sebuah Polres, kode itu ditulis sebagai **"belum tercatat"**, bukan otomatis dinyatakan sebagai kewajiban.

**Ini adalah pemeriksaan keberadaan kode dalam data Excel, BUKAN putusan bahwa semua kode wajib bagi semua satuan.** Tidak ada cara menentukan kewajiban per satuan, jadwal, frekuensi atau tenggat hanya dari sheet laporan masuk. Jangan gunakan daftar ini sebagai bukti pelanggaran tanpa verifikasi jukrah.

Kode dalam kurung pada narasi WhatsApp adalah **kode yang tidak ditemukan pada satuan yang disebut**, bukan kode yang sudah dilaporkan. Penomoran Polres \`1.\`, \`2.\`, dan Polsek \`* \` mengikuti bentuk narasi asli. Penutup tetap:

> Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.

## Cara pakai

1. Buka https://shiroezero.github.io/LAPHAR-MONITORING-QW-/ (aktifkan **Settings → Pages** jika situs belum berjalan).
2. Unggah Excel \`report-sent*.xlsx\` atau \`Terbaru.xlsx\`.
3. Website membaca sheet **Data**, **Satuan tanpa laporan**, dan **Ringkasan satuan** tanpa mengubah file.
4. Pilih **Semua tanggal dalam Excel** atau satu tanggal kegiatan. Himpunan kode otomatis dihitung ulang dari **tanggal yang dipilih saja**; tidak mencampurkan hari lain secara tersembunyi.
5. Pilih narasi **Satker Polda** atau **Polres & Polsek jajaran**; klik **Salin Narasi** atau **Unduh .txt**.
6. Periksa daftar satuan, jumlah laporan sendiri dan laporan jajaran, serta peringatan ketidaksesuaian antar-sheet.

## Mengapa hitungan Posko berbeda?

- **Laporan sendiri** = jumlah \`ID laporan utama\` unik yang dibuat satuan tersebut.
- **Baris sendiri** = jumlah baris kegiatan; satu ID laporan bisa memiliki beberapa subkode.
- **Laporan jajaran** = laporan sendiri + laporan satuan bawahnya.
- Status **satuan dengan laporan** di Ringkasan Posko umumnya memakai cakupan jajaran untuk Polres/Polda.

Nilai \`0\` tetap angka valid. Kolom **kosong**, **tidak tersedia**, dan **tidak valid** diperlakukan berbeda, tidak otomatis dianggap nol. Perbedaan jumlah dari sheet sumber diperingatkan, **tidak ditimpa**.

## Privasi dan infrastruktur

Aplikasi tanpa VPS, database atau backend. File Excel dibaca lokal di browser dan **tidak dikirim ke GitHub**. Library pembaca Excel SheetJS berasal dari CDN dan perlu koneksi internet saat dimuat. Jangan commit Excel internal atau data pelapor ke repository publik.

## Pengembangan dan pengujian

- \`index.html\`, \`style.css\`: antarmuka.
- \`app.js\`: parsing Excel, tampilan, narasi, salin dan ekspor.
- \`core.mjs\`: kalkulasi Data dan laporan jajaran, daftar kode teramati, serta generator narasi.
- \`tests/core.test.mjs\`: pengujian menggunakan **data sintetis**, tanpa laporan internal.

Untuk pengujian lokal gunakan Node.js 20+ dan \`node --test\`. Workflow GitHub Actions memeriksa generator dan logika pada setiap perubahan.


## Tampilan HP

Pada layar 320–760 px, unggah Excel dan ringkasan tetap tersedia. Narasi Polda/Polres tampil **sebelum** daftar satuan dan dua tombol salin/unduh ada di bagian atas pratinjau agar lebih mudah diakses. Daftar satuan dapat dibuka dengan tombol **Daftar satuan**; filter wilayah tetap tersedia. Ringkasan dan daftar unit ditampilkan sebagai kartu yang dapat dibaca tanpa menggulir ke samping; daftar unit ditampilkan bertahap (40 satuan) melalui **Tampilkan satuan berikutnya**, sedangkan **Unduh daftar CSV** tetap berisi *semua* satuan hasil filter. Tampilan desktop tidak berubah secara substansial.

Pembaruan hanya menyentuh HTML, CSS, dan interaksi; perhitungan Excel, kode kegiatan, dan redaksi narasi WhatsApp tidak diubah.
