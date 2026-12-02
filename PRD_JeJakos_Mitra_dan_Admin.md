# PRD JeJakos — Portal Mitra & Panel Admin Penyedia

| | |
|---|---|
| **Produk** | JeJakos : Platform Digitalisasi Kos Jambi |
| **Cakupan dokumen** | Portal Mitra (pemilik kos) dan Panel Admin Penyedia |
| **Versi / tanggal** | 1.0 (draf) / 2 Desember 2026 |
| **Platform** | Web responsif |
| **Teknologi** | Frontend React · Backend Node.js + Express.js · Database MySQL |
| **Status** | Draf untuk ditinjau tim |

> Catatan konvensi: nilai bertanda **[TBD]** belum diputuskan dan menunggu validasi (survei, wawancara mitra, atau kajian regulasi). Nilai bertanda **(usulan)** adalah default awal yang dapat dikonfigurasi, bukan keputusan final.

---

## 1. Ringkasan

### 1.1 Latar belakang singkat
JeJakos mendigitalkan seluruh perjalanan sewa kos di Provinsi Jambi: pencarian, pemesanan, pembayaran, pengelolaan penghuni, pengaduan, hingga ulasan. Pencari kos mencari lewat chatbot, filter, dan peta. Di sisi lain, **mitra** (pemilik kos) membutuhkan alat untuk memasarkan kamar dan mengelola penghuni, sedangkan **admin penyedia** membutuhkan alat untuk menjaga mutu data, mengurus langganan, dan memoderasi konten. Dokumen ini mendefinisikan kebutuhan produk untuk dua sisi tersebut.

### 1.2 Masalah yang diselesaikan
| Pihak | Masalah | Dampak |
|---|---|---|
| Mitra | Kamar kosong tidak sampai ke pencari yang tepat; iklan di media sosial berupa teks bebas dan jarang diperbarui | Pendapatan hilang, waktu terbuang untuk menjawab penanya yang tidak cocok |
| Mitra | Penagihan, pengaduan penghuni, dan riwayat sewa dikelola manual | Tagihan terlambat, keluhan tidak tercatat, tidak ada rekam jejak |
| Admin | Kualitas listing tidak terjamin dan ulasan rentan disalahgunakan | Kepercayaan pencari turun |
| Admin | Platform butuh pendapatan berulang untuk operasional | Layanan sulit dipelihara tanpa model langganan |

### 1.3 Tujuan produk (sisi Mitra dan Admin)
1. Mitra dapat mendaftarkan kos, mengelola kamar, dan menerima pemesanan **tanpa bantuan teknis**.
2. Mitra dapat mengelola siklus sewa (penghuni → tagihan → pembayaran → pengaduan) dalam satu tempat.
3. Admin dapat memverifikasi mitra dan listing, mengelola paket langganan, dan memoderasi konten secara efisien dan terdokumentasi.
4. Pendapatan langganan dapat dikelola secara transparan tanpa merugikan mitra (tidak ada penyanderaan data).

### 1.4 Di luar cakupan dokumen ini
- Antarmuka pencari kos dan chatbot (dibahas pada PRD terpisah; di sini hanya muncul sebagai sumber data/peristiwa bagi Mitra dan Admin).
- Aplikasi seluler native.
- Akuntansi lengkap, inventaris barang, integrasi perangkat keras (kunci pintar), dan mediasi sengketa.
- Skema dana singgah (escrow) di rekening platform.

---

## 2. Tujuan Terukur (Metrik Keberhasilan)

Angka target ditetapkan setelah survei dan wawancara karena populasi kos di Jambi belum terdata. Metrik yang dipantau:

| Area | Metrik | Target |
|---|---|---|
| Aktivasi mitra | Persentase mitra terdaftar yang menyelesaikan listing pertama (≥1 kos, ≥1 kamar, ≥3 foto) | [TBD] |
| Waktu onboarding | Waktu median dari registrasi sampai listing terbit | [TBD] |
| Respons mitra | Median waktu mitra menanggapi pemesanan | [TBD] |
| Penagihan | Persentase tagihan yang diterbitkan sistem tanpa input manual | [TBD] |
| Pengaduan | Median waktu penyelesaian tiket; persentase tiket tanpa tanggapan melewati batas waktu | [TBD] |
| Langganan | Konversi uji coba → berbayar; retensi bulanan | [TBD] |
| Kualitas data | Persentase listing terverifikasi; jumlah laporan penyalahgunaan per 100 ulasan | [TBD] |
| Admin | Median waktu verifikasi mitra/listing | [TBD] |

---

## 3. Persona & Peran

### 3.1 Mitra
| Persona | Deskripsi | Kebutuhan utama | Paket yang relevan |
|---|---|---|---|
| **Mitra Rumahan** | Individu dengan sedikit kamar (mis. di rumah sendiri); literasi digital bervariasi | Iklan murah, alur sederhana, penagihan tidak merepotkan | Dasar |
| **Mitra Pengelola** | Mengelola satu atau beberapa kos dengan puluhan kamar | Pencatatan penghuni, tagihan otomatis, laporan tunggakan | Profesional |
| **Mitra Skala Usaha** | Mengelola beberapa bangunan dengan staf | Multi-properti, peran staf, ekspor laporan | Skala Usaha |
| **Staf Mitra** | Karyawan/penjaga kos yang diberi akses terbatas | Memproses pemesanan, menanggapi pengaduan | — (hak akses dari mitra) |

> Dugaan tentang persona ini bersumber dari pengamatan awal dan harus divalidasi lewat wawancara pada tahap analisis.

### 3.2 Admin Penyedia
| Peran | Tanggung jawab | Hak akses |
|---|---|---|
| **Super Admin** | Konfigurasi sistem, paket langganan, manajemen akun admin | Penuh |
| **Admin Verifikasi & Moderasi** | Verifikasi mitra dan listing, moderasi ulasan dan laporan | Verifikasi, moderasi, baca data mitra terbatas |
| **Admin Keuangan** | Penagihan langganan, rekonsiliasi pembayaran langganan | Langganan dan tagihan platform |
| **Admin Dukungan** | Menangani tiket bantuan dari mitra | Tiket bantuan, baca data mitra terbatas |

> Pada rilis awal peran-peran ini boleh dijalankan oleh satu-dua orang; pemisahan peran dipertahankan di tingkat hak akses (RBAC) agar siap diperluas.

---

## 4. Asumsi, Batasan, dan Dependensi

### 4.1 Asumsi
- Cukup banyak pemilik kos bersedia mendaftar dan berlangganan bila manfaatnya nyata (diuji lewat wawancara).
- Mitra memiliki akses internet dan perangkat yang memadai; antarmuka dirancang responsif untuk ponsel.
- Sebagian kos menerapkan pembayaran tahunan (klaim dari laman promosi pihak lain, perlu diverifikasi), sehingga mesin penagihan harus mendukung periode **harian, bulanan, dan tahunan**.
- Data awal kos dikumpulkan manual bersama mitra karena tidak ada sumber data resmi untuk diimpor.

### 4.2 Batasan
- Pembayaran memakai penyedia pihak ketiga berizin (dukungan QRIS). Skema aliran dana awal: dana diteruskan ke mitra, status dicatat di sistem; **pencatatan pembayaran manual oleh mitra tetap didukung**.
- Pada rilis purwarupa, pembayaran sungguhan, notifikasi lintas kanal, dan penagihan langganan otomatis dapat berjalan dalam mode uji.
- Verifikasi admin = pemeriksaan dokumen dan foto, **bukan** inspeksi fisik; label "terverifikasi" bukan jaminan kualitas bangunan.
- Urutan rekomendasi chatbot ditentukan kesesuaian dengan kriteria pengguna, **tidak** dipengaruhi paket langganan.
- Pemrosesan data pribadi mengacu pada UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi; dokumen ini bukan analisis hukum dan perlu ditinjau ahli hukum sebelum peluncuran terbuka.

### 4.3 Dependensi
| Dependensi | Kegunaan | Keputusan |
|---|---|---|
| Penyedia pembayaran berizin (QRIS, transfer, dompet digital) | Pembayaran sewa & langganan | Pemilihan penyedia [TBD] |
| Layanan peta | Penentuan lokasi kos dan jarak | Sumber terbuka atau komersial, diputuskan pada sprint pertama |
| Layanan notifikasi (email, push peramban, opsional pesan instan resmi) | Pengingat tagihan, status pemesanan | Kanal pesan instan bergantung biaya |
| Model bahasa (via API) | Chatbot (bukan fokus dokumen ini) | — |

---

## 5. Ringkasan Perjalanan Pengguna

### 5.1 Mitra
1. **Daftar** → unggah dokumen verifikasi → menunggu verifikasi admin.
2. **Pilih paket** (uji coba gratis) → **buat kos & kamar** (foto, fasilitas, harga, periode bayar) → listing diajukan.
3. **Listing terverifikasi tampil** → pencari mengirim pesan/pemesanan → mitra **menerima atau menolak**.
4. **Pemesanan diterima** → sistem menerbitkan tagihan awal → pembayaran terkonfirmasi → **penghuni tercatat**, tagihan berikutnya dijadwalkan.
5. **Selama menghuni**: tagihan berulang dan pengingat otomatis; **pengaduan** masuk sebagai tiket; **ulasan** diterima dan dapat ditanggapi.
6. **Langganan** mendekati jatuh tempo → pengingat → perpanjang atau turun paket (data tetap aman).

### 5.2 Admin
1. **Antrean verifikasi** → periksa dokumen mitra dan listing → setujui/tolak dengan alasan.
2. **Kelola paket & penagihan langganan** → pantau jatuh tempo, masa tenggang, dan pembayaran.
3. **Moderasi** laporan ulasan/penyalahgunaan → keputusan tercatat.
4. **Pantau** dasbor platform, percakapan chatbot yang gagal (tersamarkan), dan tiket bantuan mitra.

---

## 6. Kebutuhan Fungsional — Portal Mitra

Prioritas memakai MoSCoW: **M** (Must), **S** (Should), **C** (Could). Kolom **Rilis**: **R1** = purwarupa/MVP, **R2** = pasca-purwarupa.

### M1. Registrasi, Onboarding, dan Verifikasi
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M1.1 | Mitra dapat mendaftar dengan email/nomor ponsel dan kata sandi, serta memverifikasi kontak | M | R1 |
| M1.2 | Mitra melengkapi profil usaha (nama usaha, kontak, alamat) dan mengunggah dokumen verifikasi (mis. identitas dan bukti kepemilikan/pengelolaan, **[TBD jenis dokumen]**) | M | R1 |
| M1.3 | Mitra melihat status verifikasi (menunggu / disetujui / ditolak + alasan) dan dapat mengajukan ulang | M | R1 |
| M1.4 | Panduan awal (onboarding checklist): lengkapi profil → buat kos → tambah kamar → unggah foto | S | R1 |
| M1.5 | Mitra dapat mengundang staf dengan hak akses terbatas | S | R2 |

**Kriteria penerimaan (M1.1–M1.3)**
- Kata sandi disimpan sebagai hash; kontak terverifikasi sebelum akun aktif.
- Mitra tidak dapat menerbitkan listing sebelum profil dan dokumen minimal lengkap.
- Penolakan verifikasi selalu disertai alasan yang terlihat oleh mitra.

### M2. Manajemen Kos & Kamar
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M2.1 | CRUD kos: nama, alamat, titik peta, tipe (putra/putri/campur), aturan kos, deskripsi | M | R1 |
| M2.2 | CRUD kamar: nomor/nama, ukuran, harga, **periode bayar** (harian/bulanan/tahunan), fasilitas, status | M | R1 |
| M2.3 | Unggah dan urutkan foto kos/kamar (batas jumlah dan ukuran, **[TBD]**) | M | R1 |
| M2.4 | Penentuan lokasi pada peta (pin dapat digeser) dan jarak ke titik acuan (mis. kampus) dihitung sistem | M | R1 |
| M2.5 | Status ketersediaan kamar (tersedia / dipesan / terisi / nonaktif) dengan pembaruan manual dan otomatis | M | R1 |
| M2.6 | Listing berstatus *draft → menunggu verifikasi → terverifikasi/ditolak → nonaktif* (lihat §9) | M | R1 |
| M2.7 | Duplikasi kamar (menyalin data ke kamar sejenis) untuk mempercepat input | S | R1 |
| M2.8 | Impor massal kamar dari berkas tabel (CSV) | C | R2 |

**Kriteria penerimaan**
- Kamar tidak dapat dipublikasikan tanpa harga, periode bayar, ≥1 fasilitas, dan ≥3 foto (batas dapat dikonfigurasi).
- Perubahan harga pada kamar berpenghuni **tidak** mengubah tagihan yang sudah diterbitkan.
- Kamar yang punya pemesanan/sewa aktif tidak dapat dihapus, hanya dinonaktifkan.

### M3. Pemesanan & Percakapan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M3.1 | Daftar permintaan pemesanan dan pengajuan survei dengan status dan batas waktu respons | M | R1 |
| M3.2 | Mitra dapat **menerima atau menolak** pemesanan (penolakan dengan alasan singkat) | M | R1 |
| M3.3 | Percakapan langsung dengan pencari/penyewa (teks; riwayat tersimpan) | M | R1 |
| M3.4 | Pemesanan yang belum dibayar sampai batas waktu otomatis kedaluwarsa dan kamar kembali tersedia | M | R1 |
| M3.5 | Pengingat bila permintaan belum ditanggapi mendekati batas waktu | S | R1 |
| M3.6 | Balasan cepat (templat pesan) untuk pertanyaan umum | C | R2 |

**Kriteria penerimaan**
- Satu kamar tidak dapat menerima dua pemesanan aktif yang bentrok pada rentang waktu yang sama.
- Setiap perubahan status pemesanan tercatat (siapa, kapan) dan memicu notifikasi ke pencari.

### M4. Penghuni & Sewa
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M4.1 | Pemesanan yang diterima dan dibayar otomatis membuat **sewa aktif** + catatan penghuni | M | R1 |
| M4.2 | Daftar penghuni per kos/kamar: kontak, tanggal mulai, periode, tarif, status | M | R1 |
| M4.3 | Pencatatan sewa manual (penghuni yang tidak datang lewat platform) | S | R1 |
| M4.4 | Pengakhiran/perpanjangan sewa dengan tanggal efektif dan alasan | M | R1 |
| M4.5 | Riwayat sewa per kamar dan per penghuni | S | R2 |

**Kriteria penerimaan**
- Pengakhiran sewa mengembalikan status kamar menjadi tersedia pada tanggal efektif dan menghentikan tagihan berulang berikutnya.
- Data penghuni hanya dapat dilihat oleh mitra/staf yang berwenang atas kos tersebut.

### M5. Tagihan & Pembayaran
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M5.1 | Tagihan berulang otomatis sesuai periode sewa (harian/bulanan/tahunan) | M | R1 |
| M5.2 | Penerbitan tagihan manual/tambahan (mis. biaya listrik, denda) dengan rincian | S | R1 |
| M5.3 | Pencatatan **pembayaran manual** (tunai/transfer) beserta bukti | M | R1 |
| M5.4 | Pembayaran digital melalui penyedia pembayaran (QRIS, transfer, dompet digital) dengan konfirmasi otomatis | M | R1 (mode uji) / R2 (sungguhan) |
| M5.5 | Status tagihan: terbit → dibayar sebagian → lunas → jatuh tempo → dibatalkan | M | R1 |
| M5.6 | Pengingat otomatis ke penyewa sebelum dan sesudah jatuh tempo (jadwal dapat diatur mitra) | M | R1 |
| M5.7 | Rekap tunggakan per kamar/penghuni | S | R1 |
| M5.8 | Ekspor rekap pembayaran (CSV/PDF) | C | R2 |

**Kriteria penerimaan**
- Tagihan yang sudah berstatus lunas tidak dapat diubah; koreksi dilakukan lewat tagihan/penyesuaian baru yang tercatat.
- Pembayaran manual dan digital pada satu tagihan dijumlahkan; sistem tidak mengizinkan total melebihi nilai tagihan tanpa penanda kelebihan bayar.
- Setiap konfirmasi pembayaran dari penyedia bersifat idempoten (notifikasi ganda tidak membuat pembayaran ganda).

### M6. Pengaduan Penyewa (Tiket)
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M6.1 | Mitra menerima tiket pengaduan dengan kategori, deskripsi, dan foto | M | R1 |
| M6.2 | Status tiket: baru → diproses → selesai (dapat dibuka kembali oleh penyewa) | M | R1 |
| M6.3 | Tanggapan dan catatan riwayat pada tiket | M | R1 |
| M6.4 | Notifikasi tiket baru dan pengingat bila melewati batas waktu respons | M | R1 |
| M6.5 | Eskalasi otomatis ke admin bila tiket tidak ditanggapi melewati batas waktu | S | R2 |

> Platform tidak memutuskan sengketa; tiket berfungsi sebagai pencatatan dan komunikasi.

### M7. Ulasan & Reputasi
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M7.1 | Mitra melihat ulasan dan rating per aspek (kebersihan, keamanan, fasilitas, responsivitas) | M | R1 |
| M7.2 | Mitra dapat **menanggapi** ulasan secara terbuka, **tidak dapat menghapus/menyunting** ulasan | M | R1 |
| M7.3 | Mitra dapat **melaporkan** ulasan yang melanggar ketentuan (ujaran kebencian, data pribadi, dll.) ke admin | M | R1 |
| M7.4 | Ringkasan tema ulasan pada dasbor | C | R2 |

### M8. Dasbor & Laporan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M8.1 | Dasbor ringkas: kamar kosong, permintaan pemesanan baru, tagihan jatuh tempo, tiket belum ditanggapi, status langganan | M | R1 |
| M8.2 | Laporan okupansi dan pendapatan per periode/kos | S | R2 |
| M8.3 | Ekspor laporan | C | R2 |

### M9. Langganan Mitra
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M9.1 | Masa **uji coba gratis** saat mendaftar (durasi **[TBD]**) | M | R1 |
| M9.2 | Melihat paket, cakupan fitur, status, dan tanggal jatuh tempo | M | R1 |
| M9.3 | Memilih, membayar, memperpanjang, serta naik/turun paket | M | R1 (mode uji) / R2 (sungguhan) |
| M9.4 | Pengingat jatuh tempo kepada mitra | M | R1 |
| M9.5 | Riwayat tagihan langganan dan bukti pembayaran | S | R2 |
| M9.6 | Setelah masa tenggang, fitur berbayar dinonaktifkan **tanpa menghapus data**; riwayat penghuni dan tagihan tetap dapat **diunduh** | M | R1 |

### M10. Notifikasi & Pengaturan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| M10.1 | Notifikasi dalam aplikasi untuk pemesanan, pembayaran, pengaduan, ulasan, dan langganan | M | R1 |
| M10.2 | Notifikasi email; notifikasi push peramban | S | R1 / R2 |
| M10.3 | Preferensi notifikasi per jenis peristiwa | C | R2 |
| M10.4 | Pengelolaan akun: ubah kata sandi, kontak, rekening/penerimaan pembayaran | M | R1 |

---

## 7. Kebutuhan Fungsional — Panel Admin Penyedia

### A1. Autentikasi, Peran, dan Audit
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A1.1 | Login admin dengan kata sandi kuat; verifikasi dua langkah **[TBD]** | M | R1 |
| A1.2 | Kontrol akses berbasis peran (Super Admin, Verifikasi & Moderasi, Keuangan, Dukungan) | M | R1 |
| A1.3 | **Audit log** untuk setiap tindakan penting (verifikasi, moderasi, ubah paket, ubah data pengguna): siapa, kapan, apa, nilai sebelum/sesudah | M | R1 |
| A1.4 | Manajemen akun admin (tambah, ubah peran, nonaktifkan) | M | R1 |

### A2. Verifikasi Mitra & Listing
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A2.1 | Antrean verifikasi mitra dengan dokumen yang dapat dilihat dan filter status | M | R1 |
| A2.2 | Antrean verifikasi listing: kelengkapan data, foto, lokasi, dan kewajaran harga | M | R1 |
| A2.3 | Aksi: setujui / tolak (alasan wajib dari daftar + catatan) / minta perbaikan | M | R1 |
| A2.4 | Pencabutan status terverifikasi dan penangguhan listing dengan alasan | M | R1 |
| A2.5 | Daftar periksa (checklist) verifikasi yang dapat dikonfigurasi | S | R2 |
| A2.6 | Deteksi duplikat listing (alamat/foto/kontak serupa) | C | R2 |

**Kriteria penerimaan**
- Keputusan verifikasi selalu meninggalkan jejak audit dan memicu notifikasi ke mitra.
- Label "terverifikasi" menampilkan keterangan bahwa verifikasi bersifat dokumen/foto, bukan inspeksi fisik.

### A3. Manajemen Paket Langganan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A3.1 | CRUD paket: nama, harga (**[TBD]**), periode, batas (jumlah kos/kamar/staf), fitur aktif (feature flag) | M | R1 |
| A3.2 | Pengaturan masa uji coba, masa tenggang (usulan awal 7 hari), dan aturan pengingat | M | R1 |
| A3.3 | Versi harga: perubahan harga berlaku untuk langganan baru/perpanjangan, tidak mengubah periode berjalan | M | R1 |
| A3.4 | Pengecualian/komplimen paket untuk mitra tertentu (mis. program percontohan) dengan alasan tercatat | S | R2 |

### A4. Penagihan Langganan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A4.1 | Daftar langganan mitra: status, paket, jatuh tempo | M | R1 |
| A4.2 | Penerbitan tagihan langganan otomatis dan pengingat jatuh tempo | M | R1 (mode uji) / R2 |
| A4.3 | Mesin status langganan: uji coba → aktif → jatuh tempo → masa tenggang → nonaktif (lihat §9) | M | R1 |
| A4.4 | Rekonsiliasi pembayaran langganan dengan laporan penyedia pembayaran | S | R2 |
| A4.5 | Pencatatan pembayaran langganan manual (transfer) beserta bukti, oleh Admin Keuangan | S | R1 |
| A4.6 | Laporan pendapatan langganan (per paket, per periode) | S | R2 |

### A5. Moderasi Ulasan & Laporan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A5.1 | Antrean laporan ulasan/penyalahgunaan dari mitra dan pencari | M | R1 |
| A5.2 | Aksi: tinggalkan / sembunyikan / hapus karena melanggar ketentuan, dengan alasan | M | R1 |
| A5.3 | Moderasi **hanya** untuk pelanggaran ketentuan (ujaran kebencian, data pribadi, spam); admin **tidak** dapat mengubah rating atau isi ulasan | M | R1 |
| A5.4 | Pemantauan sebaran rating per kos/wilayah untuk mendeteksi gejala penggelembungan rating | S | R2 |

### A6. Manajemen Pengguna & Konten
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A6.1 | Pencarian dan detail akun (mitra, pencari) dengan data minimal yang diperlukan untuk dukungan | M | R1 |
| A6.2 | Penangguhan/pengaktifan akun dengan alasan | M | R1 |
| A6.3 | Menangani permintaan penghapusan data pribadi (sesuai UU PDP) | S | R2 |

### A7. Dukungan Mitra
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A7.1 | Tiket bantuan dari mitra (kategori, status, riwayat) | S | R1 |
| A7.2 | Eskalasi pengaduan penyewa yang tidak ditanggapi mitra (peringatan ke admin) | S | R2 |
| A7.3 | Basis pengetahuan/FAQ untuk mitra | C | R2 |

### A8. Pemantauan Chatbot (Sisi Admin)
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A8.1 | Daftar percakapan chatbot yang **gagal** atau diakhiri tanpa memilih kos, dalam bentuk **tersamarkan** (tanpa identitas) | S | R1 |
| A8.2 | Metrik chatbot: tingkat keberhasilan tugas, jumlah koreksi pemeriksa keluaran | S | R2 |
| A8.3 | Umpan balik jempol atas/bawah dari pengguna | C | R2 |

### A9. Dasbor & Laporan Platform
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A9.1 | Dasbor: jumlah mitra/listing/kamar, antrean verifikasi, langganan aktif/jatuh tempo, pemesanan, laporan terbuka | M | R1 |
| A9.2 | Peta sebaran listing per kabupaten/kota di Provinsi Jambi | S | R2 |
| A9.3 | Ekspor laporan | C | R2 |

### A10. Konfigurasi Sistem
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| A10.1 | Parameter yang dapat dikonfigurasi tanpa deploy: batas waktu pemesanan, batas respons tiket, masa tenggang, batas foto, daftar fasilitas, kategori pengaduan | M | R1 |
| A10.2 | Daftar titik acuan lokal (kampus, pusat kota, dsb.) untuk perhitungan jarak | S | R1 |
| A10.3 | Pengelolaan templat notifikasi | C | R2 |

---

## 8. Aturan Bisnis

| ID | Aturan |
|---|---|
| BR-01 | Hanya **penyewa dengan riwayat sewa tercatat** yang dapat menulis ulasan untuk kos tersebut. |
| BR-02 | Pemilik **dapat menanggapi** tetapi **tidak dapat menghapus/menyunting** ulasan. Admin hanya memoderasi pelanggaran ketentuan. |
| BR-03 | **Urutan rekomendasi** tidak dipengaruhi paket langganan. Bila kelak ada penempatan berbayar, wajib berlabel jelas. |
| BR-04 | Penonaktifan langganan **tidak menghapus data**; listing dapat diturunkan tampilannya, riwayat penghuni/tagihan tetap dapat diunduh. |
| BR-05 | Mitra hanya dapat melihat data penghuni dan percakapan **di kos miliknya**; admin hanya melihat data yang diperlukan untuk verifikasi, moderasi, atau dukungan. |
| BR-06 | Satu kamar tidak boleh memiliki dua pemesanan/sewa aktif yang bentrok. |
| BR-07 | Tagihan berstatus lunas tidak dapat diubah; koreksi lewat penyesuaian yang tercatat. |
| BR-08 | Pemesanan yang tidak dibayar sampai batas waktu kedaluwarsa otomatis. |
| BR-09 | Perubahan harga paket langganan tidak berlaku surut pada periode berjalan. |
| BR-10 | Setiap tindakan admin yang memengaruhi mitra/pengguna tercatat pada audit log. |
| BR-11 | Pembayaran manual selalu dimungkinkan sebagai alternatif pembayaran digital. |
| BR-12 | Data pribadi dikumpulkan seminimal mungkin dan hanya dipakai sesuai tujuan yang diberitahukan; permintaan penghapusan data dilayani sesuai ketentuan. |

---

## 9. Diagram Status (Mesin Status)

### 9.1 Listing
| Dari | Peristiwa | Ke |
|---|---|---|
| Draft | Mitra mengajukan | Menunggu verifikasi |
| Menunggu verifikasi | Admin setujui | Terverifikasi (tayang) |
| Menunggu verifikasi | Admin tolak/minta perbaikan | Ditolak → Draft |
| Terverifikasi | Mitra nonaktifkan / langganan nonaktif / admin tangguhkan | Nonaktif |
| Nonaktif | Mitra aktifkan (syarat terpenuhi) | Menunggu verifikasi atau Terverifikasi |

### 9.2 Pemesanan
| Dari | Peristiwa | Ke |
|---|---|---|
| Diajukan | Mitra menerima | Menunggu pembayaran |
| Diajukan | Mitra menolak / kedaluwarsa | Ditolak / Kedaluwarsa |
| Menunggu pembayaran | Pembayaran terkonfirmasi | Terkonfirmasi (sewa aktif dibuat) |
| Menunggu pembayaran | Batas waktu lewat | Kedaluwarsa (kamar kembali tersedia) |

### 9.3 Tagihan
| Dari | Peristiwa | Ke |
|---|---|---|
| Terbit | Pembayaran sebagian | Dibayar sebagian |
| Terbit / Dibayar sebagian | Pembayaran penuh | Lunas |
| Terbit / Dibayar sebagian | Lewat jatuh tempo | Jatuh tempo |
| Terbit | Dibatalkan mitra (dengan alasan) | Dibatalkan |

### 9.4 Tiket Pengaduan
| Dari | Peristiwa | Ke |
|---|---|---|
| Baru | Mitra menanggapi | Diproses |
| Diproses | Mitra menandai selesai | Selesai |
| Selesai | Penyewa membuka kembali | Diproses |
| Baru / Diproses | Melewati batas waktu | Eskalasi ke admin (R2) |

### 9.5 Langganan Mitra
| Dari | Peristiwa | Ke |
|---|---|---|
| Uji coba | Mitra membayar paket | Aktif |
| Uji coba | Masa uji coba habis tanpa pembayaran | Jatuh tempo → Masa tenggang |
| Aktif | Periode berakhir tanpa perpanjangan | Jatuh tempo |
| Jatuh tempo | Masuk masa tenggang (usulan awal 7 hari) | Masa tenggang |
| Masa tenggang | Pembayaran | Aktif |
| Masa tenggang | Masa tenggang habis | Nonaktif (fitur berbayar mati, data aman) |
| Nonaktif | Mitra membayar | Aktif |

---

## 10. Struktur Paket Langganan & Matriks Fitur

Harga **[TBD]** — ditetapkan setelah wawancara mitra. Struktur di bawah adalah usulan.

| Fitur | Uji Coba | Dasar | Profesional | Skala Usaha |
|---|:---:|:---:|:---:|:---:|
| Listing kos & kamar, peta, percakapan | ✓ | ✓ | ✓ | ✓ |
| Pemesanan & pembayaran | ✓ | ✓ | ✓ | ✓ |
| Ulasan & tanggapan | ✓ | ✓ | ✓ | ✓ |
| Pencatatan penghuni | — | — | ✓ | ✓ |
| Tagihan otomatis & pengingat | — | — | ✓ | ✓ |
| Tiket pengaduan | — | — | ✓ | ✓ |
| Laporan ringkas | — | — | ✓ | ✓ |
| Multi-properti | — | — | — | ✓ |
| Peran staf | — | — | — | ✓ |
| Ekspor laporan | — | — | — | ✓ |
| Batas jumlah kamar | [TBD] | [TBD] | [TBD] | [TBD] |
| Posisi dalam rekomendasi | netral | netral | netral | netral |

Prinsip: (1) fitur yang membuat platform berguna bagi pencari tersedia di paket paling dasar; (2) paket lebih tinggi menambah **kemampuan pengelolaan**, bukan keunggulan tersembunyi dalam rekomendasi; (3) ada masa uji coba gratis.

---

## 11. Model Data Ringkas (Mitra & Admin)

Basis data: MySQL. Entitas utama beserta relasinya (diagram ERD dibuat terpisah oleh perancang sistem).

| Entitas | Atribut kunci (ringkas) | Relasi |
|---|---|---|
| `users` | id, peran, email/ponsel, hash_sandi, status | 1–1 `partner_profiles` |
| `partner_profiles` | id, user_id, nama_usaha, kontak, status_verifikasi | 1–N `properties`; 1–N `subscriptions` |
| `staff_access` | partner_id, user_id, hak_akses | N–N antara mitra dan staf |
| `verification_documents` | partner_id, jenis, berkas, status, catatan | N–1 `partner_profiles` |
| `properties` (kos) | partner_id, nama, alamat, lat, lng, tipe, aturan, status | 1–N `rooms`, `property_photos` |
| `rooms` | property_id, nama, harga, periode_bayar, status | N–N `facilities`; 1–N `bookings` |
| `facilities`, `room_facilities` | nama; penghubung | N–N |
| `bookings` | room_id, seeker_id, rentang, status, batas_bayar | 0–1 `tenancies` |
| `tenancies` (sewa) | room_id, tenant_id, mulai, selesai, tarif, periode, status | 1–N `invoices`, `complaints`, 0–1 `reviews` |
| `invoices` | tenancy_id, periode, jumlah, jatuh_tempo, status | 1–N `payments` |
| `payments` | invoice_id, metode, jumlah, referensi_penyedia, status | N–1 `invoices` |
| `complaints` + `complaint_replies` | tenancy_id, kategori, status | 1–N balasan |
| `reviews` | tenancy_id, rating per aspek, teks, status_moderasi | 1–1 sewa; 0–1 tanggapan mitra |
| `conversations`, `messages` | peserta, isi, waktu | 1–N |
| `plans` | nama, harga, periode, batas, fitur | 1–N `subscriptions` |
| `subscriptions` | partner_id, plan_id, status, mulai, jatuh_tempo, tenggang_hingga | 1–N `subscription_invoices` |
| `subscription_invoices` | subscription_id, jumlah, status, referensi | — |
| `moderation_reports` | target (ulasan/listing), pelapor, alasan, keputusan | — |
| `audit_logs` | aktor, aksi, entitas, sebelum, sesudah, waktu | — |
| `system_settings` | kunci, nilai | — |
| `chatbot_logs` | kriteria terstruktur, hasil, tersamarkan | (hanya baca bagi admin) |

---

## 12. Kebutuhan Nonfungsional

| Kategori | Kebutuhan |
|---|---|
| **Keamanan** | HTTPS; hash kata sandi; RBAC untuk mitra, staf, dan semua peran admin; pembatasan percobaan masuk; validasi input; perlindungan terhadap serangan web umum; unggahan berkas dipindai/divalidasi jenis dan ukurannya |
| **Privasi (UU PDP)** | Persetujuan pengguna dan pemberitahuan tujuan pemrosesan; pengumpulan data seminimal mungkin; log chatbot tersamarkan; mekanisme permintaan penghapusan data; retensi data ditetapkan **[TBD]**; kajian ahli hukum sebelum peluncuran terbuka |
| **Auditabilitas** | Audit log tak dapat diubah untuk tindakan admin dan perubahan status finansial |
| **Keandalan** | Penjadwal tagihan/pengingat konsisten dan idempoten; pencatatan pembayaran tidak boleh ganda atau hilang |
| **Performa** | Halaman daftar dan dasbor responsif pada koneksi seluler tidak stabil; paginasi pada seluruh daftar; target waktu muat **[TBD]** |
| **Usability** | Alur utama mitra (tambah kamar, terima pemesanan, terbitkan tagihan) selesai dalam beberapa langkah; bahasa Indonesia sehari-hari; hindari istilah teknis |
| **Aksesibilitas** | Responsif untuk ponsel; kontras dan ukuran teks memadai; pencatatan manual untuk pengguna yang belum nyaman dengan pembayaran digital |
| **Skalabilitas** | Kode modular; basis data berindeks pada kolom pencarian dan lokasi; cakupan dapat diperluas antar kabupaten |
| **Kemudahan pemeliharaan** | Konfigurasi lewat pengaturan sistem (A10); modul chatbot terpisah dari modul inti |

---

## 13. Integrasi

| Integrasi | Arah | Catatan |
|---|---|---|
| Penyedia pembayaran | Dua arah (buat transaksi; terima konfirmasi/webhook) | Webhook idempoten, verifikasi tanda tangan, pencatatan setiap callback |
| Layanan peta | Frontend → layanan | Penentuan pin, jarak; cache hasil bila memungkinkan |
| Notifikasi email/push | Backend → layanan | Antrean dengan percobaan ulang |
| Model bahasa | Backend → layanan | Hanya relevan bagi chatbot; tidak menerima data pribadi |

---

## 14. Cakupan Rilis

| Rilis | Isi |
|---|---|
| **R1 — Purwarupa/MVP** | M1–M7 inti, M8.1, M9.1–M9.4 & M9.6 (mode uji), M10.1/M10.4; A1–A5 inti, A6.1–A6.2, A9.1, A10.1; pembayaran digital dan langganan dalam **mode uji**, pembayaran manual berfungsi penuh |
| **R2 — Pasca-purwarupa** | Pembayaran dan penagihan langganan sungguhan; staf mitra; laporan dan ekspor; eskalasi otomatis; rekonsiliasi; deteksi duplikat; metrik chatbot; kanal pesan instan |

---

## 15. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Mitra tidak bersedia berlangganan | Pendapatan tidak berjalan | Masa uji coba; paket diuji lewat wawancara; paket dasar tidak membatasi fitur inti pencari |
| Pasokan kos sedikit | Platform tidak bermanfaat bagi pencari | Pengumpulan data awal manual di kawasan padat mahasiswa; onboarding dibantu |
| Beban verifikasi admin menumpuk | Listing tertahan, mitra frustrasi | Checklist, SLA internal, notifikasi status, prioritas antrean |
| Aliran dana bersinggungan dengan regulasi | Hambatan hukum | Gunakan penyedia berizin; skema paling sederhana; kajian ahli hukum sebelum fitur dana singgah |
| Kebocoran data pribadi | Dampak hukum dan reputasi | RBAC, minimisasi data, log tersamarkan, audit |
| Mitra merasa langganan sebagai "jebakan" | Adopsi rendah | BR-04: data tidak disandera, masa tenggang, pengingat jelas |
| Rating menggelembung / ulasan bias | Kepercayaan menurun | BR-01, rating per aspek, pemantauan sebaran rating |
| Ketergantungan pada satu programmer | Jadwal molor | Prioritas MoSCoW dan rilis bertahap; purwarupa antarmuka disiapkan sebelum sprint |

---

## 16. Pertanyaan Terbuka

1. Dokumen apa yang wajib untuk verifikasi mitra (identitas, bukti kepemilikan/pengelolaan, izin usaha)?
2. Berapa harga dan batas kamar tiap paket, serta durasi uji coba?
3. Apakah penempatan berbayar akan pernah ada? Bila ya, aturan pelabelannya?
4. Penyedia pembayaran mana yang dipakai, dan siapa yang menanggung biaya transaksi (mitra atau penyewa)?
5. Berapa lama retensi data penghuni, percakapan, dan log setelah akun dinonaktifkan?
6. Apakah verifikasi dua langkah wajib bagi seluruh admin?
7. Apakah perlu pembedaan hak antara mitra pemilik dan staf mitra pada rilis awal?
8. Bagaimana kebijakan pengembalian dana langganan (bila ada)?

---

## 17. Lampiran

### 17.1 Glosarium
| Istilah | Arti |
|---|---|
| **Mitra** | Pemilik atau pengelola kos yang terdaftar dan berlangganan |
| **Admin Penyedia** | Pengelola platform JeJakos |
| **Pencari** | Calon penyewa yang mencari kos |
| **Penyewa/Penghuni** | Pencari yang telah memiliki sewa tercatat |
| **Listing** | Data kos beserta kamarnya yang tampil di platform |
| **Sewa (tenancy)** | Hubungan sewa aktif antara penyewa dan kamar |
| **MoSCoW** | Metode prioritas: Must, Should, Could (Won't) |
| **RBAC** | Kontrol akses berbasis peran |
| **MVP** | Produk minimum yang dapat berjalan dan diuji |

### 17.2 Keterkaitan dengan Proposal
| Bagian proposal | Bagian PRD |
|---|---|
| 1.2 Permasalahan (masalah 2: sarana terpadu untuk pemilik) | §1.2, §6 |
| 1.3 Inovasi (ulasan terverifikasi; langganan berjenjang) | §6 M7, §8 BR-01–BR-04, §10 |
| 3.1 Batasan (pembayaran, MVP, verifikasi) | §4.2, §14 |
| 5.2 Kebutuhan fungsional | §6, §7 |
| 5.3 Kebutuhan nonfungsional | §12 |
| 5.4 Arsitektur & model data | §11, §13 |
