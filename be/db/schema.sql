-- Banda Laptop Second: database schema (PostgreSQL / Supabase).
-- Final state of the former Alembic migrations. Run once in the Supabase SQL Editor
-- on a NEW project only; an existing database already has these tables.

create extension if not exists vector;

create table if not exists admins (
  id            serial primary key,
  email         varchar(255) not null unique,
  password_hash varchar(255) not null,
  created_at    timestamptz  not null default now()
);

create table if not exists products (
  id              serial primary key,
  unit_code       varchar(20)    not null unique,
  name            varchar(255)   not null,
  brand           varchar(100)   not null,
  price           numeric(12, 2) not null,
  processor       varchar(150)   not null,
  ram             varchar(50)    not null,
  storage         varchar(100)   not null,
  gpu             varchar(150),
  screen_size     varchar(50),
  condition_grade varchar(50),
  description     text,
  stock_status    varchar(20)    not null default 'ready',
  is_available    boolean        not null default true,
  embedding       vector(768),
  created_at      timestamptz    not null default now(),
  updated_at      timestamptz    not null default now()
);
create index if not exists ix_products_brand on products (brand);
create index if not exists ix_products_name  on products (name);

create table if not exists product_images (
  id           serial primary key,
  product_id   integer      not null references products (id) on delete cascade,
  image_url    text         not null,
  storage_path varchar(255) not null,
  is_primary   boolean      not null default false,
  sort_order   integer      not null default 0,
  created_at   timestamptz  not null default now()
);
create index if not exists ix_product_images_product_id on product_images (product_id);

create table if not exists store_settings (
  id              serial primary key,
  whatsapp_number varchar(30) not null,
  updated_at      timestamptz not null default now()
);
