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
| POST | `/api/auth/login` | – | Admin login, returns a JWT |
| GET | `/api/auth/me` | Bearer | Current admin profile |
| GET | `/api/products` | – | Catalog (`search`, `merek`, `status_stok`, `max_harga`, `include_inactive`) |
| GET | `/api/products/:unitCode` | – | Unit detail |
| POST | `/api/products` | Bearer | Create a unit |
| PUT | `/api/products/:unitCode` | Bearer | Partially update a unit |
| DELETE | `/api/products/:unitCode` | Bearer | Delete a unit and its photos |
| POST | `/api/products/:unitCode/images` | Bearer | Upload photos (multipart `files`, JPG/PNG/WEBP, max 5 MB each) |
| PUT | `/api/products/:unitCode/images/reorder` | Bearer | Reorder photos (`{ image_ids: [...] }`, the first becomes primary) |
| DELETE | `/api/products/:unitCode/images/:imageId` | Bearer | Delete one photo |
| GET | `/api/settings` | – | Store WhatsApp number |
| PUT | `/api/settings` | Bearer | Update the WhatsApp number (`62xxxxxxxxxx`) |
| POST | `/api/chat` | – | Chatbot (keyword fallback until the ML pipeline is connected) |

Errors use `{ "detail": "..." }`. Validation errors are `422` with `{ "detail": [ ... ] }`.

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
  services/            # non-DB helpers: password/JWT (authService), Supabase Storage (storageService)
  middleware/          # requireAdmin (JWT), validate (zod), error handler
  lib/                 # supabase client, zod schemas, serializers, HttpError
scripts/seed.js        # seed the admin, settings, and products
db/schema.sql          # database schema
```
