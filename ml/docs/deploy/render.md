# Panduan Deploy API Model ke Render

Panduan ini membuat API FastAPI di folder `ml/` (intent + RAG) bisa diakses online, sehingga backend
Express bisa memanggilnya. Ini menuntaskan item Main Quest AE: *REST API yang dapat diakses secara online
oleh back-end aplikasi*.

**Hasil akhir:** URL publik seperti `https://banda-ml-api.onrender.com` dengan endpoint
`/api/v1/predict`, `/api/v1/extract`, `/api/v1/answer`, `/health`, dan Swagger di `/docs`.

**Perkiraan waktu:** 20–30 menit, sebagian besar menunggu build pertama.

> Render bisa meminta kartu kredit saat membuat layanan. Jika tidak punya, pakai
> [`railway.md`](railway.md) (tanpa kartu); Dockerfile-nya sama.

---

## Gambaran singkat

```
GitHub (branch ml)  ──push──►  Render membaca render.yaml
                                   │
                                   ▼
                     build image dari ml/Dockerfile (Python 3.14.6)
                                   │
                                   ▼
          container menyala: bangun indeks FAISS ──► jalankan uvicorn di port $PORT
                                   │
                                   ▼
                 https://<nama-layanan>.onrender.com  ◄── backend Express
```

| File | Fungsi |
|---|---|
| [`render.yaml`](../../../render.yaml) (root repo) | Konfigurasi layanan Render: Docker, plan free, region Singapore, branch `ml`, health check |
| [`ml/Dockerfile`](../../Dockerfile) | Resep image: Python 3.14.6, install library, salin kode + model + knowledge base |
| [`ml/.dockerignore`](../../.dockerignore) | File yang tidak ikut image (venv, `.env`, notebook, laporan) |

Kamu **tidak perlu memasang Docker** di laptop. Render sendiri yang membangun image dari Dockerfile.

---

## Langkah 1 — Persiapan

Siapkan tiga hal:

- [ ] **Akses ke repo GitHub** `Banda-Laptop-Second`, minimal bisa push ke branch `ml`. Untuk menghubungkan
      Render ke repo, yang paling mudah adalah pemilik repo atau admin organisasinya.
- [ ] **Gemini API key** dari [Google AI Studio](https://aistudio.google.com/apikey), boleh key yang sama dengan
      di `ml/.env`.
- [ ] **Akun Render** di [render.com](https://render.com). Daftar dengan **Sign in with GitHub** supaya repo
      langsung bisa dihubungkan. Plan free tidak meminta kartu kredit.

## Langkah 2 — Pastikan file yang dibutuhkan ikut ke GitHub

Render hanya melihat isi GitHub, bukan isi laptopmu. File berikut **harus** sudah di-commit dan di-push
ke branch `ml`:

| File | Kenapa |
|---|---|
| `render.yaml` | Dibaca Render untuk membuat layanan |
| `ml/Dockerfile`, `ml/.dockerignore` | Resep build |
| `ml/requirements.txt`, `ml/be/requirements.txt` | Daftar library (termasuk `google-genai` dan `faiss-cpu`) |
| `ml/be/**` | Kode API |
| `ml/intent_classifier/**` | Dipakai API untuk prediksi |
| `ml/models/intent_model.joblib`, `ml/models/metadata.json` | Model intent (sudah ter-commit) |
| `ml/knowledge/*.md` | Knowledge base RAG |

File berikut **tidak boleh** ikut, dan sudah diatur di `.gitignore`:

| File | Kenapa |
|---|---|
| `ml/.env` | Berisi API key. Key diisi di dashboard Render (Langkah 4) |
| `ml/knowledge/_index/` | Indeks FAISS dibangun otomatis saat container menyala |
| `ml/venv/` | Library dipasang ulang di dalam image |

Cek dari root repo:

```powershell
git status
```

Lalu commit dan push:

```powershell
git add render.yaml ml/
git status
```

Periksa daftar `git status` sebelum commit: **pastikan `ml/.env` tidak ada di daftar.**

```powershell
git commit -m "feat(ml): RAG dengan FAISS, few-shot, dan konfigurasi deploy Render"
```

```powershell
git push origin ml
```

Buka repo di GitHub, pilih branch `ml`, dan pastikan `render.yaml` ada di root serta `ml/Dockerfile` ada.

## Langkah 3 — Buat Blueprint di Render

1. Masuk ke [dashboard.render.com](https://dashboard.render.com).
2. Klik **New** (kanan atas) → **Blueprint**.
3. Jika repo belum muncul, klik **Configure GitHub** / **Connect GitHub**, lalu izinkan aplikasi Render
   mengakses repo `Banda-Laptop-Second` (cukup pilih repo ini saja, tidak perlu semua repo).
4. Klik **Connect** di samping repo `Banda-Laptop-Second`.
5. Isi formulir:

   | Kolom | Isi |
   |---|---|
   | Blueprint Name | `banda-laptop-second` (bebas) |
   | Branch | **`ml`** (bukan `main`, karena `render.yaml` dan kode ML baru ada di branch `ml`) |
   | Blueprint Path | biarkan kosong (default `render.yaml` di root repo) |

6. Render menampilkan daftar perubahan: satu **Web Service** bernama `banda-ml-api`.

## Langkah 4 — Isi API key lalu deploy

1. Di daftar environment variable, kolom **`GEMINI_API_KEY`** meminta nilai (karena `sync: false` di
   `render.yaml`). Tempel API key Gemini di sini.
   > Render hanya meminta nilai ini **sekali** saat Blueprint pertama kali dibuat. Jika terlewat, isi
   > belakangan di halaman layanan → **Environment** (lihat Langkah 8).
2. Variabel lain (`GEMINI_MODEL`, `RAG_TOP_K`, `RAG_MIN_SCORE`) sudah terisi dari `render.yaml`.
3. Klik **Deploy Blueprint** (atau **Apply**).

## Langkah 5 — Pantau build dan log

Buka layanan **banda-ml-api** → tab **Logs** (atau **Events**). Build pertama sekitar 5–10 menit karena
memasang scikit-learn, FAISS, dan library lain.

Log yang menandakan berhasil, kurang lebih berurutan:

```
INFO: 2 file -> 8 potongan
INFO: Indeks disimpan di /app/knowledge/_index (dim=768)
... INFO intent-api: Model v2 dimuat dari /app/models
... INFO intent-api: Indeks RAG (FAISS) dimuat: 8 potongan
INFO:     Uvicorn running on http://0.0.0.0:10000
```

Status layanan berubah menjadi **Live** setelah `/health` menjawab 200. Render mengisi port lewat env
`PORT` (nilai default 10000), dan Dockerfile sudah memakainya.

## Langkah 6 — Uji URL online

Ganti `<URL>` dengan URL di bagian atas halaman layanan, misalnya `https://banda-ml-api.onrender.com`.

**Cek kesiapan.** Buka di browser: `<URL>/health`. Semua nilai harus `true`:

```json
{ "status": "ok", "model_intent": true, "gemini": true, "indeks_rag": true, "versi": "1.1.0" }
```

**Swagger.** Buka `<URL>/docs` dan coba endpoint langsung dari browser.

**Dari PowerShell:**

```powershell
$URL = "https://banda-ml-api.onrender.com"
```

```powershell
Invoke-RestMethod -Method Post -Uri "$URL/api/v1/predict" -ContentType "application/json" -Body '{"pertanyaan":"masih ready bg?"}'
```

```powershell
Invoke-RestMethod -Method Post -Uri "$URL/api/v1/answer" -ContentType "application/json" -Body '{"intent":"info_toko","pertanyaan":"laptop buat kuliah butuh ram berapa?","units":[]}'
```

**Dari Bruno:** jalankan koleksi `ml/be/bruno` dengan `baseUrl` diganti URL Render:

```powershell
npx @usebruno/cli run --env local --env-var baseUrl=https://banda-ml-api.onrender.com
```

## Langkah 7 — Serahkan ke tim dan catat di README

1. Kirim URL ke tim Full-stack. Di Express, simpan sebagai env, misalnya `INTENT_API_URL=<URL>`.
   Dokumentasi pemanggilan: [`../api/intent.md`](../api/intent.md) dan [`../api/rag.md`](../api/rag.md).
2. Di [`ml/README.md`](../../README.md) bagian 10, ganti **"URL online: belum di-deploy."** dengan URL-nya
   (dan link `/docs`). Ini bukti untuk reviewer.
3. Simpan tangkapan layar `/health` dan `/docs` untuk Project Brief.

## Langkah 8 — Perawatan

| Kebutuhan | Caranya |
|---|---|
| Deploy versi baru | Push ke branch `ml`. Render deploy ulang otomatis jika ada perubahan di folder `ml/` |
| Deploy manual | Halaman layanan → **Manual Deploy** → **Deploy latest commit** |
| Ganti API key / setelan | Halaman layanan → **Environment** → ubah → **Save Changes** (layanan restart otomatis) |
| Ganti isi knowledge base | Edit `ml/knowledge/*.md`, lalu push. Indeks FAISS dibangun ulang saat container baru menyala |
| Ganti model intent | Latih ulang (`python -m intent_classifier.train`), commit `ml/models/`, lalu push |
| Lihat error | Tab **Logs**. Setiap request tercatat: method, path, status, durasi |
| Pindah ke branch `main` nanti | Ubah `branch: ml` di `render.yaml`, atau di halaman layanan → **Settings** → **Branch** |

## Catatan plan free

| Hal | Nilai | Dampak |
|---|---|---|
| Spesifikasi | 0,1 CPU, 512 MB RAM | Cukup: API memakai ±230 MB RAM |
| Tidur | Setelah 15 menit tanpa request | Request pertama sesudahnya menunggu ±1 menit |
| Jam gratis | 750 jam per bulan per workspace | Cukup untuk satu layanan menyala terus (±730 jam). Layanan yang tidur tidak memakai jam |
| Penyimpanan | Tidak permanen, hilang saat restart | Karena itu indeks FAISS dibangun ulang setiap container menyala (±2 detik, 1 panggilan embedding) |
| Restart | Render bisa me-restart kapan saja | Aman, karena tidak ada data yang disimpan di server |

**Sebelum demo atau penilaian:** buka `<URL>/health` 1–2 menit sebelumnya supaya server sudah bangun.
Di Express, pakai timeout lebih panjang (mis. 60 detik) atau tampilkan "Asisten sedang bersiap..." saat
request pertama lambat.

## Jika ada masalah

| Gejala | Penyebab | Solusi |
|---|---|---|
| Blueprint tidak menemukan `render.yaml` | Branch yang dipilih `main` | Pilih branch `ml`, atau pastikan `render.yaml` sudah di-push ke branch itu |
| Repo tidak muncul di daftar | Render belum diberi akses repo | **Configure GitHub** → tambahkan repo; untuk repo milik orang lain, minta pemiliknya |
| Build gagal di `pip install` | Library atau versi tidak tersedia | Baca baris error di log build. Pastikan `ml/be/requirements.txt` sama dengan di laptop |
| Build gagal `COPY models` / `COPY knowledge` | File belum di-commit | Cek Langkah 2, lalu push |
| `/health` → `"gemini": false` | `GEMINI_API_KEY` kosong | Isi di **Environment** |
| `/health` → `"indeks_rag": false` | Ingest gagal saat start (key salah, kuota habis) | Cari baris `GEMINI_...` di log. Perbaiki key, lalu **Manual Deploy** |
| `/health` → `"model_intent": false` | File model tidak terbaca | Pastikan `ml/models/intent_model.joblib` ter-commit dan Python image 3.14.6 |
| `/answer` → `503 GEMINI_SIBUK` | Server Gemini sedang penuh | Sementara; sudah dicoba ulang otomatis 3×. Express menampilkan jawaban cadangan |
| `/answer` → `429 GEMINI_KUOTA_HABIS` | Kuota gratis Gemini habis | Tunggu reset kuota, atau pakai key lain |
| Status **Failed** karena health check | Server belum siap atau crash saat start | Lihat log paling bawah; biasanya error import atau file yang hilang |
| Request pertama lama / `502` | Server sedang bangun dari tidur | Tunggu ±1 menit, lalu ulangi |
| Log: `Out of memory` | Melebihi 512 MB | Tidak terjadi pada pengujian (±230 MB). Jika terjadi, laporkan log-nya |

## Opsional — Uji image di laptop sebelum push

Butuh [Docker Desktop](https://www.docker.com/products/docker-desktop/) yang sedang berjalan. Dari folder `ml/`:

```powershell
docker build -t banda-ml-api .
```

```powershell
docker run --rm -p 8000:8000 --env-file .env banda-ml-api
```

Lalu buka `http://localhost:8000/health`. Jika ini berhasil, build di Render hampir pasti berhasil juga.

---

## Checklist selesai

- [ ] `render.yaml`, `ml/Dockerfile`, dan kode terbaru sudah di branch `ml` di GitHub
- [ ] Layanan `banda-ml-api` berstatus **Live**
- [ ] `<URL>/health` menampilkan semua `true`
- [ ] `<URL>/docs` bisa dibuka dan `/api/v1/predict` bisa dicoba
- [ ] URL dikirim ke tim Full-stack (`INTENT_API_URL`)
- [ ] README `ml/` bagian 10 berisi URL online
