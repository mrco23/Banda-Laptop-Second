# Dokumentasi Dataset — Tim Data Science (A26-CS161)

* **File Sumber:** `dataset UMKM final asli tanpa foto laptop.xlsx`
* **SHA-256 Hash:** `d69dfc07c5ca9c7421e30828f163146b95de7c6fd0e5c8c757dd22f2c9858900`

## 1. Dataset Inventaris Laptop (`dataset_inventaris_clean.csv`)

* **Jumlah Data:** 137 unit laptop (101 Lenovo, 28 HP, 8 Dell)
* **Status Ketersediaan:** 6 `ready` (Rp5.300.000 – Rp7.500.000), 131 `sold`
* **Perbaikan Kualitas Data:** Konversi desimal `ukuran_layar_inci` (`123 -> 12.3`, `131 -> 13.1`, `133 -> 13.3`, `156 -> 15.6`), penyeragaman huruf kecil kolom `status`, serta pengecualian data sensitif (harga modal, margin keuntungan, dan data pribadi pembeli).

### Kamus Data Inventaris

| Nama Kolom | Tipe Data | Deskripsi & Aturan Format | Nilai / Rentang Data | Contoh | Boleh Kosong |
| :--- | :--- | :--- | :--- | :--- | :---: |
| `id_unit` | `string` | Kode unik identitas setiap unit laptop (`LP` + 3 digit angka) | `LP001`–`LP137` (137 unik) | `LP001` | Tidak |
| `merek` | `category` | Nama merek pabrikan laptop second yang dijual UMKM | Lenovo (101), HP (28), Dell (8) | `Lenovo` | Tidak |
| `tipe` | `string` | Seri dan model spesifik unit laptop dengan kapitalisasi seragam | 47 variasi tipe | `ThinkPad T14 G2` | Tidak |
| `prosesor` | `string` | Merek, seri, dan generasi atau nomor model prosesor | 24 variasi Intel Core & AMD Ryzen | `Intel Core i5 Gen 10` | Tidak |
| `ram_gb` | `int64` | Kapasitas memori RAM dalam GB (angka bulat tanpa satuan) | 4, 8, 16, 32 | `16` | Tidak |
| `penyimpanan` | `int64` | Kapasitas penyimpanan SSD dalam GB (angka bulat tanpa satuan) | 256, 512 | `256` | Tidak |
| `ukuran_layar_inci` | `float64` | Ukuran diagonal layar dalam inci (menggunakan titik desimal) | 12.3, 13.0, 13.1, 13.3, 14.0, 15.6 | `13.3` | Tidak |
| `harga_jual` | `int64` | Harga jual unit dalam Rupiah (bersih tanpa simbol/koma) | 2300000–8300000 | `5300000` | Tidak |
| `status` | `category` | Status ketersediaan unit (`ready` = tersedia, `sold` = terjual) | `sold` (131), `ready` (6) | `ready` | Tidak |

## 2. Dataset Pertanyaan Pelanggan & Intent (`dataset_intent_clean.csv`)

* **Jumlah Data Awal:** 4.000 baris (26 `customer_asli`, 59 `dummy`, 3.915 `sintetis`)
* **Jumlah Data Bersih:** 3.784 baris (216 duplikat pasca-normalisasi dibuang dengan prioritas `customer_asli -> dummy -> sintetis`)
* **Pembagian Data (`train_intent.csv` & `test_intent.csv`):**
  * **Data Latih (`train_intent.csv`):** 3.700 baris murni dari `sintetis`
  * **Data Uji (`test_intent.csv`):** 84 baris tulisan manusia (26 `customer_asli` + 58 `dummy`)
* **Keterbatasan:** 97,9% data awal merupakan kalimat sintetis terstruktur sehingga variasi kata informal di luar korpus latih masih menjadi ruang pengembangan lanjutan.

### Kamus Data Pertanyaan & Intent

| Nama Kolom | Tipe Data | Deskripsi & Aturan Format | Contoh | Boleh Kosong |
| :--- | :--- | :--- | :--- | :---: |
| `id` | `string` | Kode unik identitas pertanyaan (`C0001`–`C4000`) | `C0001` | Tidak |
| `pertanyaan` | `string` | Teks pertanyaan mentah (bahasa Indonesia informal/chat) | `thinkpad t14 masih ready ga bg` | Tidak |
| `teks_normal` | `string` | Teks hasil *cleaning* dan normalisasi bahasa gaul/slang | `thinkpad t14 masih ready tidak` | Tidak |
| `intent_utama` | `category` | Target label utama klasifikasi chatbot (10 kelas) | `tanya_ketersediaan` | Tidak |
| `sumber` | `category` | Asal data untuk pemisahan uji anti-leakage (`customer_asli`, `dummy`, `sintetis`) | `customer_asli` | Tidak |

## 3. Cara Penggunaan oleh Tim Lain (AE & Backend)

* **Tim AI Engineer (`ml/`):** Gunakan `train_intent.csv` sebagai data latih dan `test_intent.csv` sebagai data uji murni (bebas *data leakage*). Kolom fitur teks adalah `teks_normal` (atau `pertanyaan` jika memakai preprocessing internal pipeline), dan kolom target adalah `intent_utama`.
* **Tim Backend (`be/`):** Gunakan `dataset_inventaris_clean.csv` sebagai data awal (*seed*) tabel produk laptop di database.

```python
import pandas as pd

df_inv = pd.read_csv("ds/data/dataset_inventaris_clean.csv")
train_df = pd.read_csv("ds/data/train_intent.csv")
test_df = pd.read_csv("ds/data/test_intent.csv")

X_train, y_train = train_df["teks_normal"], train_df["intent_utama"]
X_test, y_test = test_df["teks_normal"], test_df["intent_utama"]
