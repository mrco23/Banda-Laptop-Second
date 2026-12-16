# Tim Data Science — Banda Laptop Second (A26-CS161)

Folder ini berisi seluruh artefak pengolahan data, analisis eksploratori (*Exploratory Data Analysis*), validasi *baseline* dataset, serta visualisasi yang dikerjakan oleh tim **Data Science (DS)** untuk mendukung pengembangan **AI Customer Service Chatbot** pada UMKM **Banda Laptop Second**.

## Struktur Direktori (`ds/`)

```text
ds/
├── data/
│   ├── dataset_inventaris_clean.csv     # 137 unit inventaris laptop bersih (siap pakai)
│   ├── dataset_intent_clean.csv         # 3.784 pertanyaan pelanggan bersih (10 intent)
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

## Ringkasan Proses & Temuan Utama

1. **Data Wrangling & Cleaning (`01_data_wrangling_and_cleaning.ipynb`):**
   - **Dataset Inventaris (`137 unit`):** Memperbaiki nilai `ukuran_layar_inci` yang kehilangan pemisah desimal (`123` → `12.3`, `131` → `13.1`, `133` → `13.3`, `156` → `15.6`), menyeragamkan format huruf kecil pada kolom `status` (`ready`/`sold`), serta mengecualikan data sensitif (harga modal, margin keuntungan, dan data pribadi pembeli).
   - **Dataset Pertanyaan (`4.000` → `3.784 baris`):** Menerapkan fungsi normalisasi teks chat informal (`normalize_text`), memvalidasi `0` konflik label, dan membuang `216` duplikat pasca-normalisasi dengan urutan prioritas sumber `customer_asli` (26) → `dummy` (58) → `sintetis` (3.700).

2. **Exploratory Data Analysis (`02_exploratory_data_analysis.ipynb`):**
   - **Dominasi Merek & RAM:** Stok didominasi merek **Lenovo ThinkPad** sebesar **73,72%** (101 unit), diikuti HP (28 unit / 20,44%) dan Dell (8 unit / 5,84%), dengan kapasitas **RAM 16 GB** mencapai **77,37%** (106 unit).
   - **Ketersediaan & Rentang Harga:** Dari total 137 unit, terdapat **6 unit berstatus `ready`** pada rentang harga **Rp5.300.000 – Rp7.500.000** (rata-rata keseluruhan Rp5,79 juta).

3. **Rekomendasi Bisnis untuk Sistem Chatbot:**
   - Karena unit `ready` berfokus pada spesifikasi bisnis kelas menengah (Rp5,3–7,5 juta), chatbot dirancang untuk mengarahkan calon pembeli ke opsi stok tersedia atau menyediakan tombol eskalasi langsung ke **WhatsApp pemilik UMKM** apabila permintaan berada di luar spesifikasi maupun anggaran yang tersedia.
