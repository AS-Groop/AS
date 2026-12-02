# 06 — Yo'l xaritasi

> **Holat (2026-12-02).** Egasi tayyorgarlik bosqichini kutmasdan qurishni boshlashga qaror qildi: uchala ilovaning birinchi veb-versiyasi va server yozildi (Faza 1 ning 1.1–1.5 bandlaridagi asosiy funksiyalar, soddalashtirilgan ko'rinishda). Faza 0 dagi suhbatlar va tashkiliy ishlar (yuridik shakl, SMS, xosting) **hali ochiq** va pilotdan oldin bajarilishi shart. Hozirgi navbat: (1) egasi ilovalarni sinaydi va kamchiliklar tuzatiladi; (2) mobil / Telegram qarori (`08`, S-15); (3) ilova yopiq bo'lganda bildirishnoma (S-16) va SMS (S-7); (4) xosting va chiqarish. Kodda nima bor va nima yo'q: `09-DEVELOPMENT.md`.

Muddatlar — 1 asosiy dasturchi + Claude yordamida ishlash uchun taxmin. Haqiqiy muddat egasining tajribasi va ajratadigan vaqtiga bog'liq; birinchi 2 haftadan keyin qayta baholanadi.

## Faza 0 — Tekshirish va tayyorgarlik (1–2 hafta, kod yozilmaydi)

Maqsad: noto'g'ri narsani qurmaslik.

- [ ] 10–15 sartarosh va 3–5 salon egasi bilan suhbat (savollar: `07-BUSINESS.md`, 3-bo'lim)
- [ ] 10–15 mijoz bilan qisqa suhbat
- [ ] Mahalliy raqobatchilarni o'rganish: do'konlarda qidirish, o'rnatib ko'rish, sartaroshlardan nima ishlatishini so'rash
- [ ] Nom, domen, do'konlarda nom bo'shligini tekshirish
- [ ] `08-OPEN-QUESTIONS.md` dagi bloklovchi savollarni yopish (stek, xosting, yuridik shakl)
- [ ] Asosiy ekranlarning qog'oz/Figma eskizi: usta "Bugun" ekrani, mijoz yozilish oqimi → 3–5 sartaroshga ko'rsatish
- [ ] Apple Developer va Google Play akkauntlarini ochishni boshlash (vaqt oladi)
- [ ] SMS provayder bilan shartnoma, xarita SDK shartlarini aniqlash

**Chiqish mezoni:** kamida 5 sartarosh "chiqsa ishlataman" degan va pilotga rozi; bloklovchi savollar yopilgan.

## Faza 1 — MVP (10–14 hafta)

### 1.1. Poydevor (2 hafta)
- Monorepo, CI, lint, muhitlar, Docker Compose
- Baza sxemasi va migratsiyalar (`05`)
- Auth: telefon + kod, sessiyalar, rate limit
- API karkasi, xato formati, OpenAPI → mobil mijoz generatsiyasi
- Flutter: ikki ilova karkasi, umumiy paketlar, dizayn tizimi asoslari, i18n (uz/ru)

### 1.2. Biznes yadrosi (3 hafta)
- Onboarding: biznes yaratish, taklif bilan qo'shilish
- Profil, xizmatlar (shablonlar bilan), ish jadvali, istisnolar
- Rasm yuklash
- **Slot hisoblash, yozuv yaratish, statuslar, ETA** — to'liq unit va integratsiya testlari bilan (`03`)
- "Bugun" ekrani: ro'yxat, + Mijoz, Boshladim / Tugatdim / Kelmadi, tanaffus
- Kalendar (kun), qo'lda yozish, vaqtni bloklash

> Shu bosqich oxirida biznes ilovasi mijoz ilovasisiz ham ishlatsa bo'ladigan holatda bo'lishi kerak. 2–3 sartaroshga ichki test uchun berish.

### 1.3. Mijoz ilovasi (3 hafta)
- Mehmon rejimi, kirish, profil
- Ro'yxat (salonlar / ustalar), xarita, qidiruv, filtr, saralash
- Salon va usta sahifalari, jonli holat
- Yozilish oqimi, mening yozuvlarim, bekor qilish
- Sevimlilar

### 1.4. Bog'lovchi qismlar (2 hafta)
- Real-time (WebSocket)
- Push bildirishnomalar, rejalashtirilgan eslatmalar
- Baho va izohlar, shikoyat
- Usta hisoboti (kun/hafta/oy)
- No-show hisobi va cheklovlar

### 1.5. Admin panel va chiqarishga tayyorgarlik (2 hafta)
- Admin: biznes tasdiqlash, bloklash, izoh moderatsiyasi, ko'rsatkichlar, audit log
- Majburiy yangilash, xato monitoringi, analitika hodisalari
- Zaxira nusxa va tiklash sinovi
- Foydalanish shartlari, maxfiylik siyosati, akkaunt o'chirish
- Do'kon materiallari: ikonka, skrinshotlar, tavsif (uz/ru)
- Yopiq test (TestFlight, Google Play closed testing)

**Chiqish mezoni:**
- `03` hujjat 16-bo'limdagi barcha holatlar testdan o'tgan
- 5 ta sartarosh 2 hafta ichki testda ishlatgan, jiddiy xato yo'q
- Usta onboardingi ≤ 5 daqiqa (haqiqiy odamda o'lchangan)
- Ko'chadan mijoz qo'shish ≤ 2 bosish

## Faza 2 — Pilot (2–3 oy)

Bitta shahar, bitta-ikki tuman. Maqsad: 30–50 faol usta.

- Sartaroshlarni **shaxsan** ulash: borib, o'rnatib, profilni birga to'ldirish, eshikka QR stiker
- Har hafta 3–5 usta bilan suhbat, tuzatishlar
- Ko'rsatkichlarni kuzatish (`01`, 8-bo'lim)

Pilot davomida qo'shiladigan P1 funksiyalar (fikr-mulohazaga qarab tartib o'zgaradi):
- Shaxsiy havola va QR kod
- Telegram bot (bildirishnoma), Telegram orqali kod
- SMS zaxira kanal
- Vaqtni ko'chirish, "istalgan usta", boshqa odam uchun yozilish
- Mijozlar bazasi va eslatmalar
- Xarajatlar, ulush hisob-kitobi, grafiklar
- Ega uchun umumiy hisobot va ruxsatlar
- Izohga javob, teglar
- Oflayn chidamlilik (usta ilovasi)
- Qorong'i rejim

**Chiqish mezoni:** ustalarning 4-haftalik qaytishi ≥ 60%; no-show ≤ 10%; kamida 10 usta "pullik bo'lsa ham qolaman" degan.

## Faza 3 — O'sish

- Monetizatsiyani yoqish (obuna)
- Onlayn to'lov va depozit (Payme / Click / Uzum)
- Veb-sahifalar (SEO, ilovasiz yozilish), Telegram Mini App
- Boshqa shaharlar
- Aksiyalar, bo'sh soatlarga chegirma, sodiqlik
- Kutish ro'yxati, takroriy yozuv
- Reklama joylashuvi (ro'yxatda yuqoriga chiqarish)
- Administrator (receptionist) roli, salon planshet rejimi

## Faza 4 — Yangi vertikallar

Tartib (taxminan, murakkablik oshishi bo'yicha): ayollar go'zallik saloni → manikyur → massaj/SPA → boshqalar.

Har bir vertikal o'z xususiyatiga ega — oldindan bilib qo'yish kerak:
- **Go'zallik saloni:** xizmatlar uzoq (2–4 soat) va o'zgaruvchan; bir mijozga ketma-ket bir necha usta; narx "konsultatsiyadan keyin"; jonli navbat deyarli yo'q — faqat bron. Erkak/ayol auditoriyasi alohida.
- **Manikyur:** barberga eng o'xshash, lekin portfolio hal qiluvchi.
- **Avtomoyka, shinomontaj:** resurs — usta emas, boks; mijoz mashinasi turi narxni belgilaydi.
- **Klinika/stomatologiya:** tibbiy ma'lumotlar — boshqa darajadagi huquqiy talablar. Alohida ehtiyotkorlik.

Shuning uchun model umumiy, lekin har bir vertikal uchun UI va ba'zi qoidalar alohida ishlab chiqiladi.

## Ataylab qilinmaydigan narsalar

- Ilova ichidagi chat (qo'ng'iroq va Telegram yetarli; moderatsiya yuki katta)
- Ijtimoiy tarmoq funksiyalari (lenta, obuna)
- Mahsulot sotish / ombor
- To'liq buxgalteriya, soliq hisoboti, onlayn-kassa
- O'z navigatsiyamiz
