// Boshlang'ich ma'lumotlar: admin, xizmat shablonlari va (faqat ishlab chiqishda) namunaviy salonlar.
import { config } from './config.ts';
import { db } from './db.ts';
import { hashPassword } from './auth.ts';
import { MIN } from './domain/schedule.ts';
import { recalcRating } from './services/appointments.ts';

const TEMPLATES: [string, string, number, number][] = [
  ['Soch olish', 'Стрижка', 30, 50000],
  ['Soqol olish', 'Бритьё / борода', 20, 30000],
  ['Soch + soqol', 'Стрижка + борода', 50, 70000],
  ['Bolalar sochi', 'Детская стрижка', 25, 35000],
  ['Mashinkada (bir xil)', 'Стрижка машинкой', 15, 25000],
  ['Ukladka', 'Укладка', 15, 20000],
  ['Soch bo\'yash', 'Окрашивание', 60, 100000],
  ['Yuz parvarishi', 'Уход за лицом', 30, 60000],
];

const DEMO = [
  { name: 'Barber House', address: 'Chilonzor tumani, Bunyodkor shoh ko\'chasi 12', landmark: 'Chilonzor metro yonida', lat: 41.2756, lng: 69.2044, mode: 'shared',
    desc: 'Zamonaviy erkaklar sartaroshxonasi. Tajribali ustalar, qulay muhit.', staff: ['Jasur Karimov', 'Bekzod Aliyev', 'Sherzod Umarov'] },
  { name: 'Old School Barbershop', address: 'Yunusobod tumani, Amir Temur ko\'chasi 88', landmark: 'Minor masjidi ro\'parasida', lat: 41.3385, lng: 69.2850, mode: 'rent',
    desc: 'Klassik uslubdagi sartaroshxona. Har bir usta o\'z mijozlari bilan ishlaydi.', staff: ['Sardor Rahimov', 'Otabek Yusupov', 'Dilshod Nazarov'] },
  { name: 'Usta Aziz', address: 'Mirobod tumani, Nukus ko\'chasi 21', landmark: 'Mirobod bozori orqasida', lat: 41.2935, lng: 69.2760, mode: 'private',
    desc: 'Yakka usta. 12 yillik tajriba.', staff: ['Aziz Toshpo\'latov'] },
  { name: 'Gentlemen\'s Club', address: 'Mirzo Ulug\'bek tumani, Buyuk Ipak Yo\'li 45', landmark: 'Buyuk Ipak Yo\'li metro', lat: 41.3255, lng: 69.3275, mode: 'shared',
    desc: 'Premium barbershop. Soch, soqol va yuz parvarishi.', staff: ['Timur Xasanov', 'Rustam Qodirov'] },
  { name: 'Fade Zone', address: 'Sergeli tumani, Yangi Sergeli ko\'chasi 7', landmark: 'Sergeli dehqon bozori yonida', lat: 41.2275, lng: 69.2235, mode: 'rent',
    desc: 'Yoshlar uchun zamonaviy turmaklar.', staff: ['Javohir Ismoilov', 'Ulug\'bek Sodiqov'] },
];
const CLIENTS = ['Akmal', 'Bobur', 'Doniyor', 'Eldor', 'Farrux', 'G\'ayrat', 'Husan', 'Islom'];
const REVIEWS = ['Zo\'r usta, juda yoqdi!', 'Vaqtida boshladi, toza ishladi.', 'Tavsiya qilaman.', 'Yaxshi, lekin biroz kutdim.', 'Har doim shu ustaga boraman.', '', 'Qo\'li yengil, xushmuomala.'];

export async function seed() {
  if (!(await db.one(`select 1 from admins limit 1`))) {
    await db.q(`insert into admins (login, password_hash, name) values ($1, $2, 'Bosh admin')`, [config.adminLogin, hashPassword(config.adminPassword)]);
  }
  if (!(await db.one(`select 1 from service_templates limit 1`))) {
    let i = 0;
    for (const [uz, ru, dur, price] of TEMPLATES) await db.q(`insert into service_templates (name_uz, name_ru, duration_min, price, sort) values ($1,$2,$3,$4,$5)`, [uz, ru, dur, price, i++]);
  }
  if (!config.seedDemo || (await db.one(`select 1 from businesses limit 1`))) return;

  // Tasodifiy, lekin har safar bir xil natija beradigan generator
  let seedN = 42;
  const rnd = () => (seedN = (seedN * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

  const clients: string[] = [];
  for (let i = 0; i < CLIENTS.length; i++) {
    clients.push((await db.one(`insert into users (phone, name) values ($1, $2) returning id`, [`+99891000000${i + 1}`, CLIENTS[i]])).id);
  }
  const templates = await db.q(`select * from service_templates order by sort`);
  let phoneN = 1;
  const now = Date.now();

  for (const b of DEMO) {
    let bizId = ''; let idx = 0;
    for (const staffName of b.staff) {
      const user = await db.one(`insert into users (phone, name) values ($1, $2) returning id`, [`+9989000000${String(phoneN++).padStart(2, '0')}`, staffName]);
      if (!bizId) {
        bizId = (await db.one(`insert into businesses (name, description, phone, address, landmark, lat, lng, finance_mode, status, created_by)
          values ($1,$2,$3,$4,$5,$6,$7,$8,'active',$9) returning id`, [b.name, b.desc, `+99871200${String(1000 + phoneN)}`, b.address, b.landmark, b.lat, b.lng, b.mode, user.id])).id;
      }
      const staff = await db.one(`insert into staff_members (user_id, business_id, role, display_name, bio, experience_years, rent_amount)
        values ($1,$2,$3,$4,$5,$6,$7) returning id`,
        [user.id, bizId, idx === 0 ? 'owner' : 'staff', staffName, pick(['Klassik va zamonaviy turmaklar ustasi.', 'Fade va soqol dizayni bo\'yicha mutaxassis.', 'Bolalar bilan ham yaxshi ishlayman.']),
          3 + Math.floor(rnd() * 12), b.mode === 'rent' && idx > 0 ? 1_500_000 : null]);
      // Yakshanba dam; qolgan kunlar 09:00–21:00, tushlik 13:00–14:00
      for (let wd = 1; wd <= 6; wd++) {
        await db.q(`insert into working_hours (staff_id, weekday, start_min, end_min) values ($1,$2,540,780), ($1,$2,840,1260)`, [staff.id, wd]);
      }
      if (idx !== 1) await db.q(`insert into working_hours (staff_id, weekday, start_min, end_min) values ($1,7,600,1080)`, [staff.id]);
      const k = 0.8 + Math.floor(rnd() * 5) * 0.1;
      const svc: any[] = [];
      for (const t of templates.slice(0, 5 + Math.floor(rnd() * 3))) {
        svc.push(await db.one(`insert into services (staff_id, name, price, duration_min, sort) values ($1,$2,$3,$4,$5) returning *`,
          [staff.id, t.name_uz, Math.round((t.price * k) / 5000) * 5000, t.duration_min, t.sort]));
      }
      // O'tgan 14 kunlik tugallangan tashriflar va baholar
      for (let i = 0; i < 18; i++) {
        const s = pick(svc); const client = pick(clients);
        const start = now - (1 + Math.floor(rnd() * 14)) * 24 * 60 * MIN - Math.floor(rnd() * 600) * MIN;
        const online = rnd() < 0.4;
        const a = await db.one(`insert into appointments (business_id, staff_id, client_user_id, guest_name, source, status, scheduled_start, scheduled_end,
            actual_start, actual_end, arrived_at, total_price, total_duration_min, final_amount, payment_method, created_by, review_prompted_at)
          values ($1,$2,$3,$4,$5,'completed',$6,$7,$6,$7,$6,$8,$9,$8,$10,$11, now()) returning id`,
          [bizId, staff.id, online ? client : null, online ? '' : pick(CLIENTS), online ? 'client_app' : 'staff_walk_in', new Date(start), new Date(start + s.duration_min * MIN),
            s.price, s.duration_min, pick(['cash', 'cash', 'card', 'transfer']), online ? client : user.id]);
        await db.q(`insert into appointment_services (appointment_id, service_id, name, price, duration_min) values ($1,$2,$3,$4,$5)`, [a.id, s.id, s.name, s.price, s.duration_min]);
        if (online && rnd() < 0.8) {
          await db.q(`insert into reviews (appointment_id, client_user_id, staff_id, business_id, rating, text, created_at) values ($1,$2,$3,$4,$5,$6,$7)`,
            [a.id, client, staff.id, bizId, pick([5, 5, 5, 4, 4, 3]), pick(REVIEWS), new Date(start + 2 * 60 * MIN)]);
        }
      }
      await recalcRating(db, staff.id, bizId);
      idx++;
    }
  }
  console.log('Namunaviy ma\'lumotlar yuklandi (5 salon). Usta telefonlari: +998 90 000 00 01 … 11');
}
