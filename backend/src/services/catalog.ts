// Mijozga ko'rinadigan kartochkalar: salonlar va ustalar (jonli holat bilan)
import type { BusinessCard, StaffCard, StaffLive } from '@as/shared';
import type { Db } from '../db.ts';
import { MIN } from '../domain/schedule.ts';
import { computeLive, loadSched } from './schedule.ts';

const DIST = (lat: string, lng: string) => `(6371 * 2 * asin(sqrt(power(sin(radians(b.lat - ${lat}) / 2), 2)
  + cos(radians(${lat})) * cos(radians(b.lat)) * power(sin(radians(b.lng - ${lng}) / 2), 2))))`;

export interface Geo { lat: number | null; lng: number | null }

export async function staffCards(d: Db, where: string, params: unknown[], geo: Geo, userId: string | null): Promise<StaffCard[]> {
  const n = params.length;
  const rows = await d.q(
    `select s.id, s.business_id, s.display_name, s.avatar_url, s.bio, s.experience_years, s.rating_avg, s.rating_count, s.accepts_online,
       b.name as business_name, b.address, b.lat, b.lng,
       (select min(price) from services sv where sv.staff_id = s.id and sv.is_active) as min_price,
       ${geo.lat === null ? 'null' : DIST(`$${n + 1}`, `$${n + 2}`)} as dist,
       ${userId ? `exists(select 1 from favorites f where f.staff_id = s.id and f.user_id = $${geo.lat === null ? n + 1 : n + 3})` : 'false'} as fav
     from staff_members s join businesses b on b.id = s.business_id
     where s.status = 'active' and s.provides_services and b.status = 'active' and ${where}`,
    [...params, ...(geo.lat === null ? [] : [geo.lat, geo.lng]), ...(userId ? [userId] : [])]);
  const now = Date.now();
  const scheds = await loadSched(d, rows.map((r) => r.id), now - 60 * MIN, now + 3 * 24 * 60 * MIN);
  return rows.map((r) => ({
    id: r.id, businessId: r.business_id, businessName: r.business_name, address: r.address, lat: r.lat, lng: r.lng,
    displayName: r.display_name, avatarUrl: r.avatar_url, bio: r.bio, experienceYears: r.experience_years,
    ratingAvg: r.rating_avg, ratingCount: r.rating_count, minPrice: r.min_price,
    distanceKm: r.dist === null ? null : Math.round(r.dist * 10) / 10,
    isFavorite: r.fav, acceptsOnline: r.accepts_online,
    live: scheds.get(r.id) ? computeLive(scheds.get(r.id)!, now) : emptyLive,
  }));
}

const emptyLive: StaffLive = { state: 'unknown', queueCount: 0, freeAt: null, nextSlot: null };

export function waitMin(live: StaffLive, now: number): number | null {
  if (live.state === 'free') return 0;
  if ((live.state === 'busy' || live.state === 'on_break') && live.freeAt) return Math.max(0, Math.round((Date.parse(live.freeAt) - now) / MIN));
  return null;
}

export async function businessCards(d: Db, where: string, params: unknown[], geo: Geo, userId: string | null)
  : Promise<{ cards: (BusinessCard & { description: string; phone: string; photos: string[] })[]; staff: StaffCard[] }> {
  const n = params.length;
  const rows = await d.q(
    `select b.*, ${geo.lat === null ? 'null' : DIST(`$${n + 1}`, `$${n + 2}`)} as dist
     from businesses b where b.status = 'active' and ${where}`,
    [...params, ...(geo.lat === null ? [] : [geo.lat, geo.lng])]);
  const staff = rows.length ? await staffCards(d, `s.business_id = any($1)`, [rows.map((r) => r.id)], geo, userId) : [];
  const now = Date.now();
  const cards = rows.map((b) => {
    const mine = staff.filter((s) => s.businessId === b.id);
    const waits = mine.map((s) => waitMin(s.live, now)).filter((w): w is number => w !== null);
    const prices = mine.map((s) => s.minPrice).filter((p): p is number => p !== null);
    return {
      id: b.id, name: b.name, address: b.address, landmark: b.landmark, lat: b.lat, lng: b.lng, coverUrl: b.cover_url,
      ratingAvg: b.rating_avg, ratingCount: b.rating_count, staffCount: mine.length,
      minPrice: prices.length ? Math.min(...prices) : null,
      distanceKm: b.dist === null ? null : Math.round(b.dist * 10) / 10,
      openNow: mine.some((s) => ['free', 'busy', 'on_break'].includes(s.live.state)),
      freeStaff: mine.filter((s) => s.live.state === 'free').length,
      minWaitMin: waits.length ? Math.min(...waits) : null,
      description: b.description as string, phone: b.phone as string, photos: b.photos as string[],
    };
  });
  return { cards, staff };
}
