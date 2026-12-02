// Boshlang'ich ma'lumotlar: admin, xizmat shablonlari va (faqat ishlab chiqishda) namunaviy ma'lumotlar.
import { config } from './config.ts';
import { db } from './db.ts';
import { hashPassword } from './auth.ts';
import { fillDemo } from './demo.ts';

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

export async function seed() {
  if (!(await db.one(`select 1 from admins limit 1`))) {
    await db.q(`insert into admins (login, password_hash, name) values ($1, $2, 'Bosh admin')`, [config.adminLogin, hashPassword(config.adminPassword)]);
  }
  if (!(await db.one(`select 1 from service_templates limit 1`))) {
    let i = 0;
    for (const [uz, ru, dur, price] of TEMPLATES) await db.q(`insert into service_templates (name_uz, name_ru, duration_min, price, sort) values ($1,$2,$3,$4,$5)`, [uz, ru, dur, price, i++]);
  }
  if (config.seedDemo && !(await db.one(`select 1 from businesses limit 1`))) await fillDemo();
}
