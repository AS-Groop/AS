# 09 — Kod bilan ishlash

Bu hujjat yangi sessiyada (yoki yangi dasturchi) loyihani tez tushunib, davom ettirishi uchun.

## 1. Talablar va ishga tushirish

- Node.js 22+ (ishlab chiqilgan: 26), pnpm 11. Boshqa hech narsa shart emas — PostgreSQL ishlab chiqishda `embedded-postgres` paketi orqali o'zi ishga tushadi.

```bash
pnpm install
pnpm dev            # http://localhost:5171 (mijoz), :5172 (biznes), :5173 (admin), :4100 (API)
```

Telefonda sinash: kompyuter va telefon bitta Wi-Fi da bo'lsa, `http://<kompyuter-IP>:5171`. Ilovalar API manzilini o'zi topadi (shu host, 4100-port); boshqa manzil kerak bo'lsa `VITE_API_URL`.

### Muhit o'zgaruvchilari (backend)

| O'zgaruvchi | Standart | Izoh |
|---|---|---|
| `PORT` | 4100 | |
| `DATABASE_URL` | bo'sh | Bo'sh bo'lsa ichki PostgreSQL. **Productionda majburiy.** |
| `EMBEDDED_PG_PORT` | 54329 | Ichki baza porti |
| `ADMIN_LOGIN`, `ADMIN_PASSWORD` | `admin` / `admin12345` | Birinchi admin faqat baza bo'sh bo'lganda yaratiladi |
| `SEED_DEMO` | dev: 1, prod: 0 | Namunaviy salonlar |
| `NODE_ENV` | — | `production` da kirish kodi javobda qaytarilmaydi |

### Sinov akkauntlari (namunaviy ma'lumotlar)

Parol yo'q: telefon raqam kiritiladi, kod ekranda ("Sinov rejimi. Kod: …") va server jurnalida ko'rinadi. Faqat admin login/parol bilan kiradi: `admin` / `admin12345`.

`pnpm db:demo` — namunaviy ma'lumotlarni qaytadan yaratadi (16 salon, 35 usta, 40 mijoz, ~1700 yozuv; admin va shablonlardan boshqa hamma narsa o'chiriladi). "Bugungi" navbatlar buyruq ishga tushgan paytga nisbatan quriladi, shuning uchun ertasi kuni eskiradi — qayta ishga tushiring. Generator: `backend/src/demo.ts`.

**Biznes ilovasi** — `+998 90 000 00 NN`:

| NN | Kim | Salon (rejim) | Bugungi holat |
|---|---|---|---|
| 01 | Ega + usta | Barber House (`shared`) | Band, navbatda 3 kishi + ilovadan bron |
| 02 | Usta | Barber House | Bo'sh; qo'lda tasdiqlash yoqilgan — tasdiq kutayotgan yozuvlar (15 daqiqada muddati o'tadi) |
| 03 | Usta | Barber House | Tanaffusda |
| 04 | Ega + usta | Old School Barbershop (`rent`) | Band, xizmat cho'zilgan — keyingi mijoz kelib kutmoqda; ijara to'lovlari bor |
| 05, 06 | Usta | Old School Barbershop | 05 — ishni erta tugatgan; 06 — bo'sh |
| 07 | Yakka usta | Usta Aziz (`private`) | Band |
| 08, 09 | Ega, usta | Gentlemen's Club (`shared`) | |
| 10, 11 | Ega, usta | Fade Zone (`rent`) | 10 — onlayn yozuv o'chirilgan |
| 12–15 | Ega + 3 usta | Chorsu Barber (`rent`) | |
| 16–18 | Ega + 2 usta | Kings Barbershop (`shared`) | 17 — mijozlardan yashirilgan usta |
| 19–20 | | Bro's Cut (`private`) | |
| 21–23 | | Sharq Sartaroshxonasi (`rent`) | |
| 24–25 | | Top Fade Studio (`shared`) | |
| 26 | Yakka usta | Usta Rahim (`private`) | |
| 27–29 | | Blade & Comb (`shared`) | |
| 30–31, 32 | | Yangi Avlod Barber, Style Men | **Moderatsiyada** |
| 33 | | Test Salon 123 | **Rad etilgan** |
| 34–35 | | Golden Scissors | **To'xtatilgan** |

Ustalar holati har 6 tadan takrorlanadi: band + navbat → bo'sh + tasdiq kutmoqda → tanaffus → cho'zilgan xizmat → erta tugatgan → bo'sh.

**Mijoz ilovasi** — `+998 91 000 00 NN` (01–40):

| NN | Kim |
|---|---|
| 01 | Akmal — asosiy sinov mijozi: bugungi bron ("Kelasizmi?" so'rovi bilan), ertangi bron, tarix, baholanmagan tashriflar, sevimlilar, bildirishnomalar |
| 06 | G'ayrat — 3 marta kelmagan: faqat bugungi kunga yozila oladi |
| 40 | Ulug'bek — admin tomonidan bloklangan |
| qolganlari | Oddiy mijozlar, tarix va baholar bilan |

Istalgan boshqa raqam bilan kirilsa yangi foydalanuvchi yaratiladi.

## 2. Kod xaritasi

```
backend/
  migrations/001_init.sql     Baza sxemasi (aniq haqiqat manbai)
  src/
    main.ts                   Kirish nuqtasi: baza → migratsiya → seed → server → fon vazifalari
    app.ts                    Fastify: CORS, xato formati, /upload, /events (SSE), yo'llarni ulash
    config.ts                 Sozlamalar va NAVBAT QOIDALARI raqamlari (config.rules)
    db.ts                     pg Pool, db.q / db.one / tx()
    embedded.ts               Ishlab chiqish uchun ichki PostgreSQL (UTF-8 bilan)
    auth.ts                   Sessiya tokenlari, requireUser / requireMember / requireOwner / requireAdmin
    errors.ts                 AppError (status, code, message)
    domain/schedule.ts        SOF mantiq: oraliqlar, slotlar, taxminiy vaqt (ETA), navbat zanjiri  ← testlangan
    domain/tz.ts              Vaqt mintaqasi yordamchilari
    services/schedule.ts      Usta jadvalini bazadan yuklash, bo'sh vaqtlar, jonli holat (computeLive)
    services/appointments.ts  Yozuv yaratish, status o'tishi (transition), DTO, reyting
    services/catalog.ts       Mijozga ko'rinadigan salon/usta kartochkalari
    services/notify.ts        Bildirishnoma matnlari (uz/ru), hodisalar shinasi (SSE uchun)
    routes/auth.ts            /auth/*, /me
    routes/client.ts          Mijoz: qidiruv, usta sahifasi, slotlar, yozilish, baho, sevimlilar
    routes/biz.ts             Biznes: onboarding, kun, yozuv amallari, jadval, hisobot, jamoa, ijara
    routes/admin.ts           Admin: statistika, moderatsiya, bloklash, audit
    jobs.ts                   Fon vazifalari (har 30 s): eslatma, kelmaganni bekor qilish, kechikish, baho taklifi
    seed.ts                   Admin, xizmat shablonlari, namunaviy salonlar
  scripts/smoke.ts            To'liq oqim sinovi (ishlab turgan serverga)
packages/shared/src/types.ts  API tiplari — backend va ilovalar o'rtasidagi shartnoma
packages/ui/src/
  theme.css                   Dizayn tokenlari (yorug' + qorong'i)
  api.ts                      createApi: fetch o'rami, token, yuklash, SSE manzili
  i18n.ts                     createI18n({ uz, ru }), til almashtirish
  format.ts                   Pul, vaqt, sana, masofa, telefon formatlari (Toshkent vaqti)
  components.tsx              Button, Card, Sheet, Field, Input, Badge, Avatar, Stars, toast, ImagePicker …
  domain.tsx                  LiveBadge, StatusBadge, liveSummary, useEvents (SSE), useTick, useGeo
  map.tsx                     MapView, MapPicker (Leaflet + OpenStreetMap)
  login.tsx                   PhoneLogin, LocaleSwitch
apps/{client,business,admin}/src/   Har ilova: api.ts, i18n.ts, App.tsx, pages/, components/
```

## 3. Texnologiyalar va nega

| Qatlam | Tanlov | Sabab |
|---|---|---|
| Ilovalar | React 19 + Vite + TypeScript + Tailwind v4 | Veb sifatida darhol sinaladi; Telegram Mini App aynan veb; mobil uchun Capacitor bilan o'raladi |
| Holat | TanStack Query | Server holati keshi, qayta so'rash, invalidatsiya |
| Server | Fastify 5 + zod | Yengil, tez; kiruvchi ma'lumot sxema bilan tekshiriladi |
| Baza | PostgreSQL + `btree_gist` | Exclusion constraint — ikki marta bron himoyasi |
| So'rovlar | Oddiy SQL (`pg`) | ORM yo'q: constraint va agregatlar uchun SQL baribir kerak, bog'liqlik kam |
| Jonli yangilanish | Server-Sent Events | WebSocket'dan sodda; hodisa faqat "qayta so'ra" signali |
| Xarita | Leaflet + OpenStreetMap | Kalit talab qilmaydi. Yandex/2GIS ga o'tish — faqat `packages/ui/src/map.tsx` |
| Ishga tushirish | `tsx` | TypeScript'ni yig'masdan ishlatadi |

Dastlabki tavsiyadan (Flutter + NestJS) farqi va sababi: `docs/08`, qarorlar jurnali.

## 4. API (qisqacha)

Asos: `/v1`. Xato formati: `{ code, message }`. Autentifikatsiya: `Authorization: Bearer <token>`. Aniq shakllar — `packages/shared/src/types.ts`.

**Umumiy**
- `POST /auth/request-code {phone}` → `{ok, devCode?}` · `POST /auth/verify {phone, code, app}` → `AuthResult`
- `GET|PATCH|DELETE /me` · `POST /auth/logout`
- `POST /upload` (multipart, rasm) → `{url}` · `GET /events?staff=id,id&token=` (SSE)
- `GET /notifications` → `{items, unread}` · `POST /notifications/read`

**Mijoz** (ko'rish — kirishsiz)
- `GET /businesses?lat&lng&q&sort&openNow` · `GET /businesses/:id`
- `GET /staff?lat&lng&q&sort&freeNow&favorites` · `GET /staff/:id` · `GET /staff/:id/slots?date&serviceIds`
- `POST /appointments {staffId, serviceIds, start: ISO | 'nearest', note}` (+ `Idempotency-Key`)
- `GET /me/appointments` · `GET /appointments/:id` · `POST /appointments/:id/cancel`
- `POST /appointments/:id/attendance {coming}` — "kelaman / kelmayman"
- `POST /appointments/:id/review {rating, text}` · `PUT|DELETE /favorites/:staffId`

**Biznes** (`/biz/*`, a'zolik talab qilinadi)
- `GET /biz/me` → `{membership | null}` · `GET /biz/templates`
- `POST /biz/businesses` (yangi salon) · `POST /biz/join {code, displayName}`
- `PATCH /biz/business` (ega) · `PATCH /biz/profile` (profil + bron sozlamalari)
- `GET|POST /biz/services`, `PATCH|DELETE /biz/services/:id` · `GET|PUT /biz/hours`
- `POST /biz/time-off` (tanaffus / dam / blok / "tugatdim"), `DELETE /biz/time-off/:id`
- `GET /biz/day?date` → `BizDay` · `GET /biz/slots?date&durationMin&excludeId`
- `POST /biz/appointments {serviceIds | durationMin+price, start: 'now' | 'nearest' | ISO, guestName, guestPhone, squeeze}`
- `POST /biz/appointments/:id/{confirm|reject|arrived|start|complete|no-show|cancel|ask|reschedule}`
- `GET /biz/reports?from&to&scope=me|all` · `GET /biz/team`, `POST /biz/invites`, `PATCH /biz/team/:id`
- `GET|POST /biz/rent`, `DELETE /biz/rent/:id` · `GET /biz/reviews`, `POST /biz/reviews/:id/reply`
- `GET|POST /biz/portfolio`, `DELETE /biz/portfolio/:id`

**Admin** (`/admin/*`)
- `POST /admin/login` · `GET /admin/me` · `GET /admin/stats`
- `GET /admin/businesses?status&q` · `POST /admin/businesses/:id/status {status, reason}`
- `GET /admin/users?q` · `POST /admin/users/:id/status` · `GET /admin/appointments?status&businessId`
- `GET /admin/reviews` · `POST /admin/reviews/:id/status` · `GET /admin/audit`

## 5. Tez-tez uchraydigan ishlar

**Yangi endpoint:** `packages/shared/src/types.ts` ga tip → `backend/src/routes/*.ts` ga yo'l (kirishni zod bilan tekshir, ruxsatni `require*` bilan) → smoke testga qadam → ilovada chaqiruv → `docs/09` API ro'yxati.

**Bazani o'zgartirish:** `backend/migrations/002_nom.sql` yarating (mavjud faylni tahrirlamang — u allaqachon qo'llangan). Server keyingi ishga tushishda qo'llaydi.

**Navbat qoidasi raqamini o'zgartirish** (eslatma vaqti, kechikish chegarasi va h.k.): `backend/src/config.ts` → `rules`. `docs/03` ni ham yangilang.

**Yangi bildirishnoma:** `services/notify.ts` dagi `M` lug'atiga uz/ru matn → `notifyUser(db, userId, 'kalit', params, data)`.

**Yangi matn (UI):** ilovaning `i18n.ts` lug'atiga `uz` va `ru` kalitlari.

**Yangi status o'tishi:** faqat `transition()` orqali (ruxsat etilgan boshlang'ich statuslar bilan) — u jurnalga (`appointment_events`) ham yozadi. Keyin `announce(row)`.

## 6. Sinov

- `pnpm test` — `domain/schedule.test.ts`: slotlar, ETA, zanjir, vaqt mintaqasi. Navbat mantig'iga tegsangiz, avval shu yerga holat qo'shing.
- `pnpm --filter @as/backend smoke` — server ishlab turganda: kirish → salon yaratish → moderatsiya → jamoa/ijara → ko'chadan mijoz → yozilish va ikki marta bron himoyasi → vaqtni surish → kelish tasdig'i → tugatish → baho → hisobot → admin. Har safar yangi tasodifiy raqamlar ishlatadi, bazani buzmaydi (lekin "Sinov Salon" yozuvlari qoladi).
- Ilovalar uchun avtomatik UI testlar hali yo'q.

## 7. Ma'lum cheklovlar va qilinmagan ishlar

Chiqarishdan oldin hal qilinishi shart:
1. **SMS yuborilmaydi.** `routes/auth.ts` da `TODO(SMS)` — provayder ulanishi kerak (`docs/08`, S-7). Hozir kod faqat sinov rejimida ko'rinadi.
2. **Push bildirishnoma yo'q.** Bildirishnomalar faqat ilova ochiq bo'lganda (SSE + ro'yxat) ko'rinadi. Eslatma va "kelasizmi?" so'rovi yopiq ilovaga yetib bormaydi → Telegram bot yoki push shart (platforma qaroriga bog'liq, S-15).
3. **Rasmlar lokal diskda** (`backend/uploads/`). Productionda S3-mos omborga ko'chirish kerak.
4. **Rate limiting faqat kod so'rashda.** Boshqa endpointlarga umumiy cheklov qo'yilmagan.
5. **Admin kirishida ikki bosqichli tekshiruv yo'q**, parol o'zgartirish interfeysi yo'q.
6. **Fon vazifalari jarayon ichida** — bir nechta server nusxasi ishga tushsa takrorlanadi. Masshtablashda navbatga (BullMQ) ko'chiriladi; SSE shinasi ham Redis pub/sub ga.
7. **Xarita — OpenStreetMap**; mahalliy manzillar aniqligi uchun Yandex/2GIS ko'rib chiqiladi (S-8).
8. **Geo-qidiruv oddiy formula bilan** (PostGIS yo'q) — bir necha ming salongacha yetarli.
9. Foydalanish shartlari va maxfiylik siyosati matnlari yo'q.
10. Ilovalar uchun UI testlar, CI, deploy skriptlari yo'q.

Keyingi bosqich funksiyalari (`docs/02` da P1): shikoyat tizimi, mijozning o'zi vaqtni ko'chirishi, "istalgan usta", xarajatlar hisobi, mijozlar bazasi, shaxsiy havola/QR, oflayn chidamlilik.
