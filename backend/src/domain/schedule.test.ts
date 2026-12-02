import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeEta, generateSlots, nearestStart, queueChain, subtractIntervals, MIN } from './schedule.ts';
import { localMidnight, localDate, weekdayOf, addDays } from './tz.ts';

const T0 = Date.UTC(2026, 11, 2, 4, 0); // 09:00 Toshkent
const at = (min: number) => T0 + min * MIN;

test('subtractIntervals: band vaqtlar ayiriladi', () => {
  const gaps = subtractIntervals([{ start: at(0), end: at(600) }], [
    { start: at(60), end: at(90) }, { start: at(80), end: at(120) }, { start: at(590), end: at(700) },
  ]);
  assert.deepEqual(gaps, [{ start: at(0), end: at(60) }, { start: at(120), end: at(590) }]);
});

test('generateSlots: to\'rga tekislanadi va davomiylik sig\'ishi shart', () => {
  const slots = generateSlots([{ start: at(0), end: at(100) }], 40, 30, at(0));
  assert.deepEqual(slots, [at(0), at(30), at(60)]);
});

test('generateSlots: notBefore dan oldingi slotlar chiqmaydi, oraliq boshi yo\'qolmaydi', () => {
  const slots = generateSlots([{ start: at(0), end: at(120) }], 30, 30, at(37));
  assert.deepEqual(slots, [at(40), at(60), at(90)]);
});

test('nearestStart: sig\'maydigan bo\'shliq o\'tkazib yuboriladi', () => {
  const gaps = [{ start: at(0), end: at(20) }, { start: at(60), end: at(200) }];
  assert.equal(nearestStart(gaps, 30, at(3)), at(60));
  assert.equal(nearestStart(gaps, 15, at(3)), at(5));
  assert.equal(nearestStart(gaps, 300, at(0)), null);
});

test('ETA: kechikish keyingilarga uzatiladi', () => {
  // Joriy mijoz 09:00 da boshlangan, 30 daq; hozir 09:50 (20 daq cho'zilgan)
  const eta = computeEta(at(50), [
    { id: 'a', status: 'in_progress', scheduledStart: at(0), durationMin: 30, actualStart: at(0) },
    { id: 'b', status: 'confirmed', scheduledStart: at(30), durationMin: 30, actualStart: null },
    { id: 'c', status: 'confirmed', scheduledStart: at(60), durationMin: 30, actualStart: null },
  ]);
  assert.equal(eta[0].estimatedEnd, at(55));
  assert.equal(eta[1].estimatedStart, at(55));
  assert.equal(eta[2].estimatedStart, at(85));
});

test('ETA: usta oldinda ketsa ham bron oldinga surilmaydi', () => {
  const eta = computeEta(at(10), [
    { id: 'b', status: 'confirmed', scheduledStart: at(120), durationMin: 30, actualStart: null },
  ]);
  assert.equal(eta[0].estimatedStart, at(120));
});

test('ETA: o\'tib ketgan, boshlanmagan yozuv hozirdan hisoblanadi', () => {
  const eta = computeEta(at(40), [
    { id: 'b', status: 'confirmed', scheduledStart: at(30), durationMin: 30, actualStart: null },
    { id: 'c', status: 'confirmed', scheduledStart: at(60), durationMin: 30, actualStart: null },
  ]);
  assert.equal(eta[0].estimatedStart, at(40));
  assert.equal(eta[1].estimatedStart, at(70));
});

test('queueChain: kechki alohida bron zanjirga kirmaydi', () => {
  const eta = computeEta(at(0), [
    { id: 'a', status: 'in_progress', scheduledStart: at(0), durationMin: 30, actualStart: at(0) },
    { id: 'b', status: 'confirmed', scheduledStart: at(30), durationMin: 30, actualStart: null },
    { id: 'z', status: 'confirmed', scheduledStart: at(480), durationMin: 30, actualStart: null },
  ]);
  const chain = queueChain(at(0), eta);
  assert.equal(chain.count, 2);
  assert.equal(chain.freeAt, at(60));
});

test('queueChain: bo\'sh navbat', () => {
  assert.deepEqual(queueChain(at(0), []), { count: 0, freeAt: null });
});

test('tz: Toshkent UTC+5', () => {
  const m = localMidnight('2026-12-02', 'Asia/Tashkent');
  assert.equal(new Date(m).toISOString(), '2026-12-01T19:00:00.000Z');
  assert.equal(localDate(m, 'Asia/Tashkent'), '2026-12-02');
  assert.equal(localDate(m - 1, 'Asia/Tashkent'), '2026-12-01');
  assert.equal(weekdayOf('2026-12-02'), 3);
  assert.equal(weekdayOf('2026-12-06'), 7);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});
