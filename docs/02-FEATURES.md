# 02 — Funksiyalar

Ustuvorlik: **P0** — MVP, busiz chiqarilmaydi. **P1** — pilotdan keyingi birinchi yangilanishlar. **P2** — keyinroq.

## A. Mijoz ilovasi

### A1. Kirish va profil
| # | Funksiya | P |
|---|---|---|
| A1.1 | Mehmon rejimi: ro'yxatdan o'tmasdan ko'rish | P0 |
| A1.2 | Telefon + bir martalik kod orqali kirish | P0 |
| A1.3 | Profil: ism, rasm (ixtiyoriy), til | P0 |
| A1.4 | Akkauntni o'chirish (do'konlar talabi) | P0 |
| A1.5 | Telegram orqali kirish / kodni Telegramdan olish | P1 |
| A1.6 | Oila a'zolari (bola, ota uchun yozilish) | P1 |

### A2. Topish
| # | Funksiya | P |
|---|---|---|
| A2.1 | Bosh ekran: xizmat turlari (hozircha faqat "Sartaroshxona" faol, qolganlari "tez orada") | P0 |
| A2.2 | Uch xil ko'rinish: **Salonlar ro'yxati / Ustalar ro'yxati / Xarita** | P0 |
| A2.3 | Kartochkada: rasm, nom, baho, masofa, "hozir bo'sh" yoki "~N daq kutish", eng arzon narx | P0 |
| A2.4 | Saralash: yaqinligi, bahosi, kutish vaqti | P0 |
| A2.5 | Filtr: hozir ochiq, bugun joy bor, narx oralig'i, baho ≥ 4 | P0 |
| A2.6 | Nom bo'yicha qidiruv | P0 |
| A2.7 | Xaritada klasterlash, pin rangida bandlik (yashil/sariq/qizil) | P1 |
| A2.8 | Filtr: xizmat turi (soqol, bolalar sochi), qulayliklar (parkovka, konditsioner, karta qabul qiladi) | P1 |
| A2.9 | Sevimlilar | P0 |
| A2.10 | Yaqinda ko'rilganlar / "Oxirgi ustangiz" bloki | P1 |

### A3. Salon sahifasi
| # | Funksiya | P |
|---|---|---|
| A3.1 | Rasmlar galereyasi, nom, manzil, mo'ljal, ish vaqti, "hozir ochiq/yopiq" | P0 |
| A3.2 | Qo'ng'iroq qilish, xaritada yo'l ko'rsatish (tashqi navigatorga o'tish) | P0 |
| A3.3 | Ustalar ro'yxati: rasm, ism, baho, hozirgi holat, navbatdagilar soni, eng yaqin bo'sh vaqt | P0 |
| A3.4 | Umumiy baho va izohlar | P0 |
| A3.5 | Ulashish havolasi | P1 |
| A3.6 | Qulayliklar, ijtimoiy tarmoq havolalari | P1 |

### A4. Usta sahifasi
| # | Funksiya | P |
|---|---|---|
| A4.1 | Rasm, ism, tajriba, qisqa tavsif, baho, izohlar soni | P0 |
| A4.2 | **Jonli holat**: mijoz bilan / bo'sh / tanaffusda / bugun ishlamaydi | P0 |
| A4.3 | **Bugungi navbat**: nechta kishi, taxminiy bo'shash vaqti (boshqa mijozlar ismi ko'rsatilmaydi — faqat "Mijoz 1, 2..." va vaqt oraliqlari) | P0 |
| A4.4 | Xizmatlar: nom, narx, davomiylik | P0 |
| A4.5 | Portfolio (ish rasmlari) | P0 |
| A4.6 | Izohlar ro'yxati, usta javoblari | P0 |
| A4.7 | "Yozilish" tugmasi | P0 |

### A5. Yozilish
| # | Funksiya | P |
|---|---|---|
| A5.1 | Bir yoki bir necha xizmat tanlash (soch + soqol) — jami narx va davomiylik | P0 |
| A5.2 | "Eng yaqin vaqt" — bitta bosishda | P0 |
| A5.3 | Kun va vaqt tanlash (bo'sh slotlar) | P0 |
| A5.4 | Tasdiqlash ekrani: usta, xizmat, vaqt, narx, manzil, bekor qilish qoidasi | P0 |
| A5.5 | Ustaga izoh qoldirish | P1 |
| A5.6 | "Farqi yo'q, istalgan usta" — salon bo'yicha eng yaqin bo'sh usta | P1 |
| A5.7 | Boshqa odam uchun yozilish | P1 |
| A5.8 | Kutish ro'yxati: "shu kunga joy ochilsa xabar ber" | P2 |
| A5.9 | Takroriy yozilish (har 3 haftada) | P2 |

### A6. Mening yozuvlarim
| # | Funksiya | P |
|---|---|---|
| A6.1 | Faol yozuv kartochkasi: holat, **oldimda nechta kishi**, yangilanib turuvchi taxminiy vaqt | P0 |
| A6.2 | Bekor qilish | P0 |
| A6.3 | Vaqtni ko'chirish | P1 |
| A6.4 | Tarix, "yana yozilish" tugmasi | P0 |
| A6.5 | "Yo'ldaman" / "Keldim" belgisi | P1 |
| A6.6 | Kalendarga qo'shish | P2 |

### A7. Bildirishnomalar
| # | Hodisa | P |
|---|---|---|
| A7.1 | Yozuv tasdiqlandi / usta rad etdi / usta bekor qildi | P0 |
| A7.2 | Eslatma: 1 soat oldin (oldindan bron uchun) | P0 |
| A7.3 | "Navbatingiz yaqin: oldingizda 1 kishi" | P0 |
| A7.4 | "Usta kechikmoqda, yangi taxminiy vaqt ..." | P0 |
| A7.5 | Tashrifdan keyin: "Baholang" | P0 |
| A7.6 | SMS zaxira kanal (push yetib bormasa, faqat muhim hodisalar) | P1 |
| A7.7 | Telegram bot orqali | P1 |

### A8. Baho va izoh
| # | Funksiya | P |
|---|---|---|
| A8.1 | 1–5 yulduz + matn, faqat `completed` tashrifga, bitta tashrif = bitta baho | P0 |
| A8.2 | Tayyor teglar ("tez", "toza", "xushmuomala", "vaqtida") | P1 |
| A8.3 | Rasm qo'shish | P2 |
| A8.4 | Izoh ustidan shikoyat | P0 |
| A8.5 | O'z izohini tahrirlash (cheklangan muddat) | P1 |

## B. Biznes ilovasi

### B1. Onboarding
| # | Funksiya | P |
|---|---|---|
| B1.1 | Telefon + kod | P0 |
| B1.2 | Yangi biznes yaratish: nom, turi, manzil (xaritada pin), telefon, rasmlar | P0 |
| B1.3 | Mavjud biznesga taklif kodi/havola orqali qo'shilish | P0 |
| B1.4 | Tayyor xizmat shablonlari (soch olish, soqol, bolalar sochi, ukladka...) | P0 |
| B1.5 | Standart ish jadvali bitta bosishda | P0 |
| B1.6 | Moderatsiya holati ko'rsatkichi | P0 |
| B1.7 | Profil to'liqligi ko'rsatkichi ("70% — portfolio qo'shing") | P1 |

### B2. Bugun ekrani (asosiy ekran)
| # | Funksiya | P |
|---|---|---|
| B2.1 | Bugungi yozuvlar vaqt tartibida, joriy mijoz yuqorida | P0 |
| B2.2 | Katta tugmalar: **Boshladim / Tugatdim / Kelmadi** | P0 |
| B2.3 | **"+ Mijoz"** — ko'chadan kirgan mijozni qo'shish (xizmat tanlash yetarli; ism va telefon ixtiyoriy) | P0 |
| B2.4 | Tugatishda: yakuniy summa (o'zgartirish mumkin), to'lov turi (naqd/karta/o'tkazma) | P0 |
| B2.5 | Tezkor tanaffus: 15 / 30 / 60 daqiqa | P0 |
| B2.6 | "Kechikyapman" — keyingi mijozlarga avtomatik xabar | P0 |
| B2.7 | Holat tugmasi: ishdaman / bugun tugatdim | P0 |
| B2.8 | Yangi yozuv kelganda ovozli bildirishnoma | P0 |
| B2.9 | Yozuvni qo'lda tasdiqlash/rad etish (agar avto-tasdiq o'chirilgan bo'lsa) | P0 |
| B2.10 | Navbat tartibini qo'lda o'zgartirish | P1 |
| B2.11 | Xizmat davomida qo'shimcha xizmat qo'shish | P1 |
| B2.12 | Choy puli (tips) kiritish | P1 |

### B3. Kalendar
| # | Funksiya | P |
|---|---|---|
| B3.1 | Kun ko'rinishi, kelgusi kunlarga o'tish | P0 |
| B3.2 | Mijozni qo'lda yozib qo'yish (telefon qilgan mijoz) | P0 |
| B3.3 | Vaqtni bloklash (shaxsiy ish) | P0 |
| B3.4 | Hafta ko'rinishi | P1 |
| B3.5 | Ega uchun: barcha ustalar bir ekranda | P1 |

### B4. Profil va sozlamalar
| # | Funksiya | P |
|---|---|---|
| B4.1 | Usta profili: rasm, ism, tavsif, tajriba | P0 |
| B4.2 | Portfolio rasmlari | P0 |
| B4.3 | Xizmatlar: nom, narx, davomiylik, faol/nofaol | P0 |
| B4.4 | Haftalik ish jadvali + tanaffuslar | P0 |
| B4.5 | Istisnolar: dam olish kuni, ta'til, qisqa kun | P0 |
| B4.6 | Bron sozlamalari: avto-tasdiq, necha kun oldinga, minimal oldindan vaqt, slot qadami | P0 |
| B4.7 | "Mijozga qanday ko'rinadi" — oldindan ko'rish | P1 |
| B4.8 | Shaxsiy havola va QR kod (chop etish uchun) | P1 |
| B4.9 | Narx "…dan boshlab" formati | P1 |

### B5. Salon boshqaruvi (faqat `owner`)
| # | Funksiya | P |
|---|---|---|
| B5.1 | Salon ma'lumotlari, rasmlar, manzil, ish vaqti | P0 |
| B5.2 | Ustalarni taklif qilish, o'chirish, vaqtincha yashirish | P0 |
| B5.3 | Salon xizmatlari katalogi (ustalar undan tanlaydi, narx/vaqtni o'zgartira oladi) | P0 |
| B5.4 | Barcha ustalar bo'yicha hisobot | P1 |
| B5.5 | Ruxsatlar: usta narxni o'zi o'zgartira oladimi, moliyani ko'radimi | P1 |
| B5.6 | Ulush sozlamasi (foiz yoki kreslo ijarasi) | P1 |

### B6. Hisob-kitob
| # | Funksiya | P |
|---|---|---|
| B6.1 | Bugun: mijozlar soni, tushum, to'lov turlari bo'yicha | P0 |
| B6.2 | Hafta / oy / ixtiyoriy davr | P0 |
| B6.3 | Xizmatlar bo'yicha taqsimot | P1 |
| B6.4 | Xarajatlar kiritish (ijara, material, boshqa) → sof foyda | P1 |
| B6.5 | Usta ulushi / salon ulushi hisob-kitobi | P1 |
| B6.6 | Grafiklar: kunlar bo'yicha tushum, band soatlar, eng gavjum vaqt | P1 |
| B6.7 | Yangi va qaytgan mijozlar nisbati, kelmaganlar foizi | P1 |
| B6.8 | Excel/PDF eksport | P2 |

> Eslatma: bu **boshqaruv hisobi**, soliq/fiskal hisobot emas. Onlayn-kassa va soliq integratsiyasi ko'lamdan tashqari. Buni ilovada ham aniq yozib qo'yish kerak.

### B7. Mijozlar bazasi
| # | Funksiya | P |
|---|---|---|
| B7.1 | Mijozlar ro'yxati (tashrif buyurganlar), tashriflar tarixi | P1 |
| B7.2 | Mijoz haqida shaxsiy eslatma (faqat ustaga ko'rinadi) | P1 |
| B7.3 | Kelmaganlar hisobi, mijozni bloklash | P1 |
| B7.4 | "Uzoq kelmagan mijozlar" ro'yxati | P2 |
| B7.5 | Ommaviy xabar yuborish (aksiya) | P2 |

### B8. Izohlar
| # | Funksiya | P |
|---|---|---|
| B8.1 | O'z izohlarini ko'rish, yangi izoh haqida bildirishnoma | P0 |
| B8.2 | Izohga javob yozish | P1 |
| B8.3 | Izoh ustidan shikoyat qilish | P0 |

## C. Admin panel

| # | Funksiya | P |
|---|---|---|
| C1 | Admin kirishi (alohida, 2 bosqichli) | P0 |
| C2 | Yangi bizneslar navbati: ko'rish, tasdiqlash, rad etish (sabab bilan) | P0 |
| C3 | Biznes/usta/mijozni qidirish, ko'rish, bloklash | P0 |
| C4 | Izohlar bo'yicha shikoyatlar, izohni yashirish | P0 |
| C5 | Asosiy ko'rsatkichlar paneli | P0 |
| C6 | Xizmat shablonlari va kategoriyalarni boshqarish | P1 |
| C7 | Obuna va to'lovlarni boshqarish | P1 |
| C8 | Admin amallar jurnali (audit log) | P0 |
| C9 | Foydalanuvchi nomidan ko'rish (support uchun) | P2 |
| C10 | Ommaviy bildirishnoma yuborish | P2 |

## D. Tizim darajasidagi talablar

| # | Talab | P |
|---|---|---|
| D1 | Real-time: navbat o'zgarishi mijoz ekranida ≤ 3 soniyada | P0 |
| D2 | Internet uzilganda usta ilovasi oxirgi holatni ko'rsatadi; "Boshladim/Tugatdim" navbatga yoziladi va qayta ulanganda yuboriladi | P1 |
| D3 | Ikki til: uz (lotin), ru | P0 |
| D4 | Qorong'i rejim | P1 |
| D5 | Kodlar so'rovini cheklash (raqam, IP, qurilma bo'yicha) | P0 |
| D6 | Majburiy yangilash mexanizmi (minimal versiya) | P0 |
| D7 | Xatolar monitoringi va analitika | P0 |
| D8 | Rasmlarni siqish va CDN/obyekt ombori | P0 |
| D9 | Kunlik zaxira nusxa, tiklashni sinash | P0 |
| D10 | Kirillcha o'zbek, ingliz tili | P2 |
