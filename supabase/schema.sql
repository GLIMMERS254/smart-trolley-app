create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('customer', 'merchant', 'admin')),
  full_name text not null,
  phone text not null,
  email text not null,
  security_pin_hash text not null,
  wallet_balance_kes numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  business_name text not null,
  area text not null,
  pinned_address text not null,
  category text not null,
  kra_pin text,
  kyc_doc_type text not null check (kyc_doc_type in ('sole_no_docs', 'bn2', 'cr12', 'county_permit')),
  is_open boolean not null default true,
  opens_at text not null default '08:00 AM',
  closes_at text not null default '08:00 PM',
  delivery_cost_bearer text not null default 'buyer' check (delivery_cost_bearer in ('buyer', 'seller')),
  delivery_fee_kes numeric(10, 2) not null default 150,
  rating_avg numeric(3, 2) not null default 5.00,
  review_count integer not null default 0,
  trial_ends_at timestamptz not null default (now() + interval '30 days'),
  locked_escrow_kes numeric(12, 2) not null default 0,
  cleared_balance_kes numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  category text not null default 'General',
  price_kes numeric(12, 2) not null check (price_kes > 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  max_discount_percent integer not null default 0,
  image_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('buyer', 'seller')),
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.escrow_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  shop_id uuid not null references public.shops(id),
  buyer_id uuid not null references public.profiles(id),
  items_json jsonb not null,
  items_subtotal_kes numeric(12, 2) not null,
  delivery_fee_kes numeric(12, 2) not null default 0,
  escrow_protection_fee_kes numeric(12, 2) not null default 0,
  buyer_paid_total_kes numeric(12, 2) not null,
  seller_net_payout_kes numeric(12, 2) not null,
  delivery_location text not null,
  arrival_phone text not null,
  status text not null default 'NEW_PAID_ORDER',
  inspection_expires_at timestamptz,
  created_at timestamptz not null default now()
);