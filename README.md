# LAPHAR Monitoring Quick Wins — Polda Jatim

Aplikasi **tanpa VPS, tanpa backend, dan tanpa biaya langganan** untuk mengubah satu Excel \`report-sent-YYYY-MM-DD-to-YYYY-MM-DD.xlsx\` menjadi **dua narasi pengingat**:

1. **Satker Polda Jawa Timur**: subkode laporan tingkat Polda yang belum muncul pada file, dibandingkan dengan acuan sementara.
2. **Polres jajaran**: rincian tingkat **Polres sendiri** dan **Polsek di bawah masing-masing Polres**, termasuk unit tanpa laporan sendiri.

Seluruh pembacaan Excel, perbandingan kode, dan pembuatan teks dilakukan **langsung di browser**. File laporan **tidak diunggah ke GitHub atau server**. Pengaturan acuan disimpan di \`localStorage\` browser.

## Cara menjalankan gratis melalui GitHub Pages

Repository ini **publik** sehingga memenuhi persyaratan GitHub Pages pada GitHub Free. Pengelola repository hanya perlu mengaktifkannya **sekali**:

1. Buka **Settings → Pages**.
2. Di **Build and deployment**, pilih **Deploy from a branch**.
3. Pilih **main**, folder **/(root)**, lalu **Save**.
4. Setelah GitHub Pages aktif, alamat biasanya menjadi **https://shiroezero.github.io/LAPHAR-MONITORING-QW-/**.

Tidak memerlukan GitHub Actions, database, VPS, pembayaran, atau kartu kredit. Aplikasi membutuhkan internet untuk memuat skrip **SheetJS CE 0.20.3** dari CDN resminya.

Untuk menjalankan lokal dari folder kode: \`python -m http.server 8000\`, lalu buka \`http://localhost:8000\`.

## Menggunakan aplikasi

1. Ekspor Excel laporan \`report-sent\` dari Posko.
2. Unggah berkas melalui tombol **Pilih File Excel** (atau drag-and-drop).
3. Tentukan **Tanggal kegiatan** jika file mencakup beberapa hari.
4. Periksa **Pengaturan pembanding subkode**; ubah sesuai jukrah dan periode yang berlaku, kemudian klik **Terapkan pembanding**.
5. Pilih tab **Satker Polda** atau **Polres & Polsek jajaran**.
6. Klik **Salin Narasi** atau **Unduh .txt**. Untuk Polres, dapat memilih satu wilayah atau seluruh jajaran.
7. Pada tabel **Status pelaporan setiap satuan**, pilih **Polsek / Polres / Polda** dan filter **Sudah melapor / Belum melapor**; gunakan pencarian nama satuan atau Polres induk. Klik **Unduh daftar CSV** untuk mendapatkan seluruh nama dan status satuan.

**Penting**: pencarian pada daftar satuan hanya menyaring tampilan; narasi Polres tetap memuat semua wilayah kecuali wilayah dipilih melalui menu **Pilih wilayah**.

## Format Excel yang didukung

- Sheet **Data**: kolom wajib \`Tanggal kegiatan\`, \`Satuan\`, \`Tingkat\`, \`Kode\`. Kolom disarankan: \`Tanggal lapor (WIB)\`, \`Polres\`, \`Polsek\`, \`ID laporan utama\`.
- Sheet **Satuan tanpa laporan**: daftar seluruh satuan (\`Satuan\`, \`Tingkat\`, \`Polres\`, \`Polsek\`) untuk mendeteksi Polres/Polsek **tanpa laporan sama sekali**.
- Sheet **Ringkasan satuan** bersifat opsional; aplikasi menghitung ulang berdasarkan baris \`Data\` dan roster.

\`Tingkat\` harus bernilai **Polda**, **Polres**, atau **Polsek**. **Laporan Polsek tidak dihitung sebagai laporan Polres sendiri.** Satuan diidentifikasi berdasarkan jenjang, nama, dan untuk Polsek juga **Polres induk**, agar nama-nama yang sama di Polres berbeda tidak tergabung. \`ID laporan utama\` dipakai untuk menghitung jumlah laporan berbeda, sedangkan subkode dihitung menurut kemunculan \`Kode\`.

Jika sheet roster tidak ada, aplikasi hanya dapat membandingkan satuan yang ada pada sheet Data. Satuan yang sama sekali tidak pernah muncul **tidak boleh disimpulkan telah melapor**.

## Keterbatasan dan integritas analisis

**Pembanding bawaan adalah sementara.** Daftar awal diambil dari **contoh narasi kekurangan QW tanggal 11 Desember 2026**, bukan jukrah resmi dan bukan dasar memastikan kewajiban tiap unit. Subkode 1.14 Polsek yang hanya muncul pada sebagian contoh tidak otomatis dijadikan kewajiban semua Polsek. Aturan mingguan, bulanan, serta pengecualian spesifik satuan/periode belum dimodelkan.

Hasil **"belum tercatat"** berarti tidak ada baris dengan subkode itu pada tanggal yang dipilih dan pada file yang diunggah, sesuai pembanding terpilih; bukan berarti kegiatan pasti tidak dilaksanakan. Verifikasi dengan satker/satwil diperlukan sebelum mengirim teguran resmi.

Waktu yang ditampilkan adalah **timestamp laporan terakhir dalam Excel**, bukan waktu ekspor file atau waktu Posko diperiksa. Jika satuan terdaftar berbeda dari acuan 39 Polres, aplikasi menampilkan peringatan.

## Struktur kode

- \`index.html\` — halaman aplikasi.
- \`style.css\` — tampilan navy, responsif.
- \`app.js\` — baca Excel di browser, interaksi, penyalinan dan unduhan.
- \`core.mjs\` — aturan pembanding, normalisasi, hierarki Polda/Polres/Polsek, generator narasi.
- \`tests/core.test.mjs\` — pengujian logika tanpa kebutuhan paket tambahan.

Jalankan \`node --test\` pada Node.js 20+.

## Privasi

Jangan mengunggah Excel yang berisi identitas pelapor, nomor laporan, atau tautan bukti dukung sebagai file publik di repository. Hanya kode aplikasi ini yang seharusnya ada di GitHub.
