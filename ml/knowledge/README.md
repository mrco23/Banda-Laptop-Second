# Knowledge base RAG

Dokumen Markdown di folder ini dipotong per heading, di-embed dengan Gemini, lalu dipakai
`POST /api/v1/answer` sebagai konteks jawaban.

- **Isi hanya fakta yang benar.** Gemini diminta menjawab dari dokumen ini, jadi informasi yang salah
  akan ikut terucap ke pembeli.
- Bagian yang masih berisi `[ISI ...]` **dilewati** saat ingest. Ganti dengan data toko yang sebenarnya.
- **Jangan** menulis harga atau stok unit di sini. Data itu dikirim Express dari database setiap request,
  supaya selalu terbaru.
- File yang namanya diawali `_` dan file `README.md` tidak ikut diindeks.

Setelah mengubah isi folder ini, jalankan dari folder `ml/`:

```powershell
python -m be.ingest
```

lalu restart server.
