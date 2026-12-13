# Banda Laptop Second — Frontend

React 19 + Vite + Tailwind CSS v4 + React Router (JavaScript). The design is ported from the Figma Make prototype.

## Menjalankan

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
npm run lint
```

## Halaman

| Route | Halaman |
| --- | --- |
| `/` | Beranda, katalog unit (filter, card Ready/Terjual), Tentang Kami |
| `/unit/:id` | Detail unit (misal `/unit/LP001`) + unit serupa |
| `/login` | Login admin (UI saja, belum ada autentikasi) |
| `/admin` | Dashboard: ringkasan, tabel unit, toggle status stok & tampil |
| `/admin/unit/baru`, `/admin/unit/:id/edit` | Form tambah/edit unit |
| `/admin/pengaturan` | Nomor WhatsApp penjual, reset data prototipe |

## Data

- `src/data/units.json` dibuat dari `Data Laptop.xlsx` (sheet `data inventoris final`), satu baris per unit fisik:

  ```bash
  python ../scripts/clean_dataset.py "<path>/Data Laptop.xlsx" src/data/units.json
  ```

- Selama backend belum ada, perubahan admin disimpan di `localStorage` browser (`src/store/UnitsContext.jsx`).
- `status_stok` (`ready`/`sold`) dan `aktif` (tampil di katalog atau tidak) adalah dua kolom terpisah.

## Struktur

```
src/
  components/   Icon, Logo, ProductCard, FilterMenu, ChatWidget, SiteLayout, admin/AdminLayout
  pages/        HomePage, UnitDetailPage, LoginPage, Admin*Page, NotFoundPage
  store/        UnitsContext (state unit + nomor WA)
  lib/          format (rupiah, link WA), useReveal (animasi scroll)
  index.css     Style dari Figma Make + tambahan (card terjual, halaman detail, admin)
```

## Belum tersambung

- Autentikasi admin dan proteksi route `/admin`.
- Chatbot (model intent + OpenAI): widget masih menampilkan balasan contoh.
- Upload foto unit (dataset belum punya foto, sehingga card menampilkan placeholder).
