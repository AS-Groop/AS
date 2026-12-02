# 08 — Ochiq savollar va qarorlar jurnali

## Ochiq savollar

**Bloklovchi** — kod boshlanishidan oldin javob kerak.

| # | Savol | Tavsiya | Bloklovchi |
|---|---|---|---|
| S-1 | Loyiha/ilova nomi? | Qisqa, o'zbek va rus tilida oson talaffuz qilinadigan, "sartarosh"ga bog'lanmagan (kengayish uchun). Domen va do'konlarda bo'shligini tekshirish | Yo'q (ishchi nom bilan boshlasa bo'ladi) |
| S-2 | Egasining dasturlash tajribasi qanday? Qaysi til/freymvorklarni biladi? Yolg'iz ishlaydimi yoki jamoa bormi? | Stek shunga moslanadi (`04`). Standart tavsiya: Flutter + NestJS + PostgreSQL | **Ha** |
| S-3 | Haftasiga qancha vaqt ajratiladi? Maqsadli chiqish sanasi? | Yo'l xaritasi shunga qarab qayta baholanadi | **Ha** |
| S-4 | Qaysi shahar va tumandan boshlanadi? | Egasi shaxsan borib ulay oladigan joy | Yo'q |
| S-5 | Xosting provayderi (O'zbekistonda)? | Bir necha mahalliy provayderni narx, ishonchlilik, zaxira imkoniyati bo'yicha taqqoslash | Faza 1.5 gacha |
| S-6 | Yuridik shakl bormi (YaTT/MChJ)? | Do'kon akkauntlari va SMS shartnomasi uchun kerak; erta boshlash | Faza 1.5 gacha |
| S-7 | SMS provayder? | 2–3 tasini narx va API bo'yicha taqqoslash | Faza 1.1 |
| S-8 | Xarita SDK? | Yandex MapKit — litsenziya shartlari tekshirilgach | Faza 1.3 |
| S-9 | Dizayn kim tomonidan? Dizayner bormi yoki tayyor komponentlar asosidami? | MVP uchun Material 3 asosida toza dizayn tizimi + 2–3 asosiy ekranga alohida e'tibor | Faza 1.1 |
| S-10 | iOS va Android bir vaqtdami? | Usta ilovasi — avval Android (suhbatda tekshirish); mijoz — ikkalasi | Yo'q |
| S-11 | Pilot uchun rozi bo'lgan sartaroshlar bormi? | Faza 0 da topish | Yo'q |
| S-12 | Byudjet bormi (SMS, server, akkauntlar, stikerlar)? | Oylik minimal xarajatlar ro'yxatini tuzish | Yo'q |
| S-13 | Ayollar salonlari qachon? Alohida ilovami yoki shu ilova ichidami? | Shu ilova, alohida bo'lim; Faza 4 | Yo'q |
| S-14 | Mijozning to'liq ismi boshqa mijozlarga navbatda ko'rinadimi? | Yo'q — faqat "Mijoz 1, 2…" | Qaror qabul qilingan deb hisoblanadi, e'tiroz bo'lmasa |

## Keyinga qoldirilgan g'oyalar

Yangi g'oya paydo bo'lsa — kodga emas, shu yerga.

- Salon eshigidagi QR: mijoz skanerlab o'zi navbatga qo'shiladi (ilovasiz, veb orqali)
- Salon ichidagi televizor/planshet uchun "navbat tablosi" ekrani
- Bo'sh soatlarga avtomatik chegirma
- Soch turmagi rasmini yuklab "shunaqa qiling" deb ustaga yuborish
- Ustaning haqiqiy o'rtacha tezligi asosida davomiylikni avtomatik sozlash
- Uyga chaqirish xizmati
- Sovg'a sertifikatlari
- Ustalar uchun ish e'lonlari (salon usta qidiradi)
- Sun'iy intellekt: yuz shakliga mos turmak tavsiyasi

## Qarorlar jurnali

Format: sana — qaror — sabab. Yangi qaror pastga qo'shiladi; eski qaror o'zgarsa o'chirilmaydi, "bekor qilindi" deb belgilanadi.

| Sana | Qaror | Sabab |
|---|---|---|
| 2026-12-02 | Navbat va bron — bitta `appointment` modeli | Ikki alohida tizim to'qnashadi (`00`, 3.1) |
| 2026-12-02 | Rollar: client, staff, owner, admin; ikkinchi ilova — "biznes ilovasi" | Salon egasi va platforma boshqaruvi dastlabki g'oyada yo'q edi |
| 2026-12-02 | Domen nomlari umumiy (`business`, `staff`, `service`) | Boshqa vertikallarga qayta yozmasdan kengayish |
| 2026-12-02 | Baho faqat tugallangan tashrifdan keyin | Soxta baholarga qarshi |
| 2026-12-02 | MVP da onlayn to'lov, chat, aksiyalar yo'q | Ko'lamni cheklash |
| 2026-12-02 | Kirish: telefon + bir martalik kod | Mahalliy odat; parol yo'q |
| 2026-12-02 | Ma'lumotlar O'zbekistondagi serverda | Qonun talabi (yurist tasdiqlashi kerak) |
| 2026-12-02 | Stek (Flutter + NestJS + PostgreSQL) — **tavsiya, tasdiqlanmagan** | S-2 javobini kutmoqda |
