# 05 — Ma'lumotlar modeli

Mantiqiy model. **Aniq sxema — `backend/migrations/001_init.sql`**; bu hujjat — niyat va invariantlar. Nomlar inglizcha, umumiy (vertikalga bog'lanmagan).

> **Amaldagi sxemaning bu hujjatdan farqlari (2026-12-02):**
> - Xizmatlar **ustaga tegishli** (`services.staff_id`): salon katalogi va `staff_services` jadvali yo'q. Sabab: ijara rejimida har usta o'z narxini o'zi belgilaydi. Shablonlar `service_templates` da.
> - `businesses`: `finance_mode` (`shared` / `rent` / `private`) qo'shilgan; `slug`, `organization_id`, `amenities`, `settings` hali yo'q; koordinata `lat`, `lng` (PostGIS emas); rasmlar `cover_url` + `photos` (jsonb), `business_media` jadvali yo'q; `business_hours` yo'q — salonning ochiqligi ustalar jadvalidan hisoblanadi.
> - `staff_members`: bron sozlamalari alohida ustunlarda (`slot_step_min`, `buffer_min`, `max_advance_days`, `auto_confirm`, `accepts_online`, `auto_no_show`), `rent_amount` (oylik ijara), `experience_years`.
> - `working_hours` (`start_min`, `end_min` — kun boshidan daqiqalar) va `time_off` (`kind`: break / day_off / blocked / finished).
> - `appointments`: `estimated_start` saqlanmaydi (hisoblanadi); qo'shilgan: `attendance` (unknown / asked / yes / no), `arrived_at`, `reminder_sent_at`, `arrival_prompt_sent_at`, `delay_notified_min`, `review_prompted_at`, `created_by`.
> - Yangi: `rent_payments` (ijara to'lovlari), `admins` (alohida jadval), `portfolio`. `sessions` foydalanuvchi yoki adminga bog'lanadi.
> - Hali yo'q: `devices`, `reports` (shikoyatlar), `expenses`, `subscriptions`, `notification_deliveries`, `app_config`, `client_staff_notes`.

Umumiy qoidalar: birlamchi kalit — UUID (v7); har jadvalda `created_at`, `updated_at`; o'chirish asosan yumshoq (`deleted_at`); vaqt — `timestamptz` (UTC); pul — `bigint`, so'mda; telefon — E.164.

## 1. Sxema (asosiy bog'lanishlar)

```
users ─┬─< staff_members >── businesses ──< business_media
       │        │                │
       │        │                ├──< business_hours
       │        │                └──< services ──> service_categories
       │        ├──< staff_services >── services
       │        ├──< staff_working_hours
       │        ├──< staff_time_off
       │        ├──< staff_portfolio
       │        └──< appointments >── users (client, nullable)
       │                  ├──< appointment_services
       │                  ├──< appointment_events
       │                  └──1 reviews
       ├──< favorites
       ├──< devices
       └──< notifications
```

## 2. Foydalanuvchilar

### `users`
| Maydon | Tur | Izoh |
|---|---|---|
| id | uuid | |
| phone | text, unique | E.164 |
| name | text | |
| avatar_url | text? | |
| locale | text | `uz` / `ru` |
| is_admin | bool | Platforma admini (yoki alohida `admins` jadvali) |
| status | enum | `active`, `blocked`, `deleted` |
| no_show_count_60d | int | Keshlangan hisob |
| booking_restricted_until | timestamptz? | |

Rol alohida maydon emas: foydalanuvchining `staff_members` yozuvi bo'lsa — u usta/ega.

### `otp_codes`
phone, code_hash, expires_at, attempts, consumed_at, ip, device_id. Kod ochiq holda saqlanmaydi.

### `sessions`
user_id, refresh_token_hash, device_id, app (`client`/`business`/`admin`), expires_at, revoked_at.

### `devices`
user_id, app, platform (`ios`/`android`), push_token, app_version, locale, last_seen_at.

## 3. Biznes

### `business_types`
Vertikal: `barbershop` (hozircha yagona faol), keyin `beauty_salon`, `nail_studio`, `spa`...
id, code, name_i18n (jsonb), is_active.

### `businesses`
| Maydon | Tur | Izoh |
|---|---|---|
| id | uuid | |
| type_id | fk | |
| organization_id | uuid? | Tarmoqlar uchun zaxira (Faza 3), hozir null |
| name | text | |
| slug | text, unique | Havola uchun |
| description | text? | |
| phone | text | |
| address | text | |
| landmark | text? | Mo'ljal — O'zbekistonda manzildan muhimroq |
| city, district | text / fk | |
| location | geography(Point) | GiST indeks |
| timezone | text | `Asia/Tashkent` |
| amenities | jsonb | Parkovka, karta qabul qilish... |
| status | enum | `draft`, `pending_review`, `active`, `rejected`, `suspended` |
| rejection_reason | text? | |
| rating_avg, rating_count | numeric, int | Keshlangan |
| settings | jsonb | Ruxsatlar: usta narxni o'zgartira oladimi va h.k. |

Mijozlarga faqat `status = active` ko'rinadi.

### `business_hours`
business_id, weekday (1–7), opens_at (time), closes_at (time), is_closed. Yarim tundan o'tish: `closes_at < opens_at` bo'lsa keyingi kunga o'tadi.

### `business_media`
business_id, url, thumb_url, sort_order, kind (`cover`, `gallery`).

## 4. Xodimlar

### `staff_members`
| Maydon | Tur | Izoh |
|---|---|---|
| id | uuid | |
| user_id | fk | |
| business_id | fk | |
| role | enum | `owner`, `staff`, (`receptionist`) |
| provides_services | bool | Ega o'zi ishlamasa — false |
| display_name | text | |
| bio | text? | |
| experience_since | date? | |
| avatar_url | text? | |
| status | enum | `invited`, `active`, `hidden`, `removed` |
| booking_settings | jsonb | `slot_step_min`, `buffer_min`, `min_lead_min`, `max_advance_days`, `auto_confirm`, `late_grace_min`, `accepts_online` |
| revenue_share | jsonb? | `{type: percent|rent, value}` — Faza 2 |
| rating_avg, rating_count | | Keshlangan |
| last_activity_at | timestamptz | "Ma'lumot eskirgan" qoidasi uchun |

Cheklov: `(user_id, business_id)` unique. Bitta foydalanuvchi bir necha biznesda ishlashi nazariy jihatdan mumkin, MVP da interfeys bittasini ko'rsatadi.

### `staff_invites`
business_id, code, phone?, role, expires_at, used_by, used_at.

### `staff_working_hours`
staff_id, weekday, starts_at, ends_at. Bir kunda bir necha oraliq bo'lishi mumkin (tushlik shu tarzda ifodalanadi: 09:00–13:00, 14:00–20:00).

### `staff_time_off`
staff_id, starts_at, ends_at (timestamptz), kind (`break`, `day_off`, `vacation`, `blocked`, `finished_early`), note. Tezkor tanaffus ham shu yerga yoziladi.

### `staff_portfolio`
staff_id, url, thumb_url, sort_order.

## 5. Xizmatlar

### `service_categories`
business_type_id, code, name_i18n, sort_order. Platforma boshqaradi (soch, soqol, bolalar, parvarish...).

### `service_templates`
Platforma tayyorlagan shablonlar — onboardingda tez to'ldirish uchun. category_id, name_i18n, default_duration_min, suggested_price?.

### `services`
Biznes katalogi.
| Maydon | Izoh |
|---|---|
| business_id, category_id | |
| name | Biznes tilida |
| description | |
| base_price | bigint |
| price_is_from | bool — "…dan boshlab" |
| base_duration_min | int |
| is_active | |
| sort_order | |

### `staff_services`
Qaysi usta qaysi xizmatni ko'rsatadi va o'z narxi/vaqti.
staff_id, service_id, price? (null → base), duration_min? (null → base), is_active.

## 6. Yozuvlar

### `appointments`
| Maydon | Tur | Izoh |
|---|---|---|
| id | uuid | |
| business_id, staff_id | fk | |
| client_user_id | fk? | Ko'chadan kirgan mijozda null |
| guest_name, guest_phone | text? | Ilovasiz mijoz uchun, ixtiyoriy |
| booked_for_name | text? | Boshqa odam uchun yozilganda |
| source | enum | `client_app`, `staff_walk_in`, `staff_manual`, `web`, `telegram` |
| status | enum | `03` hujjat, 3-bo'lim |
| scheduled_start, scheduled_end | timestamptz | |
| estimated_start | timestamptz? | Jonli taxmin |
| actual_start, actual_end | timestamptz? | |
| client_arrived_at | timestamptz? | |
| total_price | bigint | Reja (snapshot yig'indisi) |
| total_duration_min | int | |
| final_amount | bigint? | Haqiqatda to'langan |
| tip_amount | bigint? | |
| payment_method | enum? | `cash`, `card`, `transfer`, `online` |
| client_note | text? | |
| staff_note | text? | Faqat ustaga |
| cancel_reason | text? | |
| cancelled_late | bool | |
| idempotency_key | text? | unique (yaratuvchi bilan birga) |

Cheklov va indekslar:
- **Exclusion constraint** — faol statuslarda bitta ustaning oraliqlari kesishmaydi (`03`, 11-bo'lim).
- Partial unique: bitta ustada bitta `in_progress`.
- Indekslar: `(staff_id, scheduled_start)`, `(client_user_id, status)`, `(business_id, scheduled_start)`.
- Check: `scheduled_end > scheduled_start`.

### `appointment_services`
appointment_id, service_id, name_snapshot, price_snapshot, duration_snapshot. Yaratilgan paytdagi qiymatlar — keyin o'zgarmaydi.

### `appointment_events`
appointment_id, type (`created`, `status_changed`, `rescheduled`, `amount_changed`...), from_status, to_status, actor_user_id, actor_role, payload (jsonb), created_at. Faqat qo'shiladi, o'zgartirilmaydi.

## 7. Baholar

### `reviews`
| Maydon | Izoh |
|---|---|
| appointment_id | **unique** — bitta tashrif, bitta baho |
| client_user_id, staff_id, business_id | |
| rating | 1–5 |
| text | |
| tags | text[] |
| reply_text, replied_at | Usta javobi |
| status | `published`, `hidden`, `under_review` |

Invariant: faqat `appointments.status = completed` va `client_user_id` mavjud bo'lsa yaratiladi. `rating_avg` usta va biznesda qayta hisoblanadi (faqat `published`).

### `reports`
reporter_user_id, target_type (`review`, `business`, `staff`, `user`), target_id, reason, status, resolved_by, resolution.

## 8. Mijoz tomoni

### `favorites`
user_id, target_type (`staff`/`business`), target_id. Unique.

### `client_staff_notes` (Faza 2, mini-CRM)
staff_id (yoki business_id), client_user_id yoki guest_phone, note, is_blocked.

## 9. Moliya

### `expenses` (P1)
business_id, staff_id?, category (`rent`, `supplies`, `utilities`, `other`), amount, date, note.

Tushum alohida jadvalda saqlanmaydi — `appointments.final_amount` dan hisoblanadi (`status = completed`). Hisobotlar — agregat so'rovlar; sekinlashsa kunlik yig'ma jadval (`daily_staff_stats`) qo'shiladi.

### `subscriptions`, `subscription_payments` (monetizatsiya yoqilganda)
business_id, plan, status, current_period_end, seats.

## 10. Bildirishnomalar

### `notifications`
user_id, type, title, body, data (jsonb — qaysi ekranga o'tish), read_at.

### `notification_deliveries`
notification_id, channel (`push`, `sms`, `telegram`), status, error, sent_at.

## 11. Platforma

### `admin_audit_log`
admin_user_id, action, target_type, target_id, payload, ip, created_at.

### `app_config`
Kalit-qiymat: minimal ilova versiyasi, funksiya bayroqlari, standart sozlamalar.

## 12. Muhim invariantlar (kodda va testda himoyalanadi)

1. Bitta ustaning faol yozuvlari vaqt bo'yicha kesishmaydi.
2. Bitta ustada bir vaqtda ko'pi bilan bitta `in_progress`.
3. Yozuvdagi narx va davomiylik — yaratilgan paytdagi snapshot.
4. Baho — faqat tugallangan, ro'yxatdan o'tgan mijozli tashrifga, bittadan.
5. Tugallangan statuslar o'zgarmaydi (qisqa "qaytarish" oynasidan tashqari).
6. Mijozga faqat `active` biznes va `active` usta ko'rinadi.
7. Biznesda kamida bitta `owner` bor.
8. Xodim faqat o'z biznesining ma'lumotlariga kira oladi; `staff` — faqat o'z yozuvlari va moliyasiga (ega boshqacha sozlamagan bo'lsa).
9. Akkaunt o'chirilganda: `users` shaxsiy maydonlari tozalanadi, yozuvlar va baholar anonim holda qoladi.
