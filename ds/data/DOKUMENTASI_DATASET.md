# Dokumentasi Dataset — Tim Data Science (A26-CS161)

- **File Sumber:** `dataset UMKM final asli tanpa foto laptop.xlsx`
- **SHA-256 Hash:** `d69dfc07c5ca9c7421e30828f163146b95de7c6fd0e5c8c757dd22f2c9858900`

## 1. Dataset Inventaris Laptop (`dataset_inventaris_clean.csv`)
- **Jumlah Data:** 137 unit laptop (101 Lenovo, 28 HP, 8 Dell)
- **Status Ketersediaan:** 6 `ready` (Rp5.300.000 – Rp7.500.000), 131 `sold`
- **Perbaikan Kualitas Data:** Konversi desimal `ukuran_layar_inci` (`123`->`12.3`, `131`->`13.1`, `133`->`13.3`, `156`->`15.6`), penyeragaman huruf kecil kolom `status`, serta pengecualian data sensitif (harga modal, margin keuntungan, dan data pribadi pembeli).

## 2. Dataset Pertanyaan Pelanggan & Intent (`dataset_intent_clean.csv`)
- **Jumlah Data Awal:** 4000 baris (26 `customer_asli`, 59 `dummy`, 3.915 `sintetis`)
- **Jumlah Data Bersih:** 3784 baris (216 duplikat pasca-normalisasi dibuang dengan prioritas `customer_asli` -> `dummy` -> `sintetis`)
- **Keterbatasan:** 97,9% data awal merupakan kalimat sintetis terstruktur sehingga variasi kata informal di luar korpus latih masih menjadi ruang pengembangan lanjutan.
