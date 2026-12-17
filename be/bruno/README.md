# Bruno API tests

Koleksi [Bruno](https://www.usebruno.com/) untuk menguji semua endpoint backend.

| Folder | Isi |
|---|---|
| `01 Health` | `GET /` dan route yang tidak ada (404) |
| `02 Auth` | login (salah, tidak valid, berhasil), `GET /api/v1/auth/me` dengan/tanpa token |
| `03 Catalog` | daftar produk, filter, query tidak valid, detail, 404 |
| `04 Admin Products` | siklus penuh unit uji: buat, duplikat (409), ubah, upload 2 foto, urutkan ulang, hapus foto utama, hapus unit |
| `05 Settings` | baca dan ubah nomor WhatsApp (nomor asli ditulis kembali, jadi tidak berubah) |
| `06 Chat` | sapaan, tanya harga, unit yang sudah terjual, rekomendasi dengan `riwayat` (RAG/Gemini, bisa beberapa detik), tanpa kecocokan, pesan kosong dan `riwayat` tidak valid (422). Test intent hanya diperiksa ketika `fallback` false (`intent` null hanya pada fallback kata kunci; saat Gemini gagal di `/answer`, `fallback` true tetapi `intent` tetap terisi); untuk menguji fallback, jalankan backend dengan `INTENT_API_URL` yang tidak bisa dihubungi |

Semua data yang dibuat `04 Admin Products` (unit `BRU…` dan fotonya di Storage) dihapus lagi di akhir folder itu.

## Menjalankan

1. Jalankan backend: `npm run dev` di folder `be` (port diambil dari `PORT` di `.env`; environment `local` memakai `http://localhost:3000`).
2. `adminPassword` adalah variabel rahasia: tidak disimpan di file ini.
   - **Bruno app:** buka koleksi, pilih environment `local`, isi `adminPassword`.
   - **CLI:** dari folder `be/bruno`:

```powershell
npx @usebruno/cli run --env local --env-var adminPassword=PASSWORD_ADMIN
```

Jalankan seluruh koleksi sekaligus: request admin memakai `{{accessToken}}` yang disimpan oleh `02 Auth/Login`.
