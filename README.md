<div align="center">

# LAPHAR QW
### Monitoring & Pemeriksaan Pelaporan Quick Wins

**Aplikasi analisis rekap Quick Wins untuk Polda Jawa Timur**

[**Buka Aplikasi**](https://shiroezero.github.io/lapposko2/) · [Panduan Penggunaan](#penggunaan) · [Guardrails](GUARDRAILS.md) · [Handover](HANDOVER.md)

![Platform](https://img.shields.io/badge/Platform-Web%20%26%20PWA-16335d?style=flat-square)
![Runtime](https://img.shields.io/badge/Runtime-Browser-3168a6?style=flat-square)
![Tests](https://img.shields.io/badge/Tests-Node.js-285d84?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-3d5979?style=flat-square)

**Unggah Excel → Tinjau laporan → Susun pengingat**

</div>

---

## Tentang aplikasi

**LAPHAR QW** membantu operator membaca ekspor Excel Posko Quick Wins, meninjau laporan per satuan dan tanggal, serta menyiapkan narasi pengingat untuk komunikasi operasional. Antarmuka dirancang responsif untuk desktop dan Android; aplikasi dapat dipasang sebagai PWA.

> [!IMPORTANT]
> **“Belum tercatat” tidak sama dengan “belum memenuhi kewajiban”.** Pembanding aplikasi saat ini berasal dari kode yang *teramati dalam Excel*, bukan daftar tugas resmi setiap satuan. Jangan gunakan keluaran aplikasi sebagai vonis keterlambatan, pelanggaran atau kepatuhan tanpa konfirmasi jadwal, cakupan satker, status penerimaan, dan jukrah terkait.

## Kapabilitas

| Area | Kemampuan |
|:--|:--|
| **Impor Excel** | Membaca sheet `Data` dan sheet pendukung tanpa mengubah file sumber. |
| **Monitoring** | Ringkasan laporan, tanggal kegiatan, jumlah baris/ID, satuan dengan/tanpa laporan. |
| **Pembanding kode** | Kode yang tidak ditemukan pada setiap satuan dibandingkan dengan kode teramati pada jenjang relevan. |
| **Narasi operasional** | Narasi kegiatan, Satker Polda, serta Polres–Polsek; dapat disalin atau diunduh sebagai TXT. |
| **Ekspor & filter** | Daftar unit, pencarian/filter wilayah, dan ekspor CSV. |
| **Antarmuka** | Responsif, tema terang/gelap, dapat dipasang sebagai PWA Android. |

### Bagaimana hasil dihitung?

**Dua konsep wajib dibedakan.**

1. **Data teramati:** kode dan laporan yang ada di workbook pada tanggal terpilih.
2. **Kewajiban pelaporan:** target per subkode, jenjang, pejabat, rentang waktu dan status yang harus diverifikasi pada sumber resmi.

Saat ini narasi satuan memakai konsep **pertama**. Sistem **belum** menerapkan pemeriksaan kepatuhan periodik lengkap berbasis jadwal resmi untuk seluruh 41 subkode. Kelas jadwal `schedule.mjs` bersifat parsial; sebagian kode masih memerlukan verifikasi, dan kategori yang muncul di halaman Posko tidak selalu identik dengan frekuensi target.

## Penggunaan

1. Buka **[LAPHAR QW](https://shiroezero.github.io/lapposko2/)**.
2. Pilih file ekspor Posko `.xlsx` atau `.xls` melalui kotak unggah.
3. Pastikan workbook memiliki sheet **`Data`**, terutama kolom **`Tanggal kegiatan`**, **`Satuan`**, **`Tingkat`**, dan **`Kode`**. Sheet **`Satuan tanpa laporan`** dan **`Ringkasan satuan`** digunakan bila tersedia.
4. Pilih tanggal kegiatan, baca ringkasan dan peringatan ketidaksesuaian data.
5. Periksa **tiga narasi** secara terpisah sebelum **Salin Narasi** atau **Unduh TXT**.
6. Konfirmasikan setiap dugaan kekurangan terhadap jadwal resmi dan pejabat/jenjang pelaksana sebelum mengirim pengingat.

**Interpretasi angka:** jumlah `ID laporan utama` unik berbeda dari jumlah baris kegiatan. Laporan sendiri berbeda dari jumlah laporan jajaran. Angka **0** adalah data valid, tidak boleh diperlakukan sebagai kosong.

## Arsitektur

```text
lapposko2/
├── index.html            # Struktur UI & metadata PWA
├── style.css             # Desain responsif, tema
├── app.js                # Impor Excel, state & interaksi
├── core.mjs              # Analisis satuan & narasi satuan
├── schedule.mjs          # Narasi jadwal (parsial; bukan compliance engine)
├── manifest.webmanifest  # Identitas PWA
├── sw.js                 # Cache aset aplikasi
├── icons/                # Favicon & ikon PWA
├── tests/                # Pengujian sintetis
├── GUARDRAILS.md         # Larangan, invariant & release checklist
├── HANDOVER.md           # Keputusan proyek, status & langkah lanjut
└── LICENSE               # MIT
```

### Pengembangan lokal

Tidak memerlukan build framework. Gunakan server statis untuk memuat modul JavaScript.

```bash
python -m http.server 8000
# buka http://localhost:8000
```

Untuk pengujian (Node.js 20+):

```bash
node --test
```

CI berada pada `.github/workflows/verify.yml`. Pengujian otomatis bukan pengganti pemeriksaan workbook nyata secara lokal, review jadwal Posko, ataupun verifikasi hasil deployment.

## Privasi & keamanan data

- Workbook dibaca pada browser pengguna; tidak ada database/VPS aplikasi.
- **Jangan commit atau publikasikan** laporan Quick Wins asli, data personel, atau data pelapor pada repository yang bersifat publik.
- Aplikasi memuat pustaka pembaca Excel dari CDN saat diperlukan; koneksi internet mungkin dibutuhkan.
- Service worker digunakan untuk aset aplikasi, bukan menyimpan workbook atau hasil analisis pengguna.
- Gunakan informasi dari aplikasi sebagai **bahan pemeriksaan**, bukan penetapan sanksi atau keputusan resmi.

## Status implementasi & roadmap

| Item | Status |
|:--|:--|
| Impor dan analisis workbook | Tersedia |
| Narasi satuan Polda serta Polres–Polsek | Tersedia (basis kode teramati) |
| Narasi kegiatan terjadwal | Tersedia secara parsial |
| PWA & tata letak mobile | Tersedia |
| Matriks kewajiban **per jenjang + per pejabat** | **Belum lengkap** |
| Validasi harian/mingguan/bulanan dengan jendela resmi | **Belum diimplementasikan menyeluruh** |
| Perlakuan status tertolak dan cutoff berbeda per subkode | **Perlu validasi** |
| Verifikasi benturan sumber QW 4.1–4.4 | **Terbuka** |

Pembahasan dan risiko pengembangan terkini: **[HANDOVER.md](HANDOVER.md)** dan **[GUARDRAILS.md](GUARDRAILS.md)**.

## Pemeliharaan & lisensi

Kontribusi/perubahan harus menjaga redaksi narasi yang telah disetujui, melindungi workbook pengguna, dan menggunakan data sintetis dalam tes. Baca **[GUARDRAILS.md](GUARDRAILS.md)** sebelum memodifikasi generator.

**MIT License** — lihat [LICENSE](LICENSE). Lisensi ini berlaku untuk kode dan dokumentasi repository; tidak memberikan hak atas data operasional pihak ketiga, lambang resmi, maupun aset yang bukan milik pemegang haknya.

<sub>Proyek perangkat bantu monitoring. Tidak diklaim sebagai aplikasi resmi/otoritas penetapan kepatuhan; hasil harus diverifikasi operator.</sub>


## Personalisasi narasi (15 Desember 2026)

Di area **Narasi pengingat → Atur isi narasi**, operator dapat:

- Membuka **Kecualikan program Quick Wins** dan mencentang kode yang **tidak ingin ditampilkan**. Tersedia seluruh **41 subkode** dalam urutan QW 1.1–1.14, QW 2.1–2.4, QW 3.1–3.4, QW 4.1–4.4, QW 5.1–5.4, QW 6.1–6.3, QW 7.1–7.4, dan QW 8.1–8.4. Pilihan berlaku pada narasi **Satker Polda dan Polres/Polsek**, termasuk tombol Salin dan Unduh TXT.
- Mengaktifkan **Hanya tampilkan Polres** pada tab **Polres & Polsek jajaran**. Semua baris Polsek tidak dimunculkan dalam narasi; Polres yang semula hanya ditampilkan sebagai induk Polsek juga tidak ditampilkan jika tidak memiliki kode/ketiadaan laporan sendiri. Penomoran Polres tetap berurutan.
- Menggunakan **Hapus semua centang** untuk mengembalikan narasi semula.

**Cakupan perubahan:** opsi hanya mengubah **narasi pengingat**; tidak mengubah workbook, analisis, daftar satuan, jumlah laporan, narasi jadwal kegiatan terpisah, maupun ekspor status CSV. Pilihan sementara selama halaman dibuka; pembaruan halaman mengembalikan pilihan ke kondisi awal. Kode yang dikecualikan bisa tetap tercatat dalam data/status karena hanya disembunyikan dari pesan pengingat. Label subkode belum semuanya memiliki nama kegiatan yang terverifikasi; kode tetap tersedia lengkap.
