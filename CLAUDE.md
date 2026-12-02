# CLAUDE.md — loyiha uchun asosiy yo'riqnoma

> Bu fayl har bir Claude sessiyasida avtomatik o'qiladi. Qisqa saqlang. Batafsil ma'lumot `docs/` ichida.

## Loyiha nima

Maishiy xizmat ko'rsatish joylari (sartaroshxona, go'zallik saloni va h.k.) uchun **navbat va bron qilish platformasi**. Bozor: O'zbekiston. Birinchi vertikal: **erkaklar sartaroshxonalari**.

Ishchi nom: hali tanlanmagan (`docs/08-OPEN-QUESTIONS.md`, S-1).

Mahsulot 4 qismdan iborat:
1. **Mijoz ilovasi** (mobil) — sartaroshxona/sartarosh topish, jonli navbatni ko'rish, yozilish, baholash.
2. **Biznes ilovasi** (mobil) — sartarosh va salon egasi uchun: navbatni boshqarish, profil, xizmatlar, hisob-kitob.
3. **Admin panel** (veb) — platforma jamoasi uchun: moderatsiya, onboarding, qo'llab-quvvatlash.
4. **Backend** — yagona API, real-time, bildirishnomalar.

## Hozirgi holat

- **Bosqich:** rejalashtirish tugadi, kod hali yozilmagan (2026-12-02).
- **Keyingi qadam:** `docs/08-OPEN-QUESTIONS.md` dagi bloklovchi savollarni egasi bilan hal qilish → `docs/06-ROADMAP.md` dagi Faza 1 ni boshlash.
- Texnologiya steki **tavsiya** holatida, egasi hali tasdiqlamagan (`docs/04-ARCHITECTURE.md`).

Holat o'zgarsa shu bo'limni yangilang.

## Hujjatlar xaritasi

| Fayl | Qachon o'qiladi |
|---|---|
| `docs/00-ANALYSIS.md` | Dastlabki g'oya tahlili, topilgan xato va kamchiliklar, asosiy qarorlar sababi |
| `docs/01-PRODUCT.md` | Mahsulot ko'lami, rollar, MVP chegarasi |
| `docs/02-FEATURES.md` | Har bir ilova funksiyalari, ustuvorlik (P0/P1/P2) |
| `docs/03-QUEUE-BOOKING.md` | **Eng muhim domen mantig'i**: navbat + bron, ETA, statuslar, chekka holatlar |
| `docs/04-ARCHITECTURE.md` | Stek, tuzilma, real-time, xavfsizlik, infratuzilma |
| `docs/05-DATA-MODEL.md` | Jadvallar, bog'lanishlar, invariantlar |
| `docs/06-ROADMAP.md` | Fazalar, MVP rejasi, chiqarish mezonlari |
| `docs/07-BUSINESS.md` | Monetizatsiya, bozorga chiqish, huquqiy masalalar, xatarlar |
| `docs/08-OPEN-QUESTIONS.md` | Hal qilinmagan savollar va qabul qilingan qarorlar jurnali |

Navbat, bron, vaqt yoki status bilan bog'liq har qanday kod yozishdan oldin `docs/03-QUEUE-BOOKING.md` ni o'qing.

## O'zgarmas tamoyillar

1. **Umumiy domen, tor interfeys.** Kod va ma'lumotlar bazasida `barber`, `barbershop` so'zlari ishlatilmaydi — `staff`, `business`, `service`. Keyin boshqa vertikallar (go'zallik saloni, massaj, avtomoyka) qayta yozmasdan qo'shiladi. "Sartarosh" faqat UI matnida.
2. **Navbat = bugungi yozuvlar ro'yxati.** Alohida "navbat" va alohida "bron" tizimi yo'q. Hammasi bitta `appointment` jadvali. Batafsil: `docs/03`.
3. **Ilovasiz mijoz ham navbatda.** Ko'chadan kirgan mijozni sartarosh 2 ta bosishda qo'shishi shart, aks holda jonli navbat yolg'on ko'rsatadi.
4. **Ikki marta bron bo'lmasligi DB darajasida kafolatlanadi** (PostgreSQL exclusion constraint), faqat ilova kodida emas.
5. **Vaqt:** bazada UTC (`timestamptz`), ko'rsatishda `Asia/Tashkent`. Ish jadvali mahalliy vaqtda (`time` + biznes timezone) saqlanadi.
6. **Pul:** butun son, so'mda (`bigint`). `float` ishlatilmaydi.
7. **Tillar:** `uz` (lotin, asosiy), `ru`, keyin `en`. Hech qanday matn kodga qattiq yozilmaydi — faqat i18n kalitlari.
8. **Sartarosh ilovasi juda sodda bo'lishi kerak.** Asosiy amallar (Boshladim / Tugatdim / Mijoz qo'shish) bitta ekranda, katta tugmalar, bir qo'l bilan.
9. **Shaxsiy ma'lumotlar O'zbekiston hududidagi serverda saqlanadi** (`docs/07`, huquqiy bo'lim).
10. **MVP dan tashqari narsa qo'shilmaydi** — avval `docs/06-ROADMAP.md` ga qarang. Yangi g'oya bo'lsa `docs/08` ga yozing.

## Ishlash tartibi

- Egasi bilan muloqot tili: **o'zbekcha**. Kod, commit, identifikatorlar: inglizcha.
- Muhim qaror qabul qilinsa — `docs/08-OPEN-QUESTIONS.md` dagi "Qarorlar jurnali"ga sana bilan yozing.
- Hujjat va kod bir-biriga zid kelsa — egasidan so'rang, taxmin qilmang.
- Buyruqlar (build/test/run) kod paydo bo'lgach shu yerga qo'shiladi.
