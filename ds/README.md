# Tim Data Science — Banda Laptop Second (A26-CS161)

Folder ini berisi seluruh artefak pengolahan data, analisis eksploratori (*Exploratory Data Analysis*), validasi *baseline* dataset, serta visualisasi yang dikerjakan oleh tim **Data Science (DS)** untuk mendukung pengembangan **AI Customer Service Chatbot** pada UMKM **Banda Laptop Second**.

## 1. Peran Data dalam Solusi UMKM

Pada proyek **AI Shopping Assistant Banda Laptop Second**, data berperan sebagai fondasi utama agar asisten dapat menjawab pertanyaan calon pembeli secara akurat dan tidak mengarang informasi:

* **Data Inventaris (137 unit laptop):** Menjadi sumber kebenaran (*single source of truth*) bagi katalog web, database produk backend, dan sistem RAG agar informasi harga, spesifikasi, serta status ketersediaan unit (`ready`/`sold`) selalu akurat.
* **Data Pertanyaan Pelanggan (4.000 baris mentah $\rightarrow$ 3.784 bersih):** Digunakan untuk melatih dan mengevaluasi model klasifikasi 10 *intent* utama sehingga asisten AI dapat mengenali maksud chat informal calon pembeli (tanya harga, stok, spesifikasi, kondisi, rekomendasi, dll.) dan mengarahkannya ke alur jawaban yang tepat.

## 2. Struktur Direktori (`ds/`)

```text
ds/
├── data/
│   ├── dataset_inventaris_clean.csv     # 137 unit inventaris laptop bersih (siap pakai)
│   ├── dataset_intent_clean.csv         # 3.784 pertanyaan pelanggan bersih (10 intent)
│   ├── train_intent.csv                 # Data latih murni sintetis (3.700 baris)
│   ├── test_intent.csv                  # Data uji tulisan manusia (84 baris: 26 asli + 58 dummy)
│   └── DOKUMENTASI_DATASET.md           # Kamus data, audit SHA-256, dan catatan keterbatasan
├── notebooks/
│   ├── 01_data_wrangling_and_cleaning.ipynb          # Tahap 1-2 & 4: Validasi, normalisasi, & deduplikasi
│   ├── 02_exploratory_data_analysis.ipynb            # Analisis bisnis & visualisasi inventaris/intent
│   └── 03_baseline_experiment_and_validation.ipynb   # Validasi kesiapan data latih & uji manusia
├── scripts/
│   ├── 01_data_wrangling_and_cleaning.py             # Versi skrip produksi untuk wrangling & cleaning
│   └── 02_exploratory_data_analysis.py               # Versi skrip produksi untuk generate grafik EDA
├── visualizations/
│   ├── eda_1_distribusi_merek.png
│   ├── eda_2_distribusi_ram_harga.png
│   ├── eda_3_status_stok.png
│   ├── eda_4_distribusi_intent.png
│   └── eda_5_confusion_matrix_baseline.png
├── requirements.txt
└── README.md
```

## 3. Kamus Data

### A. Dataset Inventaris (`dataset_inventaris_clean.csv` — 137 baris)

| Nama Kolom | Tipe Data | Deskripsi & Aturan Format | Nilai / Rentang Data | Contoh | Boleh Kosong |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `id_unit` *(file mentah: `ID unit`)* | `string` | Kode unik identitas setiap unit laptop (`LP` + 3 digit angka) | `LP001`–`LP137` (137 unik) | `LP001` | Tidak |
| `merek` | `category` | Nama merek pabrikan laptop second yang dijual UMKM | Lenovo (101), HP (28), Dell (8) | `Lenovo` | Tidak |
| `tipe` | `string` | Seri dan model spesifik unit laptop dengan kapitalisasi seragam | 47 variasi tipe (mis. ThinkPad T14 G2, EliteBook 845 G8) | `ThinkPad T14 G2` | Tidak |
| `prosesor` | `string` | Merek, seri, dan generasi atau nomor model prosesor | 24 variasi Intel Core & AMD Ryzen | `Intel Core i5 Gen 10` | Tidak |
| `ram_gb` | `int64` | Kapasitas memori RAM dalam GB (angka bulat tanpa satuan) | 4 (1), 8 (24), 16 (106), 32 (6) | `16` | Tidak |
| `penyimpanan` | `int64` | Kapasitas penyimpanan SSD dalam GB (angka bulat tanpa satuan) | 256 (134), 512 (3) | `256` | Tidak |
| `ukuran_layar_inci` | `float64` | Ukuran diagonal layar dalam inci (menggunakan titik desimal) | 12.3 (1), 13.0 (1), 13.1 (19), 13.3 (37), 14.0 (74), 15.6 (5) | `13.3` | Tidak |
| `harga_jual` | `int64` | Harga jual unit dalam Rupiah (bersih tanpa simbol `"Rp"`/koma) | Rp2.300.000–Rp8.300.000 | `5300000` | Tidak |
| `status` | `category` | Status ketersediaan unit (`ready` = tersedia, `sold` = terjual) | `sold` (131), `ready` (6) | `ready` | Tidak |

### B. Dataset Pertanyaan Pelanggan (`dataset_intent_clean.csv`, `train_intent.csv`, `test_intent.csv`)

| Nama Kolom | Tipe Data | Deskripsi & Aturan Format | Contoh | Boleh Kosong |
| :--- | :--- | :--- | :--- | :---: |
| `id` | `string` | Kode unik identitas pertanyaan (`C0001`–`C4000`) | `C0001` | Tidak |
| `pertanyaan` | `string` | Teks pertanyaan mentah (bahasa Indonesia informal/chat) | `thinkpad t14 masih ready ga bg` | Tidak |
| `teks_normal` | `string` | Teks hasil *cleaning* dan normalisasi bahasa gaul/slang | `thinkpad t14 masih ready tidak` | Tidak |
| `intent_utama` | `category` | Target label utama klasifikasi chatbot (10 kelas) | `tanya_ketersediaan` | Tidak |
| `sumber` | `category` | Asal data untuk *split* anti-leakage (`customer_asli`, `dummy`, `sintetis`) | `customer_asli` | Tidak |

## 4. Daftar 10 `intent_utama`

| No | `intent_utama` | Jumlah Data Mentah | Deskripsi Maksud Pertanyaan |
| :---: | :--- | :---: | :--- |
| 1 | **`tanya_ketersediaan`** | 400 | Menanyakan ketersediaan unit, merek/seri, stok umum, atau daftar seri |
| 2 | **`tanya_harga`** | 500 | Menanyakan harga unit, termurah, kisaran harga, nego, atau promo/bonus |
| 3 | **`tanya_spesifikasi`** | 600 | Menanyakan spesifikasi lengkap, RAM, prosesor, SSD, layar, VGA/port |
| 4 | **`tanya_kondisi`** | 600 | Menanyakan fisik, baterai, kelengkapan, garansi, usia pakai, atau minus |
| 5 | **`rekomendasi`** | 600 | Meminta saran laptop sesuai budget, kuliah, kerja, desain, coding, atau umum |
| 6 | **`info_toko`** | 500 | Menanyakan alamat toko, COD, ongkir, pembayaran, atau jam buka |
| 7 | **`minta_kontak_penjual`** | 300 | Meminta nomor WhatsApp, cara pemesanan, atau booking unit |
| 8 | **`sapaan`** | 300 | Salam pembuka, sapaan singkat, atau ucapan terima kasih |
| 9 | **`di_luar_konteks`** | 100 | Pertanyaan di luar topik penjualan laptop second UMKM |
| 10 | **`klarifikasi`** | 100 | Respons singkat/ambigu yang membutuhkan konfirmasi lanjutan |

## 5. Ringkasan Proses & Temuan Utama

1. **Data Wrangling & Cleaning (`01_data_wrangling_and_cleaning.ipynb`):**
   * **Dataset Inventaris (`137 unit`):** Memperbaiki nilai `ukuran_layar_inci` yang kehilangan pemisah desimal (`123` $\rightarrow$ `12.3`, `131` $\rightarrow$ `13.1`, `133` $\rightarrow$ `13.3`, `156` $\rightarrow$ `15.6`), menyeragamkan format huruf kecil pada kolom `status` (`ready`/`sold`), serta mengecualikan data sensitif (harga modal, margin keuntungan, dan data pribadi pembeli).
   * **Dataset Pertanyaan (`4.000` $\rightarrow$ `3.784 baris`):** Menerapkan fungsi normalisasi teks chat informal (`normalize_text`), memvalidasi `0` konflik label, dan membuang `216` duplikat pasca-normalisasi dengan urutan prioritas sumber `customer_asli` (26) $\rightarrow$ `dummy` (58) $\rightarrow$ `sintetis` (3.700).

2. **Exploratory Data Analysis (`02_exploratory_data_analysis.ipynb`):**
   * **Dominasi Merek & RAM:** Stok didominasi merek **Lenovo ThinkPad** sebesar **73,72%** (101 unit), diikuti HP (28 unit / 20,44%) dan Dell (8 unit / 5,84%), dengan kapasitas **RAM 16 GB** mencapai **77,37%** (106 unit).
   * **Ketersediaan & Rentang Harga:** Dari total 137 unit, terdapat **6 unit berstatus `ready`** pada rentang harga **Rp5.300.000 – Rp7.500.000** (rata-rata keseluruhan Rp5,79 juta).

3. **Rekomendasi Bisnis untuk Sistem Chatbot:**
   * Karena unit `ready` berfokus pada spesifikasi bisnis kelas menengah (Rp5,3–7,5 juta), chatbot dirancang untuk mengarahkan calon pembeli ke opsi stok tersedia atau menyediakan tombol eskalasi langsung ke **WhatsApp pemilik UMKM** apabila permintaan berada di luar spesifikasi maupun anggaran yang tersedia.

## 6. Cara Penggunaan Data oleh Tim Lain (AE & Backend)

* **Tim AI Engineer (`ml/`):** Gunakan `train_intent.csv` sebagai data latih (murni sintetis) dan `test_intent.csv` sebagai data uji (tulisan manusia: `customer_asli` + `dummy`) untuk mencegah kebocoran data (*data leakage*).
* **Tim Backend (`be/`):** Gunakan `dataset_inventaris_clean.csv` sebagai data awal (*seed*) tabel produk laptop di database.

```python
import pandas as pd

# Memuat dataset inventaris dan hasil split intent
df_inv = pd.read_csv("ds/data/dataset_inventaris_clean.csv")
train_df = pd.read_csv("ds/data/train_intent.csv")
test_df = pd.read_csv("ds/data/test_intent.csv")

# Fitur teks dan label target
X_train, y_train = train_df["teks_normal"], train_df["intent_utama"]
X_test, y_test = test_df["teks_normal"], test_df["intent_utama"]
```
