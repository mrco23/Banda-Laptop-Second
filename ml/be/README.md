# Intent API — Dokumentasi

REST API (FastAPI) yang menebak **jenis pertanyaan** (intent) calon pembeli Banda Laptop Second.
API ini hanya mengklasifikasi; jawaban ke pembeli disusun oleh backend Express berdasarkan intent yang dikembalikan.

```
Frontend (React) ──► Backend Express ──► Intent API (FastAPI) ──► model intent (v2)
```

Frontend **tidak** memanggil API ini secara langsung.

---

## Menjalankan

Dari folder `ml/` (bukan dari `ml/be/`):

```powershell
pip install -r be/requirements.txt
uvicorn be.main:app --reload --port 8000
```

| | |
|---|---|
| Base URL lokal | `http://localhost:8000` |
| Swagger (bisa dicoba langsung) | `http://localhost:8000/docs` |
| Spesifikasi OpenAPI | `http://localhost:8000/openapi.json` |
| Python | 3.14.6 (sama dengan saat training) |
| Lokasi model | `ml/models/` — bisa diganti dengan env `INTENT_MODELS_DIR` |

Model dimuat **sekali** saat server menyala. Jika gagal dimuat, server tetap hidup dan setiap request
dijawab `503 MODEL_BELUM_SIAP`.

---

## Endpoint

### `POST /api/v1/predict`

Menebak intent satu pertanyaan.

**Request**

| Header | Nilai |
|---|---|
| `Content-Type` | `application/json` |

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `pertanyaan` | string | ya | Teks mentah dari pembeli, 1–500 karakter. Tidak perlu dirapikan dulu (slang, emoji, typo ditangani model) |

```json
{ "pertanyaan": "brp harga thinkpad t14 bg?" }
```

**Response `200 OK`**

| Kolom | Tipe | Keterangan |
|---|---|---|
| `intent` | string | Intent dengan probabilitas tertinggi (salah satu dari 10 intent di bawah) |
| `confidence` | number | Probabilitas intent teratas, 0–1 |
| `ragu` | boolean | `true` jika `confidence` < `ambang`. Backend **sebaiknya tidak** menjawab sesuai intent, tapi bertanya balik atau mengarahkan ke WhatsApp penjual |
| `ambang` | number | Ambang keyakinan model (dari `models/metadata.json`) |
| `top` | array | 3 intent teratas: `[{ "intent": string, "score": number }]` |
| `model_version` | string | Versi model yang dipakai, mis. `v2` |

```json
{
  "intent": "tanya_harga",
  "confidence": 0.9988,
  "ragu": false,
  "ambang": 0.4816,
  "top": [
    { "intent": "tanya_harga", "score": 0.9988 },
    { "intent": "tanya_spesifikasi", "score": 0.0007 },
    { "intent": "minta_kontak_penjual", "score": 0.0001 }
  ],
  "model_version": "v2"
}
```

---

## Error

Semua error memakai bentuk yang sama:

```json
{ "error": { "kode": "PERTANYAAN_KOSONG", "pesan": "Pertanyaan tidak boleh kosong." } }
```

| Status | `kode` | Kapan |
|---|---|---|
| 400 | `FORMAT_TIDAK_VALID` | Body bukan JSON, tidak ada kolom `pertanyaan`, atau `pertanyaan` bukan teks |
| 400 | `PERTANYAAN_KOSONG` | Teks kosong atau hanya spasi |
| 400 | `PERTANYAAN_TERLALU_PANJANG` | Lebih dari 500 karakter |
| 503 | `MODEL_BELUM_SIAP` | Model gagal dimuat saat server menyala |
| 500 | `KESALAHAN_SERVER` | Error tak terduga di server |

Gunakan `kode` (bukan `pesan`) untuk logika di backend; `pesan` bisa berubah.

> Halaman Swagger juga menampilkan skema `422 HTTPValidationError` bawaan FastAPI. Itu hanya tampilan
> dokumentasi: API sebenarnya mengembalikan `400 FORMAT_TIDAK_VALID`.

---

## Daftar intent

| Intent | Contoh | Saran penanganan di backend |
|---|---|---|
| `tanya_harga` | "brp harga t14 bg?" | Ambil harga dari database |
| `tanya_ketersediaan` | "masih ready bg?" | Cek `status` stok di database |
| `tanya_spesifikasi` | "ram nya berapa?" | Ambil data unit dari database → OpenAI untuk penjelasan |
| `rekomendasi` | "budget 5jt buat kuliah apa?" | Filter unit di database → OpenAI untuk rekomendasi |
| `tanya_kondisi` | "baterai nya masih awet?" | Data kondisi unit + template garansi |
| `info_toko` | "lokasi toko dimana?" | Template FAQ toko |
| `minta_kontak_penjual` | "minta no wa nya" | Template + link WhatsApp |
| `sapaan` | "assalamualaikum" | Template sapaan |
| `klarifikasi` | "maksudnya gimana?" | Template "boleh dijelaskan lagi kak?" |
| `di_luar_konteks` | "siapa presiden indonesia?" | Template penolakan sopan |

API **tidak** mengenali laptop mana yang ditanya ("T14 Gen 2"); itu tugas backend
(mis. mencocokkan teks dengan daftar `tipe` di database, atau memakai `id_unit` halaman yang sedang dibuka).

---

## Contoh pemanggilan

**PowerShell**

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/v1/predict -ContentType "application/json" -Body '{"pertanyaan":"masih ready bg?"}'
```

**curl**

```bash
curl -X POST http://localhost:8000/api/v1/predict \
  -H "Content-Type: application/json" \
  -d '{"pertanyaan":"masih ready bg?"}'
```

**Backend Express (Node 18+)** — dengan batas waktu 5 detik dan jawaban cadangan jika API gagal:

```js
const INTENT_API_URL = process.env.INTENT_API_URL ?? "http://localhost:8000";
const FALLBACK = "Maaf kak, asisten sedang gangguan. Silakan chat WA penjual ya 🙏";

async function tebakIntent(pertanyaan) {
  try {
    const res = await fetch(`${INTENT_API_URL}/api/v1/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pertanyaan }),
      signal: AbortSignal.timeout(5000), // server gratis bisa lambat saat "bangun"
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error }; // 400/503/500 -> { kode, pesan }
    return data;
  } catch {
    return { error: { kode: "API_TIDAK_TERJANGKAU", pesan: FALLBACK } };
  }
}

// Pemakaian
const hasil = await tebakIntent("brp harga t14 bg?");
if (hasil.error) {
  // kirim FALLBACK atau pesan validasi ke pembeli
} else if (hasil.ragu) {
  // "Maaf kak, maksudnya gimana ya? Atau bisa langsung chat WA penjual 🙏"
} else {
  switch (hasil.intent) {
    case "tanya_harga": /* query database */ break;
    // ...
  }
}
```

`API_TIDAK_TERJANGKAU` adalah kode buatan Express sendiri (bukan dari API) untuk timeout atau server mati.

---

## Uji dengan Bruno

Koleksi Bruno ada di [`bruno/`](bruno/): 7 request (4 contoh intent + 3 kasus error), masing-masing dengan test otomatis.

**Aplikasi Bruno (GUI):** *Open Collection* → pilih folder `ml/be/bruno` → pilih environment **local** di pojok kanan atas → klik request → *Send* (Ctrl+Enter). Hasil test ada di tab *Tests*.

**CLI** (butuh Node.js; server API harus sudah jalan):

```powershell
cd be/bruno
npx @usebruno/cli run --env local
```

Jika server jalan di port lain, tambahkan `--env-var baseUrl=http://localhost:8001`.

---

## Catatan

- **Ganti model:** jalankan ulang pipeline (`python -m intent_classifier.train` dari `ml/`) lalu restart server.
  `model_version` dan `ambang` di response ikut berubah otomatis.
- **Versi library dikunci** di `ml/requirements.txt`; file `.joblib` tidak dijamin terbaca di versi lain.
- Belum ada autentikasi. Saat deploy, jangan publikasikan URL API ini di frontend; cukup backend Express yang memanggilnya.
- Rancangan model: [`../docs/rancangan_pipeline.md`](../docs/rancangan_pipeline.md).
- Setiap response membawa header `X-Process-Time-Ms` (lama proses di server), dan setiap request dicatat di log.

---

## Struktur kode

```
be/
├── main.py                  # titik masuk: create_app(), daftarkan middleware, error handler, router
├── core/
│   ├── config.py            # pengaturan (judul, prefix /api/v1, MODELS_DIR, MAX_LENGTH, TOP_K)
│   ├── dependencies.py      # get_intent_service() untuk Depends
│   └── errors.py            # ApiError + handler → {"error": {"kode", "pesan"}}
├── schemas/                 # bentuk request & response (Pydantic)
│   ├── predict.py
│   └── error.py
├── services/
│   └── intent_service.py    # memuat model, validasi pertanyaan, prediksi (tanpa urusan HTTP)
├── controllers/
│   └── predict_controller.py  # handler predict(): ambil body → panggil IntentService
├── routes/
│   ├── __init__.py          # api_router: gabungan semua router
│   └── predict_routes.py    # POST /predict → predict_controller.predict (+ skema Swagger)
└── middleware/
    └── request_logging.py   # log method/path/status/durasi + header X-Process-Time-Ms
```

Alur satu request: `middleware` → `routes` (cocokkan URL) → `controllers` (validasi body oleh `schemas`)
→ `services` → model. Error dari service dilempar sebagai `ApiError` lalu diubah menjadi JSON oleh `core/errors.py`.

Menambah endpoint baru: buat schema di `schemas/`, logika di `services/`, handler di `controllers/`,
daftarkan URL-nya di file baru `routes/<nama>_routes.py`, lalu sertakan router itu di `routes/__init__.py`.
