# 01 — Mahsulot ta'rifi

## 1. Muammo

**Mijoz uchun:** sartaroshxonaga borasan — 4 kishi navbatda, 2 soat kutasan yoki qaytib ketasan. Qo'ng'iroq qilsang — usta band, ko'tarmaydi. Yangi joyga ko'chsang — yaxshi ustani qayerdan topishni bilmaysan.

**Sartarosh uchun:** kun davomida "bo'shmisiz?" degan qo'ng'iroqlar ishni buzadi. Navbat daftarda yoki boshda. Kunlik tushum taxminan hisoblanadi. Bo'sh soatlar pul yo'qotish. Yangi mijoz faqat og'zaki tavsiya va Instagram orqali keladi.

**Salon egasi uchun:** ustalar qancha ishlaganini va qancha tushum bo'lganini aniq bilmaydi.

## 2. Yechim (bir jumlada)

Mijoz yaqin atrofdagi sartaroshlarning **hozirgi haqiqiy navbatini** ko'radi va bir necha bosishda yoziladi; sartarosh navbat, mijozlar va daromadini telefonidan boshqaradi.

## 3. Rollar

| Rol | Kim | Qayerda ishlaydi |
|---|---|---|
| `client` | Xizmat oluvchi | Mijoz ilovasi |
| `staff` | Usta (sartarosh) | Biznes ilovasi |
| `owner` | Salon egasi; ayni paytda `staff` ham bo'lishi mumkin | Biznes ilovasi |
| `admin` | Platforma xodimi (moderator, support) | Admin panel (veb) |
| `receptionist` | Salon administratori — Faza 2 | Biznes ilovasi |

Bitta telefon raqam = bitta foydalanuvchi. Bitta foydalanuvchi ham mijoz, ham usta bo'la oladi (sartarosh ham boshqa joyda soch oldiradi).

## 4. Biznes turlari

| Tur | Tavsif | Holat |
|---|---|---|
| Yakka usta | 1 kishi, o'zi ega | Bor |
| Salon | Bir necha usta, 1 ega | Bor |
| Tarmoq | Bir egada bir necha filial | Yo'q (keyinroq). Model bunga tayyor bo'lishi kerak |

### Hisob-kitob rejimlari (`businesses.finance_mode`)

O'zbekistondagi ko'pchilik sartaroshxonalarda ustalar **o'rin ijarasi** asosida ishlaydi: egaga belgilangan ijara to'laydi, tushumi haqida hech kimga hisobot bermaydi. Shuning uchun moliya ko'rinishi salon yaratilganda tanlanadi (ega keyin o'zgartira oladi):

| Rejim | Kim nimani ko'radi | Qachon mos |
|---|---|---|
| `shared` — umumiy hisob | Ega barcha ustalarning tushumi va yozuvlarini ko'radi (umumiy hisobot). Usta — faqat o'zinikini. | Ustalar foizga ishlaydigan salon |
| `rent` — ijara | Ega ustalarning tushumini **ko'rmaydi**. Faqat har bir ustaning oylik ijara to'lovini kuzatadi (belgilangan summa, to'langan/to'lanmagan). Usta — o'z tushumi va o'z ijara holatini ko'radi. | Kreslo ijarasi |
| `private` — mustaqil | Hech kim boshqanikini ko'rmaydi, ijara ham kuzatilmaydi. "Ega" faqat salon sahifasini (nom, manzil, rasm) va jamoani boshqaradi. | Ustalar o'zaro teng, yoki ega dasturda qatnashmaydi |

Har qanday rejimda:
- Usta **faqat o'z** tushumi va hisobotini ko'radi.
- Salonni sozlash, ustani qo'shish/chiqarish — faqat egada.
- Platforma admini hammasini ko'radi (nazorat uchun).

Ega dasturdan umuman foydalanmaydigan holat: ustalardan biri salonni o'zi yaratadi (`private` rejimida) va qolganlarni taklif kodi bilan qo'shadi.

## 5. Mahsulot qismlari

1. **Mijoz ilovasi** — iOS + Android.
2. **Biznes ilovasi** — iOS + Android. Rolga qarab ekranlar farq qiladi.
3. **Admin panel** — veb.
4. **Backend API** — hammasi uchun yagona.
5. *(Faza 2)* **Telegram bot** — bildirishnoma va tez yozilish.
6. *(Faza 2)* **Veb-sahifa** — har bir biznes/ustaning ochiq sahifasi (`.../u/ali-barber`), ilovasiz ko'rish va yozilish, SEO.

## 6. Asosiy foydalanuvchi oqimlari

### M-1. Mijoz: hozir soch oldirmoqchi
Ilovani ochadi → joylashuvga ruxsat → yaqin atrofdagilar ro'yxati/xaritasi, har birida "hozir bo'sh" yoki "~40 daqiqa kutish" → usta tanlaydi → xizmat tanlaydi → "Eng yaqin vaqtga yozilish" → tasdiq → navbati yaqinlashganda bildirishnoma → boradi → xizmat → baholaydi.

### M-2. Mijoz: ertaga soat 18:00 ga
Sevimli ustasini ochadi → xizmat → kun → bo'sh vaqtlar → 18:00 → tasdiq → 1 soat oldin eslatma.

### M-3. Mijoz: yangi usta qidiryapti
Xarita yoki "Ustalar" ko'rinishi → filtr (baho, narx, masofa) → portfolio va izohlarni ko'radi → yoziladi.

### B-1. Usta: oddiy ish kuni
Ertalab ilovani ochadi — bugungi yozuvlar. Mijoz keldi → "Boshladim". Tugadi → "Tugatdim" → summa va to'lov turi tasdiqlanadi. Ko'chadan odam kirdi → "+ Mijoz" → xizmat → navbatga tushdi. Tushlikka chiqdi → "Tanaffus 30 daq". Kechqurun — kunlik hisobot.

### B-2. Usta/ega: birinchi marta ro'yxatdan o'tish
Telefon → kod → "Men ustaman / Salon egasiman" → salon ma'lumotlari (nom, manzil xaritada, rasm) yoki mavjud salonga taklif kodi bilan qo'shilish → xizmatlar (tayyor shablondan) → ish jadvali → moderatsiyaga yuboriladi → tasdiqlangach mijozlarga ko'rinadi.

**Maqsad:** B-2 oqimi 5 daqiqadan oshmasligi kerak. Shablon xizmatlar va standart jadval oldindan to'ldirilgan bo'ladi.

## 7. MVP chegarasi

**MVP ga kiradi** — batafsil `02-FEATURES.md` da P0 belgisi bilan:
- Telefon orqali kirish
- Biznes va usta profili, xizmatlar, ish jadvali
- Yagona navbat/bron tizimi, ko'chadan kirgan mijozni qo'shish
- Jonli holat va taxminiy kutish vaqti
- Ro'yxat + xarita + asosiy filtrlar
- Baho va izoh (faqat tashrifdan keyin)
- Push bildirishnomalar
- Usta uchun oddiy kunlik/haftalik hisobot
- Admin panel: biznesni tasdiqlash, izohni o'chirish, foydalanuvchini bloklash

**MVP ga kirmaydi:**
- Onlayn to'lov, depozit
- Ilova ichidagi chat
- Aksiyalar, promokodlar, sodiqlik dasturi
- Tarmoqlar (ko'p filial)
- Mahsulot sotish, ombor
- Maosh hisoblash
- Telegram Mini App, veb-bron
- Boshqa vertikallar
- Sun'iy intellekt funksiyalari

## 8. Muvaffaqiyat ko'rsatkichlari

**Asosiy ko'rsatkich (North Star):** haftasiga `completed` statusiga yetgan yozuvlar soni.

| Ko'rsatkich | Pilot maqsadi (3 oy) |
|---|---|
| Faol ustalar (haftada ≥ 5 kun ilovada yozuv kiritgan) | 30 |
| Ustaning 4-haftadagi qaytishi | ≥ 60% |
| Ilova orqali kelgan yozuvlar ulushi | ≥ 15% |
| Kelmay qolish darajasi (no-show) | ≤ 10% |
| ETA aniqligi (haqiqiy boshlanish va va'da orasidagi farq medianasi) | ≤ 10 daqiqa |
| Mijozning 30 kun ichida qayta yozilishi | ≥ 35% |

Raqamlar — boshlang'ich taxmin, pilot natijasiga qarab qayta ko'riladi.

## 9. Mahsulot tamoyillari

1. **Ko'rsatilgan navbat haqiqat bo'lishi kerak.** Noto'g'ri ma'lumot ko'rsatgandan ko'ra "ma'lumot yo'q" degan yaxshiroq. Usta 2 soatdan beri ilovaga kirmagan bo'lsa — jonli holat ko'rsatilmaydi.
2. **Usta qo'li band.** Har bir amal — maksimum 2 bosish.
3. **Mijoz uchun 3 bosishda yozilish** (qaytgan mijoz uchun).
4. **Vaqtni aniq nuqta emas, oraliq sifatida va'da qilish** ("15:40–15:55").
5. **Ro'yxatdan o'tmasdan ko'rish.** Telefon faqat yozilish paytida so'raladi.
