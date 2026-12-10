# Model Klasifikasi Intent — AI Shopping Assistant Banda Laptop Second

Model yang menebak jenis pertanyaan calon pembeli ke **10 intent utama**, supaya backend tahu
jawabannya diambil dari database, template, atau OpenAI. Semua keputusan desain dan alasannya ada di
[`docs/rancangan_pipeline.md`](docs/rancangan_pipeline.md).

## Struktur

```
ml/
├── intent_classifier/
│   ├── config.py         # semua angka keputusan (ambang, target, setelan yang dicoba)
│   ├── preprocessing.py  # Tahap 4: normalisasi chat informal
│   ├── data.py           # Tahap 1–3: muat, validasi, bersihkan, bagi, cegah kebocoran
│   ├── models.py         # Tahap 5: LR, SVM terkalibrasi, baseline kata kunci
│   ├── evaluation.py     # Tahap 7–8: tuning, ambang keyakinan, evaluasi, cek target, pemilihan
│   ├── persist.py        # Tahap 9: simpan, arsip versi, uji muat ulang
│   ├── pipeline.py       # menjalankan Tahap 1–9 berurutan
│   ├── train.py          # CLI
│   └── predict.py        # IntentClassifier (dipakai API)
├── be/main.py            # REST API FastAPI: POST /api/v1/predict
├── notebooks/pipeline_intent.ipynb   # pipeline lengkap dengan tabel dan grafik
├── models/               # intent_model.joblib + metadata.json (versi aktif), arsip/ (versi lama)
├── reports/              # hasil tuning, evaluasi, sensitivitas, ablation
└── docs/rancangan_pipeline.md
```

## Dataset

Dataset **tidak** disimpan di Git (216 MB). Secara default pipeline membaca
`../../Dataset/dataset UMKM Final.xlsx` (relatif terhadap folder `ml/`), sheet `data pertanyaan 40 intens`
dan, jika ada, sheet `data uji tambahan`. Lokasi lain bisa diatur dengan variabel lingkungan `INTENT_DATA`
atau opsi `--data`. Hash SHA-256 file yang dipakai tercatat di `models/metadata.json`.

## Menjalankan

Dari folder `ml/`:

```powershell
pip install -r requirements-notebook.txt
python -m intent_classifier.train            # Tahap 1–9, simpan model versi baru
python -m intent_classifier.train --no-save  # evaluasi saja
python -m intent_classifier.predict "masih ready bg?" "brp harga t14?"
```

Atau buka `notebooks/pipeline_intent.ipynb` dan jalankan semua sel (±2 menit).
Setiap kali model disimpan, versi lama dipindahkan ke `models/arsip/<versi>/`.

## Hasil model v2 (9 Des 2026)

| Model | F1 macro uji | F1 chat asli | Ukuran | Waktu prediksi |
|---|---|---|---|---|
| keyword_baseline | 0,792 | — | — | — |
| **tfidf_logreg (terpilih)** | **0,921** | 0,796 | 1,2 MB | 1,1 ms |
| tfidf_svm (terkalibrasi) | 0,922 | 0,808 | 5,0 MB | 4,1 ms |

- F1 macro dihitung atas **7 dari 10 intent** (yang punya data uji); 84 pertanyaan tulisan manusia.
- Selisih LR dan SVM 0,001 < 0,03, sehingga dianggap setara; LR dipilih karena lebih kecil dan cepat
  (aturan Tahap 0.5).
- Setelan hasil tuning: fitur kata 1–2 + karakter 2–5, `C = 10`. Ambang keyakinan 0,482.
- Skor berasal dari tahap evaluasi; model final dilatih ulang dengan seluruh data (3.761 baris) memakai
  setelan yang sama.

**Belum terukur:** `di_luar_konteks`, `klarifikasi`, `minta_kontak_penjual` belum punya data uji, sehingga
uji penolakan pertanyaan di luar konteks menunggu sheet `data uji tambahan` (Tahap 3.3).

## REST API (FastAPI, folder `be/`)

Dari folder `ml/`:

```powershell
pip install -r be/requirements.txt
uvicorn be.main:app --reload --port 8000
```

Swagger (bisa dicoba langsung): http://localhost:8000/docs. Model dimuat sekali saat server menyala
dari `models/` (bisa diganti lewat env `INTENT_MODELS_DIR`).

### `POST /api/v1/predict`

```json
// request
{ "pertanyaan": "brp harga thinkpad t14 bg?" }

// 200
{
  "intent": "tanya_harga",
  "confidence": 0.9988,
  "ragu": false,
  "ambang": 0.4816,
  "top": [{ "intent": "tanya_harga", "score": 0.9988 }, ...],
  "model_version": "v2"
}
```

- `ragu = true` jika `confidence` di bawah ambang: backend sebaiknya bertanya balik atau mengarahkan ke WhatsApp.
- Error selalu berbentuk `{ "error": { "kode": "...", "pesan": "..." } }`:

| Status | `kode` | Kapan |
|---|---|---|
| 400 | `FORMAT_TIDAK_VALID` | Body bukan JSON / tidak ada `pertanyaan` / bukan teks |
| 400 | `PERTANYAAN_KOSONG` | Teks kosong atau hanya spasi |
| 400 | `PERTANYAAN_TERLALU_PANJANG` | Lebih dari 500 karakter |
| 503 | `MODEL_BELUM_SIAP` | Model gagal dimuat saat server menyala |
| 500 | `KESALAHAN_SERVER` | Error tak terduga |

Pakai Python 3.14.6 dan versi library di `requirements.txt` (dikunci), karena file `.joblib` tidak dijamin
terbaca di versi lain.
