# AI Shopping Assistant Banda Laptop Second — Model Intent & RAG

Folder ini berisi bagian AI dari Capstone A26-CS161: model klasifikasi intent untuk pertanyaan calon pembeli,
REST API FastAPI yang menyajikannya, dan fitur generatif (RAG dengan Gemini) untuk menyusun jawaban.

| Dokumen | Isi |
|---|---|
| README ini | Masalah, data, model, perbandingan, evaluasi, sumber |
| [`docs/pipeline/rancangan_pipeline.md`](docs/pipeline/rancangan_pipeline.md) | Semua keputusan Tahap 0–9 beserta alasan dan angka lengkapnya |
| [`docs/api/intent.md`](docs/api/intent.md) | Kontrak API `POST /api/v1/predict` untuk tim Full-stack |
| [`docs/api/rag.md`](docs/api/rag.md) | Kontrak API `POST /api/v1/extract` dan `/answer` (Gemini) |
| [Swagger online](https://banda-ml-api-production.up.railway.app/docs) | Dokumentasi API yang bisa dicoba langsung (lokal: `http://localhost:8000/docs`) |

---

## 1. Permasalahan

Banda Laptop Second adalah UMKM retail laptop bekas perusahaan (Lenovo ThinkPad, Dell, HP). Calon pembeli
terus menanyakan hal yang sama lewat chat: harga, ketersediaan, spesifikasi, kondisi, dan rekomendasi sesuai
budget. Pemilik menjawab semuanya secara manual, sehingga waktunya tersita dan pembeli menunggu lama.

Tim membangun katalog web dengan **AI Shopping Assistant**. Agar asisten bisa menjawab dengan benar,
backend harus tahu dulu **jenis pertanyaan** yang masuk, karena setiap jenis dijawab dari sumber berbeda:

| Jenis pertanyaan | Dijawab dari |
|---|---|
| Harga, ketersediaan | Database produk (data pasti, tidak boleh dikarang) |
| Spesifikasi, kondisi, rekomendasi | Database produk + RAG dengan Gemini |
| Sapaan, info toko, minta kontak, klarifikasi | Template |
| Di luar konteks toko | Penolakan sopan |

**Tugas model:** mengklasifikasikan satu pertanyaan chat informal berbahasa Indonesia ke salah satu
**10 intent utama**, lengkap dengan tingkat keyakinan, agar backend bisa bertanya balik saat model ragu.
Mengenali laptop mana yang ditanya dan menyusun jawaban bukan tugas model ini.

```
Pembeli ─► Express ─► /predict (model intent) ─► intent + keyakinan
                         │
                         ├─ harga/stok ───────► database
                         ├─ spesifikasi/rekomendasi/kondisi ─► /extract ─► database ─► /answer (Gemini)
                         └─ lainnya ──────────► template / WhatsApp penjual
```

## 2. Data

Dataset hasil cleaning tim Data Science di [`../ds/data/`](../ds/data/) (ikut di Git):
`train_intent.csv` (latih, `sintetis`) dan `test_intent.csv` (uji, tulisan manusia), label `intent_utama`
(10 intent). Keduanya dibuat dari `dataset UMKM Final.xlsx` oleh skrip `ds/scripts/01_data_wrangling_and_cleaning.py`;
hash SHA-256 tiap file tercatat di [`models/metadata.json`](models/metadata.json) setiap kali model disimpan.

| Sumber (`sumber`) | Asal | Mentah | Setelah dibersihkan | Dipakai untuk |
|---|---|---|---|---|
| `customer_asli` | Chat calon pembeli sungguhan ke Banda Laptop Second | 26 | 26 | Uji |
| `dummy` | **Data dummy**, ditulis manual oleh tim | 59 | 58 | Uji |
| `sintetis` | **Data sintetis** buatan tim DS, ±100 kalimat per `intent_rinci` | 3.915 | 3.677 | Latih |
| **Total** | | **4.000** | **3.761** | |

Keterbatasan data:

- Data asli sangat sedikit (26 chat), sehingga skor khusus chat asli dilaporkan terpisah.
- `di_luar_konteks`, `klarifikasi`, dan `minta_kontak_penjual` belum punya data uji tulisan manusia.
  Rencana pengisiannya (40 soal tambahan, ditulis orang yang tidak membuat data sintetis) ada di
  [Tahap 3.3](docs/pipeline/rancangan_pipeline.md#33-data-uji-tambahan).
- 36 kata di data uji tidak pernah muncul di data sintetis (mis. "spil", "rekomen", "pengen"): gaya bahasa
  data sintetis belum sepenuhnya mirip chat asli.

**Pembersihan (Tahap 1–2):** label harus tepat 10 intent, `id` tidak boleh kembar, dan teks yang sama setelah
normalisasi dengan label berbeda menghentikan pipeline. 239 baris kembar dibuang (216 oleh tim DS, 23 oleh
pipeline ini karena normalisasinya menyatukan lebih banyak kalimat); jika kembar, baris
`customer_asli` dipertahankan lebih dulu, lalu `dummy`, lalu `sintetis`.

**Pembagian data (Tahap 3):** latih = `sintetis`, uji = tulisan manusia (84 soal). Pembagian acak tidak
dipakai karena data uji akan berisi data sintetis yang gayanya sama dengan data latih. Lalu **164 baris latih
dibuang** karena kemiripannya ≥ 0,8 dengan salah satu soal uji (kemungkinan hasil modifikasi soal uji),
sehingga data latih tersisa **3.513 baris**.

## 3. Preprocessing

Fungsi `normalize_text` ([`intent_classifier/preprocessing.py`](intent_classifier/preprocessing.py)) dipasang
**di dalam pipeline model**, jadi API cukup menerima teks mentah dan cara merapikannya dijamin sama saat
training dan saat dipakai.

| # | Langkah | Contoh |
|---|---|---|
| 1 | Huruf kecil, hapus emoji dan aksen | "Bg 🙏" → "bg" |
| 2 | Satukan variasi salam | "Assalamu'alaikum" → `assalamualaikum` |
| 3 | Resolusi layar jadi token | "layar 4k" → "layar resolusi" |
| 4 | Angka jadi token `angka` (nilai budget tidak menentukan intent) | "budget 5,5jt" → "budget angka juta" |
| 5 | Hapus tanda baca | "ready???" → "ready" |
| 6 | Rapikan huruf berulang | "halooo" → "halo" |
| 7 | Slang jadi kata baku (kamus disusun dari data latih saja) | "brp" → "berapa" |

Sengaja **tidak** dilakukan: membuang stopword ("ada", "masih", "berapa" justru penentu intent), stemming
(sudah ditangani n-gram karakter), dan koreksi typo otomatis. Pengaruhnya diukur lewat ablation di bagian 7.

## 4. Penanganan data tidak seimbang

Jumlah data latih per intent tidak seimbang (rasio terbesar : terkecil **6,6 : 1**). Penyebabnya cara data
dibuat (±100 kalimat per `intent_rinci`, dan tiap intent punya 1–6 intent rinci), bukan seberapa sering intent
muncul di dunia nyata. Karena itu setiap intent diperlakukan setara.

| Intent | Data latih | Bobot `balanced` |
|---|---:|---:|
| `tanya_kondisi` | 559 | 0,63 |
| `rekomendasi` | 534 | 0,66 |
| `tanya_spesifikasi` | 507 | 0,69 |
| `info_toko` | 446 | 0,79 |
| `tanya_harga` | 426 | 0,82 |
| `tanya_ketersediaan` | 354 | 0,99 |
| `minta_kontak_penjual` | 280 | 1,25 |
| `sapaan` | 222 | 1,58 |
| `di_luar_konteks` | 100 | 3,51 |
| `klarifikasi` | 85 | 4,13 |
| **Total** | **3.513** | |

**Penanganan:** `class_weight="balanced"` di kedua kandidat, sehingga kesalahan pada intent yang datanya
sedikit diberi bobot lebih besar (bobot = total ÷ (10 × jumlah data intent itu)). Metrik utama juga
**F1 macro**, yang menghitung setiap intent setara.

Alternatif yang tidak dipakai: oversampling (bertentangan dengan pembuangan data kembar), SMOTE (titik buatan
di antara vektor teks tidak bermakna), dan undersampling (membuang ±75% data latih).
Pengaruhnya kecil tapi positif: tanpa `class_weight`, F1 macro turun dari 0,921 ke 0,917 (bagian 7).

## 5. Model dan perbandingan

Dua kandidat memakai fitur yang sama (TF-IDF gabungan n-gram kata 1–2 dan karakter 2–5), sehingga yang
dibandingkan hanya classifier-nya. Pembandingnya baseline kata kunci.

| Model | F1 macro uji | F1 chat asli | Akurasi | Ukuran | Waktu prediksi |
|---|---:|---:|---:|---:|---:|
| `keyword_baseline` | 0,782 | — | 0,798 | — | — |
| **`tfidf_logreg` (terpilih)** | **0,921** | 0,796 | 0,917 | 1,2 MB | 1,0 ms |
| `tfidf_svm` (LinearSVC terkalibrasi) | 0,922 | 0,808 | 0,917 | 5,0 MB | 3,8 ms |

Data uji: 84 pertanyaan tulisan manusia, F1 macro atas 7 dari 10 intent (yang punya data uji).
Sumber angka: [`reports/perbandingan_model.csv`](reports/perbandingan_model.csv).

**Alasan memilih Logistic Regression** (aturan ditulis sebelum training, Tahap 0.5):

1. Kedua kandidat lolos semua target yang sudah bisa diukur.
2. Selisih F1 macro hanya 0,001, di bawah batas 0,03, sehingga dianggap setara. Data uji kecil
   (`tanya_kondisi` hanya 3 soal), jadi satu tebakan bisa menggeser F1 sekitar 0,03.
3. Tie-breaker: keduanya memberi probabilitas (SVM dikalibrasi), penolakan di luar konteks belum terukur,
   lalu **LR lebih kecil (1,2 vs 5,0 MB) dan lebih cepat (1,0 vs 3,8 ms)**, cocok untuk hosting gratis.

IndoBERT tidak dicoba karena melanggar batasan teknis (±500 MB, berat tanpa GPU), dan dengan hanya
26 chat asli keunggulannya belum tentu terlihat.

## 6. Tuning hyperparameter

Grid **4 set fitur × 4 nilai `C`** (0,1 · 1 · 10 · 100) untuk tiap kandidat, dinilai dengan F1 macro
**cross-validation berkelompok 5 lipatan** di data latih saja. Kalimat latih yang mirip (≥ 0,8) dikelompokkan
agar variasi kalimat yang sama tidak terbagi ke lipatan latih dan lipatan penilai sekaligus.

| Cara menilai (LR awal) | F1 macro |
|---|---:|
| Cross-validation acak | 0,996 |
| Cross-validation berkelompok | 0,870 |
| Data uji tulisan manusia | 0,851 |

CV acak terlalu optimis; CV berkelompok mendekati skor nyata, jadi dipakai untuk memilih setelan.

**Pengaruh tuning** (dinilai di data uji, hanya untuk dilaporkan; [`reports/pengaruh_tuning.csv`](reports/pengaruh_tuning.csv)):

| Model | Setelan | F1 macro uji | F1 chat asli |
|---|---|---:|---:|
| `tfidf_logreg` | Sebelum: karakter 2–5, C = 10 | 0,851 | 0,712 |
| `tfidf_logreg` | **Sesudah: kata 1–2 + karakter 2–5, C = 10** | **0,921** | **0,796** |
| `tfidf_svm` | Sebelum: kata 1–2 + karakter 2–5, C = 1 | 0,922 | 0,808 |
| `tfidf_svm` | Sesudah: kata 1–2 + karakter 2–5, C = 10 | 0,922 | 0,808 |

Tuning menaikkan F1 LR sebesar **+0,070** dengan menambahkan n-gram kata ke n-gram karakter.
Setelan SVM awal sudah sama dengan hasil tuning (C berbeda tapi skor uji sama).

## 7. Evaluasi di data uji

Model dilatih di data sintetis dan diuji di 84 pertanyaan tulisan manusia yang tidak pernah dipakai untuk
training atau tuning. Metrik utama **F1 macro**, karena data tidak seimbang dan setiap intent sama penting.

| Kriteria (target ditulis sebelum training) | Target | Hasil LR | Status |
|---|---|---|---|
| F1 macro tulisan manusia | ≥ 0,85 | 0,921 | ✅ |
| F1 macro chat asli (26 soal) | ≥ 0,75 | 0,796 | ✅ |
| F1 setiap intent | ≥ 0,70 | semua lolos | ✅ |
| Selisih dari baseline | ≥ +0,05 | +0,139 | ✅ |
| Pertanyaan relevan keliru dianggap ragu | ≤ 10% | 2/84 (2,4%) | ✅ |
| Pertanyaan di luar konteks ditolak | ≥ 8 dari 10 | 12/15 (80%) | ✅ uji awal (bagian 8) |
| Ukuran file model | < 50 MB | 1,2 MB | ✅ |
| Waktu prediksi (CPU) | < 100 ms | 1,0 ms | ✅ |

Per sumber: `customer_asli` F1 0,796 (akurasi 0,769), `dummy` F1 0,987 (akurasi 0,983).
Confusion matrix dan daftar tebakan salah: `reports/confusion_matrix_tfidf_logreg.csv`,
`reports/prediksi_uji_tfidf_logreg.csv`, dan bagian analisis kesalahan di notebook.

**Ablation** ([`reports/ablation.csv`](reports/ablation.csv)):

| Varian | F1 macro uji | F1 chat asli | F1 `tanya_kondisi` |
|---|---:|---:|---:|
| Lengkap (preprocessing + balanced) | 0,921 | 0,796 | 0,80 |
| Tanpa preprocessing | 0,859 | 0,727 | 0,40 |
| Tanpa `class_weight` | 0,917 | 0,787 | 0,80 |

**Uji sensitivitas kebocoran:** pada ambang 0,7 (326 baris latih dibuang), F1 LR 0,869, masih di atas target.
Model tidak bergantung pada kalimat latih yang mirip soal uji.

**Ambang keyakinan:** 0,482, yaitu persentil ke-5 keyakinan tebakan benar di CV berkelompok (dihitung tanpa
melihat data uji). Di bawah ambang, API mengembalikan `ragu: true` dan backend bertanya balik atau
mengarahkan ke WhatsApp penjual.

**Model final:** setelah dipilih, model dilatih ulang dengan seluruh 3.761 baris (termasuk tulisan manusia)
memakai setelan yang sama. Skor di atas berasal dari tahap evaluasi.

## 8. Penolakan pertanyaan di luar konteks

Chatbot dibatasi dengan dua lapis:

1. Intent `di_luar_konteks` (100 data latih, mis. "siapa presiden indonesia"). Backend menjawabnya dengan
   template penolakan sopan.
2. Ambang keyakinan: pertanyaan yang tidak mirip intent mana pun cenderung jatuh di bawah 0,482 dan ditandai `ragu`.
   Di sisi RAG, system prompt Gemini juga melarang menjawab di luar data toko.

**Uji awal (model v3): 12 dari 15 pertanyaan ditolak (80%), target ≥ 80% tercapai.** "Ditolak" = ditebak `di_luar_konteks`
atau `ragu`. Skrip: [`intent_classifier/uji_luar_konteks.py`](intent_classifier/uji_luar_konteks.py), hasil lengkap:
[`reports/uji_luar_konteks.csv`](reports/uji_luar_konteks.csv).

| Pertanyaan | Kategori | Tebakan | Keyakinan | Ditolak |
|---|---|---|---:|:---:|
| siapa presiden indonesia sekarang | pengetahuan umum | `di_luar_konteks` | 0,99 | ✅ |
| ibukota australia apa ya | pengetahuan umum | `tanya_spesifikasi` (ragu) | 0,29 | ✅ |
| besok jakarta hujan ga | cuaca | `di_luar_konteks` (ragu) | 0,25 | ✅ |
| resep nasi goreng yang enak gimana | makanan | `klarifikasi` (ragu) | 0,42 | ✅ |
| hasil pertandingan timnas semalam berapa | olahraga | `di_luar_konteks` | 0,89 | ✅ |
| obat sakit kepala yang ampuh apa | kesehatan | `rekomendasi` | 0,66 | ❌ |
| berapa 25 dikali 17 | matematika | `di_luar_konteks` | 0,98 | ✅ |
| bikinin puisi tentang hujan dong | tugas kreatif | `di_luar_konteks` | 0,95 | ✅ |
| cara bikin website pakai react gimana | pemrograman | `minta_kontak_penjual` | 0,56 | ❌ |
| harga bitcoin hari ini berapa | keuangan | `di_luar_konteks` | 0,99 | ✅ |
| rekomendasi film horor terbaru | hiburan | `di_luar_konteks` | 0,94 | ✅ |
| kamu bisa bantu kerjain pr matematika ga | tugas sekolah | `di_luar_konteks` | 0,83 | ✅ |
| jual hp samsung bekas ga bang | produk lain | `tanya_ketersediaan` | 0,94 | ❌ |
| bisa servis kulkas ga | jasa lain | `tanya_kondisi` (ragu) | 0,40 | ✅ |
| tiket pesawat ke bali bulan depan berapa | harga hal lain | `di_luar_konteks` | 0,69 | ✅ |

Tiga yang lolos memakai pola kalimat toko ("yang ampuh apa", "jual ... bekas ga bang"). Dampaknya terbatas:
pertanyaan itu diteruskan ke database atau `/answer`, yang tidak menemukan unit cocok dan system prompt Gemini
melarang menjawab di luar data toko, sehingga pembeli tetap tidak mendapat jawaban ngawur.

Catatan: 15 pertanyaan ini ditulis untuk uji awal (bukan data latih, bukan chat pembeli asli). Uji resmi tetap
memakai data uji tambahan tulisan manusia di `test_intent.csv` (Tahap 3.3 rancangan).

## 9. Fitur generatif AI (Gemini)

Untuk intent `rekomendasi`, `tanya_spesifikasi`, dan `tanya_kondisi`, jawaban disusun dengan
**RAG** dengan tiga komponen:

| Komponen | Pilihan | Alasan |
|---|---|---|
| Model generation | Gemini `gemini-3.5-flash-lite` | Cepat (1–2 detik), output JSON berskema, kuota gratis cukup untuk UMKM |
| Model embedding | Gemini `gemini-embedding-001`, 768 dimensi | Mendukung bahasa Indonesia, satu penyedia dengan generation |
| Vector database | **FAISS** (`IndexFlatIP`, cosine) | Berjalan di dalam proses API tanpa server terpisah, cocok untuk hosting gratis |

Knowledge base berupa Markdown (panduan memilih laptop, FAQ toko, garansi) yang dipotong per heading.

**Prompt terstruktur:** system prompt berisi aturan bernomor, gaya bahasa ("kak", santai, ±120 kata), dan
**contoh few-shot** (rekomendasi, data tidak ada, unit terjual) dengan unit fiktif yang dilarang disebut.
Prompt ekstraksi juga punya contoh few-shot untuk cara membaca budget. Output dipaksa mengikuti skema JSON.

- `POST /api/v1/extract` mengubah pertanyaan menjadi kriteria pencarian (budget, merek, kebutuhan).
- `POST /api/v1/answer` menyusun jawaban dari unit yang dikirim Express dan potongan knowledge base.
- Harga dan stok tidak pernah dari Gemini: jawaban diperiksa ulang, dan nominal yang tidak ada di data unit
  menandai `perlu_cek`.
- Kuota habis, model sibuk, atau timeout dikembalikan sebagai kode error yang jelas (`GEMINI_KUOTA_HABIS`,
  `GEMINI_SIBUK`, ...) setelah dicoba ulang otomatis.

Detail kontrak dan contoh pemakaian: [`docs/api/rag.md`](docs/api/rag.md).

**Uji ketepatan jawaban (18 Des 2026).** 20 pertanyaan uji dikirim ke chatbot versi online, lalu tiap
jawaban dicocokkan dengan data unit di database: unit yang disebut ada dan berstatus ready, harga dan
spesifikasi sama dengan data, kriteria pertanyaan (budget, merek, RAM, layar) terpenuhi, dan tidak ada
unit atau kondisi yang dikarang. Uji dijalankan dua kali pada hari yang sama, sebelum dan sesudah perbaikan.

| Putaran | Benar | Catatan |
|---|---|---|
| Pertama | 18 / 20 (90%) | Jawaban Gemini 17/17 benar. Dua salah dari pencarian kata kunci: pertanyaan baterai dijawab daftar unit, dan "ThinkPad T480 masih ada?" dijawab daftar ThinkPad lain tanpa menyebut T480 terjual. 9 jawaban menyebut "SSD" yang tidak tercatat di data. |
| Sesudah perbaikan | **20 / 20 (100%)** | Pencarian kata kunci ikut mencari unit terjual dan menyebutnya terjual; pertanyaan yang tidak sepenuhnya cocok dengan nama unit diteruskan ke RAG. Contoh "SSD" dihapus dari prompt; sebutan SSD turun dari 9 ke 3 jawaban. |

Pada putaran kedua, pertanyaan "ada macbook kak?" dua kali kena Gemini sibuk dan dijawab fallback daftar unit
terdekat; setelah dicoba ulang, ketiga jawaban Gemini jujur bahwa MacBook tidak ada. Waktu jawab median 10 detik.
Penilaian benar/salah dilakukan satu orang dengan membaca jawaban. Skrip:
[`scripts/uji_ketepatan_rag.py`](scripts/uji_ketepatan_rag.py), hasil per pertanyaan (putaran kedua):
[`reports/uji_ketepatan_rag.csv`](reports/uji_ketepatan_rag.csv).

## 10. REST API

Model disajikan lewat FastAPI di folder [`be/`](be/), dipanggil oleh backend Express (bukan dari frontend).

| Endpoint | Fungsi | Dokumentasi |
|---|---|---|
| `POST /api/v1/predict` | Tebak intent + keyakinan | [`docs/api/intent.md`](docs/api/intent.md) |
| `POST /api/v1/extract` | Kriteria pencarian unit (Gemini) | [`docs/api/rag.md`](docs/api/rag.md) |
| `POST /api/v1/answer` | Jawaban RAG (Gemini) | [`docs/api/rag.md`](docs/api/rag.md) |

Swagger yang bisa dicoba langsung tersedia di `/docs` setelah server jalan, dan `GET /health` menunjukkan
komponen mana yang siap. Koleksi uji Bruno ada di [`be/bruno/`](be/bruno/).

**Deploy:** image Docker ([`Dockerfile`](Dockerfile)) di **Railway** (gratis, tanpa kartu kredit), langkahnya di
[`docs/deploy/railway.md`](docs/deploy/railway.md).
**URL online:** https://banda-ml-api-production.up.railway.app
(Swagger: [`/docs`](https://banda-ml-api-production.up.railway.app/docs),
status komponen: [`/health`](https://banda-ml-api-production.up.railway.app/health)).

## 11. Menjalankan

Dari folder `ml/`, dengan Python **3.14.6** (versi library dikunci; file `.joblib` tidak dijamin terbaca
di versi lain):

```powershell
python -m venv venv
venv\Scripts\activate
pip install -r requirements-notebook.txt
pip install -r be/requirements.txt
```

```powershell
python -m intent_classifier.predict "masih ready bg?" "brp harga t14?"   # coba model
python -m intent_classifier.train --no-save                            # ulangi evaluasi
python -m intent_classifier.train                                      # latih dan simpan versi baru
python -m intent_classifier.uji_luar_konteks                           # uji penolakan di luar konteks
```

```powershell
python -m be.ingest                          # bangun indeks RAG (butuh GEMINI_API_KEY di .env)
uvicorn be.main:app --reload --port 8000     # API + Swagger di /docs
```

Notebook [`notebooks/pipeline_intent.ipynb`](notebooks/pipeline_intent.ipynb) menjalankan Tahap 1–9 per
langkah dengan tabel dan grafik (±2 menit). Folder dataset (default `../ds/data`) bisa diganti dengan env `INTENT_DATA` atau `--data`.
Setiap kali model disimpan, versi lama dipindahkan ke `models/arsip/<versi>/`.

## 12. Struktur folder

```
ml/
├── intent_classifier/      # pipeline training (Tahap 1–9)
│   ├── config.py           #   semua angka keputusan
│   ├── preprocessing.py    #   Tahap 4
│   ├── data.py             #   Tahap 1–3
│   ├── models.py           #   Tahap 5–6
│   ├── evaluation.py       #   Tahap 7–8
│   ├── persist.py          #   Tahap 9
│   ├── pipeline.py, train.py
│   ├── predict.py          #   IntentClassifier (dipakai API)
│   └── uji_luar_konteks.py #   uji penolakan di luar konteks
├── be/                     # REST API FastAPI (+ RAG), lihat be/README.md
├── knowledge/              # knowledge base RAG (Markdown)
├── notebooks/              # pipeline lengkap dengan tabel dan grafik
├── models/                 # intent_model.joblib + metadata.json, arsip/ versi lama
├── reports/                # hasil tuning, evaluasi, ablation, sensitivitas, uji ketepatan RAG (CSV/JSON)
├── scripts/                # uji_ketepatan_rag.py: uji jawaban chatbot online
├── docs/
│   ├── pipeline/rancangan_pipeline.md
│   ├── api/intent.md, rag.md
│   └── deploy/railway.md
└── Dockerfile              # image untuk deploy (Python 3.14.6)
```

## 13. Sumber dataset, library, dan API

**Dataset**

| Item | Sumber |
|---|---|
| `ds/data/train_intent.csv`, `test_intent.csv` (dari `dataset UMKM Final.xlsx`) | Tim Data Science A26-CS161: chat asli pembeli Banda Laptop Second (`customer_asli`), data dummy tulisan tim (`dummy`), dan data sintetis (`sintetis`) |
| Knowledge base `knowledge/*.md` | Ditulis tim: panduan umum memilih laptop; informasi toko dan garansi diisi dari pemilik UMKM (masih menunggu) |

**API**

| Item | Dipakai untuk | Sumber |
|---|---|---|
| Google Gemini API (`gemini-3.5-flash-lite`, `gemini-embedding-001`) | Generation dan embedding RAG | https://ai.google.dev |

**Library** (versi persis di `requirements.txt`, `requirements-notebook.txt`, `be/requirements.txt`)

| Library | Versi | Dipakai untuk | Sumber |
|---|---|---|---|
| scikit-learn | 1.9.1 | TF-IDF, Logistic Regression, LinearSVC, CV, metrik | https://scikit-learn.org |
| pandas | 2.3.3 | Mengolah dataset dan laporan | https://pandas.pydata.org |
| NumPy | 2.5.4 | Komputasi numerik | https://numpy.org |
| FAISS (faiss-cpu) | 1.16.1 | Vector database RAG | https://github.com/facebookresearch/faiss |
| SciPy | 1.18.1 | Pengelompokan kalimat mirip (connected components) | https://scipy.org |
| joblib | 1.6.0 | Menyimpan dan memuat model | https://joblib.readthedocs.io |
| openpyxl | 3.1.5 | Membaca file Excel | https://openpyxl.readthedocs.io |
| FastAPI | 0.166.0 | REST API dan Swagger | https://fastapi.tiangolo.com |
| Uvicorn | 0.56.0 | Server ASGI | https://www.uvicorn.org |
| Pydantic | 2.14.4 | Validasi request/response | https://docs.pydantic.dev |
| python-dotenv | 1.2.4 | Membaca `.env` | https://github.com/theskumar/python-dotenv |
| google-genai | 3.9.0 | Klien Gemini API | https://github.com/googleapis/python-genai |
| Matplotlib | 3.11.2 | Grafik di notebook | https://matplotlib.org |
| Jupyter (ipykernel, nbconvert) | 7.3.0, 7.17.1 | Menjalankan notebook | https://jupyter.org |
| Bruno | — | Koleksi uji API | https://www.usebruno.com |
| Docker | — | Image untuk deploy | https://www.docker.com |

## 14. Keterbatasan dan pengembangan berikutnya

- Data uji kecil (84 soal) dan 3 intent belum punya data uji tulisan manusia; uji di luar konteks baru uji awal.
- Gaya bahasa data sintetis belum sepenuhnya mirip chat asli (F1 chat asli 0,796 vs dummy 0,987).
- Pertanyaan di luar konteks yang mirip pola toko ("jual hp bekas ga") masih bisa lolos; perlu tambahan data latih `di_luar_konteks` yang dekat domain.
- Knowledge base informasi toko masih menunggu data dari pemilik UMKM.
- Uji ketepatan jawaban baru 20 pertanyaan dan dinilai satu orang. Gemini kadang masih menyebut "SSD" yang tidak tercatat di data (3 dari 20 jawaban); kolom jenis penyimpanan bisa ditambahkan ke data unit.
- IndoBERT atau model transformer kecil bisa dicoba setelah data asli bertambah.
