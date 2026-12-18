# Rancangan Pipeline Training — Klasifikasi Intent (10 intent utama)

Dokumen ini disusun per tahap. Setiap tahap diputuskan dulu, baru dikerjakan.
Dataset: `ds/data/train_intent.csv` + `ds/data/test_intent.csv` dari tim Data Science, label `intent_utama`.
(Sebelumnya `Dataset/dataset UMKM Final.xlsx`, sheet `data pertanyaan 40 intens`; isi pertanyaannya sama.)

| Tahap | Nama | Status |
|---|---|---|
| 0 | Kriteria sukses | Selesai (8 Des 2026) |
| 1 | Memuat & validasi data | Selesai (8 Des 2026) |
| 2 | Pembersihan data | Selesai (8 Des 2026) |
| 3 | Pembagian data (latih/uji) & pencegahan kebocoran | Selesai (8 Des 2026) |
| 4 | Preprocessing | Selesai (8 Des 2026) |
| 5 | Model kandidat | Selesai (8 Des 2026) |
| 6 | Penanganan data tidak seimbang | Selesai (8 Des 2026) |
| 7 | Tuning hyperparameter | Selesai (8 Des 2026) |
| 8 | Evaluasi (termasuk uji di luar konteks & ambang keyakinan) | Selesai (8 Des 2026) |
| 9 | Simpan model & metadata | Selesai (9 Des 2026) |
| 10 | Kontrak API | Ditunda (draf dibahas bersama tim Full-stack) |
| 11 | Dokumentasi dataset | Belum |

---

## Tahap 0 — Kriteria Sukses

Ditulis **sebelum** training, supaya pemilihan model tidak ditentukan setelah melihat hasil.

### 0.1 Tujuan model

Model mengklasifikasikan pertanyaan pembeli ke **10 intent utama**, supaya backend tahu
jawabannya diambil dari **database, template, atau LLM**
(Gemini, lihat [`../api/rag.md`](../api/rag.md)).

Di luar tugas model: menjawab pertanyaan, mengenali nama/tipe laptop yang ditanya
(dikerjakan backend), dan memakai `intent_rinci` sebagai label.

### 0.2 Data penilaian

Model dinilai **hanya dengan pertanyaan tulisan manusia**:

- `customer_asli` (chat pembeli sungguhan)
- `dummy` (ditulis manual oleh tim) — **disepakati ikut dihitung sebagai data uji**
- data uji tambahan yang disiapkan di Tahap 3

Data `sintetis` tidak pernah dipakai untuk menilai. Skor khusus `customer_asli` tetap
dilaporkan terpisah.

### 0.3 Metrik

| Peran | Metrik | Alasan |
|---|---|---|
| Utama | F1 macro pada data tulisan manusia | Setiap intent dihitung setara; cocok untuk data tidak seimbang |
| Pendukung | F1 per intent | Menunjukkan intent yang lemah |
| Pendukung | F1 macro khusus `customer_asli` | Paling mirip kondisi nyata |
| Pendukung | Tingkat penolakan pertanyaan di luar konteks | Syarat checklist Asah (minimal 10 pertanyaan) |

### 0.4 Target minimal

| Kriteria | Target |
|---|---|
| F1 macro, data tulisan manusia | ≥ 0,85 |
| F1 macro, khusus `customer_asli` | ≥ 0,75 |
| F1 setiap intent yang punya data uji | ≥ 0,70 |
| Selisih dari `keyword_baseline` | ≥ +0,05 F1 macro |
| Pertanyaan di luar konteks yang ditolak | ≥ 8 dari 10 |
| Pertanyaan relevan yang keliru tertolak (di bawah ambang) | ≤ 10% data uji (ditambahkan di Tahap 8.3) |

"Ditolak" = ditebak `di_luar_konteks` **atau** keyakinan di bawah ambang (Tahap 8),
sehingga chatbot tidak menjawab sembarangan.

F1 macro dihitung atas intent yang punya data uji, dan selalu ditulis bersama cakupannya
(lihat Tahap 8.1).

### 0.5 Aturan pemilihan model

1. Buang model yang tidak memenuhi semua target di 0.4.
2. Dari sisanya, pilih F1 macro tertinggi.
3. Jika selisih F1 macro **< 0,03**, model dianggap setara, lalu dipilih berurutan berdasarkan:
   1. memberi probabilitas (dibutuhkan untuk ambang keyakinan),
   2. lebih baik menolak pertanyaan di luar konteks,
   3. lebih kecil dan lebih cepat.

Alasan batas 0,03: data uji kecil (contoh: `tanya_kondisi` hanya 3 soal), sehingga satu
tebakan bisa menggeser F1 macro sekitar 0,03. Selisih di bawah itu dianggap kebetulan.

### 0.6 Batasan teknis

| Batasan | Target | Alasan |
|---|---|---|
| Ukuran file model | < 50 MB | Muat di hosting gratis |
| Waktu prediksi | < 100 ms per pertanyaan, CPU tanpa GPU | Chat terasa langsung dijawab |
| Versi library | Dikunci sama dengan saat training | File `.joblib` tidak dijamin kompatibel antarversi |

### 0.7 Jika target tidak tercapai

Urutan perbaikan:

1. Tambah data tulisan manusia (uji dan latih).
2. Tuning hyperparameter.
3. Baru setelah itu mempertimbangkan algoritma lain (misalnya IndoBERT).

Alasan: keterbatasan utama proyek ada di data (97,9% sintetis, 26 chat asli), bukan di algoritma.

---

## Tahap 1 — Memuat & Validasi Data

Sebelum training, pipeline memeriksa apakah dataset layak dipakai. Jika ada kesalahan,
pipeline **berhenti dan menyebutkan baris yang bermasalah**, bukan diam-diam melatih model
dengan data yang salah.

### 1.1 Sumber data

Dua file hasil cleaning tim Data Science di `ds/data/` (folder bisa diganti lewat env `INTENT_DATA`),
label `intent_utama` (10 intent). Kolom `intent_rinci` dan `teks_normal` tidak dipakai; pipeline menormalisasi
`pertanyaan` sendiri supaya sama dengan yang dilakukan API saat menerima chat.

| File | Isi |
|---|---|
| `train_intent.csv` | Data latih, hanya `sumber = sintetis` |
| `test_intent.csv` | Data uji tulisan manusia: `customer_asli`, `dummy`, dan nanti `uji_tambahan` (lihat Tahap 3.3) |

Kedua file dibuat tim DS dari `Dataset/dataset UMKM Final.xlsx`. Alasan memilih file Final dibanding `dataset UMKM 02.xlsx`:

- Isi pertanyaannya hampir identik (label sama, komposisi sumber sama).
- Sheet inventaris di file Final sudah memperbaiki `ukuran_layar_inci` yang di file 02 rusak
  menjadi tanggal (43 dari 133 unit), sehingga pertanyaan dan inventaris ada di satu file.

Catatan yang dicatat di dokumentasi dataset (Tahap 11), tidak dicek oleh pipeline:

- 6 dari 26 chat `customer_asli` sedikit berbeda dari versi awal di `dataset UMKM 01.xlsx`
  (titik menjadi koma; satu chat panjang kehilangan pembuka "Assalamu'alaikum Kak,").
  Dampaknya ke model diabaikan karena preprocessing menyamakan "4,5" dan "4.5" menjadi `angka`
  dan menghapus tanda baca.
- ID `customer_asli` berubah dari `C001–C026` menjadi `S…`, dan awalan ID tidak lagi
  menunjukkan sumber. Pipeline mengenali sumber dari kolom `sumber`, bukan dari ID.

### 1.2 Kolom

| Kolom | Status | Catatan |
|---|---|---|
| `pertanyaan` | Wajib | |
| `intent_utama` | Wajib | Label model |
| `sumber` | Wajib | Tanpa kolom ini pembagian latih/uji tidak bisa dilakukan |
| `id` | Wajib, unik | |
| `intent_rinci` | Opsional | Hanya dicek konsistensinya |

### 1.3 Pemeriksaan

**Error — pipeline berhenti:**

1. Kolom wajib tidak ada.
2. Ada label di luar 10 intent yang disepakati, atau ada intent yang tidak muncul sama sekali:
   `di_luar_konteks`, `info_toko`, `klarifikasi`, `minta_kontak_penjual`, `rekomendasi`,
   `sapaan`, `tanya_harga`, `tanya_ketersediaan`, `tanya_kondisi`, `tanya_spesifikasi`.
3. Ada nilai `sumber` selain `customer_asli`, `dummy`, `sintetis`, `uji_tambahan`
   (`train_intent.csv` hanya boleh berisi `sintetis`, `test_intent.csv` hanya sumber uji).
4. Ada `id` kosong atau kembar.

**Peringatan — pipeline jalan, dicatat di laporan:**

5. Baris dengan pertanyaan atau label kosong dibuang; jumlahnya dicatat.
6. Pertanyaan lebih dari 500 karakter (batas API).
7. Satu `intent_rinci` tercatat di lebih dari satu `intent_utama`.
8. Spasi atau huruf besar pada label/sumber diperbaiki otomatis lalu dicatat.

**Selalu dicatat di laporan/metadata:**

9. Jumlah data per intent × sumber.
10. Hash SHA-256 file dataset, untuk membuktikan model dilatih dengan file yang mana.

### 1.4 Kondisi dataset Final saat dicek (8 Des 2026)

4.000 baris, tidak ada nilai kosong, tidak ada ID kembar, tidak ada teks kembar persis,
pertanyaan terpanjang 467 karakter, setiap `intent_rinci` hanya milik satu `intent_utama`.
Komposisi: 26 `customer_asli`, 59 `dummy`, 3.915 `sintetis`.

---

## Tahap 2 — Pembersihan Data

Membuang data yang tidak menambah informasi (duplikat) atau membingungkan model (konflik
label), **sebelum** data dibagi menjadi latih dan uji.

Di luar tahap ini: mengubah isi teks (Tahap 4, preprocessing) dan membuang data latih yang
*mirip* data uji (Tahap 3, pencegahan kebocoran).

### 2.1 Duplikat dicek pada teks hasil normalisasi

Dua baris dianggap kembar jika hasil `normalize_text`-nya sama, misalnya
"min garansi nya brp lama?" dan "min garansi nya berapa lama?" → `admin garansi nya berapa lama`.

Alasan: model hanya melihat teks hasil normalisasi. Baris yang sama setelah normalisasi adalah
input yang identik bagi model, sehingga menyimpannya berulang kali hanya memberi bobot berlebih
pada kalimat itu.

### 2.2 Baris yang dipertahankan

Jika kembar, pertahankan satu baris dengan prioritas `customer_asli` → `dummy` → `sintetis`.
Tulisan manusia selalu dipertahankan karena jumlahnya paling sedikit dan menjadi data uji.

### 2.3 Konflik label → error

Jika teks yang sama setelah normalisasi punya `intent_utama` berbeda, **pipeline berhenti** dan
menampilkan daftar baris yang konflik (id, teks, label). Tim DS yang memutuskan label yang benar.
Alasan: model tidak bisa belajar dari dua jawaban yang saling bertentangan.

### 2.4 Yang sengaja tidak dilakukan

- Tidak membuang data sintetis yang hanya *mirip* satu sama lain; variasi kecil berguna untuk belajar.
- Tidak memperbaiki typo di file Excel; file sumber dibiarkan apa adanya, perapian dilakukan di Tahap 4.

### 2.5 Hasil pada dataset Final (8 Des 2026)

| Pemeriksaan | Hasil |
|---|---|
| Kembar persis (teks mentah) | 0 |
| Kembar setelah normalisasi | 225 baris dibuang (195 kelompok) |
| Konflik label | 0 |
| Data uji kembar | 1 (dummy sama dengan chat asli; dummy dibuang) |
| Setelah dibersihkan | 3.775 baris: 26 `customer_asli`, 58 `dummy`, 3.691 `sintetis` |

Baris dibuang per intent: `sapaan` 45, `tanya_spesifikasi` 35, `tanya_harga` 30,
`rekomendasi` 28, `tanya_kondisi` 26, `info_toko` 18, `minta_kontak_penjual` 16,
`klarifikasi` 15, `tanya_ketersediaan` 12, `di_luar_konteks` 0.
Jumlah per intent setelah dibersihkan: 85 (`klarifikasi`) sampai 574 (`tanya_kondisi`).

Temuan untuk Tahap 4: "4k" (resolusi layar) dinormalisasi menjadi `angka ribu`, dan
"hrganya" tidak dikenali sebagai "harganya".

---

## Tahap 3 — Pembagian Data Latih/Uji & Pencegahan Kebocoran

Memastikan skor model jujur: model diuji dengan soal yang belum pernah dilihatnya, termasuk
versi modifikasinya.

### 3.1 Pembagian berdasarkan sumber

| Bagian | Isi |
|---|---|
| Data latih | `sintetis` |
| Data uji | `customer_asli` + `dummy` + `uji_tambahan` (semua tulisan manusia) |

Pembagian acak tidak dipakai karena data uji akan berisi data sintetis yang gayanya sama dengan
data latih, sehingga skornya terlalu optimis.

### 3.2 Pencegahan kebocoran: ambang kemiripan 0,8

Baris latih dibuang jika kemiripannya dengan **salah satu** baris uji ≥ 0,8 (cosine similarity
TF-IDF n-gram karakter 2–5 pada teks hasil normalisasi).

Alasan: sebagian data sintetis kemungkinan dibuat dengan memodifikasi pertanyaan uji. Di rentang
0,8–0,9 masih banyak pasangan yang jelas hasil modifikasi, contohnya:

| Kemiripan | Data uji | Data latih |
|---|---|---|
| 0,88 | "thinkpad t14 masih ready ga bg" | "yang ThinkPad T14 ready ga" |
| 0,88 | "assalamualaikum bang, laptop yg di fb masih tersedia?" | "assalamualaikum bang, masih tersedia?" |

Di bawah 0,8, pasangan mulai berupa kalimat yang wajar mirip karena memang begitu cara orang bertanya.

Dampak pada dataset Final (sebelum data uji tambahan):

| Ambang | Data latih dibuang | Data uji yang punya kembaran |
|---|---|---|
| 0,95 | 31 | 17 |
| 0,9 | 74 | 24 |
| **0,8 (dipakai)** | **164 (4,4% data latih)** | 41 |
| 0,7 | 326 | 62 |

**Uji sensitivitas:** skor juga dilaporkan pada ambang 0,9 dan 0,7. Jika skor turun drastis saat
ambang diperketat, model banyak bergantung pada data yang mirip soal uji.

Pembuangan ini hanya berlaku saat evaluasi. Model final (Tahap 9) dilatih dengan seluruh data.

### 3.3 Data uji tambahan

Target F1 per intent (Tahap 0) hanya bisa diukur jika setiap intent punya data uji.
Target: **minimal 10 data uji tulisan manusia per intent**.

| Intent | Data uji saat ini | Perlu ditambah |
|---|---|---|
| `di_luar_konteks` | 0 | 10 |
| `klarifikasi` | 0 | 10 |
| `minta_kontak_penjual` | 0 | 10 |
| `tanya_kondisi` | 3 | 7 |
| `info_toko` | 8 | 2 |
| `sapaan` | 9 | 1 |
| `rekomendasi`, `tanya_harga`, `tanya_ketersediaan`, `tanya_spesifikasi` | 13–20 | 0 |
| **Total** | | **40** |

10 pertanyaan `di_luar_konteks` sekaligus menjadi uji "minimal 10 pertanyaan di luar konteks"
dari checklist Asah.

Aturan penulisan:

- Ditulis oleh orang yang **tidak ikut membuat data sintetis**.
- Penulis tidak melihat data sintetis; menulis seperti chat ke penjual sungguhan.
- Ditulis sebelum melihat hasil model.
- Label dicek oleh orang kedua.

Penyimpanan: baris baru di `ds/data/test_intent.csv` (kolom `id`, `pertanyaan`, `intent_rinci` opsional,
`intent_utama`, `sumber`), dengan `sumber = uji_tambahan`, sehingga asal-usul data tetap jelas.
Skor `uji_tambahan` juga dilaporkan terpisah.

### 3.4 Aturan pemakaian data uji

Data uji hanya dipakai di akhir untuk membandingkan model sesuai aturan Tahap 0.5.
Tuning hyperparameter (Tahap 7) hanya memakai data latih dengan cross-validation.

---

## Tahap 4 — Preprocessing

Merapikan teks chat informal supaya variasi penulisan dengan maksud sama ("brp", "brpa",
"berapa") dibaca model sebagai kata yang sama.

### 4.1 Letak preprocessing

`normalize_text` berada **di dalam pipeline model**. API cukup mengirim teks mentah, dan cara
merapikan saat training dijamin sama dengan saat chatbot dipakai.

### 4.2 Langkah (berurutan)

| # | Langkah | Contoh |
|---|---|---|
| 1 | Huruf kecil, hapus emoji dan aksen | "Bg 🙏" → "bg" |
| 2 | Satukan variasi salam | "assalammualaikum", "Assalamu'alaikum" → `assalamualaikum` |
| 3 | Resolusi layar → `resolusi` (**baru**) | "layar 4k" → "layar resolusi" |
| 4 | Angka → `angka` | "budget 5,5jt" → "budget angka juta" |
| 5 | Hapus tanda baca | "ready???" → "ready" |
| 6 | Huruf berulang ≥ 3 kali dirapikan | "halooo" → "halo" |
| 7 | Slang → kata baku (kamus `SLANG`) | "brp" → "berapa" |

Langkah 3 dijalankan sebelum langkah 4 dan menggantikan aturan lama `"k": "ribu"`. Pada dataset
Final, "k" hanya muncul sebagai "4k" (8 baris, semuanya tentang layar); harga selalu ditulis
dalam "jt", bukan "k".

### 4.3 Aturan kamus slang

Entri baru **hanya boleh berasal dari kata yang muncul di data latih (sintetis)**, dipilih
manual oleh tim. Kata yang hanya ditemukan di data uji tidak boleh ditambahkan, karena itu sama
dengan menyesuaikan model dengan soal ujian.

Entri yang ditambahkan (ditemukan di data latih):

| Slang | Baku |
|---|---|
| `bt` | untuk |
| `bgus` | bagus |
| `sy` | saya |
| `tlg` | tolong |
| `udah` | sudah |
| `liat` | lihat |
| `hrganya` | harganya |

Entri lama tetap dipakai. Dicatat di dokumentasi dataset (Tahap 11): sebagian entri lama
(misalnya `ngedesain`, `progremmer`, `badget`) kemungkinan disusun setelah melihat chat asli.

Slang dari chat pembeli setelah chatbot online adalah data baru, sehingga boleh ditambahkan di
versi kamus berikutnya.

### 4.4 Yang sengaja tidak dilakukan

| Teknik | Alasan tidak dipakai |
|---|---|
| Membuang stopword | Kata seperti "ada", "masih", "berapa" justru penentu intent |
| Stemming | N-gram karakter sudah menangani imbuhan ("harganya" ~ "harga") |
| Koreksi typo otomatis | Berisiko mengubah kata yang benar; typo acak ditangani n-gram karakter |
| Kamus slang publik | Belum dipakai; kamus disusun manual dari data latih |

### 4.5 Keterbatasan yang dicatat

36 kata di data uji tidak pernah muncul di data sintetis (contoh: "spil", "rekomen", "dapet",
"pengen"). Ini menunjukkan gaya bahasa data sintetis belum sepenuhnya mirip chat asli.
Tidak ditambahkan ke kamus (lihat 4.3); perbaikannya ada di pembuatan data sintetis.

### 4.6 Pengukuran pengaruh (ablation)

Di Tahap 8, model dilatih **dengan** dan **tanpa** preprocessing, lalu F1 macro keduanya
dibandingkan, untuk membuktikan pengaruh preprocessing dengan angka (sesuai checklist Asah).

---

## Tahap 5 — Model Kandidat

Menentukan model yang dibandingkan, dengan perbandingan yang adil: perbedaan hasil harus berasal
dari classifier, bukan dari hal lain.

### 5.1 Daftar model

| Model | Fitur | Classifier | Peran |
|---|---|---|---|
| `tfidf_logreg` | TF-IDF (sama untuk kedua kandidat) | Logistic Regression, `class_weight="balanced"` | Kandidat |
| `tfidf_svm` | TF-IDF (sama untuk kedua kandidat) | Linear SVM terkalibrasi, `class_weight="balanced"` | Kandidat |
| `keyword_baseline` | Jumlah kata kunci | Aturan | Pembanding saja |

### 5.2 Fitur sama untuk kedua kandidat

Kedua kandidat memakai fitur TF-IDF yang **sama**, sehingga yang dibandingkan hanya classifier-nya.
Pilihan fitur (n-gram karakter saja, atau kata + karakter) dan rentang n-gram ditentukan di
Tahap 7 lewat cross-validation di data latih.

Sebelumnya LR memakai fitur karakter saja sedangkan SVM memakai kata + karakter, sehingga
tidak jelas apakah kemenangan SVM berasal dari classifier atau dari fiturnya.

### 5.3 SVM dikalibrasi

`LinearSVC` dibungkus `CalibratedClassifierCV` (cross-validation di data latih) agar memberi
probabilitas 0–1. Dengan begitu kedua kandidat sama-sama bisa memakai ambang keyakinan
(Tahap 8), dan tie-breaker "memberi probabilitas" di Tahap 0.5 tidak otomatis mengalahkan SVM.
Biaya: training SVM sekitar 5 kali lebih lama (tetap dalam hitungan detik).

### 5.4 IndoBERT tidak dipakai

IndoBERT (base) tidak masuk pipeline karena melanggar batasan teknis Tahap 0.6:

| Batasan | TF-IDF + LR/SVM | IndoBERT (base) |
|---|---|---|
| Ukuran < 50 MB | ±1,2 MB | ±500 MB |
| Prediksi < 100 ms tanpa GPU | Ya | Berat di hosting gratis |

Selain itu, dengan data asli yang sangat sedikit (26 chat), keunggulannya belum tentu terlihat.
Dicatat sebagai pengembangan berikutnya.

### 5.5 Catatan baseline

- Kata kunci `keyword_baseline` disusun setelah melihat chat asli, sehingga skornya cenderung
  optimis. Akibatnya target "unggul ≥ 0,05 dari baseline" (Tahap 0.4) menjadi lebih ketat.
- Baseline tidak punya kata kunci untuk `di_luar_konteks` dan `klarifikasi`, sehingga tidak
  pernah menebak kedua intent itu.

---

## Tahap 6 — Penanganan Data Tidak Seimbang

Mencegah model selalu menebak intent dengan data terbanyak, sehingga intent yang datanya
sedikit tetap dikenali.

### 6.1 Kondisi data latih

Dihitung setelah pembersihan (Tahap 2) dan pembuangan kebocoran pada ambang 0,8 (Tahap 3):

| Intent | Data latih | Bobot `balanced` |
|---|---|---|
| `tanya_kondisi` | 560 | 0,63 |
| `rekomendasi` | 539 | 0,65 |
| `tanya_spesifikasi` | 507 | 0,70 |
| `info_toko` | 446 | 0,79 |
| `tanya_harga` | 428 | 0,82 |
| `tanya_ketersediaan` | 355 | 0,99 |
| `minta_kontak_penjual` | 284 | 1,24 |
| `sapaan` | 223 | 1,58 |
| `di_luar_konteks` | 100 | 3,53 |
| `klarifikasi` | 85 | 4,15 |
| **Total** | **3.527** | rasio terbesar : terkecil 6,6 : 1 |

Bobot `balanced` = total data ÷ (jumlah intent × data intent itu). Setiap intent jadi punya
pengaruh total yang kurang lebih sama saat model belajar.

### 6.2 Penyebab ketidakseimbangan

Ketidakseimbangan berasal dari cara data dibuat: tim DS membuat ±100 data per `intent_rinci`,
sehingga jumlah data intent utama mengikuti jumlah intent rinci di dalamnya (1 sampai 6).
Ini tidak mencerminkan seberapa sering intent muncul di dunia nyata, sehingga setiap intent
diperlakukan setara (sejalan dengan F1 macro di Tahap 0).

### 6.3 Cara menangani: `class_weight="balanced"`

Dipakai di kedua kandidat (Tahap 5). Alternatif yang tidak dipakai:

| Cara | Alasan tidak dipakai |
|---|---|
| Oversampling (menggandakan data) | Bertentangan dengan Tahap 2 yang membuang data kembar |
| SMOTE | Data buatan di antara vektor teks tidak bermakna |
| Undersampling | Membuang ±75% data latih |
| Tambah data sintetis | Menambah pekerjaan dan membuat gaya bahasa sintetis makin dominan |

### 6.4 Pengukuran pengaruh (ablation)

Di Tahap 8, model dilatih **dengan** dan **tanpa** `class_weight="balanced"`, lalu F1 macro dan
F1 per intent dibandingkan, terutama `klarifikasi` dan `di_luar_konteks`.
Keterbatasan: kedua intent itu baru bisa diukur setelah data uji tambahan (Tahap 3.3) tersedia.

---

## Tahap 7 — Tuning Hyperparameter

Mencari setelan terbaik untuk setiap kandidat **tanpa melihat data uji** (Tahap 3.4), memakai
cross-validation di data latih.

### 7.1 Cross-validation berkelompok

Data latih dikelompokkan berdasarkan kemiripan: kalimat dengan kemiripan ≥ 0,8 (ukuran yang sama
dengan Tahap 3.2) masuk kelompok yang sama. Pembagian memakai `StratifiedGroupKFold` dengan
**5 bagian**, sehingga satu kelompok selalu berada di bagian yang sama.

Alasan: data sintetis banyak berupa variasi kalimat yang sama. Jika dipotong acak, variasi yang
mirip masuk ke data latih dan data penilai sekaligus, sehingga semua setelan tampak hampir sempurna.

Bukti (model LR awal, dataset Final, 8 Des 2026):

| Cara menilai | F1 macro |
|---|---|
| Cross-validation biasa (acak) | 0,996 |
| Cross-validation berkelompok | 0,870 |
| Data uji tulisan manusia | 0,851 |

Data latih membentuk 1.193 kelompok (terbesar 28 kalimat, 638 kalimat tanpa kemiripan).

### 7.2 Setelan yang dicoba

| Hyperparameter | Nilai |
|---|---|
| `C` | 0,1 · 1 · 10 · 100 |
| Fitur TF-IDF | karakter 2–4 · karakter 2–5 · karakter 3–5 · kata 1–2 + karakter 2–5 |

16 kombinasi per kandidat, masing-masing dinilai pada 5 bagian. Fitur yang sama dicoba untuk
kedua kandidat (sesuai Tahap 5.2).

Tidak di-tuning (tetap): `class_weight="balanced"` (Tahap 6), `sublinear_tf=True`,
preprocessing (Tahap 4).

### 7.3 Pemilihan dan pelaporan

- Setiap kandidat memakai setelan dengan rata-rata F1 macro cross-validation tertinggi.
- Kedua kandidat dengan setelan terbaiknya lalu dibandingkan di data uji sesuai aturan Tahap 0.5.
- Seluruh hasil (16 kombinasi × 2 kandidat) disimpan di `reports/` sebagai bahan README.
- Pengaruh tuning dilaporkan dengan membandingkan setelan awal dan setelan hasil tuning di data uji.
  Data uji di sini hanya untuk melaporkan, bukan untuk memilih.

### 7.4 Catatan untuk Tahap 8

1. Cara menghitung F1 macro memengaruhi angka: jika intent tanpa data uji yang muncul di prediksi
   ikut dihitung, F1 macro LR = 0,745; jika hanya intent yang punya data uji, 0,851. Angka
   0,89–0,90 di laporan lama memakai cara kedua. Cara resmi diputuskan di Tahap 8.
2. Ambang kebocoran 0,8 menurunkan F1 macro LR dari ±0,89 (ambang 0,9) menjadi 0,851.

---

## Tahap 8 — Evaluasi

Mengukur kandidat dengan data uji (dipakai sekali, di akhir) lalu memilih model final.

Urutan: tuning dengan CV (Tahap 7) → ambang keyakinan dari CV → uji di data uji →
cek target Tahap 0 → pilih model (Tahap 0.5) → laporan.

### 8.1 Cara resmi menghitung F1 macro

F1 macro dihitung **hanya atas intent yang punya data uji**, dan selalu ditulis dengan cakupannya,
misalnya "F1 macro 0,851, dihitung atas 7 dari 10 intent".

Alasan: jika intent tanpa data uji ikut dihitung, satu tebakan salah ke intent itu menyumbang
F1 = 0 untuk seluruh intent, sedangkan kesalahan yang sama ke intent lain hampir tidak berpengaruh.
Kesalahan tetap terhitung lewat turunnya F1 intent yang sebenarnya. Setelah data uji tambahan
(Tahap 3.3) tersedia, kesepuluh intent punya data uji dan kedua cara memberi angka yang sama.

### 8.2 Ambang keyakinan

Model memberi probabilitas untuk setiap intent. Jika probabilitas tertinggi di bawah ambang,
**backend** tidak menjawab sesuai intent, tetapi memakai jawaban cadangan (bertanya balik atau
mengarahkan ke WhatsApp penjual). Model sendiri tidak bertanya balik; model hanya memberi angka.

Aturan menentukan ambang: **nilai yang membuat 95% tebakan benar pada cross-validation
berkelompok (Tahap 7.1) berada di atasnya** (persentil ke-5 keyakinan tebakan benar).
Dihitung untuk setiap kandidat, tanpa melihat data uji, dan disimpan di metadata model (Tahap 9).

Percobaan awal (LR sebelum tuning, 8 Des 2026):

| Ukuran | Nilai |
|---|---|
| Median keyakinan tebakan benar (CV) | 0,89 |
| Median keyakinan tebakan salah (CV) | 0,49 |
| Ambang (persentil ke-5 tebakan benar) | 0,46 |
| Data uji manusia di bawah ambang | 5 dari 84 (6%) |
| Tebakan salah yang tertangkap ambang | 3 dari 9 |

### 8.3 Penolakan yang keliru

Target baru (ditambahkan ke Tahap 0.4): **maksimal 10% pertanyaan relevan di data uji jatuh di
bawah ambang**. Menyeimbangkan target penolakan pertanyaan di luar konteks (≥ 8 dari 10):
chatbot tidak boleh terlalu mudah menjawab, tetapi juga tidak boleh terlalu sering bertanya balik.

### 8.4 Isi laporan evaluasi

| # | Isi | Asal keputusan |
|---|---|---|
| 1 | F1 macro (dengan cakupan intent), akurasi, F1 per intent, confusion matrix | Tahap 0, 8.1 |
| 2 | Skor terpisah per sumber: `customer_asli`, `dummy`, `uji_tambahan` | Tahap 0.2, 3.3 |
| 3 | Uji di luar konteks: jumlah yang tertolak dan hasil per pertanyaan | Tahap 0.4 |
| 4 | Ambang keyakinan dan tingkat penolakan yang keliru | 8.2, 8.3 |
| 5 | Daftar pertanyaan yang salah ditebak (tebakan, keyakinan) | Analisis kesalahan |
| 6 | Uji sensitivitas ambang kebocoran 0,9 / 0,8 / 0,7 | Tahap 3.2 |
| 7 | Ablation preprocessing (dengan/tanpa) | Tahap 4.6 |
| 8 | Ablation `class_weight` (dengan/tanpa) | Tahap 6.4 |
| 9 | Pengaruh tuning (sebelum/sesudah) | Tahap 7.3 |
| 10 | Ukuran file model dan waktu prediksi | Tahap 0.6 |
| 11 | Tabel cek target Tahap 0 (✅/❌), model terpilih, dan alasannya | Tahap 0.5 |

---

## Tahap 9 — Simpan Model & Metadata

Menyimpan model terpilih dalam bentuk yang langsung bisa dipakai backend dan bisa dilacak
(kapan, dengan data apa, dengan setelan apa).

### 9.1 Model final dilatih ulang dengan seluruh data

Setelah model terpilih di Tahap 8, model dilatih ulang dengan **seluruh data yang lolos Tahap 1–2**:
`sintetis` + `customer_asli` + `dummy` + `uji_tambahan`, memakai setelan hasil Tahap 7.
Tidak ada pembuangan kebocoran di langkah ini karena tidak ada lagi data uji.

Alasan: tulisan manusia adalah data paling berharga, sehingga model final ikut mempelajarinya.

Konsekuensi yang ditulis di README: skor di laporan berasal dari tahap evaluasi; model final
dilatih ulang dengan seluruh data memakai setelan yang sama. Ambang keyakinan memakai nilai
dari Tahap 8.2.

### 9.2 Metadata (`models/metadata.json`)

| Kelompok | Isi |
|---|---|
| Identitas | Nama model, nomor versi, tanggal training |
| Cara pakai | Daftar 10 label, ambang keyakinan, batas 500 karakter |
| Setelan | Hyperparameter terpilih (Tahap 7) |
| Data | File + sheet, hash SHA-256, jumlah baris per intent × sumber, jumlah baris kembar dan bocor yang dibuang |
| Hasil | Ringkasan metrik Tahap 8 dengan cakupan intent, tabel cek target Tahap 0 |
| Lingkungan | Versi Python, scikit-learn, pandas, numpy, joblib |

Backend membaca ambang keyakinan dari metadata, tidak menuliskannya manual di kode.

### 9.3 Versi dan penamaan file

- Nama file tetap `models/intent_model.joblib` dan `models/metadata.json`, sehingga backend
  tidak perlu diubah saat model diperbarui.
- Nomor versi dicatat di metadata (model saat ini = `v1`, hasil pipeline baru = `v2`).
- Sebelum menyimpan versi baru, model dan metadata lama dipindahkan ke `models/arsip/<versi>/`.

### 9.4 Mencegah model rusak saat dipindah ke server

1. **Versi dikunci persis** di `requirements.txt` (misalnya `scikit-learn==1.9.1`), dan file yang
   sama dipakai oleh server FastAPI (`be/requirements.txt`). Versi Python server ditentukan sama dengan saat training.
   Lingkungan training saat ini (9 Des 2026): Python 3.14.6, scikit-learn 1.9.1, pandas 2.3.3,
   numpy 2.5.4, joblib 1.6.0.
2. **Uji cepat setelah menyimpan:** model dimuat ulang dari file lalu menebak 10 kalimat contoh.
   Hasil (intent dan keyakinan) harus sama dengan model sebelum disimpan; jika berbeda, pipeline berhenti.

### 9.5 Catatan

Folder `ml/` sudah masuk repository Git `Banda-Laptop-Second`, dan model disajikan lewat
FastAPI di `ml/be/` (lihat [`../api/intent.md`](../api/intent.md)).

---

## Implementasi Tahap 1–9 (9 Des 2026)

Diterapkan di `Banda-Laptop-Second/ml/` (package `intent_classifier/` + `notebooks/pipeline_intent.ipynb`).
Semua angka keputusan dikumpulkan di `intent_classifier/config.py`.

Hasil run pertama (model **v2**, dataset Final tanpa sheet `data uji tambahan`):

| Ukuran | Hasil |
|---|---|
| Data bersih | 3.761 baris (239 kembar dibuang; naik dari 225 karena slang baru dan token `resolusi` menyatukan lebih banyak kalimat) |
| Data latih / uji / dibuang karena bocor | 3.513 / 84 / 164 |
| Setelan terbaik (kedua kandidat) | fitur kata 1–2 + karakter 2–5, `C = 10` |
| F1 macro uji (7 dari 10 intent) | LR 0,921 · SVM 0,922 · baseline 0,792 |
| F1 macro chat asli | LR 0,796 · SVM 0,808 |
| Ambang keyakinan | LR 0,482 · SVM 0,493 |
| Pertanyaan relevan keliru tertolak | LR 2,4% · SVM 4,8% |
| Model terpilih | `tfidf_logreg` — selisih 0,001 < 0,03, dipilih karena lebih kecil/cepat (1,2 MB, 1,1 ms vs 5,0 MB, 4,1 ms) |

Catatan:

- Target "pertanyaan di luar konteks ditolak" dan F1 untuk `di_luar_konteks`, `klarifikasi`,
  `minta_kontak_penjual` **belum terukur** sampai sheet `data uji tambahan` diisi. Target yang belum
  terukur tidak menggugurkan kandidat.
- Kalibrasi SVM memakai CV biasa (tidak berkelompok) di dalam data latih, sehingga probabilitasnya bisa
  sedikit terlalu yakin. Ambang keyakinan tetap dihitung dari CV berkelompok, jadi konsisten dengan perilaku model.
- Model `v1` lama diarsipkan di `models/arsip/v1/`.
- Model **v3** (18 Des 2026) dilatih ulang dari `ds/data/`. Setelan, ambang, data latih/uji, dan F1 kedua kandidat
  sama dengan tabel di atas. Yang berubah: baseline 0,782, SVM keliru menolak 6,0%, dan dari 239 baris kembar,
  216 sudah dibuang tim DS dan 23 dibuang pipeline. Model `v2` diarsipkan di `models/arsip/v2/`.
