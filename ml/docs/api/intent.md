# API Klasifikasi Intent — `POST /api/v1/predict`

Menebak **jenis pertanyaan** (intent) calon pembeli Banda Laptop Second, beserta tingkat keyakinannya.
Endpoint ini hanya mengklasifikasi; jawaban ke pembeli disusun oleh backend Express berdasarkan intent
yang dikembalikan. Untuk intent yang dijawab dengan Gemini, lihat [`rag.md`](rag.md).

| | |
|---|---|
| Base URL lokal | `http://localhost:8000` |
| Swagger (bisa dicoba langsung) | `http://localhost:8000/docs` |
| Spesifikasi OpenAPI | `http://localhost:8000/openapi.json` |
| Cek kesiapan | `GET /health` → `{"status":"ok","model_intent":true,"gemini":true,"indeks_rag":true,...}` |
| Format | JSON, header `Content-Type: application/json` |
| Pemanggil | Backend Express saja; frontend tidak memanggil API ini langsung |

```
Frontend ──► Backend Express ──► POST /api/v1/predict ──► intent + keyakinan
```

---

## Request

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `pertanyaan` | string | ya | Teks mentah dari pembeli, 1–500 karakter. Tidak perlu dirapikan dulu (slang, emoji, typo ditangani model) |

```json
{ "pertanyaan": "brp harga thinkpad t14 bg?" }
```

## Response `200 OK`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `intent` | string | Intent dengan probabilitas tertinggi (salah satu dari 10 intent di bawah) |
| `confidence` | number | Probabilitas intent teratas, 0–1 |
| `ragu` | boolean | `true` jika `confidence` < `ambang`. Backend **sebaiknya tidak** menjawab sesuai intent, tapi bertanya balik atau mengarahkan ke WhatsApp penjual |
| `ambang` | number | Ambang keyakinan model yang sedang dipakai |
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

Setiap response juga membawa header `X-Process-Time-Ms` (lama proses di server, milidetik).

---

## Daftar intent dan saran penanganan

| Intent | Contoh | Saran penanganan di backend |
|---|---|---|
| `tanya_harga` | "brp harga t14 bg?" | Ambil harga dari database |
| `tanya_ketersediaan` | "masih ready bg?" | Cek `status` stok di database |
| `tanya_spesifikasi` | "ram nya berapa?" | Ambil data unit dari database → [`POST /answer`](rag.md#post-apiv1answer) |
| `rekomendasi` | "budget 5jt buat kuliah apa?" | [`POST /extract`](rag.md#post-apiv1extract) → filter unit di database → `POST /answer` |
| `tanya_kondisi` | "baterai nya masih awet?" | Data kondisi unit → `POST /answer` |
| `info_toko` | "lokasi toko dimana?" | Template FAQ toko |
| `minta_kontak_penjual` | "minta no wa nya" | Template + link WhatsApp |
| `sapaan` | "assalamualaikum" | Template sapaan |
| `klarifikasi` | "maksudnya gimana?" | Template "boleh dijelaskan lagi kak?" |
| `di_luar_konteks` | "siapa presiden indonesia?" | Template penolakan sopan |

Endpoint ini **tidak** mengenali laptop mana yang ditanya ("T14 Gen 2"). Itu tugas backend, misalnya
mencocokkan teks dengan daftar tipe di database, memakai unit di halaman yang sedang dibuka, atau memakai
kolom `tipe` dari [`POST /extract`](rag.md#post-apiv1extract).

---

## Error

Semua error berbentuk `{ "error": { "kode": "...", "pesan": "..." } }`. Pakai `kode` untuk logika;
`pesan` bisa berubah.

```json
{ "error": { "kode": "PERTANYAAN_KOSONG", "pesan": "Pertanyaan tidak boleh kosong." } }
```

| Status | `kode` | Kapan | Saran di Express |
|---|---|---|---|
| 400 | `FORMAT_TIDAK_VALID` | Body bukan JSON, tidak ada kolom `pertanyaan`, atau `pertanyaan` bukan teks | Perbaiki request |
| 400 | `PERTANYAAN_KOSONG` | Teks kosong atau hanya spasi | Minta pembeli mengetik pertanyaan |
| 400 | `PERTANYAAN_TERLALU_PANJANG` | Lebih dari 500 karakter | Minta pembeli mempersingkat |
| 503 | `MODEL_BELUM_SIAP` | Model gagal dimuat di server | Jawaban cadangan + link WhatsApp |
| 500 | `KESALAHAN_SERVER` | Error tak terduga | Jawaban cadangan |

> Halaman Swagger juga menampilkan skema `422 HTTPValidationError` bawaan FastAPI. Itu hanya tampilan
> dokumentasi: API sebenarnya mengembalikan `400 FORMAT_TIDAK_VALID`.

Waktu respons biasanya beberapa milidetik. Pakai timeout ±5 detik, karena server di hosting gratis bisa
lambat saat baru "bangun".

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

**Backend Express (Node 18+)**, dengan batas waktu 5 detik dan jawaban cadangan jika API gagal:

```js
const INTENT_API_URL = process.env.INTENT_API_URL ?? "http://localhost:8000";
const FALLBACK = "Maaf kak, asisten sedang gangguan. Silakan chat WA penjual ya 🙏";

async function tebakIntent(pertanyaan) {
  try {
    const res = await fetch(`${INTENT_API_URL}/api/v1/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pertanyaan }),
      signal: AbortSignal.timeout(5000),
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
