create extension if not exists btree_gist;
create extension if not exists pgcrypto;

create table users (
  id uuid primary key default gen_random_uuid(),
  phone text not null unique,
  name text not null default '',
  avatar_url text,
  locale text not null default 'uz',
  status text not null default 'active' check (status in ('active','blocked','deleted')),
  created_at timestamptz not null default now()
);

create table admins (
  id uuid primary key default gen_random_uuid(),
  login text not null unique,
  password_hash text not null,
  name text not null default '',
  created_at timestamptz not null default now()
);

create table otp_codes (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on otp_codes (phone, created_at desc);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references users(id),
  admin_id uuid references admins(id),
  token_hash text not null unique,
  app text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  check ((user_id is null) <> (admin_id is null))
);

create table businesses (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'barbershop',
  name text not null,
  description text not null default '',
  phone text not null default '',
  address text not null default '',
  landmark text not null default '',
  city text not null default 'Toshkent',
  lat double precision not null,
  lng double precision not null,
  timezone text not null default 'Asia/Tashkent',
  cover_url text,
  photos jsonb not null default '[]',
  status text not null default 'pending_review' check (status in ('pending_review','active','rejected','suspended')),
  rejection_reason text,
  finance_mode text not null default 'private' check (finance_mode in ('shared','rent','private')),
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  created_by uuid references users(id),
  created_at timestamptz not null default now()
);
create index on businesses (status);

create table staff_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  business_id uuid not null references businesses(id),
  role text not null default 'staff' check (role in ('owner','staff')),
  provides_services boolean not null default true,
  display_name text not null,
  bio text not null default '',
  avatar_url text,
  experience_years int,
  status text not null default 'active' check (status in ('active','hidden','removed')),
  slot_step_min int not null default 30 check (slot_step_min between 5 and 240),
  buffer_min int not null default 0 check (buffer_min between 0 and 60),
  max_advance_days int not null default 14 check (max_advance_days between 0 and 90),
  auto_confirm boolean not null default true,
  accepts_online boolean not null default true,
  auto_no_show boolean not null default true,
  rent_amount bigint,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  last_activity_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, business_id)
);
create index on staff_members (business_id);

create table staff_invites (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  code text not null unique,
  created_by uuid not null references users(id),
  expires_at timestamptz not null,
  used_by uuid references users(id),
  used_at timestamptz,
  created_at timestamptz not null default now()
);

-- weekday: 1 = dushanba ... 7 = yakshanba. Daqiqalar biznesning mahalliy vaqtida.
create table working_hours (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff_members(id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_min int not null check (start_min between 0 and 1439),
  end_min int not null check (end_min between 1 and 1560),
  check (end_min > start_min)
);
create index on working_hours (staff_id);

create table time_off (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff_members(id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  kind text not null check (kind in ('break','day_off','blocked','finished')),
  note text not null default '',
  created_at timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index on time_off (staff_id, starts_at);

create table service_templates (
  id uuid primary key default gen_random_uuid(),
  name_uz text not null,
  name_ru text not null,
  duration_min int not null,
  price bigint not null,
  sort int not null default 0
);

create table services (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff_members(id) on delete cascade,
  name text not null,
  price bigint not null check (price >= 0),
  duration_min int not null check (duration_min between 5 and 600),
  is_active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index on services (staff_id);

create table appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  staff_id uuid not null references staff_members(id),
  client_user_id uuid references users(id),
  guest_name text not null default '',
  guest_phone text,
  source text not null check (source in ('client_app','staff_walk_in','staff_manual')),
  status text not null check (status in ('pending','confirmed','in_progress','completed','cancelled_by_client','cancelled_by_staff','rejected','expired','no_show')),
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  actual_start timestamptz,
  actual_end timestamptz,
  arrived_at timestamptz,
  total_price bigint not null default 0,
  total_duration_min int not null,
  final_amount bigint,
  payment_method text check (payment_method in ('cash','card','transfer')),
  client_note text not null default '',
  cancel_reason text,
  attendance text not null default 'unknown' check (attendance in ('unknown','asked','yes','no')),
  reminder_sent_at timestamptz,
  arrival_prompt_sent_at timestamptz,
  delay_notified_min int not null default 0,
  review_prompted_at timestamptz,
  idempotency_key text,
  created_by uuid references users(id),
  created_at timestamptz not null default now(),
  check (scheduled_end > scheduled_start),
  -- Bitta ustaning faol yozuvlari vaqt bo'yicha kesishmaydi (yakuniy kafolat)
  constraint appointments_no_overlap exclude using gist (
    staff_id with =,
    tstzrange(scheduled_start, scheduled_end, '[)') with &&
  ) where (status in ('pending','confirmed','in_progress'))
);
create unique index appointments_one_in_progress on appointments (staff_id) where status = 'in_progress';
create unique index appointments_idem on appointments (created_by, idempotency_key) where idempotency_key is not null;
create index on appointments (staff_id, scheduled_start);
create index on appointments (client_user_id, scheduled_start desc);
create index on appointments (status, scheduled_start);

create table appointment_services (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  service_id uuid references services(id) on delete set null,
  name text not null,
  price bigint not null,
  duration_min int not null
);
create index on appointment_services (appointment_id);

create table appointment_events (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null references appointments(id) on delete cascade,
  type text not null,
  from_status text,
  to_status text,
  actor_id uuid,
  actor_role text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on appointment_events (appointment_id, created_at);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid not null unique references appointments(id),
  client_user_id uuid not null references users(id),
  staff_id uuid not null references staff_members(id),
  business_id uuid not null references businesses(id),
  rating smallint not null check (rating between 1 and 5),
  text text not null default '',
  reply_text text,
  replied_at timestamptz,
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index on reviews (staff_id, created_at desc);

create table favorites (
  user_id uuid not null references users(id),
  staff_id uuid not null references staff_members(id),
  created_at timestamptz not null default now(),
  primary key (user_id, staff_id)
);

create table portfolio (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references staff_members(id) on delete cascade,
  url text not null,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id),
  type text not null,
  title text not null,
  body text not null default '',
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on notifications (user_id, created_at desc);

create table rent_payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references businesses(id),
  staff_id uuid not null references staff_members(id),
  period date not null,
  amount bigint not null check (amount > 0),
  note text not null default '',
  paid_at timestamptz not null default now(),
  created_by uuid not null references users(id)
);
create index on rent_payments (business_id, period);

create table admin_audit_log (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references admins(id),
  action text not null,
  target_type text not null,
  target_id text not null,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
