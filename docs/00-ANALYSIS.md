# 00 — Dastlabki g'oya tahlili

Sana: 2026-12-02. Bu hujjat egasining dastlabki g'oyasini tanqidiy tahlil qiladi: nima to'g'ri, nima xato, nima yetishmaydi. Keyingi barcha hujjatlar shu tahlil xulosalariga tayanadi.

## 1. Dastlabki g'oya (qisqacha)

- Ikki ilova: mijozlar uchun va sartaroshlar uchun.
- Mijoz: sartaroshxonalar ro'yxati/xaritasi → ichida sartaroshlar → navbat ro'yxati, ishda/ishda emas holati, navbatlar soni, taxminiy tugash vaqti → oldindan vaqt belgilab yozilish → xizmat va narxlar → baho va izoh.
- Sartarosh: o'z akkaunti, mijozga ko'rinadigan qismlarni sozlash, kunlik hisob-kitob va monitoring.
- Keyin boshqa maishiy xizmatlarga kengayish.

## 2. Nima to'g'ri o'ylangan

- **Bitta vertikaldan boshlash.** Hammasini birdan qilish o'rniga sartaroshxonadan boshlash — to'g'ri.
- **Jonli navbatni ko'rsatish.** Bu O'zbekiston sharoitida asosiy farqlovchi qiymat: bu yerda ko'pchilik oldindan yozilmaydi, "borib ko'raman" deydi. Xorijiy analoglar (Booksy, Fresha, YClients, Dikidi) asosan qat'iy vaqtli bronga qurilgan.
- **Sartarosh uchun hisob-kitob.** Bu sartaroshning ilovani har kuni ochishiga sabab bo'ladi — mijozlar kelmasa ham foydali vosita.

## 3. Xato va kamchiliklar

### 3.1. Eng katta konseptual muammo: "navbat" va "oldindan yozilish" bir-biriga zid

G'oyada ikkalasi ham bor, lekin ular qanday birga ishlashi aytilmagan. Bu loyihaning eng qiyin joyi.

- Jonli navbat: "kim birinchi kelsa". Vaqt belgilanmagan.
- Oldindan yozilish: "men soat 17:00 da kelaman". Vaqt qat'iy.

Misol: soat 16:40. Navbatda 2 kishi (har biri ~30 daqiqa). Soat 17:00 ga bron qilgan mijoz keladi. Kim birinchi? Agar bron ustun bo'lsa — navbatdagi ikkinchi odam yana 30 daqiqa kutadi va jahli chiqadi. Agar navbat ustun bo'lsa — bron ma'nosini yo'qotadi.

**Yechim:** ikkita alohida tizim emas, bitta model. Har bir kirish — vaqt oralig'iga ega `appointment`. "Jonli navbatga turish" = tizim eng yaqin bo'sh oraliqni topib beradi. Navbat ro'yxati = bugungi yozuvlarning vaqt bo'yicha tartibi. To'liq tavsif: `03-QUEUE-BOOKING.md`.

### 3.2. Ilovasiz mijozlar hisobga olinmagan

Dastlabki oylarda mijozlarning 90%+ ilovasiz, ko'chadan kiradi. Agar sartarosh ularni tizimga kiritmasa, ilova "navbat yo'q" deb ko'rsatadi, mijoz keladi — 4 kishi o'tiribdi. Bitta shunday holat — mijoz ilovaga boshqa ishonmaydi.

**Yechim:** sartarosh ilovasida "Mijoz qo'shish" — eng tez amal (xizmatni tanlash → tayyor, ism/telefon ixtiyoriy). Bu funksiya bron qilishdan ham muhimroq.

### 3.3. Uchinchi rol yo'q: salon egasi / administrator

Sartaroshxonada odatda bir necha sartarosh ishlaydi. Kim salon manzilini, rasmlarini, ish vaqtini kiritadi? Kim sartaroshni qo'shadi yoki chiqaradi? Kim umumiy daromadni ko'radi?

Haqiqiy modellar:
- **Yakka usta** — o'zi ega, o'zi ishlaydi.
- **Salon + yollanma ustalar** — ega foizdan ulush oladi (masalan 50/50, 60/40).
- **Kreslo ijarasi** — usta egaga belgilangan ijara to'laydi, mijozlar o'ziniki.
- **Tarmoq** — bir egada bir necha filial (keyinroq).

**Yechim:** rollar — `owner`, `staff`, (keyin `receptionist`). Bitta odam ham ega, ham usta bo'la oladi. Ikkinchi ilova "sartaroshlar ilovasi" emas, **"biznes ilovasi"**.

### 3.4. To'rtinchi qism yo'q: platforma admin paneli

Kim yangi sartaroshxonani tekshiradi (soxta emasligini)? Kim haqoratli izohni o'chiradi? Kim shikoyatni ko'radi? Kim obunani boshqaradi? Busiz platforma ikki haftada axlatga to'ladi.

### 3.5. Xizmat davomiyligi aytilmagan

Faqat "nom va narx" deyilgan. Lekin "taxminiy tugash vaqti"ni hisoblash uchun har bir xizmatning **davomiyligi** shart. Bundan tashqari: har bir ustaning tezligi har xil, narxi ham har xil bo'lishi mumkin (usta / katta usta) → usta darajasida narx va davomiylikni o'zgartirish imkoniyati kerak.

### 3.6. "Ishda / ishda emas" holati qo'lda bo'lsa ishlamaydi

Sartarosh tugmani bosishni unutadi. Holat ish jadvalidan avtomatik hisoblanishi, qo'lda esa faqat istisno qilinishi kerak (tanaffus, erta ketdim, bugun ishlamayman). Holatlar: `ishlamoqda (mijoz bilan)`, `bo'sh`, `tanaffusda`, `bugun ishlamaydi`, `ta'tilda`.

### 3.7. Kelmay qolish (no-show) va bekor qilish qoidalari yo'q

Bepul, majburiyatsiz bron = ko'p odam yoziladi va kelmaydi. Sartarosh bo'sh o'tiradi, pul yo'qotadi va ilovani o'chiradi. Bu shu turdagi platformalarning eng ko'p uchraydigan o'lim sababi.

**Yechim (MVP):** eslatmalar (1 soat va 15 daqiqa oldin), kechikish chegarasi (10 daqiqa), kelmaganlik hisobi, 3 marta kelmagan mijozga vaqtinchalik cheklov, bir vaqtda faol bronlar soniga limit. Keyin: oldindan to'lov/depozit.

### 3.8. Baholash har kimga ochiq bo'lsa — soxta izohlar

Raqobatchi 1 yulduz qo'yadi, usta do'stlariga 5 yulduz qo'ydiradi. **Faqat `completed` statusli tashrifdan keyin**, bitta tashrifga bitta baho. Usta javob yoza oladi. Shikoyat tugmasi va moderatsiya.

### 3.9. Monetizatsiya umuman aytilmagan

Kim to'laydi, qancha, nima uchun? Bu texnik qarorlarga ham ta'sir qiladi (obuna, to'lov tizimi). Tahlil: `07-BUSINESS.md`.

### 3.10. "Tovuq va tuxum" muammosi

Mijoz sartaroshxonalar yo'q ilovani o'rnatmaydi; sartarosh mijozlar yo'q ilovaga kirmaydi. **Yechim:** biznes ilovasi mijozlarsiz ham foydali bo'lishi kerak (navbat daftari + hisob-kitob + mijozlar bazasi). Avval bitta tuman/shaharda zichlik yaratish. Har bir ustaning shaxsiy havolasi/QR kodi — u o'z mijozlarini o'zi olib keladi.

### 3.11. O'zbekistonga xos narsalar hisobga olinmagan

- **Kirish:** email/parol emas — telefon raqam + bir martalik kod. SMS pullik (har bir kod uchun to'lov), shuning uchun Telegram orqali kod yuborish variantini ham ko'rish kerak.
- **Telegram:** aholining asosiy messenjeri. Bildirishnomalar uchun Telegram bot, keyinroq Telegram Mini App — ilova o'rnatmasdan yozilish imkoniyati.
- **To'lov:** asosan naqd va kartadan-kartaga o'tkazma. Onlayn to'lov (Payme, Click, Uzum) — MVP uchun shart emas.
- **Xarita:** Yandex xaritalari mahalliy manzillarni Google'dan aniqroq biladi; 2GIS ham keng tarqalgan.
- **Til:** o'zbek (lotin) + rus, kamida.
- **Qonun:** shaxsiy ma'lumotlarni O'zbekiston hududida saqlash talabi (`07-BUSINESS.md`, 4-bo'lim) — bu xosting va backend tanloviga bevosita ta'sir qiladi.
- **Juma namozi, tushlik, Ramazon jadvali** — ish vaqtida istisnolar va tanaffuslar moslashuvchan bo'lishi kerak.

### 3.12. "Kengayish" kodga hozirdanoq ta'sir qiladi

Agar bazada `barbers`, `barbershops`, `haircuts` jadvallari bo'lsa, go'zallik saloniga o'tishda hammasi qayta yoziladi. Boshidanoq umumiy nomlar: `business`, `staff`, `service`, `category`. Lekin interfeys faqat sartaroshxona uchun — umumiy UI qilishga vaqt sarflanmaydi.

### 3.13. Ko'lam juda katta — MVP aniqlanmagan

Sanab o'tilgan hamma narsa + yetishmayotganlar = 6–9 oylik ish. Birinchi versiya 20–30 ta haqiqiy sartarosh bilan sinab ko'rilishi uchun 2–3 oyda chiqishi kerak. Nimani kesish: `06-ROADMAP.md`.

## 4. Yoddan chiqqan narsalar ro'yxati

**Mijoz tomonida**
- Sevimlilar, "yana shu ustaga yozilish" (takroriy mijoz — asosiy foydalanuvchi)
- Birovga yozilish (o'g'lim, otam uchun) va bir necha kishi bo'lib yozilish
- Bronni ko'chirish va bekor qilish
- Navbat yaqinlashganda bildirishnoma ("sizdan oldin 1 kishi qoldi")
- Usta kechikayotganda ogohlantirish
- Usta portfoliosi (ish rasmlari) — tanlashda bahodan ham muhim
- Qidiruv va filtrlar: masofa, baho, narx, "hozir bo'sh", "bugun joy bor"
- Mehmon rejimi: ro'yxatdan o'tmasdan ko'rish, faqat yozilishda telefon so'rash

**Biznes tomonida**
- Ish jadvali: haftalik + istisnolar (dam olish kuni, ta'til, qisqa kun)
- Tanaffus: rejali va "hozir 15 daqiqa tanaffus"
- Mijozlar bazasi (mini-CRM): tashriflar tarixi, eslatma ("yon tomoni 2 raqam"), qora ro'yxat
- Xarajatlar hisobi (ijara, materiallar), usta va ega o'rtasida taqsimot
- Naqd / karta / o'tkazma bo'yicha ajratish
- O'z nomidan mijozni yozib qo'yish (telefon orqali qo'ng'iroq qilgan mijoz)
- Bron sozlamalari: avtomatik tasdiqlash yoki qo'lda, necha kun oldinga, minimal oldindan vaqt
- Shaxsiy havola va QR kod (Instagram bio, eshikdagi stiker)
- Bir necha qurilma, salon planshetida umumiy ekran (keyin)

**Platforma tomonida**
- Biznesni tekshirish (verifikatsiya), moderatsiya, shikoyatlar
- Foydalanish shartlari, maxfiylik siyosati, rozilik
- Analitika, xatolar monitoringi, zaxira nusxa
- SMS xarajatini nazorat qilish va suiiste'moldan himoya (rate limit)
- App Store / Google Play talablari (akkaunt o'chirish funksiyasi majburiy, test talablari)
- Qo'llab-quvvatlash kanali

## 5. Asosiy tavsiyalar (xulosa)

1. Kod yozishdan oldin **10–15 sartarosh bilan suhbat** qiling (savollar: `07-BUSINESS.md`, 3-bo'lim). Ular hozir navbatni qanday yuritadi, nima og'riq, pul to'laydimi.
2. **Avval biznes ilovasi foydali bo'lsin**, keyin mijoz ilovasi. Sartarosh har kuni ishlatmasa, mijoz ko'radigan ma'lumot noto'g'ri bo'ladi.
3. **Bitta `appointment` modeli** — navbat ham, bron ham.
4. **Uch rol + admin panel**, ikki ilova emas.
5. **Bitta shahar, bitta tuman**dan boshlang.
6. **MVP ni qattiq kesing** — to'lov, chat, aksiyalar, tarmoqlar keyin.
7. **Ma'lumotlar modelini umumiy** qiling, interfeysni tor.
8. Huquqiy masalani (ma'lumotlarni lokal saqlash, yuridik shaxs) **boshida** hal qiling.
