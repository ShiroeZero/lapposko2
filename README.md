# LAPHAR Monitoring QW — Pemeriksaan Excel Posko

Aplikasi statis (HTML, CSS, JavaScript) untuk membaca satu file Excel ekspor Posko dan membuat **dua narasi WhatsApp** dengan format yang telah ditetapkan: **tingkat Polda** dan **Polres/Polsek jajaran**.

**Prinsip:** file Excel sumber **tidak diubah**, tidak diunggah ke backend, dan tidak dibandingkan dengan file/tanggal sebelumnya. Aplikasi tidak mengarang daftar QW wajib atau subkode yang belum dikirim. Tanpa VPS dan tanpa database.

## Membuka website

Aktifkan GitHub Pages sekali pada repository: **Settings → Pages → Deploy from a branch → main → /(root) → Save**. Setelah aktif, alamat standar:

https://shiroezero.github.io/LAPHAR-MONITORING-QW-/

File Excel dibaca dan dihitung **di browser**. Script pembaca Excel dimuat saat dibutuhkan, dengan sumber resmi SheetJS CE dan mirror CDN; membutuhkan koneksi internet untuk memuat library. Data Excel tidak dikirim ke GitHub.

## Alur

1. Klik **Pilih File Excel**, masukkan file \`report-sent*.xlsx\` atau \`Terbaru.xlsx\`.
2. Aplikasi membaca:
   - **Data**: semua baris kegiatan, satuan, jenjang, Polres induk, subkode, ID laporan, waktu lapor.
   - **Satuan tanpa laporan**: **daftar seluruh satuan**, termasuk yang jumlah laporannya **0**. Sheet ini sebenarnya tidak hanya berisi satuan yang tidak melapor.
   - **Ringkasan satuan**: total satuan, satuan dengan laporan, dan satuan tanpa laporan menurut perhitungan Posko.
3. Pilih **Semua tanggal dalam Excel** atau satu tanggal kegiatan. **Jika file berisi lebih dari satu tanggal, tidak dicampur diam-diam.**
4. Lihat dua hitungan berbeda: **Laporan sendiri** dan **Laporan jajaran**.
5. Lihat daftar nama Polres/Polsek yang mempunyai atau tidak mempunyai laporan sendiri; cari nama dan unduh CSV. Dua tab narasi: **Satker Polda** dan **Polres & Polsek jajaran**.
6. Salin narasi ke WhatsApp setelah pemeriksaan.

## Membaca angka seperti Excel Posko

- **Laporan sendiri:** banyaknya ID laporan utama unik yang dibuat oleh satuan itu sendiri.
- **Baris sendiri:** banyaknya baris kegiatan; bisa lebih banyak dari ID laporan unik bila satu laporan memiliki beberapa subkode. Tidak disamakan dengan jumlah laporan.
- **Laporan jajaran:** jumlah laporan sendiri **ditambah seluruh satuan di bawahnya**. Polres dengan nilai *0 sendiri* dapat memiliki nilai jajaran lebih dari 0.
- **Satuan dengan laporan (Ringkasan satuan):** menggunakan cakupan jajaran untuk Polres/Polda, sehingga **tidak identik** dengan status laporan sendiri.
- **Subkode tercatat:** kode yang benar-benar ada di sheet Data, bukan daftar kode kewajiban.

Penghitungan dilakukan dari Data dan **diperiksa silang dengan kolom Laporan sendiri, Laporan jajaran, Baris sendiri pada sheet daftar satuan**, dan Ringkasan satuan. Bila ditemukan selisih, muncul **peringatan**, bukan penggantian diam-diam.

**Nilai 0**, **kolom kosong**, **kolom tidak tersedia**, dan **nilai tidak valid** adalah keadaan berbeda. Nilai mentah sheet daftar satuan ditampilkan secara terpisah dari hasil perhitungan; saat tanggal tertentu dipilih, nilai mentah Excel tetap bersifat **seluruh cakupan file**, sementara perhitungan Data menyesuaikan tanggal.

Status **"belum ada laporan sendiri"** hanya berarti belum tercatat laporan yang dibuat oleh unit tersebut dalam cakupan file/tanggal. Itu **bukan penilaian kinerja atau kegagalan**, dan bukan berarti unit di bawahnya juga tidak melapor.

## Narasi WhatsApp

Tetap mempertahankan:
- Pembuka: \`Mohon izin mengingatkan Komandan, berdasarkan data pelaporan Quick Wins (QW 1 s.d. QW 8) hari ... hingga pukul ... WIB, ...\`
- Baris tingkat Polda diberi nomor \`1. ...\`.
- Polres diberi nomor \`1.\`, \`2.\`, dst.; Polsek di bawah Polres memakai \`* \`.
- Penutup **persis**: \`Mohon kiranya dilakukan pengecekan dan konfirmasi kepada masing-masing satuan serta melengkapi pelaporan sesuai ketentuan yang berlaku. Terima kasih, Komandan.\`

Redaksi pembuka yang menyebut **subkode wajib belum tercatat berdasarkan pembanding** tidak dipakai karena Excel yang diunggah hanya berisi **laporan masuk**, bukan daftar kewajiban tiap unit. Aplikasi tidak menampilkan selisih subkode yang tidak dapat dibuktikan dari file. Saat sheet daftar satuan tidak tersedia, generator narasi **Polres yang belum melapor** tidak dijalankan.

Pengingat **jadwal dan batas waktu kewajiban QW harian/mingguan** juga tidak dapat diverifikasi dari Excel laporan masuk saja; tidak ditambahkan secara otomatis.

## Struktur

- \`index.html\`: dashboard dan input Excel.
- \`style.css\`: tampilan responsif.
- \`app.js\`: baca Excel, tampilkan Data/Posko, filter, salin narasi, ekspor CSV dan TXT.
- \`core.mjs\`: normalisasi nama/tanggal/kode, hierarki satuan, rekonsiliasi dan redaksi narasi.
- \`tests/core.test.mjs\`: pengujian unit dengan **data sintetis** (tanpa mengunggah Excel internal).

Tes: jalankan \`node --test\` dengan Node.js 20+.

## Privasi dan kehati-hatian

Repository publik ini tidak boleh memuat file Excel laporan asli, informasi pelapor, kontak personel, bukti dukung, atau sesi login Posko. Hasil dashboard bergantung pada tanggal dan kelengkapan file Excel, **bukan keadaan Posko real-time**.


## Aturan wajib: narasi hanya yang BELUM

Narasi **tidak menampilkan subkode yang telah masuk sebagai subkode belum dilaporkan**. Jika Polda memiliki laporan sendiri dan file tidak berisi target/kewajiban subkode, **narasi Polda tetap dibuat** dengan keterangan bahwa kekurangan per subkode tidak dapat ditentukan; kode yang sudah dilaporkan tidak pernah dinyatakan sebagai kekurangan. Untuk Polres/Polsek, hanya daftar satuan yang dipastikan belum memiliki laporan sendiri yang dicantumkan; Polres yang sudah melapor hanya dapat tampil sebagai induk Polsek yang belum melapor. Dashboard data tetap menunjukkan subkode tercatat sebagai informasi analitik, **bukan narasi pengingat kekurangan**.
