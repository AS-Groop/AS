# CLAUDE.md — loyiha uchun asosiy yo'riqnoma

> Bu fayl har bir Claude sessiyasida avtomatik o'qiladi. Qisqa saqlang. Batafsil ma'lumot `docs/` ichida.

## Loyiha nima

**AS** (to'liq nomi **AS-Groop**) — maishiy xizmat ko'rsatish joylari uchun **navbat va bron qilish platformasi**. Bozor: O'zbekiston. Birinchi vertikal: **erkaklar sartaroshxonalari**. Repozitoriy: `github.com/AS-Groop/AS`.

Mahsulot qismlari (hammasi shu monorepoda):

| Qism | Papka | Port | Kim uchun |
|---|---|---|---|
| Backend API | `backend/` | 4100 | Hamma ilovalar uchun yagona server |
| Mijoz ilovasi | `apps/client/` | 5171 | Salon/usta topish, jonli navbat, yozilish, baholash |
| Biznes ilovasi | `apps/business/` | 5172 | Usta va salon egasi: navbat, jadval, xizmatlar, hisob-kitob |
| Admin panel | `apps/admin/` | 5173 | Platforma jamoasi: moderatsiya, nazorat, statistika |
| Umumiy tiplar | `packages/shared/` | — | API shartnomasi (TypeScript tiplari) |
| Umumiy UI | `packages/ui/` | — | Dizayn tokenlari, komponentlar, API mijozi, tarjima, xarita |

Hozir uchala ilova ham **veb-ilova** (telefonga moslashgan). Keyin Telegram Mini App yoki mobil ilovaga o'rash haqida qaror qilinadi — kod bunga tayyor (`docs/08`, S-15).

## Ishga tushirish

```bash
pnpm install          # birinchi marta
pnpm dev              # API + 3 ta ilova birga
pnpm dev:api          # faqat server (yoki dev:client / dev:business / dev:admin)
pnpm test             # navbat mantig'ining unit testlari
pnpm --filter @as/backend smoke   # ishlab turgan serverga qarshi to'liq oqim sinovi
pnpm typecheck        # barcha paketlar
pnpm db:reset         # ishlab chiqish bazasini tozalash (server to'xtatilgan bo'lsin)
```

- Baza: ishlab chiqishda **ichki PostgreSQL** o'zi ishga tushadi (`backend/.data/`, port 54329) — hech narsa o'rnatish shart emas. Productionda `DATABASE_URL` beriladi.
- Namunaviy ma'lumotlar (16 salon, 35 usta, 40 mijoz, barcha holatdagi yozuvlar) birinchi ishga tushirishda yuklanadi. "Bugungi" navbatlar eskirsa: `pnpm db:demo` (server ishlab tursa ham bo'ladi).
- Kirish kodi (SMS) hozircha yuborilmaydi: sinov rejimida kod ekranda ko'rsatiladi.
- Sinov akkauntlari: ustalar `+998 90 000 00 01` … `35` (01 — "Barber House" egasi), mijozlar `+998 91 000 00 01` … `40` (01 — asosiy sinov mijozi); admin — login `admin`, parol `admin12345` (`ADMIN_PASSWORD` bilan o'zgartiriladi).
- To'liq yo'riqnoma, kod xaritasi va API ro'yxati: **`docs/09-DEVELOPMENT.md`**.

## Hozirgi holat (2026-12-02)

- Backend to'liq ishlaydi va sinovdan o'tgan (10 unit test + 11 bosqichli smoke test).
- Uchala veb-ilovaning birinchi versiyasi yozilgan; **haqiqiy foydalanuvchilar bilan hali sinalmagan**.
- Keyingi qadam: egasi ilovalarni sinab ko'radi → kamchiliklar tuzatiladi → Telegram/mobil qarori → SMS va xosting.
- Qilinmagan ishlar ro'yxati: `docs/09-DEVELOPMENT.md`, "Ma'lum cheklovlar" bo'limi.

Holat o'zgarsa shu bo'limni yangilang.

## Hujjatlar xaritasi

| Fayl | Qachon o'qiladi |
|---|---|
| `docs/00-ANALYSIS.md` | Dastlabki g'oya tahlili va asosiy qarorlar sababi |
| `docs/01-PRODUCT.md` | Mahsulot ko'lami, rollar, hisob-kitob rejimlari |
| `docs/02-FEATURES.md` | Funksiyalar ro'yxati va ustuvorlik (P0/P1/P2) |
| `docs/03-QUEUE-BOOKING.md` | **Eng muhim domen mantig'i**: navbat + bron, taxminiy vaqt, statuslar, kelish qoidalari |
| `docs/04-ARCHITECTURE.md` | Stek, tuzilma, xavfsizlik, infratuzilma |
| `docs/05-DATA-MODEL.md` | Jadvallar va invariantlar (aniq sxema: `backend/migrations/`) |
| `docs/06-ROADMAP.md` | Fazalar va chiqarish mezonlari |
| `docs/07-BUSINESS.md` | Monetizatsiya, bozorga chiqish, huquqiy masalalar, xatarlar |
| `docs/08-OPEN-QUESTIONS.md` | Ochiq savollar va **qarorlar jurnali** |
| `docs/09-DEVELOPMENT.md` | **Kod bilan ishlash**: ishga tushirish, kod xaritasi, API, qoidalar, cheklovlar |

Navbat, bron, vaqt yoki status bilan bog'liq kod yozishdan oldin `docs/03-QUEUE-BOOKING.md` ni o'qing.

## O'zgarmas tamoyillar

1. **Umumiy domen, tor interfeys.** Kod va bazada `barber`, `barbershop` so'zlari yo'q — `staff`, `business`, `service`. "Sartarosh" faqat UI matnida. Boshqa vertikallar qayta yozmasdan qo'shiladi.
2. **Navbat = bugungi yozuvlar ro'yxati.** Alohida "navbat" va "bron" tizimi yo'q — hammasi bitta `appointments` jadvali.
3. **Ilovasiz mijoz ham navbatda.** Ko'chadan kirgan mijozni usta 2 ta bosishda qo'shadi, aks holda jonli navbat yolg'on ko'rsatadi.
4. **Ikki marta bron bo'lmasligi DB darajasida kafolatlanadi** (PostgreSQL exclusion constraint), faqat ilova kodida emas.
5. **Biznes mantiq faqat serverda.** Slot, taxminiy vaqt, status o'tishlari, ruxsatlar — backendda. Ilovalar faqat ko'rsatadi.
6. **Vaqt:** bazada UTC (`timestamptz`), ko'rsatishda `Asia/Tashkent`. Ish jadvali mahalliy daqiqalarda saqlanadi.
7. **Pul:** butun son, so'mda (`bigint`). `float` ishlatilmaydi.
8. **Moliya maxfiyligi.** Usta faqat o'z tushumini ko'radi. Ega boshqalarnikini faqat `shared` rejimida ko'radi; `rent` rejimida faqat ijara to'lovini kuzatadi (`docs/01`, 4-bo'lim). Buni buzadigan endpoint yozilmaydi.
9. **Tillar:** `uz` (lotin, asosiy) va `ru`. Matn kodga qattiq yozilmaydi — faqat `createI18n` lug'atlari orqali.
10. **Usta ilovasi juda sodda.** Asosiy amallar (Boshladim / Tugatdim / + Mijoz) bitta ekranda, katta tugmalar, 2 bosishdan oshmaydi.
11. **Dizayn:** faqat `packages/ui/src/theme.css` tokenlari (kun va tun mavzusi; foydalanuvchi o'zi almashtiradi — `theme.ts`). To'ldirilgan fon ustidagi matn doim juft token bilan: `bg-brand`+`text-on-brand`, `bg-hero`+`text-on-hero`, `bg-danger`+`text-on-danger`; `text-white` faqat rasm ustida. Yangi rang kerak bo'lsa — avval tokenga (ikkala mavzuga) qo'shiladi. UI o'zgargach ikkala mavzuda ko'z bilan tekshiring.
12. **Shaxsiy ma'lumotlar O'zbekiston hududidagi serverda saqlanadi** (`docs/07`, 4-bo'lim).
13. **Ko'lamdan tashqari narsa qo'shilmaydi** — avval `docs/06-ROADMAP.md`. Yangi g'oya `docs/08` ga yoziladi.

## Ishlash tartibi

- Egasi bilan muloqot tili: **o'zbekcha**. Kod, identifikatorlar, commit xabarlari: inglizcha. Koddagi izohlar: o'zbekcha.
- Har bir yakunlangan ish **commit va push** qilinadi (`main` tarmog'iga) — egasining doimiy ko'rsatmasi.
- Muhim qaror qabul qilinsa — `docs/08-OPEN-QUESTIONS.md` dagi qarorlar jurnaliga sana bilan yoziladi.
- API o'zgarsa: avval `packages/shared/src/types.ts`, keyin backend, keyin ilovalar; `docs/09` dagi API ro'yxati yangilanadi.
- Baza o'zgarsa: `backend/migrations/` ga **yangi** raqamli `.sql` fayl (mavjudini tahrirlamang).
- Backendga tegilgandan keyin: `pnpm test` va smoke test. Ilovaga tegilgandan keyin: shu ilovada `pnpm typecheck` va `pnpm build`.
- Hujjat va kod bir-biriga zid kelsa — kod haqiqat; hujjatni tuzating va egasiga ayting.
