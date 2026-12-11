# be/ — REST API FastAPI

Kode server yang menyajikan model intent dan fitur RAG. Kontrak API untuk tim Full-stack ada di
`ml/docs/api/`:

| Dokumen | Endpoint |
|---|---|
| [`../docs/api/intent.md`](../docs/api/intent.md) | `POST /api/v1/predict` |
| [`../docs/api/rag.md`](../docs/api/rag.md) | `POST /api/v1/extract`, `POST /api/v1/answer` |

## Menjalankan

Dari folder `ml/` (bukan dari `ml/be/`):

```powershell
pip install -r be/requirements.txt
python -m be.ingest                          # sekali, dan setiap isi knowledge/ berubah
uvicorn be.main:app --reload --port 8000
```

Swagger (bisa dicoba langsung): `http://localhost:8000/docs`. Cara menguji dengan Bruno ada di
[bagian di bawah](#uji-dengan-bruno).

### Persiapan RAG

1. Buat `ml/.env` dari [`../.env.example`](../.env.example) dan isi `GEMINI_API_KEY` dari Google AI Studio.
   File ini tidak ikut Git; saat deploy, isi sebagai environment variable layanan hosting.
2. Lengkapi bagian `[ISI ...]` di [`../knowledge/toko_dan_garansi.md`](../knowledge/toko_dan_garansi.md).
   Bagian yang masih berisi `[ISI ...]` dilewati saat ingest.
3. Jalankan `python -m be.ingest`, lalu restart server.

Tanpa API key, `/extract` dan `/answer` menjawab `503 GEMINI_BELUM_SIAP`, tapi `/predict` tetap jalan.
Tanpa indeks, `/answer` tetap menjawab dari data unit saja (ada keterangan di `catatan`).

### Pengaturan (`ml/.env`)

| Variabel | Default | Keterangan |
|---|---|---|
| `GEMINI_API_KEY` | (kosong) | Wajib untuk endpoint RAG |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | `gemini-2.5-flash` sudah tidak tersedia untuk akun baru |
| `GEMINI_EMBED_MODEL` | `gemini-embedding-001` | Jika diganti, jalankan ulang `python -m be.ingest` |
| `GEMINI_EMBED_DIM` | `768` | Jika diganti, jalankan ulang `python -m be.ingest` |
| `GEMINI_TIMEOUT_MS` | `30000` | Per panggilan; 429/500/503 dicoba ulang otomatis 3× |
| `RAG_TOP_K` | `3` | Jumlah potongan knowledge base maksimal per jawaban |
| `RAG_MIN_SCORE` | `0.62` | Potongan dengan kemiripan cosine di bawah ini diabaikan |
| `INTENT_MODELS_DIR` | `ml/models` | Lokasi model intent |

### Cara kerja RAG

| Komponen | Isi | File |
|---|---|---|
| Model generation | Gemini, output JSON sesuai skema Pydantic | `services/gemini_service.py` |
| Model embedding | `gemini-embedding-001`, 768 dimensi, dinormalisasi | `services/gemini_service.py` |
| Vector database | FAISS `IndexFlatIP` (cosine), disimpan di `knowledge/_index/index.faiss` + `chunks.json` | `services/knowledge_service.py` |
| Knowledge base | Markdown dipotong per heading (±1.200 karakter, overlap 200) | `../knowledge/*.md`, `ingest.py` |
| Prompt dan pemeriksaan | System prompt + contoh few-shot, teks pembeli diapit tag, cek nominal harga (`_check_prices`) dan id unit | `services/rag_service.py` |

## Model intent

- Model dibaca dari `ml/models/` (`intent_model.joblib` + `metadata.json`) **sekali** saat server menyala.
  Jika gagal dimuat, server tetap hidup dan `/predict` menjawab `503 MODEL_BELUM_SIAP`.
- **Ganti model:** jalankan ulang pipeline (`python -m intent_classifier.train` dari `ml/`) lalu restart server.
  `model_version` dan `ambang` di response ikut berubah otomatis.
- **Versi dikunci:** Python 3.14.6 dan library di `ml/requirements.txt`, karena file `.joblib` tidak dijamin
  terbaca di versi lain. Server deploy harus memakai versi yang sama.
- Belum ada autentikasi. Saat deploy, jangan publikasikan URL API ini di frontend; cukup backend Express yang memanggilnya.
- Setiap request dicatat di log (method, path, status, durasi).

## Uji dengan Bruno

Koleksi di [`bruno/`](bruno/): 9 request (4 contoh intent, 3 kasus error, 2 RAG yang butuh `GEMINI_API_KEY`),
masing-masing dengan test otomatis.

**Aplikasi Bruno (GUI):** *Open Collection* → pilih folder `ml/be/bruno` → pilih environment **local**
di pojok kanan atas → klik request → *Send* (Ctrl+Enter). Hasil test ada di tab *Tests*.

**CLI** (butuh Node.js; server harus sudah jalan), dari folder `ml/`:

```powershell
cd be/bruno
npx @usebruno/cli run --env local
```

Jika server jalan di port lain, tambahkan `--env-var baseUrl=http://localhost:8001`.

## Deploy

Image dibangun dari [`../Dockerfile`](../Dockerfile) (Python 3.14.6, membaca env `PORT` dari hosting).

| Hosting | Panduan | Catatan |
|---|---|---|
| **Railway** (dipakai) | [`../docs/deploy/railway.md`](../docs/deploy/railway.md) | Gratis tanpa kartu kredit; Root Directory `ml`, branch `ml`, healthcheck `/health` |
| Render (alternatif) | [`../docs/deploy/render.md`](../docs/deploy/render.md) | Konfigurasi di [`../../render.yaml`](../../render.yaml); meminta kartu kredit |

Saat container menyala,
`python -m be.ingest --if-missing` membangun indeks FAISS karena indeks tidak ikut Git.

## Struktur kode

```
be/
├── main.py                  # titik masuk: create_app(), lifespan memuat model + RAG, middleware, router
├── ingest.py                # python -m be.ingest [--if-missing]: bangun indeks FAISS dari ../knowledge/*.md
├── core/
│   ├── config.py            # pengaturan (prefix /api/v1, MODELS_DIR, Gemini, RAG) dari env / .env
│   ├── dependencies.py      # get_intent_service(), get_rag_service() untuk Depends
│   └── errors.py            # ApiError + handler → {"error": {"kode", "pesan"}}
├── schemas/                 # bentuk request & response (Pydantic)
│   ├── predict.py
│   ├── rag.py               # ExtractRequest/SearchFilter, AnswerRequest/Unit/AnswerResponse
│   └── error.py
├── services/
│   ├── intent_service.py    # memuat model, validasi pertanyaan, prediksi (tanpa urusan HTTP)
│   ├── gemini_service.py    # klien Gemini: JSON terstruktur + embedding, retry, error → ApiError
│   ├── knowledge_service.py # potong Markdown, simpan/muat indeks FAISS, cari potongan
│   └── rag_service.py       # prompt, ekstraksi kriteria, jawaban + pemeriksaan harga
├── controllers/
│   ├── predict_controller.py  # handler predict() → IntentService
│   └── rag_controller.py      # handler extract() dan answer() → RagService
├── routes/
│   ├── __init__.py          # api_router: gabungan semua router
│   ├── predict_routes.py    # POST /predict (+ skema Swagger)
│   └── rag_routes.py        # POST /extract, POST /answer
├── middleware/
│   └── request_logging.py   # log method/path/status/durasi + header X-Process-Time-Ms
└── bruno/                   # koleksi uji API
```

Alur satu request: `middleware` → `routes` (cocokkan URL) → `controllers` (validasi body oleh `schemas`)
→ `services` → model / Gemini. Error dari service dilempar sebagai `ApiError` lalu diubah menjadi JSON
oleh `core/errors.py`.

Menambah endpoint baru: buat schema di `schemas/`, logika di `services/`, handler di `controllers/`,
daftarkan URL-nya di file baru `routes/<nama>_routes.py`, sertakan router itu di `routes/__init__.py`,
lalu dokumentasikan kontraknya di `ml/docs/api/`.
