# 04 — Arxitektura va texnologiyalar

> **Holat (2026-12-02): birinchi versiya boshqa stekda qurilgan.** Egasi "avval uchala ilovani sinab ko'ramiz, mobil yoki Telegram ilova bo'lishini keyin hal qilamiz" degani uchun ilovalar **veb** (React + Vite), server **Fastify** da yozildi. Amaldagi stek va kod xaritasi: `09-DEVELOPMENT.md`. Bu hujjatning 2-bo'limi (tamoyillar), 4–6 va 8–13-bo'limlari kuchda; 1, 3 va 7-bo'limlardagi Flutter / NestJS / Redis / WebSocket / PostGIS — keyingi bosqich uchun mo'ljal, hozirgi kod emas.
>
> | Reja | Hozirgi kod |
> |---|---|
> | Flutter mobil ilovalar | React veb-ilovalar (telefonga moslashgan) |
> | NestJS + ORM | Fastify + oddiy SQL |
> | WebSocket | Server-Sent Events |
> | Redis + BullMQ | Jarayon ichidagi taymer va hodisalar shinasi |
> | PostGIS | lat/lng + masofa formulasi |
> | Access + refresh token | Bazada saqlanadigan 60 kunlik sessiya tokeni (bekor qilinadi) |
> | Yandex MapKit | Leaflet + OpenStreetMap (`packages/ui/src/map.tsx` ortida) |

## 1. Umumiy sxema

```
┌──────────────┐  ┌──────────────┐  ┌──────────────┐
│ Mijoz ilovasi│  │Biznes ilovasi│  │ Admin panel  │
│  (Flutter)   │  │  (Flutter)   │  │   (veb)      │
└──────┬───────┘  └──────┬───────┘  └──────┬───────┘
       │   REST + WebSocket (HTTPS)        │
       └────────────────┬──────────────────┘
                 ┌──────▼───────┐
                 │  Backend API │──── Navbat ishchilari (jobs)
                 │   (NestJS)   │
                 └──┬────┬───┬──┘
        ┌───────────┘    │   └────────────┐
 ┌──────▼─────┐   ┌──────▼────┐   ┌───────▼───────┐
 │ PostgreSQL │   │   Redis   │   │ Obyekt ombori │
 │ + PostGIS  │   │           │   │ (S3-mos)      │
 └────────────┘   └───────────┘   └───────────────┘

Tashqi xizmatlar: SMS provayder · FCM/APNs (push) · Xarita SDK · Xatolar monitoringi
```

## 2. Arxitektura tamoyillari (stekdan qat'i nazar)

1. **Modulli monolit.** Mikroservislar yo'q. Bitta backend, ichida aniq modullar. Bir kishi/kichik jamoa uchun yagona to'g'ri tanlov.
2. **Biznes mantiq faqat serverda.** Slot hisoblash, ETA, status o'tishlari, ruxsatlar — hammasi backendda. Ilovalar faqat ko'rsatadi.
3. **Yagona haqiqat manbai — PostgreSQL.** Redis faqat kesh, navbat va pub/sub; yo'qolsa ma'lumot yo'qolmaydi.
4. **API versiyalanadi** (`/v1/...`). Mobil ilovani majburan yangilab bo'lmaydi, eski versiyalar oylab yashaydi.
5. **Har bir so'rovda ruxsat tekshiriladi** — rol va egalik (bu usta shu yozuvning egasimi).
6. **Hodisalar jurnali.** Yozuv statusi o'zgarishlari va admin amallari saqlanadi.

## 3. Tavsiya etilgan stek

| Qatlam | Tanlov | Sabab |
|---|---|---|
| Mobil | **Flutter** (Dart) | Bitta kod bazasidan iOS + Android; ikkita ilova umumiy paketlarni bo'lishadi; xarita SDK lari uchun tayyor plaginlar; mahalliy bozorda dasturchi topish oson |
| Backend | **NestJS** (TypeScript, Node.js) | Modulli tuzilma tayyor; WebSocket, navbat, validatsiya ichida; admin panel bilan bir tilda |
| Ma'lumotlar bazasi | **PostgreSQL 16+** + PostGIS + btree_gist | Exclusion constraint (ikki marta bron himoyasi), geo-qidiruv, ishonchlilik |
| ORM | Prisma yoki Drizzle | Tiplangan so'rovlar, migratsiyalar. Constraint va geo so'rovlar uchun xom SQL |
| Kesh / navbat | **Redis** + BullMQ | Rejalashtirilgan vazifalar (eslatmalar), rate limit, WebSocket pub/sub |
| Real-time | WebSocket (Socket.IO yoki ws) | Navbat yangilanishlari |
| Fayllar | S3-mos obyekt ombori (MinIO o'z serverda) | Rasmlar |
| Admin panel | React + Vite (yoki Next.js) + tayyor UI kutubxona | Tez qurish |
| Push | Firebase Cloud Messaging (Android + iOS) | Standart |
| Monitoring | Sentry (xatolar), oddiy mahsulot analitikasi | |
| CI/CD | GitHub Actions; mobil uchun Fastlane yoki Codemagic | |

### Muqobillar va nega tanlanmadi

| Muqobil | Baho |
|---|---|
| **Firebase / Supabase bulut** to'liq backend sifatida | Tez boshlanadi, lekin: (1) ma'lumotlar chet elda saqlanadi — mahalliy qonun talabiga zid bo'lishi mumkin (`07-BUSINESS.md`, 4-bo'lim); (2) navbat mantig'i murakkab, server kodi baribir kerak. Supabase'ni o'z serverda ko'tarish mumkin, lekin boshqarish murakkab. |
| **React Native (Expo)** | Yaxshi variant, ayniqsa egasi JS/TS bilsa — butun loyiha bir tilda bo'ladi. Flutter o'rniga tanlash mumkin. Qaror egasining tajribasiga bog'liq (`08`, S-2). |
| **Native (Swift + Kotlin)** | 4 ta ilova = 4 barobar ish. Yo'q. |
| **Backend: Go / Python (FastAPI, Django) / Laravel** | Hammasi ishlaydi. Egasi birortasini yaxshi bilsa — o'shani tanlash to'g'ri. Django admin paneli tayyor kelishi bilan jozibali. |

### Ikki ilova — bitta repozitoriy

Mijoz va biznes ilovalari **alohida ilovalar** (do'konda alohida), lekin bitta monorepoda, umumiy paketlar bilan:

```
/
├── CLAUDE.md
├── docs/
├── apps/
│   ├── client/          # Mijoz ilovasi (Flutter)
│   ├── business/        # Biznes ilovasi (Flutter)
│   └── admin/           # Admin panel (veb)
├── packages/            # Flutter umumiy paketlari
│   ├── api_client/      # API mijozi (OpenAPI dan generatsiya)
│   ├── design_system/   # Ranglar, komponentlar
│   ├── core/            # Modellar, util, i18n
│   └── realtime/
├── backend/
│   ├── src/modules/
│   │   ├── auth/
│   │   ├── users/
│   │   ├── businesses/
│   │   ├── staff/
│   │   ├── catalog/         # xizmatlar, kategoriyalar
│   │   ├── schedule/        # ish vaqti, tanaffus, slotlar
│   │   ├── appointments/    # yozuvlar, statuslar, ETA
│   │   ├── reviews/
│   │   ├── notifications/
│   │   ├── finance/
│   │   ├── media/
│   │   ├── search/          # geo-qidiruv, filtrlar
│   │   └── admin/
│   ├── prisma/ (yoki migrations/)
│   └── test/
└── infra/               # docker-compose, deploy skriptlari
```

Nega alohida ilovalar (bitta ilovada rol almashtirish emas): mijoz ilovasi yengil va sodda qoladi; do'kondagi tavsif va skrinshotlar aniq auditoriyaga; biznes ilovasini tez-tez yangilash mijozlarga ta'sir qilmaydi.

## 4. Autentifikatsiya

- Telefon raqam + 6 xonali bir martalik kod (amal qilish muddati 2–3 daqiqa).
- Kod yetkazish: SMS (mahalliy provayder — masalan Eskiz, Play Mobile; narx va shartlarni taqqoslash kerak). Xarajatni kamaytirish uchun muqobil: Telegram orqali kod (Telegram Gateway) — Faza 2.
- Tokenlar: qisqa muddatli access token (JWT, ~15 daq) + uzoq muddatli refresh token (bazada saqlanadi, aylanadi, qurilma bo'yicha bekor qilinadi).
- Mobil qurilmada tokenlar xavfsiz omborda (Keychain / Keystore).
- Kod so'rash cheklovi: bitta raqamga daqiqada 1, soatda 5; IP va qurilma bo'yicha ham. Kod tekshirishda 5 xato urinishdan keyin kod yonadi.
- Admin panel: alohida kirish, kuchli parol + TOTP, imkon bo'lsa IP cheklovi.
- Do'kon tekshiruvchilari uchun test raqam va doimiy kod (faqat shu raqam uchun).

## 5. API

- REST, JSON. OpenAPI (Swagger) spetsifikatsiyasi koddan generatsiya qilinadi → mobil API mijozi undan generatsiya qilinadi. Qo'lda yozilgan modellar yo'q.
- Xato formati yagona: `{ code, message, details }`. `code` — mashina uchun barqaror (`SLOT_TAKEN`, `BOOKING_LIMIT_REACHED`), matn ilovada tarjima qilinadi.
- Sahifalash — kursor asosida.
- Yozuv yaratish va status o'zgartirish — `Idempotency-Key` sarlavhasi bilan.
- Ilova har so'rovda versiyasini yuboradi; server `426 Upgrade Required` qaytarishi mumkin (majburiy yangilash).
- Til — `Accept-Language` sarlavhasi.

## 6. Geo-qidiruv

- Koordinatalar PostGIS `geography(Point)` da, GiST indeks.
- "Yaqin atrofdagilar": `ST_DWithin` + masofa bo'yicha saralash.
- Xarita ko'rinishi: ko'rinadigan to'rtburchak (bounding box) bo'yicha so'rov.
- Ro'yxatdagi "kutish vaqti" har so'rovda hisoblanmaydi — usta bo'yicha keshlanadi va navbat o'zgarganda yangilanadi.

## 7. Xarita SDK

| Variant | Ijobiy | Salbiy |
|---|---|---|
| **Yandex MapKit** | O'zbekiston manzillari va mo'ljallari eng aniq; foydalanuvchilarga tanish | Bepul tarif shartlari va limitlari bor — tijorat foydalanishdan oldin litsenziya shartlarini tekshirish shart |
| Google Maps | Hujjatlari va plaginlari eng yaxshi | Mahalliy ma'lumot kambag'alroq; hisob-kitob uchun xalqaro karta kerak |
| 2GIS | Mahalliy ma'lumot yaxshi | SDK shartlari alohida kelishiladi |
| MapLibre + OpenStreetMap | Bepul, mustaqil | Ma'lumot sifati past; plitalar (tiles) xostingi kerak |

Tavsiya: Yandex MapKit, shartlar tekshirilgach. Xarita kodi abstraksiya ortida yoziladi — provayderni almashtirish bitta modulga tegadi. Yo'l ko'rsatish uchun o'z navigatsiyamiz yo'q — tashqi ilovaga (Yandex Navigator / Google Maps / 2GIS) havola.

## 8. Bildirishnomalar

Yagona `notifications` moduli: hodisa → shablon (til bo'yicha) → kanal(lar).
- Kanallar: push (P0), ilova ichidagi ro'yxat (P0), SMS (P1), Telegram (P1).
- Har bir yuborish bazaga yoziladi (holat, xato).
- Foydalanuvchi sozlamalari: qaysi turlarini olish.
- Tunda (22:00–08:00) marketing xarakteridagi xabarlar yuborilmaydi.

## 9. Fayllar va rasmlar

- Yuklash: backend imzolangan URL beradi → ilova to'g'ridan-to'g'ri omborga yuklaydi.
- Ilovada yuklashdan oldin siqish (uzun tomoni ≤ 1600px).
- Serverda kichik nusxalar (thumbnail) yaratiladi.
- Cheklovlar: fayl turi, hajmi, bir profilga rasm soni.
- Moderatsiya: yangi biznes rasmlari tasdiqlashda ko'riladi; keyin — shikoyat asosida.

## 10. Xavfsizlik

- Faqat HTTPS; HSTS.
- Kiruvchi ma'lumot DTO/sxema bilan tekshiriladi.
- Ruxsat: har bir resursda rol + egalik tekshiruvi (masalan usta boshqa ustaning yozuvini o'zgartira olmaydi; ega faqat o'z salonidagilarni ko'radi).
- Mijoz telefon raqami ustaga faqat faol yozuv mavjud bo'lganda ko'rinadi (qo'ng'iroq qilish uchun). Boshqa mijozlar hech qachon bir-birining ma'lumotini ko'rmaydi.
- Rate limiting — barcha ochiq endpointlarda.
- Maxfiy kalitlar faqat muhit o'zgaruvchilarida/secret omborida, repozitoriyda emas.
- Loglarda telefon raqami qisman yashiriladi, kodlar va tokenlar yozilmaydi.
- Bog'liqliklarni muntazam tekshirish.
- Akkaunt o'chirilganda shaxsiy ma'lumot o'chiriladi/anonimlashtiriladi, moliyaviy yig'indilar saqlanadi.

## 11. Infratuzilma

- **Xosting: O'zbekiston hududidagi data-markaz** (qonun talabi, `07-BUSINESS.md`). Provayder tanlanishi kerak (`08`, S-5).
- MVP uchun: 1 ta VPS (4 vCPU / 8 GB atrofida), Docker Compose: API, worker, PostgreSQL, Redis, MinIO, reverse proxy (Caddy/Nginx). Yuk oshganda bazani alohida serverga.
- Muhitlar: `dev` (lokal), `staging`, `production`.
- Zaxira: PostgreSQL har kuni to'liq + WAL arxiv; boshqa joyda (lekin mamlakat ichida) saqlash; oyda bir marta tiklashni sinash.
- Monitoring: server holati, xatolar, API kechikishi, navbat uzunligi, SMS balansi (tugab qolsa — hech kim kira olmaydi!).
- Push (FCM/APNs) va xatolar monitoringi chet el xizmatlari — ularga minimal ma'lumot yuboriladi (push matnida shaxsiy ma'lumot bo'lmasligi ma'qul).

## 12. Sinov strategiyasi

| Daraja | Nima | Ustuvorlik |
|---|---|---|
| Unit | Slot hisoblash, ETA, status o'tishlari, limitlar | **Eng yuqori** — `03` hujjatdagi 16-bo'lim holatlari |
| Integratsiya | API + haqiqiy PostgreSQL (constraint, concurrency) | Yuqori |
| E2E mobil | Asosiy oqimlar: kirish → yozilish; usta: qo'shish → boshlash → tugatish | O'rta |
| Yuklama | Slot qidiruv va geo-qidiruv | Pilotdan oldin bir marta |

Vaqt bilan bog'liq kod "soat" abstraksiyasi orqali ishlaydi (testda vaqtni boshqarish uchun) — `Date.now()` to'g'ridan-to'g'ri chaqirilmaydi.

## 13. Xalqarolashtirish

- Barcha matnlar tarjima fayllarida (`uz`, `ru`).
- Biznes kiritadigan matnlar (salon nomi, xizmat nomi, tavsif) — bitta tilda kiritiladi; tayyor shablon xizmatlar esa tarjimali.
- Sana/vaqt: 24 soatlik format. Pul: `50 000 so'm` (bo'shliq bilan ajratilgan).
- Telefon: E.164 formatida saqlanadi (`+998901234567`).
