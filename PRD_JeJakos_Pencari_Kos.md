# PRD JeJakos — Aplikasi Pencari Kos (Termasuk Chatbot Rekomendasi)

| | |
|---|---|
| **Produk** | JeJakos : Platform Digitalisasi Kos Jambi |
| **Cakupan dokumen** | Sisi Pencari Kos / Penyewa dan Chatbot Rekomendasi |
| **Dokumen pendamping** | `PRD_JeJakos_Mitra_dan_Admin.md` (sisi Mitra dan Admin Penyedia) |
| **Versi / tanggal** | 1.0 (draf) / 2 Desember 2026 |
| **Platform** | Web responsif (mobile-first) |
| **Teknologi** | Frontend React · Backend Node.js + Express.js · Database MySQL |
| **Status** | Draf untuk ditinjau tim |

> Konvensi: **[TBD]** = belum diputuskan, menunggu validasi (survei, uji pengguna, kajian regulasi). **(usulan)** = default awal yang dapat dikonfigurasi. Prioritas memakai MoSCoW (**M** Must, **S** Should, **C** Could). **R1** = purwarupa/MVP, **R2** = pasca-purwarupa.

---

## 1. Ringkasan

### 1.1 Latar belakang
Pencarian kos di Jambi hingga kini banyak dilakukan lewat media sosial seperti Facebook, dengan unggahan berupa teks bebas yang formatnya berbeda-beda, foto yang tidak selalu mewakili kamar, dan status ketersediaan yang jarang diperbarui. Pencari sulit menemukan kos yang tepat anggaran, fasilitas, dan lokasinya; cara paling dipercaya adalah berkeliling langsung ke kawasan incaran. Gambaran ini bersumber dari pengalaman informal pencari kos dan **belum divalidasi survei**, sehingga tahap analisis memuat survei ringkas.

JeJakos menawarkan satu alur terpadu bagi pencari: **temukan** (chatbot, filter, peta) → **hubungi** (percakapan dengan pemilik) → **pesan** → **bayar** → **huni** (tagihan, pengaduan) → **nilai** (ulasan).

### 1.2 Masalah yang diselesaikan
| Masalah | Akibat bagi pencari |
|---|---|
| Informasi kos tersebar dan tidak terstruktur | Sulit membandingkan; harus menyaring unggahan satu per satu |
| Sulit mencocokkan anggaran, fasilitas, dan lokasi sekaligus | Waktu, ongkos, dan risiko salah pilih |
| Ketersediaan tidak pasti | Menghubungi kos yang sudah penuh |
| Tidak ada rekam jejak yang dapat dipercaya | Ragu memilih; rating cenderung tidak informatif |
| Pasca-sewa tidak terdokumentasi (tagihan, keluhan) | Perselisihan sulit ditelusuri |

### 1.3 Tujuan produk (sisi Pencari)
1. Pencari dapat menemukan kos yang sesuai kriteria **dengan sedikit usaha**, baik lewat percakapan maupun filter.
2. Informasi yang ditampilkan **akurat dan dapat dipercaya**: chatbot tidak menyebut kos atau harga yang tidak ada.
3. Pencari dapat memesan, membayar, dan mengelola sewa **tanpa meninggalkan platform**.
4. Ulasan membantu pencari memutuskan, dan **tidak mudah digelembungkan**.

### 1.4 Di luar cakupan
- Portal Mitra dan Panel Admin (lihat PRD pendamping).
- Aplikasi seluler native; pencarian di luar Provinsi Jambi.
- Negosiasi harga oleh chatbot, nasihat hukum tentang perjanjian sewa, mediasi sengketa.
- Pembayaran dana singgah (escrow) di rekening platform.
- Bahasa selain Bahasa Indonesia.

---

## 2. Metrik Keberhasilan

Target ditetapkan setelah survei karena populasi kos di Jambi belum terdata.

| Area | Metrik | Target |
|---|---|---|
| Pencarian | Persentase sesi pencarian yang berujung pada kartu kos yang dibuka | [TBD] |
| Chatbot | Tingkat keberhasilan tugas (percakapan berakhir pada pilihan kos yang sesuai kriteria) | [TBD] |
| Chatbot | **Jawaban yang menyebut kos/harga/jarak yang tidak ada di basis data** | **0** |
| Chatbot | Rata-rata putaran percakapan sampai hasil relevan | [TBD] |
| Konversi | Alur: lihat detail → hubungi/pesan → pesanan terkonfirmasi | [TBD] |
| Pembayaran | Persentase pemesanan yang dibayar sebelum kedaluwarsa | [TBD] |
| Kepuasan | Skor usabilitas (kuesioner terstandar) dan kepuasan pengguna | [TBD] |
| Ulasan | Persentase penyewa yang menulis ulasan; sebaran rating (pemantauan penggelembungan) | [TBD] |

---

## 3. Persona

| Persona | Deskripsi | Kebutuhan utama |
|---|---|---|
| **Mahasiswa baru perantau** | Datang dari luar kota, tidak mengenal wilayah, sering mencari dari jauh | Rekomendasi dekat kampus, peta, kepercayaan terhadap informasi, kemudahan memesan tanpa survei fisik |
| **Mahasiswa pindah kos** | Sudah mengenal kota, ingin harga/fasilitas lebih baik | Filter yang tajam, ulasan penghuni nyata |
| **Pekerja muda** | Mobilitas tinggi, waktu terbatas | Pencarian cepat, jarak ke tempat kerja, pembayaran praktis |
| **Penyewa aktif** | Sudah tinggal di kos | Tagihan jelas, pengingat, kanal pengaduan, hak menulis ulasan |

> Persona bersifat dugaan awal dan divalidasi lewat survei pada tahap analisis.

---

## 4. Asumsi, Batasan, Dependensi

### 4.1 Asumsi
- Pencari memiliki ponsel dan akses internet; antarmuka dirancang responsif untuk ponsel dan koneksi seluler yang tidak selalu stabil (asumsi lebih lemah di wilayah non-perkotaan).
- Pencari bersedia menyatakan kebutuhannya dalam kalimat sehari-hari; sebagian lebih nyaman memakai filter, sehingga **keduanya disediakan setara**.
- Sebagian kos menerapkan pembayaran **tahunan** (klaim dari laman promosi pihak lain, perlu diverifikasi), sehingga periode bayar harian/bulanan/tahunan harus didukung.
- Data awal kos dikumpulkan bersama mitra (tidak ada sumber resmi untuk diimpor), sehingga cakupan awal terbatas pada kawasan padat mahasiswa.

### 4.2 Batasan
- Pembayaran memakai penyedia pihak ketiga (dukungan QRIS). Pada R1 pembayaran digital dapat berjalan dalam **mode uji**; **pencatatan pembayaran manual oleh mitra tetap didukung**.
- Jawaban chatbot tentang kos, harga, dan ketersediaan **hanya** bersumber dari basis data JeJakos saat percakapan berlangsung.
- **Urutan rekomendasi** ditentukan kesesuaian dengan kriteria pengguna, **tidak** dipengaruhi paket langganan mitra. Bila kelak ada penempatan berbayar, wajib berlabel jelas.
- Pencari **tidak dikenai biaya** memakai platform pada tahap ini.
- Label "terverifikasi" berarti pemeriksaan dokumen dan foto oleh admin, **bukan** inspeksi fisik atau jaminan kualitas bangunan.
- Pemrosesan data pribadi mengacu pada UU No. 27 Tahun 2022; dokumen ini bukan analisis hukum.

### 4.3 Dependensi
| Dependensi | Kegunaan |
|---|---|
| Model bahasa (via API) | Memahami kebutuhan dan menyusun penjelasan chatbot |
| Layanan peta | Peta, pin lokasi, jarak |
| Penyedia pembayaran berizin | Pembayaran sewa |
| Layanan notifikasi (email, push peramban, opsional pesan instan resmi) | Pengingat dan status |

---

## 5. Ringkasan Perjalanan Pengguna

1. **Masuk beranda** → dua jalan setara: kotak percakapan ("kos putri dekat kampus, di bawah satu juta, ada kamar mandi dalam") atau filter klasik.
2. **Chatbot menggali kebutuhan** (satu pertanyaan klarifikasi pada satu waktu) → menampilkan **kartu kos** beserta alasan kecocokan.
3. **Buka detail kos** → foto, fasilitas, aturan, peta, jarak, ulasan + ringkasan tema.
4. **Hubungi pemilik** (percakapan) atau **ajukan survei** → **pesan kamar**.
5. **Pemilik menerima** → tagihan awal → **bayar** → sewa tercatat.
6. **Selama menghuni**: pengingat tagihan, bayar, ajukan **pengaduan** bila ada masalah.
7. **Tulis ulasan** setelah sewa tercatat.

---

## 6. Kebutuhan Fungsional — Akun dan Pencarian

### S1. Akun & Profil
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S1.1 | Registrasi dan masuk dengan email/nomor ponsel + kata sandi (disimpan sebagai hash); verifikasi kontak | M | R1 |
| S1.2 | Persetujuan pengguna dan pemberitahuan tujuan pemrosesan data saat registrasi (UU PDP) | M | R1 |
| S1.3 | Profil dasar (nama, kontak, status mahasiswa/pekerja opsional), ubah kata sandi | M | R1 |
| S1.4 | Pencarian sebagai **tamu** (tanpa akun) diperbolehkan; akun diwajibkan saat menghubungi pemilik/memesan | S | R1 |
| S1.5 | Permintaan penghapusan akun dan data | S | R2 |

### S2. Pencarian & Filter
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S2.1 | Filter: rentang harga, kawasan/kabupaten-kota, tipe (putra/putri/campur), fasilitas, periode bayar, ketersediaan | M | R1 |
| S2.2 | Pencarian berdasarkan **titik acuan** (kampus, pusat kota, tempat kerja) dengan jarak | M | R1 |
| S2.3 | Pengurutan: kesesuaian, harga, jarak, rating | M | R1 |
| S2.4 | Hasil berupa kartu (foto, harga, periode bayar, fasilitas utama, jarak, rating) + peta berdampingan | M | R1 |
| S2.5 | Hanya kos **berstatus terverifikasi dan tayang** yang muncul pada hasil | M | R1 |
| S2.6 | Penanda kamar **tersedia / tidak tersedia** yang diperbarui sistem | M | R1 |
| S2.7 | Bandingkan hingga 3 kos | C | R2 |
| S2.8 | Simpan favorit dan pencarian | S | R2 |

**Kriteria penerimaan**
- Hasil filter selalu konsisten dengan data basis data; kamar yang sudah terisi tidak ditampilkan sebagai tersedia.
- Pencarian berdasarkan jarak memakai fungsi spasial basis data; jarak yang tampil sama dengan yang tersimpan.
- Pada kondisi tanpa hasil, sistem menyarankan pelonggaran kriteria tertentu (mis. naikkan anggaran, perluas radius) dan menyatakannya jelas.

### S3. Peta
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S3.1 | Peta dengan pin kos hasil pencarian; klik pin menampilkan ringkasan | M | R1 |
| S3.2 | Perhitungan jarak ke titik acuan terpilih | M | R1 |
| S3.3 | Peta tetap dapat dipakai pada koneksi lambat (muat bertahap, daftar tetap berfungsi bila peta gagal) | S | R1 |
| S3.4 | Arah/rute ke kos (tautan ke aplikasi peta) | C | R2 |

### S4. Detail Kos
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S4.1 | Seluruh foto, fasilitas, aturan kos, harga per kamar, periode bayar, lokasi, jarak | M | R1 |
| S4.2 | Penanda **terverifikasi** disertai keterangan "pemeriksaan dokumen dan foto, bukan inspeksi fisik" | M | R1 |
| S4.3 | Ulasan dengan rating keseluruhan dan per aspek + **ringkasan tema ulasan** | M | R1 (ulasan) / R2 (ringkasan tema) |
| S4.4 | Tanggapan pemilik pada ulasan terlihat | S | R1 |
| S4.5 | Tombol: hubungi pemilik, ajukan survei, pesan kamar | M | R1 |
| S4.6 | Laporkan listing/ulasan bermasalah | S | R1 |

---

## 7. Kebutuhan Fungsional — Chatbot Rekomendasi

**Prinsip:** model bahasa **memahami dan menjelaskan**; **basis data memutuskan** kos mana yang ada dan sesuai.

### C1. Alur Percakapan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| C1.1 | Pengguna menulis kebutuhan dalam Bahasa Indonesia sehari-hari | M | R1 |
| C1.2 | Sistem mengekstrak **kriteria terstruktur**: rentang anggaran, kawasan/titik acuan, tipe (putra/putri/campur), fasilitas wajib dan diinginkan, periode bayar | M | R1 |
| C1.3 | Bila ada kriteria penting yang kabur, chatbot mengajukan **satu pertanyaan klarifikasi pada satu waktu** (mis. "AC wajib atau hanya diinginkan?") | M | R1 |
| C1.4 | Kriteria dijalankan sebagai **kueri deterministik** ke basis data (termasuk penyaringan spasial); kos yang muncul **pasti ada** dan memenuhi syarat | M | R1 |
| C1.5 | Hasil diurutkan dengan **skor kecocokan berbobot** yang dapat dijelaskan; paket langganan mitra **tidak** memengaruhi skor | M | R1 |
| C1.6 | Model bahasa **hanya menerima data hasil kueri** untuk menyusun penjelasan singkat mengapa tiap kos cocok | M | R1 |
| C1.7 | **Pemeriksa keluaran**: nama, harga, jarak, dan fasilitas pada jawaban harus sama dengan basis data; bila tidak, jawaban dibuang dan dibuat ulang (batas percobaan, lalu jawaban cadangan berupa daftar kos tanpa narasi) | M | R1 |
| C1.8 | Jawaban selalu disertai **kartu kos** yang dapat dibuka (tautan ke detail) | M | R1 |
| C1.9 | Pengguna dapat memperbaiki kriteria di tengah percakapan ("ganti jadi di bawah 800 ribu") dan melihat kriteria aktif yang dipahami sistem | S | R1 |
| C1.10 | Peralihan mulus dari chatbot ke filter (kriteria terisi otomatis) | S | R2 |

### C2. Perilaku Tepi & Batasan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| C2.1 | Tanpa hasil memenuhi semua kriteria → **longgarkan kriteria paling lunak lebih dulu** (mis. anggaran sedikit, radius) dan **nyatakan jelas** apa yang dilonggarkan | M | R1 |
| C2.2 | Pertanyaan di luar domain kos → tolak dengan sopan dan kembalikan ke pencarian kos | M | R1 |
| C2.3 | Data kurang/tidak yakin → akui keterbatasan, tawarkan alternatif; **tidak menebak** | M | R1 |
| C2.4 | Chatbot **tidak** bernegosiasi harga, tidak menjamin ketersediaan yang belum dikonfirmasi pemilik, dan tidak memberi nasihat hukum | M | R1 |
| C2.5 | **Data pribadi pengguna tidak dikirim ke model bahasa** (hanya kriteria pencarian dan data publik kos) | M | R1 |
| C2.6 | Penanganan percobaan manipulasi (instruksi tersisip, permintaan mengabaikan aturan) | S | R2 |
| C2.7 | Batas laju (rate limit) per pengguna/sesi untuk menjaga biaya dan penyalahgunaan | S | R1 |

### C3. Log & Peningkatan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| C3.1 | Log percakapan dalam bentuk **tersamarkan** (kriteria terstruktur + hasil) untuk analisis percakapan gagal | S | R1 |
| C3.2 | Umpan balik jempol atas/bawah pada jawaban | C | R2 |
| C3.3 | Pengguna dapat meminta log percakapannya dihapus | S | R2 |

### C4. Evaluasi Chatbot
- Skenario percakapan disusun dari hasil survei; dinilai dari **ketepatan terhadap kriteria**, **keberhasilan tugas**, dan **jumlah jawaban yang menyebut kos/harga yang tidak ada (target 0)**.
- Penilaian otomatis dilengkapi **penilaian manual oleh beberapa penilai manusia**, karena protokol evaluasi rekomendasi percakapan berbasis model bahasa sendiri masih diperdebatkan.

---

## 8. Kebutuhan Fungsional — Interaksi, Pemesanan, dan Pembayaran

### S5. Percakapan dengan Pemilik
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S5.1 | Pesan teks antara pencari/penyewa dan pemilik; riwayat tersimpan | M | R1 |
| S5.2 | Notifikasi pesan baru | M | R1 |
| S5.3 | Pelaporan pesan/akun bermasalah | S | R2 |

### S6. Pemesanan
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S6.1 | Ajukan **pemesanan** kamar (tanggal mulai, periode) atau **pengajuan survei** | M | R1 |
| S6.2 | Pelacakan status: diajukan → menunggu pembayaran → terkonfirmasi / ditolak / kedaluwarsa (lihat §10) | M | R1 |
| S6.3 | Pemesanan yang tidak dibayar sampai batas waktu **kedaluwarsa otomatis** (batas waktu dapat dikonfigurasi, usulan [TBD]) | M | R1 |
| S6.4 | Pembatalan pemesanan oleh pencari sebelum pembayaran | S | R1 |
| S6.5 | Notifikasi setiap perubahan status | M | R1 |

**Kriteria penerimaan**
- Kamar yang sudah memiliki pemesanan/sewa aktif bentrok tidak dapat dipesan ganda.
- Penolakan oleh mitra disertai alasan singkat yang terlihat oleh pencari, dan pencari diberi alternatif kos serupa.

### S7. Pembayaran Sewa
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S7.1 | Pembayaran tagihan awal melalui penyedia pembayaran (QRIS, transfer, dompet digital) | M | R1 (mode uji) / R2 (sungguhan) |
| S7.2 | Pembayaran **manual** (tunai/transfer) yang dicatat mitra tampil pada status tagihan | M | R1 |
| S7.3 | Riwayat pembayaran dan bukti/struk | S | R1 |
| S7.4 | Pembayaran bertahap/sebagian bila diizinkan mitra | C | R2 |

**Kriteria penerimaan**
- Konfirmasi pembayaran bersifat idempoten (notifikasi ganda dari penyedia tidak membuat pembayaran ganda).
- Pembayaran digital **dipermudah, bukan diwajibkan**; pencari tetap dapat membayar manual bila mitra mengizinkan.

---

## 9. Kebutuhan Fungsional — Selama Menghuni dan Ulasan

### S8. Tagihan & Pengingat (Penyewa Aktif)
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S8.1 | Daftar tagihan berulang sesuai periode (harian/bulanan/tahunan) dengan status | M | R1 |
| S8.2 | **Pengingat** otomatis sebelum dan sesudah jatuh tempo (email/notifikasi dalam aplikasi; push peramban bila tersedia; pesan instan resmi bila biaya memungkinkan) | M | R1 |
| S8.3 | Informasi mitra/penerima pembayaran yang jelas pada setiap tagihan | M | R1 |
| S8.4 | Pengaturan preferensi notifikasi | C | R2 |

### S9. Pengaduan (Tiket)
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S9.1 | Penyewa membuat tiket: kategori, deskripsi, foto | M | R1 |
| S9.2 | Pelacakan status: baru → diproses → selesai; penyewa dapat **membuka kembali** bila belum puas | M | R1 |
| S9.3 | Riwayat tanggapan pada tiket | M | R1 |
| S9.4 | Notifikasi tanggapan dan perubahan status | M | R1 |
| S9.5 | Eskalasi ke admin bila mitra tidak menanggapi melewati batas waktu | S | R2 |

> Platform tidak memutuskan sengketa; tiket berfungsi sebagai pencatatan dan komunikasi.

### S10. Ulasan & Rating
| ID | Kebutuhan | Prioritas | Rilis |
|---|---|---|---|
| S10.1 | Hanya **penyewa dengan sewa tercatat** yang dapat menulis ulasan untuk kos tersebut | M | R1 |
| S10.2 | Rating **per aspek** (kebersihan, keamanan, fasilitas, responsivitas pemilik) + rating keseluruhan + teks | M | R1 |
| S10.3 | Satu ulasan per sewa; dapat disunting dalam jangka waktu terbatas **[TBD]** | S | R1 |
| S10.4 | Laporkan ulasan bermasalah ke admin | S | R1 |
| S10.5 | Ringkasan tema ulasan pada halaman kos | C | R2 |

**Catatan desain:** rating bintang pada platform peer-to-peer cenderung menggelembung dan kurang informatif; karena itu ulasan dilengkapi rating per aspek dan ringkasan isi, dan sebaran rating dipantau pada uji coba. Bias seperti penyewa enggan mengkritik selagi masih tinggal tetap mungkin dan diakui sebagai keterbatasan.

---

## 10. Mesin Status (Sisi Pencari)

### 10.1 Pemesanan
| Dari | Peristiwa | Ke |
|---|---|---|
| Diajukan | Mitra menerima | Menunggu pembayaran |
| Diajukan | Mitra menolak | Ditolak (alternatif disarankan) |
| Diajukan | Batas respons lewat tanpa tanggapan | Kedaluwarsa |
| Menunggu pembayaran | Pembayaran terkonfirmasi | Terkonfirmasi (sewa aktif dibuat) |
| Menunggu pembayaran | Batas waktu lewat / pencari membatalkan | Kedaluwarsa / Dibatalkan (kamar kembali tersedia) |

### 10.2 Tagihan (tampilan penyewa)
| Dari | Peristiwa | Ke |
|---|---|---|
| Terbit | Pembayaran sebagian | Dibayar sebagian |
| Terbit / Dibayar sebagian | Pembayaran penuh | Lunas |
| Terbit / Dibayar sebagian | Lewat jatuh tempo | Jatuh tempo |

### 10.3 Tiket pengaduan
| Dari | Peristiwa | Ke |
|---|---|---|
| Baru | Mitra menanggapi | Diproses |
| Diproses | Mitra menandai selesai | Selesai |
| Selesai | Penyewa membuka kembali | Diproses |

---

## 11. Aturan Bisnis (Sisi Pencari)

| ID | Aturan |
|---|---|
| SB-01 | Hanya listing **terverifikasi dan tayang** yang muncul pada pencarian dan rekomendasi. |
| SB-02 | Rekomendasi chatbot dan urutan hasil **tidak dipengaruhi paket langganan**; penempatan berbayar (bila kelak ada) wajib berlabel jelas. |
| SB-03 | Chatbot hanya menyebut kos, harga, jarak, dan fasilitas yang cocok dengan basis data pada saat percakapan. |
| SB-04 | Hanya penyewa dengan sewa tercatat yang dapat menulis ulasan; pemilik dapat menanggapi tetapi tidak menghapus/menyunting ulasan. |
| SB-05 | Satu kamar tidak boleh memiliki dua pemesanan/sewa aktif yang bentrok. |
| SB-06 | Pemesanan belum dibayar sampai batas waktu kedaluwarsa otomatis. |
| SB-07 | Pembayaran manual selalu dimungkinkan sebagai alternatif pembayaran digital (bila diizinkan mitra). |
| SB-08 | Pencari hanya melihat data pemilik yang relevan (kontak usaha); data pribadi pencari hanya dilihat mitra pada kos yang dipesan/dihuni. |
| SB-09 | Data pribadi pencari tidak dikirim ke model bahasa; log chatbot tersamarkan. |
| SB-10 | Perubahan harga oleh mitra tidak mengubah tagihan yang sudah diterbitkan. |

---

## 12. Kebutuhan Nonfungsional

| Kategori | Kebutuhan |
|---|---|
| **Keamanan** | HTTPS; hash kata sandi; pembatasan percobaan masuk; validasi input; perlindungan terhadap serangan web umum; kontrol akses antar peran |
| **Privasi (UU PDP)** | Persetujuan dan pemberitahuan tujuan; pengumpulan data seminimal mungkin; log chatbot tersamarkan; mekanisme penghapusan data; retensi **[TBD]**; kajian ahli hukum sebelum peluncuran terbuka |
| **Performa** | Halaman pencarian dan peta responsif pada koneksi seluler tidak stabil; paginasi/virtualisasi daftar; gambar dioptimalkan (ukuran bertingkat, pemuatan malas); target waktu muat **[TBD]**; target waktu respons chatbot **[TBD]** |
| **Keandalan** | Pengingat tagihan dan pencatatan pembayaran konsisten dan idempoten; chatbot memiliki **jawaban cadangan** (daftar kos tanpa narasi) bila layanan model bahasa gagal |
| **Usability** | Dua jalan masuk setara (chatbot dan filter); alur utama singkat; bahasa Indonesia sehari-hari tanpa istilah teknis; kuesioner usabilitas terstandar pada uji penerimaan |
| **Aksesibilitas** | Responsif untuk ponsel; kontras dan ukuran teks memadai; teks alternatif pada foto; tetap berfungsi bila peta atau chatbot gagal |
| **Skalabilitas** | Indeks pada kolom pencarian dan lokasi; modul chatbot terpisah sehingga dapat dievaluasi/diganti; cakupan dapat diperluas antar kabupaten |
| **Biaya** | Penggunaan model bahasa dikendalikan lewat batas panjang masukan/keluaran, batas laju, dan penyimpanan sementara (cache) bila sesuai |

---

## 13. Arsitektur Chatbot (Ringkas)

```
Pesan pengguna
   │
   ▼
[1] Ekstraksi kriteria (model bahasa → JSON terstruktur)
   │
   ▼
[2] Kriteria penting kabur? ── ya ──► satu pertanyaan klarifikasi ──► kembali ke [1]
   │ tidak
   ▼
[3] Kueri deterministik ke MySQL (filter harga/tipe/fasilitas + jarak spasial)
   │
   ▼
[4] Peringkat skor kecocokan berbobot (tanpa pengaruh paket langganan)
   │
   ▼
[5] Penjelasan (model bahasa hanya menerima data hasil kueri)
   │
   ▼
[6] Pemeriksa keluaran: nama/harga/jarak = basis data?
        ├─ ya ──► tampilkan jawaban + kartu kos
        └─ tidak ► buat ulang (batas percobaan) ──► jawaban cadangan
```

---

## 14. Model Data Ringkas (Sisi Pencari)

Basis data: MySQL (ERD dibuat terpisah oleh perancang sistem).

| Entitas | Atribut kunci (ringkas) | Relasi |
|---|---|---|
| `users` | id, peran, kontak, hash_sandi, persetujuan | 1–N `bookings`, `reviews` (via sewa) |
| `properties`, `rooms`, `facilities`, `room_facilities` | (lihat PRD Mitra) | dibaca oleh pencarian dan chatbot |
| `reference_points` | nama, lat, lng, tipe (kampus/pusat kota/…) | dipakai perhitungan jarak |
| `bookings` | room_id, seeker_id, rentang, status, batas_bayar | 0–1 `tenancies` |
| `tenancies` | room_id, tenant_id, mulai, selesai, tarif, periode | 1–N `invoices`, `complaints`; 0–1 `reviews` |
| `invoices`, `payments` | jumlah, jatuh_tempo, status, metode, referensi_penyedia | 1–N |
| `complaints`, `complaint_replies` | tenancy_id, kategori, status | 1–N |
| `reviews` | tenancy_id, rating per aspek, teks, status_moderasi | 1–1 sewa; 0–1 tanggapan mitra |
| `conversations`, `messages` | peserta, isi, waktu | 1–N |
| `chatbot_sessions`, `chatbot_logs` | kriteria terstruktur, hasil, tersamarkan, umpan balik | N–1 pengguna (opsional/anonim) |
| `notifications` | pengguna, jenis, status baca | N–1 |

---

## 15. Integrasi

| Integrasi | Catatan |
|---|---|
| Model bahasa | Hanya menerima kriteria pencarian dan data publik kos; tidak menerima data pribadi; panggilan dengan batas waktu dan percobaan ulang terbatas |
| Layanan peta | Pin, jarak, pemuatan bertahap; cache hasil bila memungkinkan |
| Penyedia pembayaran | Webhook idempoten, verifikasi tanda tangan, pencatatan setiap callback |
| Notifikasi | Email/push dengan antrean dan percobaan ulang |

---

## 16. Cakupan Rilis

| Rilis | Isi |
|---|---|
| **R1 — Purwarupa/MVP** | S1–S4 inti, S5, S6, S7.1 (mode uji) & S7.2–S7.3, S8.1–S8.3, S9.1–S9.4, S10.1–S10.4; C1–C2 inti, C3.1, C2.7; peta dasar |
| **R2 — Pasca-purwarupa** | Pembayaran sungguhan; bandingkan dan favorit; rute; ringkasan tema ulasan; eskalasi pengaduan; umpan balik chatbot; penghapusan data mandiri; pesan instan resmi; ketahanan terhadap manipulasi |

---

## 17. Risiko

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Chatbot menyebut informasi yang tidak ada (halusinasi) | Kepercayaan pencari rusak | Basis data sebagai satu-satunya sumber fakta; pemeriksa keluaran; target 0 jawaban fiktif |
| Pasokan kos sedikit saat awal | Hasil pencarian kosong, pencari pergi | Pengumpulan data awal di kawasan padat mahasiswa; pesan "tidak ada hasil" yang konstruktif |
| Evaluasi chatbot hanya berdasar kesan | Mutu tidak terukur | Skenario + penilaian manual + metrik tugas |
| Koneksi/infrastruktur lemah di luar kota | Aplikasi sulit dipakai | Ringan, pemuatan bertahap, daftar tetap berfungsi tanpa peta |
| Biaya model bahasa membengkak | Biaya variabel tinggi | Batas panjang/laju, cache, jawaban cadangan |
| Penggelembungan rating | Ulasan tidak informatif | Rating per aspek, ulasan hanya dari sewa tercatat, pemantauan sebaran |
| Kebocoran/penyalahgunaan data pribadi | Dampak hukum dan reputasi | Minimisasi, log tersamarkan, tidak mengirim data pribadi ke model bahasa |
| Pencari enggan membayar digital | Konversi rendah | Pembayaran manual tetap didukung |

---

## 18. Pertanyaan Terbuka

1. Berapa batas waktu kedaluwarsa pemesanan dan batas respons mitra?
2. Apakah survei fisik perlu dijadwalkan lewat platform, atau cukup lewat percakapan?
3. Apakah pencari boleh memesan tanpa percakapan dengan pemilik?
4. Bagaimana kebijakan pengembalian dana bila pemesanan dibatalkan setelah dibayar?
5. Titik acuan awal apa saja yang dimasukkan (kampus, pusat kota, kawasan kerja)?
6. Berapa lama log percakapan chatbot disimpan?
7. Bobot awal skor kecocokan (anggaran, jarak, fasilitas) — ditetapkan dari survei atau uji coba?
8. Apakah ulasan boleh disunting, dan berapa lama?

---

## 19. Lampiran

### 19.1 Glosarium
| Istilah | Arti |
|---|---|
| **Pencari** | Calon penyewa yang mencari kos |
| **Penyewa/Penghuni** | Pencari yang memiliki sewa tercatat |
| **Mitra** | Pemilik atau pengelola kos |
| **Listing** | Data kos beserta kamarnya yang tampil di platform |
| **Kriteria terstruktur** | Hasil ekstraksi kebutuhan pengguna (anggaran, kawasan, tipe, fasilitas, periode bayar) |
| **Pemeriksa keluaran** | Komponen yang mencocokkan isi jawaban chatbot dengan basis data |
| **Mode uji** | Pembayaran/penagihan berjalan tanpa dana sungguhan |
| **MoSCoW** | Metode prioritas: Must, Should, Could |

### 19.2 Keterkaitan dengan Proposal
| Bagian proposal | Bagian PRD |
|---|---|
| 1.2 Permasalahan (masalah 1: informasi tersebar) | §1.2, §6 |
| 1.3 Inovasi (chatbot berbasis data; ulasan terverifikasi) | §7, §9 S10, §11 |
| 3.1 Batasan (chatbot, pembayaran, MVP) | §4.2, §7 C2, §16 |
| 5.1 Target pengguna (User 1: pencari) | §3 |
| 5.2 Kebutuhan fungsional + alur chatbot | §6–§9, §13 |
| 5.3 Kebutuhan nonfungsional | §12 |
