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

`scheduled_*` — va'da. `estimated_start` — hozirgi haqiqat. Mijozga ikkalasi ham kerak: "Yozilgan vaqtingiz 17:00, taxminan 17:10 da boshlanadi".

## 5. Bo'sh slotlarni hisoblash

Kirish: usta, sana, tanlangan xizmatlarning jami davomiyligi `D`.

```
bo'sh_oraliqlar = ish_vaqti(usta, sana)
                − rejali_tanaffuslar
                − bloklangan_vaqtlar
                − faol_yozuvlar(scheduled_start..scheduled_end)

slotlar = har bir bo'sh oraliq ichida `slot_qadami` bilan,
          uzunligi ≥ D bo'lgan boshlanish nuqtalari
```

Sozlamalar (usta darajasida, standart qiymat bilan):

| Parametr | Standart | Izoh |
|---|---|---|
| `slot_step_min` | 15 | Slot qadami |
| `buffer_min` | 0 | Yozuvlar orasidagi tozalash vaqti |
| `min_lead_min` | 0 | Kamida necha daqiqa oldin yozilish mumkin |
| `max_advance_days` | 14 | Necha kun oldinga |
| `auto_confirm` | true | |
| `late_grace_min` | 10 | Kechikishga ruxsat |
| `accepts_online` | true | Ilovadan yozuv qabul qiladimi |

Bugungi kun uchun: slot `max(hozir + min_lead, joriy_mijozning_taxminiy_tugashi)` dan oldin boshlanmaydi.

Davomiylik manbai (ustuvorlik tartibida): ustaning shu xizmat uchun o'z qiymati → salon katalogidagi qiymat. Faza 2 da: ustaning haqiqiy o'rtacha vaqti (`actual_end − actual_start` medianasi) asosida avtomatik taklif.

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

**Mijoz kechiksa:**
- `scheduled_start + late_grace_min` (10 daq) gacha joy saqlanadi.
- Shundan keyin ustada "Kelmadi" tugmasi faollashadi. Usta xohlasa kutadi, xohlasa keyingi kelgan mijozni oladi.
- Usta keyingi mijozni boshlasa — kechikkan yozuv avtomatik `no_show` bo'lmaydi; usta o'zi belgilaydi yoki navbat oxiriga suradi.
- Hech narsa bosilmasa: `scheduled_end + 30 daq` da tizim ustadan so'raydi; javob bo'lmasa kun oxirida `no_show` emas, `completed` ham emas — `expired` (statistikani buzmaslik uchun).

**Kelmaganlik oqibati (mijoz uchun):**
- Hisob yuritiladi (oxirgi 60 kun).
- 2 marta — ogohlantirish.
- 3 marta — 14 kun davomida faqat "eng yaqin vaqt"ga (bugungi) yozilishi mumkin, oldindan bron yopiq.
- Usta mijozni o'zi uchun bloklashi mumkin.
- Faza 2: depozit.

**Usta kechiksa:**
- `estimated_start − scheduled_start ≥ 15 daq` bo'lsa, mijozga avtomatik bildirishnoma.
- Usta "Kechikyapman 20 daq" bosishi mumkin — hammasi suriladi va xabar ketadi.
- ≥ 30 daqiqa kechikishda mijozga jarimasiz bekor qilish taklif etiladi.

**Bekor qilish:**
- Mijoz: istalgan vaqt. `scheduled_start` ga 30 daqiqadan kam qolganda bekor qilish "kech bekor qilish" deb hisoblanadi (hisobga olinadi, lekin `no_show` dan yengil).
- Usta: sabab ko'rsatishi shart; mijozga darhol xabar; usta bekor qilishlari statistikasi yuritiladi va reytingga ta'sir qiladi (Faza 2).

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

`scheduled_*` o'zgartirilmaydi (bu tarixiy va'da), faqat `estimated_start` suriladi. Constraint `scheduled` oraliqlar bo'yicha ishlaydi, shuning uchun haqiqiy kechikish uni buzmaydi.

Usta ko'chadan mijoz qo'shmoqchi, lekin bo'shliq yetmaydi (masalan 25 daqiqa bo'shliq, xizmat 30 daqiqa): tizim ogohlantiradi — "17:00 dagi mijoz ~5 daqiqa kechikadi. Baribir qo'shilsinmi?" Usta qaror qiladi. Bunda yozuv `scheduled_end` i keyingi bron boshlanishigacha qisqartirilgan holda saqlanadi, haqiqiy kechikish ETA orqali aks etadi.

## 13. Bir necha xizmat

Bitta yozuvda bir necha xizmat (soch + soqol). Davomiylik va narx — yig'indi. Xizmat nomi, narxi va davomiyligi yozuv yaratilgan paytda `appointment_services` ga **nusxalanadi** (snapshot) — keyin usta narxni o'zgartirsa, eski yozuvlar o'zgarmaydi.

Yakuniy to'langan summa (`final_amount`) alohida — usta tugatishda o'zgartira oladi (chegirma, qo'shimcha ish).

## 14. Real-time

Hodisalar (server → mijozlar):
- `staff.queue.updated` — usta navbati o'zgardi (usta sahifasini ko'rayotganlar va shu ustaga yozilganlar uchun)
- `appointment.updated` — aniq yozuv o'zgardi (egasi va usta uchun)
- `staff.status.changed`

Kanal: WebSocket; uzilganda — qayta ulanish va to'liq holatni REST orqali qayta olish (hodisalarga tayanib qolmaslik). Ro'yxat ekranlarida real-time shart emas — ochilganda va pastga tortib yangilanadi.

Push bildirishnoma — ilova yopiq bo'lganda. Push yuborilishi kafolatlanmagan, shuning uchun muhim hodisalar (bekor qilindi, navbat yaqin) uchun Faza 2 da SMS/Telegram zaxira.

## 15. Rejalashtirilgan vazifalar (background jobs)

| Vazifa | Qachon |
|---|---|
| Eslatma yuborish | `scheduled_start − 60 daq` (oldindan bron bo'lsa) |
| "Navbatingiz yaqin" | Oldinda 1 kishi qolganda yoki `estimated_start − 15 daq` |
| `pending` muddati | Yaratilgandan 15 daq keyin → `expired`, mijozga xabar |
| Yopilmagan yozuvlar | Ustaga so'rov; kun oxirida tozalash |
| Baholash taklifi | `completed` dan 30 daq keyin |
| Kun oxiri | Ish vaqti tugagach `in_progress` qolgan bo'lsa ustaga eslatma |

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
