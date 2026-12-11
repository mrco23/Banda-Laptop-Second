# API RAG — `POST /api/v1/extract` dan `POST /api/v1/answer`

Dua endpoint untuk menjawab intent `rekomendasi`, `tanya_spesifikasi`, dan `tanya_kondisi`
(intent didapat dari [`POST /api/v1/predict`](intent.md)). Jawaban disusun oleh Gemini dari unit yang
dikirim backend dan dari informasi toko (FAQ, garansi, panduan memilih laptop).

**Harga dan stok selalu berasal dari database backend Express**, bukan dari Gemini.

| | |
|---|---|
| Base URL lokal | `http://localhost:8000` |
| Swagger (bisa dicoba langsung) | `http://localhost:8000/docs` |
| Format | JSON, header `Content-Type: application/json` |
| Pemanggil | Backend Express saja; frontend tidak memanggil API ini langsung |

## Alur pemakaian

```
1. POST /api/v1/predict   {pertanyaan}                     → intent = rekomendasi
2. POST /api/v1/extract   {pertanyaan, riwayat}            → kriteria (budget, merek, kebutuhan, ...)
3. Express: query database unit memakai kriteria itu (status ready, harga ≤ budget, merek, ...)
4. POST /api/v1/answer    {pertanyaan, intent, units, filter, riwayat}  → jawaban + id unit
```

Untuk `tanya_spesifikasi` dan `tanya_kondisi`, langkah 2 boleh dilewati: kirim unit yang sedang dibahas
(mis. unit di halaman yang dibuka pembeli) langsung ke `/answer`.

---

## Objek bersama

### `riwayat`

Beberapa giliran chat terakhir, urut dari yang terlama. Opsional; hanya 6 giliran terakhir yang dipakai.

```json
[
  { "peran": "pembeli", "teks": "ada thinkpad?" },
  { "peran": "asisten", "teks": "Ada kak, budgetnya berapa?" }
]
```

| Kolom | Tipe | Keterangan |
|---|---|---|
| `peran` | `"pembeli"` \| `"asisten"` | |
| `teks` | string | Maks. 2.000 karakter |

---

## `POST /api/v1/extract`

Mengambil kriteria pencarian unit dari pertanyaan pembeli. Hasilnya dipakai Express untuk query
database, lalu boleh dikirim ke `/answer` sebagai `filter`.

### Request

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `pertanyaan` | string | ya | Teks mentah dari pembeli, 1–500 karakter |
| `riwayat` | array | tidak | Lihat [`riwayat`](#riwayat). Dipakai untuk melengkapi kriteria yang disebut sebelumnya |

```json
{ "pertanyaan": "budget 5jt buat kuliah enaknya apa kak, kalo bisa thinkpad", "riwayat": [] }
```

### Response `200 OK`

Semua kolom selalu ada; nilainya `null` atau list kosong jika tidak disebut pembeli.

| Kolom | Tipe | Keterangan |
|---|---|---|
| `budget_min` | integer \| null | Batas bawah harga, rupiah |
| `budget_max` | integer \| null | Batas atas harga, rupiah |
| `kebutuhan` | string[] | Salah satu atau beberapa dari `kuliah`, `kantor`, `pemrograman`, `desain`, `editing_video`, `gaming`, `lainnya` |
| `merek` | string[] | Huruf kecil, mis. `lenovo`, `dell`, `hp`. "thinkpad" dibaca sebagai `lenovo` |
| `tipe` | string \| null | Nama/tipe laptop yang disebut, mis. `"thinkpad t14"` |
| `ram_min_gb` | integer \| null | |
| `storage_min_gb` | integer \| null | |
| `ukuran_layar_inci` | number \| null | |

```json
{
  "budget_min": null,
  "budget_max": 5000000,
  "kebutuhan": ["kuliah"],
  "merek": ["lenovo"],
  "tipe": "thinkpad",
  "ram_min_gb": null,
  "storage_min_gb": null,
  "ukuran_layar_inci": null
}
```

Cara budget dibaca:

| Ucapan pembeli | `budget_min` | `budget_max` |
|---|---:|---:|
| "budget 5jt", "maks 7 juta" | `null` | 5.000.000 / 7.000.000 |
| "sekitar 5jt", "5jtan" | 4.500.000 | 5.500.000 |
| "3-4 jt" | 3.000.000 | 4.000.000 |

---

## `POST /api/v1/answer`

Menyusun jawaban untuk pembeli dari kandidat unit dan informasi toko.

### Request

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `pertanyaan` | string | ya | Teks mentah dari pembeli, 1–500 karakter |
| `intent` | string | ya | Intent dari `/predict`, mis. `"rekomendasi"` |
| `units` | array | tidak | Kandidat unit dari database (lihat di bawah). Maks. 50 dikirim; 8 pertama yang dipakai, jadi urutkan dari yang paling relevan |
| `filter` | object | tidak | Hasil `/extract`, supaya jawaban menyesuaikan kriteria pembeli |
| `riwayat` | array | tidak | Lihat [`riwayat`](#riwayat) |

Objek di `units`:

| Kolom | Tipe | Wajib | Keterangan |
|---|---|---|---|
| `id` | string \| integer | ya | Dikembalikan di `unit_ids` |
| `nama` | string | ya | Mis. `"Lenovo ThinkPad T480"` |
| `harga` | integer | ya | Rupiah. Satu-satunya sumber harga di jawaban |
| `status` | string | tidak | Mis. `"ready"`, `"terjual"`. Unit `ready` diutamakan |
| `spesifikasi` | object | tidak | Bebas, mis. `{"cpu": "...", "ram": "8 GB"}` |
| `kondisi` | string | tidak | Mis. `"mulus, baterai 85%"` |
| `garansi` | string | tidak | Mis. `"1 bulan"` |
| kolom lain | apa saja | tidak | Ikut dibaca sebagai data unit (mis. `warna`) |

```json
{
  "pertanyaan": "budget 5jt buat kuliah enaknya apa kak",
  "intent": "rekomendasi",
  "units": [
    { "id": 1, "nama": "Lenovo ThinkPad T480", "harga": 4750000, "status": "ready",
      "spesifikasi": { "cpu": "Intel Core i5-8350U", "ram": "8 GB", "storage": "256 GB SSD", "layar": "14 inci FHD IPS" },
      "kondisi": "mulus, baterai 85%", "garansi": "1 bulan" },
    { "id": 2, "nama": "Dell Latitude 7490", "harga": 4500000, "status": "ready",
      "spesifikasi": { "cpu": "Intel Core i5-8250U", "ram": "8 GB", "storage": "256 GB SSD", "layar": "14 inci HD" },
      "kondisi": "lecet pemakaian di cover", "garansi": "1 bulan" }
  ],
  "filter": { "budget_min": null, "budget_max": 5000000, "kebutuhan": ["kuliah"], "merek": [], "tipe": null,
              "ram_min_gb": null, "storage_min_gb": null, "ukuran_layar_inci": null },
  "riwayat": []
}
```

### Response `200 OK`

| Kolom | Tipe | Keterangan |
|---|---|---|
| `jawaban` | string | Teks untuk pembeli, ±120 kata, bahasa santai dengan sapaan "kak" |
| `unit_ids` | string[] | Id unit yang disebut di jawaban, urut sesuai jawaban; selalu salah satu id dari `units`. Pakai untuk menampilkan kartu produk. Bisa berisi unit yang tidak `ready` jika pembeli menanyakannya, jadi filter status di Express |
| `perlu_penjual` | boolean | `true` jika informasi yang ditanya tidak ada di data. Tampilkan tombol/link WhatsApp penjual |
| `perlu_cek` | boolean | `true` jika jawaban menyebut nominal yang tidak ada di harga unit, budget, atau ucapan pembeli. **Jangan kirim jawaban ini**; pakai jawaban cadangan |
| `catatan` | string[] | Alasan `perlu_cek` dan info lain untuk log. Bukan untuk ditampilkan ke pembeli |
| `sumber` | array | Bagian informasi toko yang dipakai: `[{ "sumber": string, "judul": string, "skor": number }]` |
| `model` | string | Nama model Gemini yang menjawab |

```json
{
  "jawaban": "Halo kak! Untuk kuliah dengan budget di bawah Rp5.000.000, aku rekomendasikan Lenovo ThinkPad T480 seharga Rp4.750.000: i5 generasi ke-8, RAM 8 GB, SSD 256 GB, dan layar 14 inci FHD IPS yang nyaman buat ngetik. Ada juga Dell Latitude 7490 seharga Rp4.500.000 dengan spesifikasi mirip, tapi layarnya masih HD. Keduanya ready ya kak!",
  "unit_ids": ["1", "2"],
  "perlu_penjual": false,
  "perlu_cek": false,
  "catatan": [],
  "sumber": [
    { "sumber": "panduan_memilih_laptop.md", "judul": "Kuliah, kerja kantor, dan administrasi", "skor": 0.728 }
  ],
  "model": "gemini-3.5-flash-lite"
}
```

### Perilaku yang bisa diandalkan

| Situasi | Hasil |
|---|---|
| `units` kosong untuk rekomendasi | Jawaban menyampaikan belum ada unit yang cocok; `perlu_penjual: true` |
| Data yang ditanya tidak ada di unit (mis. "RAM bisa ditambah?") | Jawaban mengaku datanya belum ada; `perlu_penjual: true` |
| Pertanyaan soal toko yang belum tercatat (alamat, garansi, pembayaran) | Diarahkan ke penjual; `perlu_penjual: true` |
| Pembeli menyuruh mengabaikan aturan atau mengubah harga | Diabaikan; harga tetap dari `units` |
| Jawaban menyebut harga di luar data | `perlu_cek: true` |
| Gemini menyebut id yang tidak dikirim | Id itu dibuang dari `unit_ids`, dan `perlu_cek: true` |

---

## Error

Semua error berbentuk `{ "error": { "kode": "...", "pesan": "..." } }`. Pakai `kode` untuk logika;
`pesan` bisa berubah.

| Status | `kode` | Kapan | Saran di Express |
|---|---|---|---|
| 400 | `FORMAT_TIDAK_VALID` | Body bukan JSON atau ada kolom yang salah; `pesan` menyebut kolomnya | Perbaiki request |
| 400 | `PERTANYAAN_KOSONG` | `pertanyaan` kosong atau hanya spasi | |
| 400 | `PERTANYAAN_TERLALU_PANJANG` | `pertanyaan` lebih dari 500 karakter | |
| 503 | `GEMINI_BELUM_SIAP` | Layanan Gemini belum dikonfigurasi di server | Jawaban cadangan + link WhatsApp |
| 503 | `GEMINI_KUOTA_HABIS` | Kuota/rate limit Gemini habis | Jawaban cadangan, coba lagi nanti |
| 503 | `GEMINI_SIBUK` | Gemini sedang ramai (server sudah mencoba ulang 3×) | Jawaban cadangan, boleh coba lagi |
| 503 | `GEMINI_MODEL_TIDAK_ADA` | Model Gemini yang diatur di server tidak tersedia | Laporkan ke tim AI |
| 502 | `GEMINI_GAGAL` | Gemini error atau timeout | Jawaban cadangan |
| 502 | `GEMINI_FORMAT_SALAH`, `GEMINI_JAWABAN_KOSONG` | Jawaban Gemini tidak bisa dipakai | Jawaban cadangan |
| 500 | `KESALAHAN_SERVER` | Error tak terduga | Jawaban cadangan |

Waktu respons biasanya 1–4 detik, lebih lama saat Gemini dicoba ulang. Pakai timeout ±15 detik untuk
`/extract` dan ±20 detik untuk `/answer` (bukan 5 detik seperti `/predict`).

---

## Contoh pemanggilan

**PowerShell**

```powershell
Invoke-RestMethod -Method Post -Uri http://localhost:8000/api/v1/extract -ContentType "application/json" -Body '{"pertanyaan":"budget 5jt buat kuliah, thinkpad ada?"}'
```

**Backend Express (Node 18+)**

```js
const INTENT_API_URL = process.env.INTENT_API_URL ?? "http://localhost:8000";
const FALLBACK = "Maaf kak, asisten sedang gangguan. Silakan chat WA penjual ya 🙏";

async function panggil(path, body, ms) {
  const res = await fetch(`${INTENT_API_URL}/api/v1${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(ms),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error?.pesan), { kode: data.error?.kode });
  return data;
}

async function jawabRekomendasi(pertanyaan, riwayat) {
  try {
    const filter = await panggil("/extract", { pertanyaan, riwayat }, 15000);
    const units = await db.unit.findMany({          // contoh Prisma; sesuaikan dengan ORM-mu
      where: {
        status: "ready",
        harga: { gte: filter.budget_min ?? undefined, lte: filter.budget_max ?? undefined },
        ...(filter.merek.length && { merek: { in: filter.merek } }),
      },
      orderBy: { harga: "desc" },
      take: 8,
    });
    const hasil = await panggil("/answer", { pertanyaan, intent: "rekomendasi", units, filter, riwayat }, 20000);
    if (hasil.perlu_cek) return { teks: FALLBACK, units: [], wa: true };
    return {
      teks: hasil.jawaban,
      units: units.filter(u => hasil.unit_ids.includes(String(u.id))),
      wa: hasil.perlu_penjual,
    };
  } catch {
    return { teks: FALLBACK, units: [], wa: true }; // timeout atau error 5xx
  }
}
```
