# Panduan Deploy API Model ke Railway

Panduan ini membuat API FastAPI di folder `ml/` (intent + RAG) bisa diakses online, sehingga backend
Express bisa memanggilnya. Ini menuntaskan item Main Quest AE: *REST API yang dapat diakses secara online
oleh back-end aplikasi*.

Railway dipilih karena **tidak meminta kartu kredit**, bisa build dari `Dockerfile`, dan kredit gratisnya
cukup untuk API ini. Panduan alternatif: [`render.md`](render.md) (butuh kartu).

**Hasil akhir:** URL publik seperti `https://banda-ml-api-production.up.railway.app` dengan endpoint
`/api/v1/predict`, `/api/v1/extract`, `/api/v1/answer`, `/health`, dan Swagger di `/docs`.

**Perkiraan waktu:** 15–25 menit, sebagian besar menunggu build pertama.

---

## Gambaran singkat

```
GitHub (branch ml, folder ml/)  ──push──►  Railway (Root Directory = ml)
                                                │
                                                ▼
                                build image dari ml/Dockerfile (Python 3.14.6)
                                                │
                                                ▼
              container menyala: bangun indeks FAISS ──► uvicorn di port $PORT
                                                │
                                                ▼
                     https://<nama>.up.railway.app  ◄── backend Express
```

Kamu **tidak perlu memasang Docker** di laptop. Railway sendiri yang membangun image dari
[`ml/Dockerfile`](../../Dockerfile). Dockerfile sudah membaca env `PORT` yang diisi Railway.

## Paket gratis yang dipakai

| Paket | Biaya | Kredit | Batas per layanan | Catatan |
|---|---|---|---|---|
| Trial | $0, tanpa kartu | $5 sekali, berlaku 30 hari | 1 GB RAM | Otomatis saat daftar |
| Free (setelah trial) | $0, tanpa kartu | $5 per bulan, tidak kedaluwarsa | 0,5 GB RAM, 1 vCPU | 1 project, 3 layanan |

API ini memakai **±230 MB RAM**, jadi muat di paket Free. Di paket Free, layanan **tidur** setelah
5–10 menit tanpa trafik dan bangun lagi saat ada request. Selama tidur, kredit tidak terpakai.

---

## Langkah 1 — Persiapan

- [ ] **Kode terbaru sudah di branch `ml` di GitHub**, minimal `ml/Dockerfile`, `ml/.dockerignore`,
      `ml/be/`, `ml/intent_classifier/`, `ml/models/`, dan `ml/knowledge/`. `ml/.env` **tidak** ikut.
- [ ] **Gemini API key** dari [Google AI Studio](https://aistudio.google.com/apikey).
- [ ] **Akun Railway**: buka [railway.com](https://railway.com) → **Login** → **Login with GitHub**.

## Langkah 2 — Verifikasi akun

Buka [railway.com/verify](https://railway.com/verify) dan ikuti langkahnya (otomatis, memeriksa akun GitHub).

> **Wajib.** Tanpa verifikasi, akses internet keluar dari layanan dibatasi, padahal API ini harus
> memanggil Gemini (saat membangun indeks dan saat menjawab `/extract` dan `/answer`).

## Langkah 3 — Buat project dan layanan

Repo ini berisi beberapa folder (`fe/`, `ml/`, ...), jadi layanan dibuat kosong dulu, diatur folder dan
variabelnya, baru dihubungkan ke repo. Dengan begitu build pertama langsung memakai folder yang benar.

1. Di dashboard Railway, klik **New Project** → **Empty Project**.
2. Ganti nama project (ikon pensil di kiri atas), misalnya `banda-laptop-second`.
3. Klik **Create** (atau **+ New**) → **Empty Service**. Ganti nama layanan menjadi `banda-ml-api`.

## Langkah 4 — Atur layanan sebelum dihubungkan ke repo

Klik layanan `banda-ml-api`.

**a. Variables** (tab **Variables** → **New Variable**):

| Nama | Nilai |
|---|---|
| `GEMINI_API_KEY` | API key Gemini |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` |

Variabel lain sudah punya nilai default di kode (lihat [`be/README.md`](../../be/README.md#pengaturan-mlenv)).
Perubahan variabel bersifat *staged*: klik **Deploy** di banner atas untuk menerapkannya.

**b. Settings** (tab **Settings**):

| Bagian | Isi | Fungsi |
|---|---|---|
| **Source → Root Directory** | `ml` | Railway hanya memakai folder `ml/`, dan otomatis memakai `ml/Dockerfile` |
| **Healthcheck Path** | `/health` | Deploy dianggap berhasil hanya jika `/health` menjawab 2xx |
| **Watch Paths** (jika tersedia) | `/ml/**` | Push yang tidak mengubah folder `ml/` (mis. hanya `fe/`) tidak memicu deploy ulang |

## Langkah 5 — Hubungkan ke GitHub

1. Masih di **Settings → Source**, klik **Connect Repo**.
2. Jika repo belum muncul, klik **Configure GitHub App** dan izinkan Railway mengakses repo
   `Banda-Laptop-Second` (cukup repo ini saja).
3. Pilih repo `Banda-Laptop-Second`.
4. Di pengaturan **Branch** (bagian Source / *Trigger branch*), pilih **`ml`**.

Railway mulai build otomatis. Jika tidak, tekan **Ctrl+K** → **Deploy Latest Commit**.

## Langkah 6 — Pantau build dan log

Klik deployment yang sedang berjalan → **Build Logs**, lalu **Deploy Logs**. Build pertama sekitar 5–10 menit.

Di Build Logs, pastikan Railway memakai Dockerfile (ada langkah seperti `FROM python:3.14.6-slim` dan
`pip install -r be/requirements.txt`).

Di Deploy Logs, tanda berhasil:

```
INFO: 2 file -> 8 potongan
INFO: Indeks disimpan di /app/knowledge/_index (dim=768)
... INFO intent-api: Model v2 dimuat dari /app/models
... INFO intent-api: Indeks RAG (FAISS) dimuat: 8 potongan
INFO:     Uvicorn running on http://0.0.0.0:8080
```

(Angka port mengikuti env `PORT` dari Railway.) Status deployment berubah menjadi **Active** setelah
`/health` lolos.

## Langkah 7 — Buat domain publik

1. **Settings → Networking → Public Networking** → **Generate Domain**.
2. Railway mendeteksi port yang dipakai aplikasi secara otomatis. Jika diminta mengisi port, isi angka
   port dari baris `Uvicorn running on ...` di Deploy Logs.
3. Salin domainnya, misalnya `https://banda-ml-api-production.up.railway.app`.

## Langkah 8 — Uji URL online

**Cek kesiapan.** Buka `<URL>/health` di browser. Semua nilai harus `true`:

```json
{ "status": "ok", "model_intent": true, "gemini": true, "indeks_rag": true, "versi": "1.1.0" }
```

**Swagger.** Buka `<URL>/docs` dan coba endpoint dari browser.

**Dari PowerShell:**

```powershell
$URL = "https://banda-ml-api-production.up.railway.app"
```

```powershell
Invoke-RestMethod -Method Post -Uri "$URL/api/v1/predict" -ContentType "application/json" -Body '{"pertanyaan":"masih ready bg?"}'
```

```powershell
Invoke-RestMethod -Method Post -Uri "$URL/api/v1/answer" -ContentType "application/json" -Body '{"intent":"info_toko","pertanyaan":"laptop buat kuliah butuh ram berapa?","units":[]}'
```

**Dari Bruno** (dari folder `ml/be/bruno`):

```powershell
npx @usebruno/cli run --env local --env-var baseUrl=https://banda-ml-api-production.up.railway.app
```

## Langkah 9 — Serahkan ke tim dan catat di README

1. Kirim URL ke tim Full-stack. Di Express, simpan sebagai env, misalnya `INTENT_API_URL=<URL>`.
   Dokumentasi pemanggilan: [`../api/intent.md`](../api/intent.md) dan [`../api/rag.md`](../api/rag.md).
2. Di [`ml/README.md`](../../README.md) bagian 10, ganti **"URL online: belum di-deploy."** dengan URL-nya
   dan link `/docs`.
3. Simpan tangkapan layar `/health` dan `/docs` untuk Project Brief.

## Perawatan

| Kebutuhan | Caranya |
|---|---|
| Deploy versi baru | Push ke branch `ml`. Railway deploy ulang otomatis |
| Deploy manual | **Ctrl+K** → **Deploy Latest Commit** |
| Ganti API key / setelan | Tab **Variables** → ubah → klik **Deploy** di banner |
| Ganti isi knowledge base | Edit `ml/knowledge/*.md`, push. Indeks FAISS dibangun ulang saat container baru menyala |
| Ganti model intent | Latih ulang (`python -m intent_classifier.train`), commit `ml/models/`, push |
| Lihat error | Deployment → **Deploy Logs**. Setiap request tercatat: method, path, status, durasi |
| Cek sisa kredit | Menu akun → **Usage** / **Billing** |
| Pindah ke branch `main` nanti | **Settings → Source → Branch** |

## Catatan penting

- **Layanan tidur di paket Free.** Request pertama setelah tidur bisa lambat atau sekali mendapat `502`.
  Di Express, ulangi sekali jika dapat 502/timeout, atau tampilkan "Asisten sedang bersiap...".
  Sebelum demo atau penilaian, buka `<URL>/health` 1–2 menit sebelumnya.
- **Penyimpanan tidak permanen.** File yang ditulis container (indeks FAISS) hilang setiap deploy ulang,
  lalu dibangun lagi otomatis saat container menyala (±2 detik, 1 panggilan embedding).
- **Healthcheck hanya saat deploy.** Railway tidak memantau `/health` setelah layanan aktif.
- **Kredit habis** → layanan berhenti sampai bulan berikutnya. Dengan pemakaian ±230 MB RAM dan layanan
  yang sering tidur, $5 per bulan seharusnya cukup. Cek di halaman Usage sesekali.
- **Paket Free: 1 project, 3 layanan.** Jika backend Express juga di-deploy di Railway, taruh di project
  yang sama (layanan kedua).

## Jika ada masalah

| Gejala | Penyebab | Solusi |
|---|---|---|
| Build memakai Railpack/Nixpacks, bukan Dockerfile | Root Directory belum `ml` | Isi **Root Directory** `ml`, lalu deploy ulang |
| Build gagal `COPY models` / `COPY knowledge` | File belum di-push, atau Root Directory salah | Cek isi branch `ml` di GitHub |
| Build gagal di `pip install` | Library tidak tersedia | Baca baris error di Build Logs |
| Deploy gagal di healthcheck | Server crash saat start atau belum siap 300 detik | Baca Deploy Logs bagian bawah |
| `/health` → `"gemini": false` | `GEMINI_API_KEY` kosong | Isi di **Variables**, lalu **Deploy** |
| `/health` → `"indeks_rag": false` | Ingest gagal: key salah, kuota habis, atau akun belum diverifikasi | Cari baris `GEMINI_...` di Deploy Logs; verifikasi akun (Langkah 2) |
| `/health` → `"model_intent": false` | File model tidak terbaca | Pastikan `ml/models/intent_model.joblib` ada di branch `ml` |
| Domain menampilkan *Application failed to respond* | Port domain tidak sama dengan port aplikasi | Edit port di **Networking** agar sama dengan `Uvicorn running on ...` |
| `/answer` → `503 GEMINI_SIBUK` | Server Gemini penuh | Sementara; sudah dicoba ulang otomatis 3× |
| `/answer` → `429 GEMINI_KUOTA_HABIS` | Kuota gratis Gemini habis | Tunggu reset kuota, atau pakai key lain |
| Layanan berhenti sendiri | Kredit Railway habis | Cek **Usage**; tunggu bulan berikutnya |

---

## Checklist selesai

- [ ] Akun Railway terverifikasi
- [ ] Layanan `banda-ml-api`: Root Directory `ml`, branch `ml`, Healthcheck `/health`, `GEMINI_API_KEY` terisi
- [ ] Deployment berstatus **Active**
- [ ] `<URL>/health` menampilkan semua `true`
- [ ] `<URL>/docs` bisa dibuka dan `/api/v1/predict` bisa dicoba
- [ ] URL dikirim ke tim Full-stack (`INTENT_API_URL`)
- [ ] README `ml/` bagian 10 berisi URL online
