# 03 — Navbat va bron mantig'i

Loyihaning eng muhim va eng qiyin qismi. Vaqt, status yoki navbatga tegadigan har qanday koddan oldin shu hujjatni o'qing.

## 1. Asosiy g'oya

**Alohida "navbat" va alohida "bron" yo'q.** Bitta obyekt — `appointment` (yozuv). Har bir yozuvda usta, xizmat(lar), rejalashtirilgan boshlanish va tugash vaqti bor.

- "Oldindan yozilish" = mijoz vaqtni o'zi tanlaydi.
- "Jonli navbatga turish" = tizim eng yaqin bo'sh oraliqni o'zi tanlaydi.
- "Ko'chadan kirgan mijoz" = usta qo'shadi, tizim eng yaqin bo'sh oraliqqa qo'yadi.

**Navbat** — ustaning bugungi, hali tugallanmagan yozuvlari, vaqt bo'yicha tartiblangan. Mijozga ko'rinadigan "navbatda 3 kishi, ~16:10 da bo'shaydi" shu ro'yxatdan hisoblanadi.

Nega shunday: ikkita alohida tizim bo'lsa, ular to'qnashadi (bron qilgan mijoz kelganda jonli navbatdagilar orqaga suriladi). Bitta vaqt o'qida hamma o'z joyini oldindan biladi.

## 2. Yozuv manbalari (`source`)

| Qiymat | Kim yaratdi | Mijoz akkaunti |
|---|---|---|
| `client_app` | Mijoz ilovadan | Bor |
| `staff_walk_in` | Usta — ko'chadan kirgan mijoz | Yo'q (ixtiyoriy ism/telefon) |
| `staff_manual` | Usta — telefon qilgan mijozni yozib qo'ydi | Ixtiyoriy |
| `web` / `telegram` | Faza 2 | Bor |

## 3. Statuslar

```
                 ┌──────────── rejected (usta rad etdi)
                 │
 pending ────────┼──► confirmed ──► in_progress ──► completed
 (qo'lda tasdiq  │        │
  yoqilgan bo'lsa)│        ├──► cancelled_by_client
                 │        ├──► cancelled_by_staff
                 │        └──► no_show
                 └──────────── expired (usta N daqiqada javob bermadi)
```

| Status | Ma'nosi | Slotni band qiladimi |
|---|---|---|
| `pending` | Usta tasdig'ini kutmoqda | Ha |
| `confirmed` | Tasdiqlangan, kutilmoqda | Ha |
| `in_progress` | Xizmat ko'rsatilmoqda | Ha |
| `completed` | Tugadi | Yo'q (o'tmish) |
| `cancelled_by_client` | Mijoz bekor qildi | Yo'q |
| `cancelled_by_staff` | Usta bekor qildi | Yo'q |
| `rejected` | Usta rad etdi | Yo'q |
| `expired` | Usta javob bermadi | Yo'q |
| `no_show` | Mijoz kelmadi | Yo'q |

Qoidalar:
- Standart holatda **avto-tasdiq yoqilgan**: yozuv darhol `confirmed`. `pending` faqat usta sozlamada qo'lda tasdiqni yoqqan bo'lsa.
- `staff_walk_in` har doim `confirmed` dan boshlanadi; agar usta bo'sh bo'lsa — to'g'ridan-to'g'ri `in_progress`.
- Bitta ustada bir vaqtda faqat bitta `in_progress` bo'lishi mumkin.
- Tugallangan statuslar (`completed`, `cancelled_*`, `rejected`, `expired`, `no_show`) o'zgarmaydi. Istisno: usta xato bosgan bo'lsa 5 daqiqa ichida "qaytarish".
- Har bir status o'zgarishi `appointment_events` jadvaliga yoziladi (kim, qachon, nimadan nimaga).
- Qo'shimcha belgi (status emas): `client_arrived_at` — mijoz "Keldim" bosdi yoki usta belgiladi.

## 4. Vaqt maydonlari

| Maydon | Ma'nosi |
|---|---|
| `scheduled_start`, `scheduled_end` | Reja. Slot bandligi shu oraliq bo'yicha tekshiriladi. |
| `estimated_start` | Jonli taxmin — navbatning hozirgi holatiga qarab qayta hisoblanadi. |
| `actual_start`, `actual_end` | Usta "Boshladim" / "Tugatdim" bosgan payt. |

`estimated_start` bazada saqlanmaydi — har so'rovda navbatning hozirgi holatidan hisoblanadi (`services/schedule.ts` → `etaFor`).

`scheduled_*` — va'da. `estimated_start` — hozirgi haqiqat. Mijozga ikkalasi ham kerak: "Yozilgan vaqtingiz 17:00, taxminan 17:10 da boshlanadi".

## 5. Bo'sh slotlarni hisoblash

Kirish: usta, sana, tanlangan xizmatlarning jami davomiyligi `D`.

```
bo'sh_oraliqlar = ish_vaqti(usta, sana)
                − tanaffus / dam / bloklangan vaqtlar (time_off)
                − faol yozuvlar (scheduled_start..scheduled_end + bufer)
                − cho'zilib ketgan joriy xizmat (taxminiy tugashigacha)

slotlar = har bir bo'sh oraliq ichida usta belgilagan qadam bilan,
          uzunligi ≥ D bo'lgan boshlanish nuqtalari
```

**Vaqt oralig'ini usta o'zi sozlaydi** (Biznes ilovasi → Bron sozlamalari). Sozlamalar `staff_members` da:

| Parametr | Standart | Izoh |
|---|---|---|
| `slot_step_min` | 30 | Slot qadami (10 / 15 / 20 / 30 / 45 / 60) |
| `buffer_min` | 0 | Yozuvlar orasidagi tozalash vaqti |
| `max_advance_days` | 14 | Necha kun oldinga yozilish mumkin |
| `auto_confirm` | true | O'chirilsa — har bir yozuvni usta qo'lda tasdiqlaydi |
| `accepts_online` | true | Ilovadan yozuv qabul qiladimi |
| `auto_no_show` | true | Kelmagan mijozning bronini avtomatik bekor qilish (9-bo'lim) |

Barcha ustalar uchun umumiy raqamlar `backend/src/config.ts` → `rules` da (mijoz kamida 10 daqiqa oldin yoziladi va h.k.).

**Alohida mijoz uchun o'zgartirish.** Usta yozuv qo'shayotganda yoki vaqtni surayotganda davomiylik va narxni shu mijoz uchun boshqacha kiritishi mumkin (`durationMin`, `price`). Mijoz esa bir necha xizmatni birga tanlaydi — davomiylik va narx yig'indisi olinadi.

Slotlar soat to'riga tekislanadi (qadam 30 bo'lsa: 10:00, 10:30 …). Bo'sh oraliq to'rga tushmaydigan vaqtdan boshlansa (masalan ko'chadan mijoz 10:20 da tugaydi), o'sha vaqt ham slot sifatida taklif qilinadi — vaqt bekor ketmasligi uchun.

Davomiylik manbai: ustaning o'z xizmatidagi qiymat (`services.duration_min`). Keyinroq: ustaning haqiqiy o'rtacha vaqti asosida avtomatik taklif.

## 6. "Eng yaqin vaqt" (jonli navbatga turish)

Mijoz "Eng yaqin vaqtga yozilish"ni bosadi yoki usta "+ Mijoz" bosadi:

1. Bugungi bo'sh oraliqlar hisoblanadi (5-bo'lim).
2. Davomiylik `D` sig'adigan birinchi oraliq olinadi.
3. Yozuv shu oraliqqa `scheduled_start` bilan yaratiladi.

Ko'chadan kirgan mijoz uchun slot qadami hisobga olinmaydi — joriy mijozdan keyingi birinchi daqiqadan. Mijoz ilovasidan esa mijozning yetib kelish vaqti hisobga olinadi: slot `hozir + 10 daqiqa` dan erta taklif qilinmaydi.

**Natija:** ko'chadan kirgan mijoz kelajakdagi bron bilan to'qnashmaydi — u bron oldidagi bo'shliqqa sig'sa o'sha yerga, sig'masa brondan keyinga tushadi. Usta buni ekranda ko'radi: "Bu mijoz 16:20 da boshlanadi — 17:00 dagi brondan oldin ulguradi" yoki "Faqat 17:30 dan keyin".

## 7. Jonli taxmin (ETA)

Reja va haqiqat doim farq qiladi: xizmat cho'ziladi, mijoz kechikadi. `estimated_start` har bir hodisada (boshlash, tugatish, qo'shish, bekor qilish, tanaffus) shu usta uchun qayta hisoblanadi:

```
kursor = hozir
agar in_progress yozuv bor bo'lsa:
    kursor = max(hozir, actual_start + rejadagi_davomiylik)

har bir keyingi confirmed yozuv uchun (scheduled_start tartibida):
    estimated_start = max(kursor, scheduled_start)
    kursor = estimated_start + davomiylik + buffer
```

Muhim: `max(kursor, scheduled_start)` — usta oldinda ketayotgan bo'lsa ham, bron qilgan mijozning vaqti **oldinga surilmaydi** (u hali kelmagan). Faqat kechikish keyingilarga uzatiladi.

Agar xizmat rejadagidan uzoq davom etayotgan bo'lsa (`hozir > actual_start + davomiylik`), kursor = `hozir + 5 daqiqa` (taxminiy qoldiq) — aks holda ETA "hozir" deb ko'rsatib turaveradi.

### Mijozga ko'rsatish
- Aniq nuqta emas, **oraliq**: `estimated_start` … `estimated_start + 15 daq`.
- "Oldingizda N kishi" = shu ustaning `estimated_start` i menikidan oldin bo'lgan `confirmed` + `in_progress` yozuvlari soni.
- Usta sahifasidagi umumiy ko'rsatkich: "Navbatda N kishi · ~HH:MM da bo'shaydi" = oxirgi faol yozuvning taxminiy tugashi (faqat bugungi uzluksiz zanjir; kechki alohida bron hisobga olinmaydi — u alohida "18:00–18:40 band" deb ko'rinadi).

### Ma'lumot eskirganda
Agar ish vaqti bo'lsa-yu, usta ilovasidan oxirgi `T = 90 daqiqa` ichida hech qanday faollik bo'lmasa va shu vaqtda rejada yozuv bo'lgan bo'lsa → jonli holat o'rniga "Jonli ma'lumot yo'q" ko'rsatiladi. Yolg'on "bo'sh" dan ko'ra halol "bilmaymiz" yaxshi. Bron qilish mumkin bo'lib qoladi.

## 8. Usta holati (avtomatik hisoblanadi)

| Holat | Shart |
|---|---|
| `busy` — mijoz bilan | `in_progress` yozuv bor |
| `free` — bo'sh | Ish vaqti, tanaffus emas, `in_progress` yo'q |
| `on_break` — tanaffusda | Rejali yoki tezkor tanaffus faol |
| `off_today` — bugun ishlamaydi | Jadval bo'yicha dam yoki istisno |
| `closed` — ish vaqti tugagan/boshlanmagan | Jadvaldan tashqari |
| `unknown` — ma'lumot yo'q | 7-bo'limdagi eskirish qoidasi |

Qo'lda o'zgartirish faqat istisno yaratadi: "bugun tugatdim" (qolgan ish vaqtini bloklaydi), "tanaffus N daqiqa" (vaqtni bloklaydi). Alohida "onlayn/oflayn" tugmasi yo'q — unutiladi.

## 9. Kechikish va kelmay qolish

Egasi bilan kelishilgan qoida (2026-12-02). Raqamlar: `backend/src/config.ts` → `rules`.

### Mijoz tomoni: kelishni tasdiqlash

| Qachon | Nima bo'ladi |
|---|---|
| Yozuvga **30 daqiqa** qolganda | Mijozga eslatma: "Kelasizmi?" — ikki tugma: **Kelaman** / **Kela olmayman**. Yozuvda `attendance = 'asked'`. |
| Mijoz "Kelaman" bosdi | `attendance = 'yes'`, ustaga xabar boradi. |
| Mijoz "Kela olmayman" bosdi | Yozuv bekor (`cancelled_by_client`), ustaga xabar, vaqt bo'shaydi. |
| **Istalgan vaqtda** | Usta o'zi "Kelasizmi?" so'rovini yuborishi mumkin (yozuv menyusi → so'rash). Mijoz xuddi shu tugmalar bilan javob beradi. |
| Vaqtdan **10 daqiqa oldin** | Mijoz usta oldida bo'lishi kerak (eslatma matnida aytiladi). Usta **"Keldi"** deb belgilaydi (`arrived_at`). |
| Belgilangan vaqt keldi, "Keldi" belgilanmagan | Ustaga ogohlantirish: "Mijoz keldimi? 5 daqiqada belgilanmasa yozuv bekor bo'ladi". |
| Vaqtdan **5 daqiqa** o'tdi, hali belgilanmagan | Bron **avtomatik bekor** bo'ladi (`no_show`), ikkala tomonga xabar. |

Avtomatik bekor qilishning himoya shartlari (yolg'on bekor qilmaslik uchun):
- Faqat ilova orqali yoki usta oldindan yozib qo'ygan yozuvlarga tegishli. Ko'chadan kirgan mijoz qo'shilganda avtomatik "keldi" deb belgilanadi.
- Usta "Boshladim"ni bossa — bu ham kelganlikni bildiradi.
- **Usta band bo'lsa** (oldingi mijoz cho'zilgan) bekor qilinmaydi — kechikish ustaning o'zida.
- Usta bu qoidani o'zi uchun o'chirib qo'yishi mumkin (`auto_no_show = false`) — unda "Kelmadi"ni qo'lda bosadi.

**Soxta bronni aniqlash.** Usta yozuvdagi mijoz telefon raqamini ko'radi va istalgan vaqtda qo'ng'iroq qilishi mumkin (ilovada "Qo'ng'iroq" tugmasi). Mijozning oldingi kelmay qolishlari soni ham ustaga ko'rinadi.

### Kelmaganlik oqibati (mijoz uchun)
- Hisob oxirgi 60 kun bo'yicha yuritiladi.
- **3 marta** kelmagan mijoz faqat **bugungi kunga** yozila oladi (oldindan bron yopiladi), toki eski holatlar 60 kunlik oynadan chiqmaguncha.
- Admin panelda kelmaganlar soni ko'rinadi; admin foydalanuvchini bloklashi mumkin.
- Keyingi bosqich: oldindan to'lov / depozit.

### Usta vaqtni o'zgartirsa
Usta yozuvni oldinga yoki orqaga sursa (`reschedule`), mijozga darhol xabar boradi: eski vaqt → yangi vaqt, va kelishni qayta tasdiqlash so'raladi. Eslatma hisoblagichlari yangi vaqt bo'yicha qaytadan boshlanadi.

### Usta kechiksa
- Taxminiy boshlanish rejadan **15+ daqiqa** surilsa (oldingi mijoz cho'zilgani sababli), mijozga avtomatik xabar: "Usta kechikmoqda, taxminan HH:MM da boshlanadi". Kechikish yana 10+ daqiqaga oshsa — qayta xabar.

### Bekor qilish
- Mijoz: boshlanmagan yozuvni istalgan vaqt bekor qila oladi.
- Usta: ilova orqali kelgan mijoz yozuvini bekor qilishda sabab yozishi shart; mijozga darhol xabar boradi.
- Usta salondan chiqarilsa, uning kelajakdagi yozuvlari bekor qilinadi va mijozlarga xabar boradi.

## 10. Suiiste'moldan himoya

- Bitta mijozda bir vaqtda maksimum **2 ta** faol yozuv; bitta ustaga bir kunda 1 ta.
- Bir vaqtga to'g'ri keladigan ikki yozuv (turli ustalarda) taqiqlanadi.
- Yangi akkaunt (birinchi `completed` gacha) — faqat 1 ta faol yozuv.
- Yozuv yaratish chastotasi cheklangan.

## 11. Bir vaqtda yozilish (concurrency)

Ikki mijoz bir slotni bir vaqtda bosadi. Himoya **ikki qatlamli**:

1. **Ma'lumotlar bazasi** — PostgreSQL exclusion constraint: bitta usta uchun faol statusdagi yozuvlarning vaqt oraliqlari kesishmasligi kerak. Bu yakuniy kafolat.
   ```sql
   ALTER TABLE appointments ADD CONSTRAINT no_overlap
   EXCLUDE USING gist (
     staff_id WITH =,
     tstzrange(scheduled_start, scheduled_end, '[)') WITH &&
   ) WHERE (status IN ('pending','confirmed','in_progress'));
   ```
   (`btree_gist` kengaytmasi kerak.)
2. **Ilova** — constraint xatosini ushlab, mijozga "Bu vaqt hozirgina band qilindi, boshqasini tanlang" va yangilangan slotlar.

Yozuv yaratish so'rovlarida **idempotency key** — tarmoq uzilib, mijoz qayta bossa, ikkita yozuv paydo bo'lmaydi.

ETA qayta hisobi usta bo'yicha ketma-ket bajariladi (advisory lock yoki usta bo'yicha navbat) — parallel hodisalar bir-birini buzmasligi uchun.

## 12. Xizmat cho'zilib, keyingi bron bilan kesishsa

`scheduled_*` o'zgartirilmaydi (bu tarixiy va'da), faqat taxminiy boshlanish suriladi. Constraint `scheduled` oraliqlar bo'yicha ishlaydi, shuning uchun haqiqiy kechikish uni buzmaydi.

Usta mijoz qo'shmoqchi, lekin bo'shliq yetmaydi (masalan keyingi brongacha 25 daqiqa, xizmat 30 daqiqa): server `409 WOULD_OVERLAP` qaytaradi — "Keyingi mijoz taxminan 5 daqiqa kechikadi. Baribir qo'shilsinmi?". Usta rozi bo'lsa so'rov `squeeze: true` bilan qayta yuboriladi: yozuvning `scheduled_end` i keyingi bron boshlanishigacha qisqartiriladi, `total_duration_min` esa haqiqiy davomiylikni saqlaydi — kechikish taxminiy vaqt orqali aks etadi.

Tanlangan boshlanish vaqtining o'zi band bo'lsa — `409 SLOT_TAKEN`, qo'shilmaydi.

## 13. Bir necha xizmat

Bitta yozuvda bir necha xizmat (soch + soqol). Davomiylik va narx — yig'indi. Xizmat nomi, narxi va davomiyligi yozuv yaratilgan paytda `appointment_services` ga **nusxalanadi** (snapshot) — keyin usta narxni o'zgartirsa, eski yozuvlar o'zgarmaydi.

Yakuniy to'langan summa (`final_amount`) alohida — usta tugatishda o'zgartira oladi (chegirma, qo'shimcha ish).

## 14. Real-time

Kanal: **Server-Sent Events** — `GET /v1/events?staff=id1,id2&token=…`.
- `staff:{id}` mavzusi — usta navbati o'zgardi (usta sahifasini ko'rayotganlar uchun, kirishsiz ham).
- `user:{id}` mavzusi — shaxsiy: bildirishnoma keldi, mening yozuvim o'zgardi (token bo'lsa).

Hodisa tarkibida ma'lumot yo'q — u faqat "qayta so'ra" signali. Ilova hodisa kelganda, ulanish tiklanganda va oyna qayta ko'ringanda ma'lumotni REST orqali yangilaydi (`useEvents`, `packages/ui/src/domain.tsx`). Ro'yxat ekranlarida jonli kanal shart emas.

Hozir hodisalar shinasi server jarayoni ichida (`services/notify.ts`). Bir nechta server nusxasi bo'lganda Redis pub/sub ga almashtiriladi.

Ilova yopiq bo'lganda xabar yetkazish (push / Telegram / SMS) hali yo'q — `docs/09`, cheklovlar.

## 15. Rejalashtirilgan vazifalar (background jobs)

`backend/src/jobs.ts` — har 30 soniyada:

| Vazifa | Shart |
|---|---|
| Eslatma + "Kelasizmi?" | Yozuvga ≤ 30 daqiqa qolgan, hali yuborilmagan (yozuv kamida 20 daqiqa oldin yaratilgan bo'lsa) |
| Ustaga "Mijoz keldimi?" | Vaqt keldi, `arrived_at` yo'q |
| Avtomatik `no_show` | Vaqtdan 5 daqiqa o'tdi, kelmagan, usta band emas, `auto_no_show` yoqilgan |
| `pending` muddati | 15 daqiqada tasdiqlanmadi yoki vaqti o'tdi → `expired` |
| Kechikish xabari | Taxminiy boshlanish rejadan 15+ daqiqa kech |
| Baholash taklifi | `completed` dan 20 daqiqa keyin |

Soatiga bir marta: eski kirish kodlari va muddati o'tgan sessiyalar tozalanadi.

## 16. Sinovdan o'tkazilishi shart bo'lgan holatlar

1. Ikki mijoz bir slotga bir vaqtda — bittasi muvaffaqiyatli, ikkinchisiga tushunarli xato.
2. Usta 20 daqiqa kechikdi — keyingi 3 yozuvning ETA si surildi, 15+ daqiqa surilganlarga xabar ketdi.
3. Usta oldinda ketmoqda — keyingi bron ETA si `scheduled_start` dan erta bo'lmaydi.
4. O'rtadagi yozuv bekor qilindi — undan keyingi ko'chadan kirgan mijozlar ETA si oldinga keldi; qat'iy bronlar joyida.
5. Ko'chadan mijoz, bo'shliq yetarli emas — ogohlantirish chiqdi.
6. Tanaffus qo'shildi, ichida yozuv bor — tizim ruxsat bermaydi yoki ko'chirishni taklif qiladi.
7. Usta ish jadvalini o'zgartirdi, kelajakda shu vaqtga yozuvlar bor — ogohlantirish, yozuvlar avtomatik bekor qilinmaydi.
8. Usta salondan chiqarildi, faol yozuvlari bor — mijozlarga xabar, yozuvlar bekor.
9. Mijoz akkauntini o'chirdi — kelajakdagi yozuvlar bekor, o'tmishdagilar anonimlashtiriladi (usta statistikasi saqlanadi).
10. Yarim tundan o'tadigan ish vaqti (22:00–02:00) — to'g'ri ishlaydi.
11. Tarmoq uzildi, mijoz "Yozilish"ni ikki marta bosdi — bitta yozuv.
12. Usta "Tugatdim"ni oflayn bosdi — qayta ulanganda haqiqiy vaqt bilan yuborildi.
13. Usta ilovaga 2 soat kirmadi — holat `unknown`.
14. Xizmat narxi o'zgardi — eski yozuvlardagi narx o'zgarmadi.
