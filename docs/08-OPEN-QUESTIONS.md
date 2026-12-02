# 08 — Ochiq savollar va qarorlar jurnali

## Ochiq savollar

| # | Savol | Tavsiya / holat | Qachon kerak |
|---|---|---|---|
| S-15 | **Mobil ilova yoki Telegram Mini App?** | Egasi veb-versiyani sinab ko'rgach hal qiladi. Tavsiya: avval **Telegram Mini App** (mijoz o'rnatmasdan ochadi, kirish Telegram orqali — SMS xarajati yo'q, bildirishnoma bot orqali bepul) + usta uchun ham Telegram; keyin do'konlarga Capacitor bilan o'ralgan ilova. Hozirgi veb-kod ikkalasiga ham yaraydi. | Sinovdan keyin |
| S-16 | **Ilova yopiq bo'lganda bildirishnoma qanday yetadi?** | Hozir yetmaydi (faqat ilova ochiq bo'lsa). S-15 ga bog'liq: Telegram bot yoki push. Busiz "30 daqiqa oldin eslatma" amalda ishlamaydi. | Pilotdan oldin — **bloklovchi** |
| S-7 | SMS provayder (kirish kodi uchun)? | 2–3 mahalliy provayderni narx va API bo'yicha taqqoslash. Telegram orqali kirish tanlansa — SMS faqat zaxira. | Pilotdan oldin — **bloklovchi** |
| S-5 | Xosting (O'zbekistonda)? | Mahalliy provayderlarni narx, ishonchlilik, zaxira nusxa bo'yicha taqqoslash | Pilotdan oldin |
| S-6 | Yuridik shakl (YaTT/MChJ)? | Do'kon akkauntlari, SMS va to'lov shartnomalari uchun kerak | Pilotdan oldin |
| S-17 | "5 daqiqada kelmasa avtomatik bekor" qoidasi amalda qanday ishlaydi? | Usta "Keldi"ni bosishni unutsa, kelgan mijozning broni bekor bo'lishi mumkin. Himoya choralari qo'yilgan (`docs/03`, 9-bo'lim), lekin haqiqiy ustalar bilan sinab, chegarani (5 daqiqa) va standart holatni qayta ko'rish kerak. | Pilot davomida |
| S-8 | Xarita: OpenStreetMap qoladimi yoki Yandex/2GIS? | Mahalliy manzillar aniqligini sinab ko'rish; Yandex MapKit litsenziya shartlarini tekshirish | Pilotdan oldin |
| S-4 | Qaysi shahar va tumandan boshlanadi? | Egasi shaxsan borib ulay oladigan joy | Pilotdan oldin |
| S-11 | Pilot uchun rozi bo'lgan sartaroshlar bormi? | 10–15 sartarosh bilan suhbat (`docs/07`, 3-bo'lim) | Hozir |
| S-12 | Oylik byudjet (SMS, server, akkauntlar)? | Minimal xarajatlar ro'yxatini tuzish | Pilotdan oldin |
| S-18 | Dastur nomi imlosi: "AS-Groop" — ataylabmi ("Group" emas)? | Do'kon va domen uchun yakuniy yozilishini tasdiqlash. Kodda hozir egasi yozganidek: AS-Groop. | Nashrdan oldin |
| S-13 | Ayollar salonlari qachon va qanday? | Shu ilova ichida alohida bo'lim; Faza 4 | Keyin |
| S-19 | Ega boshqa ustalarning yozuvlarini boshqara oladimi (`shared` rejimida)? | Server ruxsat beradi; interfeysda hozircha faqat hisobot ko'rinadi. Kerakligini ustalar bilan aniqlash. | Pilot davomida |

## Keyinga qoldirilgan g'oyalar

Yangi g'oya paydo bo'lsa — kodga emas, shu yerga.

- Salon eshigidagi QR: mijoz skanerlab o'zi navbatga qo'shiladi (ilovasiz)
- Salon ichidagi televizor/planshet uchun "navbat tablosi" ekrani
- Oldindan to'lov / depozit (kelmay qolishga qarshi eng kuchli chora)
- Bo'sh soatlarga avtomatik chegirma
- Soch turmagi rasmini yuklab "shunaqa qiling" deb ustaga yuborish
- Ustaning haqiqiy o'rtacha tezligi asosida davomiylikni avtomatik sozlash
- Mijozlar bazasi: tashriflar tarixi, usta eslatmalari, qora ro'yxat
- Xarajatlar hisobi va sof foyda
- Uyga chaqirish xizmati, sovg'a sertifikatlari
- Ustalar uchun ish e'lonlari
- Sun'iy intellekt: yuz shakliga mos turmak tavsiyasi

## Qarorlar jurnali

Format: sana — qaror — sabab. Yangi qaror pastga qo'shiladi; eski qaror o'zgarsa o'chirilmaydi, "bekor qilindi" deb belgilanadi.

| Sana | Qaror | Sabab |
|---|---|---|
| 2026-12-02 | Navbat va bron — bitta `appointment` modeli | Ikki alohida tizim to'qnashadi (`00`, 3.1) |
| 2026-12-02 | Rollar: client, staff, owner, admin; ikkinchi ilova — "biznes ilovasi" | Salon egasi va platforma boshqaruvi dastlabki g'oyada yo'q edi |
| 2026-12-02 | Domen nomlari umumiy (`business`, `staff`, `service`) | Boshqa vertikallarga qayta yozmasdan kengayish |
| 2026-12-02 | Baho faqat tugallangan tashrifdan keyin | Soxta baholarga qarshi |
| 2026-12-02 | Birinchi versiyada onlayn to'lov, chat, aksiyalar yo'q | Ko'lamni cheklash |
| 2026-12-02 | Kirish: telefon + bir martalik kod | Mahalliy odat; parol yo'q |
| 2026-12-02 | Ma'lumotlar O'zbekistondagi serverda | Qonun talabi (yurist tasdiqlashi kerak) |
| 2026-12-02 | ~~Stek: Flutter + NestJS + PostgreSQL (tavsiya)~~ — **bekor qilindi**, quyidagiga almashtirildi | |
| 2026-12-02 | **Nom: "AS", to'liq nomi "AS-Groop"** | Egasi qarori |
| 2026-12-02 | **Birinchi versiya — uchta veb-ilova** (React + Vite), server Fastify + PostgreSQL | Egasi: "avval sinab ko'ramiz, mobil yoki Telegram ilova bo'lishini keyin hal qilamiz". Veb darhol sinaladi, Telegram Mini App aynan veb, mobilga Capacitor bilan o'raladi. Flutter tanlansa Telegram yo'li yopilardi. |
| 2026-12-02 | **Vaqt oralig'ini (slot qadami, davomiylik) usta o'zi sozlaydi**; alohida mijoz uchun davomiylik va narxni o'zgartira oladi; mijoz bir necha xizmatni birga tanlaydi | Egasi qarori |
| 2026-12-02 | **Usta vaqtni sursa, mijozga xabar boradi** va kelish qayta tasdiqlanadi | Egasi qarori |
| 2026-12-02 | **Hisob-kitob rejimlari: `shared` / `rent` / `private`.** Usta faqat o'z hisobini ko'radi; ega faqat `shared` da umumiyni ko'radi; `rent` da faqat ijara to'lovini kuzatadi | Egasi: ko'pchilik sartaroshxonalarda ustalar o'rin ijarasiga o'tiradi va hech kimga hisobot bermaydi |
| 2026-12-02 | **Xizmatlar ustaga tegishli** (salon katalogi yo'q) | Ijara rejimida har usta narxni o'zi belgilaydi; egasi: "sozlamalar sartarosh tomonidan saqlanadi" |
| 2026-12-02 | **Admin panel majburiy** — platformadagi hamma narsani nazorat qiladi (salonlar, foydalanuvchilar, yozuvlar, izohlar, amallar jurnali) | Egasi qarori |
| 2026-12-02 | **Usta holati ham avtomatik, ham qo'lda**: jadvaldan hisoblanadi; qo'lda — tanaffus, "ishni tugatdim", "ishga qaytdim" | Egasi qarori; alohida "onlayn/oflayn" tugma unutiladi |
| 2026-12-02 | **Kelish qoidasi:** 30 daqiqa oldin eslatma + "Kelaman / Kela olmayman"; usta istalgan vaqtda so'rashi mumkin; 10 daqiqa oldin kelib turish; usta "Keldi" belgilaydi; vaqtdan 5 daqiqa o'tib belgilanmasa bron avtomatik bekor; usta mijozga qo'ng'iroq qila oladi | Egasi qarori. Talqin: "5 daqiqa" — belgilangan vaqtdan keyin; usta band bo'lsa bekor qilinmaydi; usta qoidani o'chira oladi (S-17) |
| 2026-12-02 | Monetizatsiya: mijozga doim bepul; pilotda ustaga ham bepul; keyin usta boshiga oylik obuna | Egasi tasdiqladi |
| 2026-12-02 | Har bir yakunlangan ish commit va push qilinadi (`main`) | Egasining doimiy ko'rsatmasi |
| 2026-12-02 | Navbatda boshqa mijozlarning ismi ko'rsatilmaydi — "Mijoz 1, 2…" | Maxfiylik |
