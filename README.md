# LAPHAR Monitoring Quick Wins — Polda Jawa Timur

Aplikasi statis **tanpa VPS, tanpa backend, tanpa pembayaran** untuk memeriksa Excel hasil ekspor pelaporan Quick Wins dan membuat dua narasi WhatsApp:

1. **Polda Jawa Timur**: jumlah laporan **sendiri** dan subkode yang **memang tercatat** pada tingkat Polda.
2. **Polres jajaran**: Polres dan Polsek yang **sudah atau belum mempunyai laporan sendiri**, dengan daftar nama Polsek yang belum tercatat dikelompokkan menurut Polres induknya.

## Prinsip utama: hanya data Excel

**Tidak memakai daftar pembanding subkode, kewajiban pelaporan buatan, tanggal sebelumnya, atau aturan eksternal.**

Aplikasi hanya menyatakan apa yang terlihat pada file. **Narasi WhatsApp mengikuti redaksi dan bentuk contoh asli pengguna:** pembuka satu paragraf, daftar satuan (Polres bernomor dan Polsek bertanda `*`), serta penutup yang sama persis. Tidak ditambahkan judul A/B, ringkasan baru, atau catatan tambahan di dalam narasi. Hanya informasi dinamis (tanggal, waktu, nama satuan, dan subkode yang memang tercatat) yang mengikuti Excel. **Satu klausa yang menyatakan kekurangan subkode dari pembanding tidak dipakai**, karena file laporan masuk saja tidak dapat membuktikannya.

Aplikasi hanya menyatakan apa yang terlihat pada file:
- **Sudah melapor**: ada satu atau lebih **ID laporan sendiri** di sheet \`Data\`.
- **Belum melapor**: terdaftar di sheet \`Satuan tanpa laporan\`, tetapi **tidak memiliki satu pun laporan sendiri** dalam cakupan tanggal yang dipilih.
- **Subkode tercatat**: hanya kode yang benar-benar muncul di kolom \`Kode\`. Tanpa daftar kewajiban resmi, **tidak ada label "subkode wajib belum dilaporkan"**.
- **Laporan Polsek tidak dihitung sebagai laporan sendiri Polres**.
- Polsek diidentifikasi dengan gabungan **Polres induk + nama Polsek**, agar Polsek bernama sama tidak tergabung.
- Jumlah laporan dihitung dari **ID laporan utama** unik pada sheet \`Data\`. Jika jumlah tidak sama dengan kolom **Laporan sendiri** pada sheet daftar satuan, muncul peringatan. Tidak ada koreksi diam-diam.

### Penting tentang tanggal

Aplikasi secara default memilih **Semua tanggal dalam Excel**. Ada pilihan untuk membatasi **tanggal kegiatan** tertentu.

Sebuah file bisa memuat beberapa tanggal meskipun nama berkas hanya menyebutkan satu tanggal. Contohnya, file contoh \`report-sent-2026-12-12-to-2026-12-12.xlsx\` berisi **19 baris kegiatan tanggal 11 Desember** dan **2.990 baris tanggal 12 Desember**. Cakupan seluruh file menghasilkan **83 Polsek tanpa laporan sendiri**, sedangkan khusus tanggal 12 Desember menghasilkan **85 Polsek tanpa laporan sendiri**. Ini bukan pembanding, melainkan penyaringan baris pada file yang sama.

## Buka di GitHub Pages (gratis)

1. Buka **Settings → Pages** di repository ini.
2. **Build and deployment → Deploy from a branch**.
3. Branch **main**, folder **/(root)**, lalu **Save**.
4. Setelah Pages berhasil terbit, alamatnya biasanya: https://shiroezero.github.io/LAPHAR-MONITORING-QW-/

File dibaca dan diolah **di browser pengguna**; tidak diunggah ke GitHub. Aplikasi membutuhkan koneksi internet untuk memuat pustaka SheetJS CE dari CDN resminya.

Untuk menjalankan lokal dari repo:
\`\`\`bash
python -m http.server 8000
\`\`\`
Lalu buka http://localhost:8000/.

## Cara pakai

1. Ekspor file Excel \`report-sent\` dari Posko.
2. Buka website dan pilih file itu.
3. Pilih **Semua tanggal dalam Excel** (default) atau tanggal khusus.
4. Periksa ringkasan dan tabel **Status pelaporan setiap satuan**.
5. Pilih salah satu dari dua tab **Satker Polda** atau **Polres & Polsek jajaran**.
6. Salin narasi atau unduh TXT. Filter daftar satuan, status dan unduh CSV tersedia.

## Struktur Excel

- **Sheet \`Data\`**: wajib memuat \`Tanggal kegiatan\`, \`Satuan\`, \`Tingkat\`, \`Kode\`. Dianjurkan pula \`Polres\`, \`Polsek\`, \`ID laporan utama\`, \`Tanggal lapor (WIB)\`.
- **Sheet \`Satuan tanpa laporan\`**: inventaris satuan dan Polres induk, termasuk yang tidak ada laporan. Kunci untuk mendeteksi **satuan tanpa laporan sama sekali**.
- **Sheet \`Ringkasan satuan\`**: boleh ada; tidak digunakan sebagai pengganti baris Data.

Jika \`Satuan tanpa laporan\` tidak ada, aplikasi tidak mengarang daftar satuan yang absen; hanya dapat memeriksa satuan yang memang muncul di Data.

**Keterbatasan:** Data Excel bukan data realtime. Status berlaku sesuai waktu dan cakupan file, tidak dapat menjamin data Posko telah lengkap atau terkini. Aplikasi tidak menilai apakah seluruh kewajiban kegiatan telah dipenuhi.

## Privasi & Pengujian

Jangan commit Excel yang berisi data internal atau identitas pelapor ke repository publik. Berkas Excel hanya diproses pada browser, sementara seluruh kode situs terbuka.

\`\`\`bash
node --test
\`\`\`
Node.js 20+; tidak membutuhkan dependency npm untuk unit test. Tes sintetis meliputi pemisahan Polda/Polres/Polsek, kode yang benar-benar tercatat, Polsek bernama sama, tanggal tertentu vs seluruh file, dan ketidaksesuaian antar-sheet.
