# Banda Laptop Second API (Express)

REST backend for the catalog, admin panel, and chatbot. Built with **Express 5** and
**Supabase** (`@supabase/supabase-js` for both Postgres and Storage).
Migrated from FastAPI with the same API contract, so the frontend needs no changes.

## Setup

```bash
cd be
npm install
cp .env.example .env   # fill in the Supabase URL/key and JWT secret
npm run dev            # http://localhost:8000 (auto-restart)
# or: npm start
```

New Supabase project? Run `db/schema.sql` once in the SQL Editor, create a **public**
Storage bucket named `product-images`, then run `npm run seed`.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/` | – | Health check |
| POST | `/api/v1/auth/login` | – | Admin login, returns a JWT |
| GET | `/api/v1/auth/me` | Bearer | Current admin profile |
| GET | `/api/v1/products` | – | Catalog (`search`, `merek`, `status_stok`, `max_harga`, `include_inactive`) |
| GET | `/api/v1/products/:unitCode` | – | Unit detail |
| POST | `/api/v1/products` | Bearer | Create a unit |
| PUT | `/api/v1/products/:unitCode` | Bearer | Partially update a unit |
| DELETE | `/api/v1/products/:unitCode` | Bearer | Delete a unit and its photos |
| POST | `/api/v1/products/:unitCode/images` | Bearer | Upload photos (multipart `files`, JPG/PNG/WEBP, max 5 MB each) |
| PUT | `/api/v1/products/:unitCode/images/reorder` | Bearer | Reorder photos (`{ image_ids: [...] }`, the first becomes primary) |
| DELETE | `/api/v1/products/:unitCode/images/:imageId` | Bearer | Delete one photo |
| GET | `/api/v1/settings` | – | Store WhatsApp number |
| PUT | `/api/v1/settings` | Bearer | Update the WhatsApp number (`62xxxxxxxxxx`) |
| POST | `/api/v1/chat` | – | Chatbot: `{ message, riwayat? }` → `{ reply, recommended_units, wa_number, intent, perlu_penjual, fallback }` |

Errors use `{ "detail": "..." }`. Validation errors are `422` with `{ "detail": [ ... ] }`.

### Chatbot

`/api/v1/chat` calls the FastAPI service in `ml/be` at `INTENT_API_URL` (`INTENT_API_TIMEOUT_MS` per call, default 20000):

1. `POST /api/v1/predict` classifies the intent. If `ragu` is true, the bot asks a clarifying question.
2. `rekomendasi`, `tanya_spesifikasi`, `tanya_kondisi` go through RAG: `/api/v1/extract` turns the question into
   criteria (budget, brand, RAM, ...), Express queries ready units in Supabase (relaxing criteria when nothing
   matches), then `/api/v1/answer` (Gemini) writes the reply and picks `unit_ids` for the product cards.
3. `tanya_harga`, `tanya_ketersediaan` use keyword search on all active units (sold ones included). If the best matches are ready they are listed; if they are all sold the reply says so and offers similar ready units. RAG answers instead when nothing matches or some words of the message match no unit (e.g. "baterai Latitude 5320 masih awet?").
4. Other intents (`sapaan`, `info_toko`, `minta_kontak_penjual`, `di_luar_konteks`, ...) get a fixed reply.

`riwayat` (optional, `[{ peran: "pembeli" | "asisten", teks }]`, oldest first) gives context for follow-up questions;
the last 6 turns are forwarded. If the ML service is unreachable, times out or returns an error (e.g. Gemini quota),
the endpoint falls back to keyword search and returns `fallback: true`, `intent: null`.
If only `/api/v1/answer` fails (e.g. Gemini busy, 503) after `/extract` found candidates, the reply lists the
closest ready units from Supabase with their cards and `perlu_penjual: true`, returning `fallback: true` with the
intent kept.

## Structure

Request flow: `routes` → `controllers` → `repositories` → Supabase.

```
src/
  server.js            # entry point (listen)
  app.js               # express app, middleware, routers
  config/env.js        # environment variables
  routes/              # URL + middleware wiring only (auth, products, settings, chat)
  controllers/         # request handling: read input, call repositories, send response
  repositories/        # data access: all database queries per table (admins, products, product_images, store_settings)
  services/            # non-DB helpers: password/JWT (authService), Supabase Storage (storageService),
                       #   ML API client (mlService), chatbot pipeline (chatService)
  middleware/          # requireAdmin (JWT), validate (Joi), error handler
  lib/                 # supabase client, Joi schemas, serializers, HttpError
scripts/seed.js        # seed the admin, settings, and products
db/schema.sql          # database schema
```
