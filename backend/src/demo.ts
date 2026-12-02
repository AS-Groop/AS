// Namunaviy ma'lumotlar: ko'p salon, usta, mijoz va barcha holatdagi yozuvlar.
// "Bugungi" navbatlar skript ishga tushgan paytga nisbatan yaratiladi — eskirsa `pnpm db:demo` bilan yangilang.
import { db } from './db.ts';
import { MIN } from './domain/schedule.ts';
import { addDays, localDate, localMidnight } from './domain/tz.ts';
import { recalcRating } from './services/appointments.ts';

const TZ = 'Asia/Tashkent';
// Namunaviy rasmlar — faqat mavzuga oid (sartaroshxona, erkaklar sochi, ustalar). Har biri ko'z bilan tekshirib tanlangan.
// Manba: Unsplash va Pexels (bepul litsenziya). Haqiqiy salonlar o'z rasmlarini yuklaydi.
const un = (id: string, w: number, h: number) => `https://images.unsplash.com/photo-${id}?w=${w}&h=${h}&fit=crop&q=75`;
const px = (id: string, w: number, h: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}&h=${h}&fit=crop`;
type Img = (w: number, h: number) => string;
const U = (id: string): Img => (w, h) => un(id, w, h);
const P = (id: string): Img => (w, h) => px(id, w, h);
/** Salon ichki ko'rinishi va asboblar — muqova va galereya uchun */
const SHOP: Img[] = [U('1585747860715-2ba37e788b70'), P('1813272'), U('1536520002442-39764a41e987'), P('705255'), P('4969838'), U('1512690459411-b9245aed614b'),
  U('1621605815971-fbc98d665033'), U('1587909209111-5097ee578ec3'), P('3992874')];
/** Ish jarayoni va natijalar — portfolio uchun */
const WORK: Img[] = [U('1503951914875-452162b0f3f1'), U('1599351431202-1e0f0137899a'), U('1622286342621-4bd786c2447c'), U('1605497788044-5a32c7078486'), U('1493256338651-d82f7acb2b38'),
  U('1517832606299-7ae9b720a186'), U('1532710093739-9470acff878f'), U('1567894340315-735d7c361db0'), U('1593702275687-f8b402bf1fb5'), U('1596728325488-58c87691e9af'),
  U('1598524374912-6b0b0bab43dd'), P('1570807'), P('897262'), P('2040189'), P('3998429'), P('1319461'), P('2076930'), P('7697394'), P('1453005'), P('2809652'),
  P('4625615'), P('2068672'), P('1805600'), P('3998419')];
/** Usta portretlari */
const FACE: Img[] = [U('1506794778202-cad84cf45f1d'), U('1507003211169-0a1dd7228f2d'), U('1500648767791-00dcc994a43e'), U('1472099645785-5658abf4ff4e'), U('1519085360753-af0119f7cbe7'),
  U('1522075469751-3a6694fb2f61'), U('1560250097-0b93528c311a'), U('1531427186611-ecfd6d936c79'), U('1492562080023-ab3db95bfbce'), U('1463453091185-61582044d556')];
const at = (list: Img[], i: number) => list[i % list.length];

type Mode = 'shared' | 'rent' | 'private';
interface Biz { name: string; address: string; landmark: string; lat: number; lng: number; mode: Mode; desc: string; staff: string[]; status?: string; reason?: string }

const BUSINESSES: Biz[] = [
  { name: 'Barber House', address: 'Chilonzor tumani, Bunyodkor shoh ko\'chasi 12', landmark: 'Chilonzor metro yonida', lat: 41.2756, lng: 69.2044, mode: 'shared', desc: 'Zamonaviy erkaklar sartaroshxonasi. Tajribali ustalar, qulay muhit, bepul choy.', staff: ['Jasur Karimov', 'Bekzod Aliyev', 'Sherzod Umarov'] },
  { name: 'Old School Barbershop', address: 'Yunusobod tumani, Amir Temur ko\'chasi 88', landmark: 'Minor masjidi ro\'parasida', lat: 41.3385, lng: 69.2850, mode: 'rent', desc: 'Klassik uslubdagi sartaroshxona. Har bir usta o\'z mijozlari bilan ishlaydi.', staff: ['Sardor Rahimov', 'Otabek Yusupov', 'Dilshod Nazarov'] },
  { name: 'Usta Aziz', address: 'Mirobod tumani, Nukus ko\'chasi 21', landmark: 'Mirobod bozori orqasida', lat: 41.2935, lng: 69.2760, mode: 'private', desc: 'Yakka usta. 12 yillik tajriba.', staff: ['Aziz Toshpo\'latov'] },
  { name: 'Gentlemen\'s Club', address: 'Mirzo Ulug\'bek tumani, Buyuk Ipak Yo\'li 45', landmark: 'Buyuk Ipak Yo\'li metro', lat: 41.3255, lng: 69.3275, mode: 'shared', desc: 'Premium barbershop. Soch, soqol va yuz parvarishi.', staff: ['Timur Xasanov', 'Rustam Qodirov'] },
  { name: 'Fade Zone', address: 'Sergeli tumani, Yangi Sergeli ko\'chasi 7', landmark: 'Sergeli dehqon bozori yonida', lat: 41.2275, lng: 69.2235, mode: 'rent', desc: 'Yoshlar uchun zamonaviy turmaklar.', staff: ['Javohir Ismoilov', 'Ulug\'bek Sodiqov'] },
  { name: 'Chorsu Barber', address: 'Shayxontohur tumani, Navoiy ko\'chasi 48', landmark: 'Chorsu bozori darvozasi yonida', lat: 41.3262, lng: 69.2352, mode: 'rent', desc: 'Eski shahardagi mashhur sartaroshxona. Navbatsiz kirish mumkin.', staff: ['Anvar Mirzayev', 'Shuhrat Ergashev', 'Nodir Salimov', 'Baxtiyor Jo\'rayev'] },
  { name: 'Kings Barbershop', address: 'Yakkasaroy tumani, Shota Rustaveli ko\'chasi 53', landmark: 'Grand Mir mehmonxonasi yonida', lat: 41.2882, lng: 69.2548, mode: 'shared', desc: 'Qirollarga munosib xizmat. Issiq sochiq, soqol dizayni.', staff: ['Farhod Tursunov', 'Elyor Hamidov', 'Sanjar Abdullayev'] },
  { name: 'Bro\'s Cut', address: 'Olmazor tumani, Qorasaroy ko\'chasi 314', landmark: 'Talabalar shaharchasi', lat: 41.3512, lng: 69.2105, mode: 'private', desc: 'Talabalar uchun hamyonbop narxlar.', staff: ['Murod Oripov', 'Sarvar Yo\'ldoshev'] },
  { name: 'Sharq Sartaroshxonasi', address: 'Uchtepa tumani, Farhod ko\'chasi 9', landmark: 'Farhod bozori', lat: 41.2908, lng: 69.1795, mode: 'rent', desc: 'Mahalla sartaroshxonasi. 20 yildan beri xizmatda.', staff: ['Hamid Nurmatov', 'Qodir Rasulov', 'Zafar Boboyev'] },
  { name: 'Top Fade Studio', address: 'Yashnobod tumani, Aviasozlar ko\'chasi 15', landmark: 'Aviasozlar bozori yonida', lat: 41.2985, lng: 69.3312, mode: 'shared', desc: 'Skin fade, taper va zamonaviy turmaklar bo\'yicha mutaxassislar.', staff: ['Diyor Akbarov', 'Islom G\'aniyev'] },
  { name: 'Usta Rahim', address: 'Bektemir tumani, Husayn Boyqaro ko\'chasi 3', landmark: 'Bektemir tuman hokimligi ro\'parasida', lat: 41.2105, lng: 69.3338, mode: 'private', desc: 'Yakka usta. Bolalar sochi va klassik turmaklar.', staff: ['Rahim Qosimov'] },
  { name: 'Blade & Comb', address: 'Mirzo Ulug\'bek tumani, Mustaqillik shoh ko\'chasi 88', landmark: 'Hamid Olimjon metro', lat: 41.3158, lng: 69.2952, mode: 'shared', desc: 'Markazdagi barbershop. Kofe bepul.', staff: ['Abror Tojiboyev', 'Jamshid Usmonov', 'Komil Xoliqov'] },
  // Moderatsiya holatlari (admin panel uchun)
  { name: 'Yangi Avlod Barber', address: 'Yunusobod tumani, Bog\'ishamol ko\'chasi 120', landmark: 'Yunusobod bozori', lat: 41.3655, lng: 69.2895, mode: 'rent', desc: 'Yangi ochilgan sartaroshxona.', staff: ['Laziz Hakimov', 'Oybek Sattorov'], status: 'pending_review' },
  { name: 'Style Men', address: 'Chilonzor tumani, Qatortol ko\'chasi 2', landmark: 'Qatortol bozori', lat: 41.2832, lng: 69.2188, mode: 'private', desc: 'Erkaklar uchun soch va soqol.', staff: ['Behruz Olimov'], status: 'pending_review' },
  { name: 'Test Salon 123', address: 'asdasd', landmark: '', lat: 41.3, lng: 69.26, mode: 'private', desc: '', staff: ['Test User'], status: 'rejected', reason: 'Manzil va ma\'lumotlar to\'liq emas. Iltimos, haqiqiy manzilni kiriting.' },
  { name: 'Golden Scissors', address: 'Shayxontohur tumani, Labzak ko\'chasi 30', landmark: 'Labzak chorrahasi', lat: 41.3305, lng: 69.2612, mode: 'shared', desc: 'Sartaroshxona.', staff: ['Ravshan Tohirov', 'Sobir Mahmudov'], status: 'suspended', reason: 'Mijozlardan ko\'p shikoyat tushgan. Tekshiruv yakunlanguncha to\'xtatildi.' },
];

const CLIENTS = ['Akmal', 'Bobur', 'Doniyor', 'Eldor', 'Farrux', 'G\'ayrat', 'Husan', 'Islom', 'Jahongir', 'Kamron', 'Lochin', 'Mansur', 'Nurbek', 'Odil', 'Po\'lat', 'Ravshan',
  'Sanjar', 'Temur', 'Umid', 'Vohid', 'Xurshid', 'Yusuf', 'Zafar', 'Shoxrux', 'Asadbek', 'Bahrom', 'Davron', 'Elbek', 'Firdavs', 'Hasan', 'Ibrohim', 'Jamol', 'Karim', 'Mirzo', 'Nodir', 'Oybek', 'Rustam', 'Sirojiddin', 'Tohir', 'Ulug\'bek'];
const GUESTS = ['Ali', 'Vali', 'Sardor aka', 'Bola (8 yosh)', 'Qo\'shni', '', '', 'Jasur', 'Mehmon', 'Otabek aka', 'Shogird', ''];
const BIOS = ['Klassik va zamonaviy turmaklar ustasi.', 'Fade va soqol dizayni bo\'yicha mutaxassis.', 'Bolalar bilan ham yaxshi ishlayman.', 'Har bir mijozga alohida yondashuv.', 'Xalqaro kurslar bitiruvchisi. Skin fade — mening yo\'nalishim.', 'Tez va sifatli. Vaqtingizni qadrlayman.'];
const REVIEWS: [number, string][] = [
  [5, 'Zo\'r usta, juda yoqdi!'], [5, 'Vaqtida boshladi, toza ishladi.'], [5, 'Tavsiya qilaman, qo\'li yengil.'], [5, 'Har doim shu ustaga boraman.'], [5, ''],
  [5, 'Aynan men xohlagandek qilib berdi.'], [4, 'Yaxshi, lekin biroz kutdim.'], [4, 'Sifatli, narxi ham ma\'qul.'], [4, 'Yomon emas, keyingi safar yana kelaman.'], [4, ''],
  [3, 'O\'rtacha. Shoshib ishladi.'], [3, 'Soqolni biroz notekis oldi.'], [2, '20 daqiqa kechikib boshladi.'], [1, 'Umuman yoqmadi, aytganimni qilmadi.'], [5, 'Bolam yig\'lamadi — usta juda sabrli ekan!'],
];
const REPLIES = ['Rahmat! Yana kutib qolamiz.', 'Fikringiz uchun tashakkur.', 'Uzr so\'raymiz, keyingi safar albatta e\'tiborli bo\'lamiz.', 'Rahmat, aka! Doim xizmatingizdamiz.'];
const CANCEL_REASONS = ['Shoshilinch ishim chiqib qoldi', 'Elektr o\'chib qoldi', 'Betob bo\'lib qoldim', 'Bugun erta yopamiz'];

export async function fillDemo() {
  let seedN = 20261202;
  const rnd = () => (seedN = (seedN * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
  const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  const chance = (p: number) => rnd() < p;

  const now = Date.now();
  const T = Math.ceil(now / (5 * MIN)) * 5 * MIN;
  const today = localDate(now, TZ);
  const midnight = localMidnight(today, TZ);
  const admin = await db.one(`select id from admins order by created_at limit 1`);

  // ---- Mijozlar
  const clients: { id: string; name: string }[] = [];
  for (let i = 0; i < CLIENTS.length; i++) {
    const u = await db.one(`insert into users (phone, name, locale, created_at) values ($1,$2,$3,$4) returning id`,
      [`+9989100000${String(i + 1).padStart(2, '0')}`, CLIENTS[i], i % 5 === 4 ? 'ru' : 'uz', new Date(now - int(1, 90) * 24 * 60 * MIN)]);
    clients.push({ id: u.id, name: CLIENTS[i] });
  }
  const akmal = clients[0];
  const unreliable = clients[5];   // 3 marta kelmagan — oldindan bron cheklangan
  const blocked = clients[39];
  await db.q(`update users set status = 'blocked' where id = $1`, [blocked.id]);
  await db.q(`insert into admin_audit_log (admin_id, action, target_type, target_id) values ($1,'user.blocked','user',$2)`, [admin.id, blocked.id]);

  const templates = await db.q(`select * from service_templates order by sort`);
  let phoneN = 1, staffIdx = 0;
  const allStaff: { id: string; userId: string; bizId: string; name: string; active: boolean }[] = [];

  async function appt(a: {
    biz: string; staff: string; staffUser: string; client: { id: string } | null; guest?: string; source: string; status: string;
    start: number; svc: any[]; actualStart?: number | null; actualEnd?: number | null; arrived?: number | null;
    final?: number | null; pay?: string | null; attendance?: string; reason?: string | null; created?: number; note?: string;
  }): Promise<string> {
    const dur = a.svc.reduce((s, x) => s + x.duration_min, 0), price = a.svc.reduce((s, x) => s + x.price, 0);
    const row = await db.one(`insert into appointments (business_id, staff_id, client_user_id, guest_name, guest_phone, source, status, scheduled_start, scheduled_end,
        actual_start, actual_end, arrived_at, total_price, total_duration_min, final_amount, payment_method, attendance, cancel_reason, client_note, created_by, created_at, review_prompted_at)
      values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) returning id`,
      [a.biz, a.staff, a.client?.id ?? null, a.client ? '' : a.guest ?? '', !a.client && chance(0.3) ? `+99893${int(1000000, 9999999)}` : null, a.source, a.status,
        new Date(a.start), new Date(a.start + dur * MIN), a.actualStart ? new Date(a.actualStart) : null, a.actualEnd ? new Date(a.actualEnd) : null,
        a.arrived ? new Date(a.arrived) : null, price, dur, a.final ?? null, a.pay ?? null, a.attendance ?? 'unknown', a.reason ?? null, a.note ?? '',
        a.client?.id ?? a.staffUser, new Date(a.created ?? Math.min(now, a.start) - int(1, 30) * 60 * MIN), a.status === 'completed' && a.start < now - 3 * 24 * 60 * MIN ? new Date(a.start) : null]);
    for (const s of a.svc) await db.q(`insert into appointment_services (appointment_id, service_id, name, price, duration_min) values ($1,$2,$3,$4,$5)`, [row.id, s.id, s.name, s.price, s.duration_min]);
    return row.id;
  }

  for (const [bi, b] of BUSINESSES.entries()) {
    const status = b.status ?? 'active';
    const live = status === 'active';
    let bizId = ''; let idx = 0;
    for (const staffName of b.staff) {
      const user = await db.one(`insert into users (phone, name, created_at) values ($1,$2,$3) returning id`,
        [`+9989000000${String(phoneN++).padStart(2, '0')}`, staffName, new Date(now - int(30, 120) * 24 * 60 * MIN)]);
      if (!bizId) {
        bizId = (await db.one(`insert into businesses (name, description, phone, address, landmark, lat, lng, finance_mode, status, rejection_reason, cover_url, photos, created_by, created_at)
          values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id`,
          [b.name, b.desc, `+99871200${String(1000 + bi * 7)}`, b.address, b.landmark, b.lat, b.lng, b.mode, status, b.reason ?? null,
            live ? at(SHOP, bi)(1200, 700) : null, JSON.stringify(live ? [at(SHOP, bi + 3)(900, 600), at(WORK, bi * 2)(900, 600), at(SHOP, bi + 6)(900, 600)] : []),
            user.id, new Date(now - (status === 'pending_review' ? int(1, 20) * 60 * MIN : int(20, 100) * 24 * 60 * MIN))])).id;
        if (status !== 'pending_review') {
          await db.q(`insert into admin_audit_log (admin_id, action, target_type, target_id, payload, created_at) values ($1,$2,'business',$3,$4,$5)`,
            [admin.id, `business.${status}`, bizId, JSON.stringify({ reason: b.reason ?? '' }), new Date(now - int(1, 20) * 24 * 60 * MIN)]);
        }
      }
      const scenario = staffIdx % 6;
      const hidden = live && staffIdx === 16;
      const staff = await db.one(`insert into staff_members (user_id, business_id, role, display_name, bio, experience_years, rent_amount, avatar_url, status,
          slot_step_min, auto_confirm, accepts_online, auto_no_show) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) returning id`,
        [user.id, bizId, idx === 0 ? 'owner' : 'staff', staffName, pick(BIOS), int(2, 18), b.mode === 'rent' && idx > 0 ? pick([1_200_000, 1_500_000, 2_000_000]) : null,
          live && staffIdx % 3 !== 2 ? at(FACE, staffIdx)(300, 300) : null, hidden ? 'hidden' : 'active',
          pick([15, 30, 30, 30, 20]), scenario !== 1, staffIdx !== 9, staffIdx % 4 !== 3]);
      const me = { biz: bizId, staff: staff.id, staffUser: user.id };
      allStaff.push({ id: staff.id, userId: user.id, bizId, name: staffName, active: live && !hidden });

      // Ish jadvali: kechgacha ishlaydi (kunning istalgan vaqtida jonli holat ko'rinsin); ba'zilarida tushlik va dam olish kuni
      const offDay = staffIdx % 3 === 1 ? 7 : staffIdx % 5 === 2 ? 1 : 0;
      for (let wd = 1; wd <= 7; wd++) {
        if (wd === offDay) continue;
        if (staffIdx % 2) await db.q(`insert into working_hours (staff_id, weekday, start_min, end_min) values ($1,$2,540,780), ($1,$2,840,1380)`, [staff.id, wd]);
        else await db.q(`insert into working_hours (staff_id, weekday, start_min, end_min) values ($1,$2,480,1410)`, [staff.id, wd]);
      }
      const k = pick([0.7, 0.8, 1, 1, 1.2, 1.5, 2]);
      const svc: any[] = [];
      for (const t of templates.slice(0, int(4, 8))) {
        svc.push(await db.one(`insert into services (staff_id, name, price, duration_min, sort, is_active) values ($1,$2,$3,$4,$5,$6) returning *`,
          [staff.id, t.name_uz, Math.round((t.price * k) / 5000) * 5000, t.duration_min, t.sort, !(t.sort === 6 && chance(0.4))]));
      }
      const active = svc.filter((s) => s.is_active);
      const one = () => [pick(active.slice(0, 4))];
      const combo = () => (chance(0.25) && active.length > 1 ? [active[0], active[1]] : one());
      if (live) for (let p = 0; p < int(0, 6); p++) await db.q(`insert into portfolio (staff_id, url, sort) values ($1,$2,$3)`, [staff.id, at(WORK, staffIdx * 5 + p)(600, 600), p]);

      if (live) {
        // ---- Tarix: oxirgi 35 kun, barcha yakuniy holatlar
        for (let i = 0; i < int(35, 60); i++) {
          const day = int(1, 35);
          const start = midnight - day * 24 * 60 * MIN + int(9 * 12, 20 * 12) * 5 * MIN;
          const online = chance(0.45);
          const client = online ? pick(clients.slice(0, 38)) : null;
          const s = combo(); const dur = s.reduce((x, y) => x + y.duration_min, 0), price = s.reduce((x, y) => x + y.price, 0);
          const r = rnd();
          const base = { ...me, client, guest: pick(GUESTS), source: online ? 'client_app' : chance(0.8) ? 'staff_walk_in' : 'staff_manual', start, svc: s };
          if (r < 0.74 || !online) {
            const late = int(-3, 12) * MIN;
            const final = chance(0.15) ? Math.max(0, price + pick([-10000, -5000, 5000, 10000, 20000])) : price;
            const id = await appt({ ...base, status: 'completed', actualStart: start + late, actualEnd: start + late + (dur + int(-5, 10)) * MIN, arrived: start - int(0, 12) * MIN,
              final, pay: pick(['cash', 'cash', 'cash', 'card', 'transfer']), attendance: online ? 'yes' : 'unknown' });
            // Baho: Akmalning oxirgi tashriflari baholanmagan qoladi ("Baholash" tugmasini sinash uchun)
            if (client && chance(0.7) && !(client.id === akmal.id && day < 8)) {
              const [rating, text] = pick(REVIEWS);
              const replied = chance(0.3);
              await db.q(`insert into reviews (appointment_id, client_user_id, staff_id, business_id, rating, text, reply_text, replied_at, status, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
                [id, client.id, staff.id, bizId, rating, text, replied ? pick(REPLIES) : null, replied ? new Date(start + 26 * 60 * MIN) : null,
                  rating === 1 && chance(0.5) ? 'hidden' : 'published', new Date(start + int(1, 20) * 60 * MIN)]);
            }
          } else if (r < 0.82) await appt({ ...base, status: 'no_show', attendance: pick(['asked', 'unknown', 'yes']), reason: chance(0.6) ? 'auto_no_show' : null });
          else if (r < 0.91) await appt({ ...base, status: 'cancelled_by_client', attendance: chance(0.5) ? 'no' : 'unknown' });
          else if (r < 0.95) await appt({ ...base, status: 'cancelled_by_staff', reason: pick(CANCEL_REASONS) });
          else if (r < 0.975) await appt({ ...base, status: 'rejected' });
          else await appt({ ...base, status: 'expired' });
        }

        // ---- Bugun: tugallanganlar (ertalabdan hozirgacha)
        const doneToday = Math.min(8, Math.max(0, Math.floor((T - 90 * MIN - (midnight + 9 * 60 * MIN)) / (50 * MIN))));
        for (let i = 0; i < doneToday; i++) {
          const s = one(); const start = midnight + 9 * 60 * MIN + i * 50 * MIN;
          const online = chance(0.35);
          await appt({ ...me, client: online ? pick(clients.slice(8, 38)) : null, guest: pick(GUESTS), source: online ? 'client_app' : 'staff_walk_in', status: i === 2 && chance(0.5) ? 'no_show' : 'completed',
            start, svc: s, actualStart: start + 2 * MIN, actualEnd: start + (s[0].duration_min + 2) * MIN, arrived: start - 5 * MIN, final: s[0].price, pay: pick(['cash', 'cash', 'card', 'transfer']) });
        }

        // ---- Bugun: jonli navbat (ssenariy bo'yicha)
        const walk = (start: number, extra: object = {}) => appt({ ...me, client: null, guest: pick(GUESTS), source: 'staff_walk_in', status: 'confirmed', start, svc: [active[0]], arrived: now - int(2, 20) * MIN, created: now - int(2, 20) * MIN, ...extra });
        const d0 = active[0].duration_min;
        if (scenario === 0) {          // Band + navbat
          await walk(T - 15 * MIN, { status: 'in_progress', actualStart: T - 12 * MIN });
          await walk(T - 15 * MIN + d0 * MIN);
          await walk(T - 15 * MIN + 2 * d0 * MIN);
          await appt({ ...me, client: staffIdx === 0 ? akmal : pick(clients.slice(8, 30)), source: 'client_app', status: 'confirmed', start: T - 15 * MIN + 3 * d0 * MIN + 30 * MIN, svc: combo(), attendance: staffIdx === 0 ? 'asked' : 'yes', created: now - 5 * 60 * MIN });
        } else if (scenario === 1) {   // Bo'sh; qo'lda tasdiqlash yoqilgan
          await appt({ ...me, client: pick(clients.slice(8, 30)), source: 'client_app', status: 'confirmed', start: T + 40 * MIN, svc: one(), attendance: 'asked', created: now - 3 * 60 * MIN });
          await appt({ ...me, client: pick(clients.slice(8, 30)), source: 'client_app', status: 'pending', start: T + 120 * MIN, svc: combo(), created: now, note: 'Yon tomoni qisqaroq bo\'lsin' });
          await appt({ ...me, client: pick(clients.slice(8, 30)), source: 'client_app', status: 'pending', start: T + 180 * MIN, svc: one(), created: now });
        } else if (scenario === 2) {   // Tanaffusda
          await db.q(`insert into time_off (staff_id, starts_at, ends_at, kind, note) values ($1,$2,$3,'break','Tushlik')`, [staff.id, new Date(T - 10 * MIN), new Date(T + 25 * MIN)]);
          await appt({ ...me, client: pick(clients.slice(8, 30)), source: 'client_app', status: 'confirmed', start: T + 30 * MIN, svc: one(), created: now - 2 * 60 * MIN });
          await appt({ ...me, client: null, guest: 'Sardor aka (telefon qildi)', source: 'staff_manual', status: 'confirmed', start: T + 90 * MIN, svc: combo(), created: now - 60 * MIN });
        } else if (scenario === 3) {   // Band, xizmat cho'zilgan — keyingi mijoz kelib kutmoqda
          await walk(T - 55 * MIN, { status: 'in_progress', actualStart: T - 52 * MIN });
          await appt({ ...me, client: pick(clients.slice(8, 30)), source: 'client_app', status: 'confirmed', start: T - 55 * MIN + d0 * MIN + 5 * MIN, svc: one(), attendance: 'yes', arrived: now - 12 * MIN, created: now - 6 * 60 * MIN });
          await appt({ ...me, client: pick(clients.slice(8, 30)), source: 'client_app', status: 'confirmed', start: T + 45 * MIN, svc: one(), created: now - 4 * 60 * MIN });
        } else if (scenario === 4) {   // Bugun ishni erta tugatgan
          await db.q(`insert into time_off (staff_id, starts_at, ends_at, kind) values ($1,$2,$3,'finished')`, [staff.id, new Date(T - 40 * MIN), new Date(midnight + 29 * 60 * MIN)]);
        }                              // scenario 5: bo'sh, navbat yo'q

        // ---- Kelajak: keyingi 6 kunga bronlar; bitta dam olish kuni va bloklangan vaqt
        for (let d = 1; d <= 6; d++) {
          const used = new Set<number>();
          for (let i = 0; i < int(0, 4); i++) {
            const slot = int(0, 9); if (used.has(slot)) continue; used.add(slot);
            const client = pick(clients.slice(8, 38));
            await appt({ ...me, client, source: chance(0.8) ? 'client_app' : 'staff_manual', status: 'confirmed', start: midnight + d * 24 * 60 * MIN + (10 * 60 + slot * 60) * MIN, svc: one(), created: now - int(1, 40) * 60 * MIN });
          }
        }
        if (staffIdx % 7 === 3) await db.q(`insert into time_off (staff_id, starts_at, ends_at, kind, note) values ($1,$2,$3,'day_off','To''yga boraman')`,
          [staff.id, new Date(midnight + 8 * 24 * 60 * MIN), new Date(midnight + 9 * 24 * 60 * MIN)]);
        if (staffIdx % 7 === 5) await db.q(`insert into time_off (staff_id, starts_at, ends_at, kind, note) values ($1,$2,$3,'blocked','Shaxsiy ish')`,
          [staff.id, new Date(midnight + 2 * 24 * 60 * MIN + 21 * 60 * MIN), new Date(midnight + 2 * 24 * 60 * MIN + 22 * 60 * MIN)]);

        // ---- Ijara to'lovlari: o'tgan oy to'liq; bu oy — to'liq / qisman / to'lanmagan
        if (b.mode === 'rent' && idx > 0) {
          const owner = allStaff.find((s) => s.bizId === bizId)!;
          const rent = (await db.one(`select rent_amount from staff_members where id = $1`, [staff.id])).rent_amount;
          const month = today.slice(0, 7), prev = addDays(`${month}-01`, -1).slice(0, 7);
          await db.q(`insert into rent_payments (business_id, staff_id, period, amount, note, created_by, paid_at) values ($1,$2,$3,$4,'Naqd',$5,$6)`,
            [bizId, staff.id, `${prev}-01`, rent, owner.userId, new Date(midnight - 25 * 24 * 60 * MIN)]);
          if (idx % 3 === 1) await db.q(`insert into rent_payments (business_id, staff_id, period, amount, note, created_by) values ($1,$2,$3,$4,'Karta orqali',$5)`, [bizId, staff.id, `${month}-01`, rent, owner.userId]);
          if (idx % 3 === 2) await db.q(`insert into rent_payments (business_id, staff_id, period, amount, note, created_by) values ($1,$2,$3,$4,'Yarmi, qolgani 15-sanada',$5)`, [bizId, staff.id, `${month}-01`, rent / 2, owner.userId]);
        }
        await db.q(`update staff_members set last_activity_at = now() where id = $1`, [staff.id]);
        await recalcRating(db, staff.id, bizId);
      }
      idx++; staffIdx++;
    }
  }

  // ---- "Ishonchsiz" mijoz: 60 kun ichida 3 marta kelmagan
  const s0 = allStaff[1];
  const s0svc = await db.q(`select * from services where staff_id = $1 and is_active order by sort limit 1`, [s0.id]);
  for (const d of [3, 9, 16]) await appt({ biz: s0.bizId, staff: s0.id, staffUser: s0.userId, client: unreliable, source: 'client_app', status: 'no_show', start: midnight - d * 24 * 60 * MIN + 15 * 60 * MIN, svc: s0svc, reason: 'auto_no_show', attendance: 'asked' });

  // ---- Akmal (asosiy sinov mijozi): ertangi bron, sevimlilar, bildirishnomalar
  const fav = allStaff.filter((s) => s.active);
  const s5 = fav[5];
  const s5svc = await db.q(`select * from services where staff_id = $1 and is_active order by sort limit 2`, [s5.id]);
  const tomorrowId = await appt({ biz: s5.bizId, staff: s5.id, staffUser: s5.userId, client: akmal, source: 'client_app', status: 'confirmed', start: midnight + 24 * 60 * MIN + 21.5 * 60 * MIN, svc: s5svc, created: now - 2 * 60 * MIN });
  for (const c of clients.slice(0, 12)) for (let i = 0; i < int(1, 4); i++) await db.q(`insert into favorites (user_id, staff_id) values ($1,$2) on conflict do nothing`, [c.id, pick(fav).id]);
  for (const f of [fav[0], fav[5], fav[9]]) await db.q(`insert into favorites (user_id, staff_id) values ($1,$2) on conflict do nothing`, [akmal.id, f.id]);

  const todayAppt = await db.one(`select a.id, s.display_name from appointments a join staff_members s on s.id = a.staff_id where a.client_user_id = $1 and a.status = 'confirmed' and a.id <> $2 limit 1`, [akmal.id, tomorrowId]);
  const lastDone = await db.one(`select a.id, s.display_name from appointments a join staff_members s on s.id = a.staff_id
    where a.client_user_id = $1 and a.status = 'completed' and not exists(select 1 from reviews r where r.appointment_id = a.id) order by a.scheduled_start desc limit 1`, [akmal.id]);
  const note = (userId: string, type: string, title: string, body: string, data: object, agoMin: number, read = false) =>
    db.q(`insert into notifications (user_id, type, title, body, data, created_at, read_at) values ($1,$2,$3,$4,$5,$6,$7)`,
      [userId, type, title, body, JSON.stringify(data), new Date(now - agoMin * MIN), read ? new Date(now - agoMin * MIN + 60_000) : null]);
  if (todayAppt) await note(akmal.id, 'attendance_request', 'Usta so\'rayapti: kelasizmi?', `${todayAppt.display_name}. Iltimos, javob bering.`, { appointmentId: todayAppt.id, action: 'confirm_attendance' }, 4);
  await note(akmal.id, 'booking_confirmed', 'Yozuv tasdiqlandi', `${s5.name}, ertaga 21:30. Vaqtdan 10 daqiqa oldin kelib turing.`, { appointmentId: tomorrowId }, 120);
  if (lastDone) await note(akmal.id, 'review_prompt', 'Xizmat qanday bo\'ldi?', `${lastDone.display_name} ishini baholang.`, { appointmentId: lastDone.id, action: 'review' }, 60 * 26);
  await note(akmal.id, 'cancelled_by_staff', 'Usta yozuvni bekor qildi', `${fav[3].name}. Elektr o'chib qoldi`, {}, 60 * 24 * 6, true);
  await note(akmal.id, 'delay', 'Usta biroz kechikmoqda', `${fav[0].name}: taxminan 15 daqiqa kech boshlanadi.`, {}, 60 * 24 * 9, true);

  // Ustalarga bildirishnomalar
  for (const s of fav.slice(0, 12)) {
    await note(s.userId, 'booking_new', 'Yangi yozuv', `${pick(CLIENTS)} — ertaga ${int(10, 19)}:00. Soch olish`, {}, int(5, 90));
    if (chance(0.6)) await note(s.userId, 'review_new', `Yangi baho: ${pick([5, 5, 4])} ★`, `${pick(CLIENTS)}: ${pick(REVIEWS)[1] || 'Rahmat!'}`, {}, int(100, 2000), chance(0.5));
    if (chance(0.5)) await note(s.userId, 'cancelled_by_client', 'Mijoz yozuvni bekor qildi', `${pick(CLIENTS)} — bugun ${int(14, 20)}:30`, {}, int(30, 400), chance(0.4));
    if (chance(0.3)) await note(s.userId, 'no_show_staff', 'Mijoz kelmadi', `${pick(CLIENTS)} — yozuv avtomatik bekor qilindi.`, {}, int(200, 3000), true);
  }

  const c = await db.one(`select (select count(*) from businesses)::int b, (select count(*) from staff_members)::int s, (select count(*) from users)::int u,
    (select count(*) from appointments)::int a, (select count(*) from reviews)::int r`);
  console.log(`Namunaviy ma'lumotlar: ${c.b} salon, ${c.s} usta, ${c.u} foydalanuvchi, ${c.a} yozuv, ${c.r} baho.`);
}
