const assert = require('assert');
const L = require('../logic.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const S = () => L.sample('2026-11-26');
const at = (d, h, m) => { const x = L.parseDate(d); x.setHours(h, m); return x; };

t('dateStr/addDays across month and year', () => { assert.strictEqual(L.addDays('2026-12-31', 1), '2027-01-01'); assert.strictEqual(L.addDays('2026-03-01', -1), '2026-02-28'); });
t('validTime', () => { assert(L.validTime('08:05')); assert(!L.validTime('8:05')); assert(!L.validTime('24:00')); assert(!L.validTime('')); });
t('dosesFor respects weekday filter', () => {
  const s = S(); // 2026-11-26 is Thursday (4); vitamin D on Mon+Thu
  assert.strictEqual(L.parseDate('2026-11-26').getDay(), 4);
  assert(L.dosesFor(s, '2026-11-26').some(d => d.medId === 'm2'));
  assert(!L.dosesFor(s, '2026-11-27').some(d => d.medId === 'm2'));
});
t('dosesFor sorted by time', () => { const d = L.dosesFor(S(), '2026-11-26'); for (let i = 1; i < d.length; i++) assert(d[i - 1].time <= d[i].time); });
t('start/end dates', () => { const s = S(); s.meds[0].end = '2026-11-20'; assert(!L.dosesFor(s, '2026-11-26').some(d => d.medId === 'm1')); assert(L.dosesFor(s, '2026-11-20').some(d => d.medId === 'm1')); });
t('paused med produces no doses', () => { const s = S(); s.meds[0].paused = true; assert(!L.dosesFor(s, '2026-11-26').some(d => d.medId === 'm1')); });
t('status: upcoming, due, overdue', () => {
  const s = S(); const d = L.dosesFor(s, '2026-11-26').find(x => x.medId === 'm1');
  assert.strictEqual(L.statusOf(d, at('2026-11-26', 6, 0)), 'upcoming');
  assert.strictEqual(L.statusOf(d, at('2026-11-26', 7, 40)), 'due');
  assert.strictEqual(L.statusOf(d, at('2026-11-26', 8, 59)), 'due');
  assert.strictEqual(L.statusOf(d, at('2026-11-26', 9, 30)), 'overdue');
});
t('record taken then undo', () => {
  const s = S(); const d = L.dosesFor(s, '2026-11-26').find(x => x.medId === 'm1');
  L.recordDose(s, d.key, 'taken', 'p_omar', '08:12', 'ok', at('2026-11-26', 8, 12));
  const d2 = L.dosesFor(s, '2026-11-26').find(x => x.medId === 'm1');
  assert.strictEqual(L.statusOf(d2, at('2026-11-26', 12, 0)), 'taken'); assert.strictEqual(d2.entry.by, 'p_omar');
  L.undoDose(s, d.key); assert.strictEqual(L.statusOf(L.dosesFor(s, '2026-11-26')[0], at('2026-11-26', 23, 0)), 'overdue');
});
t('recordDose rejects bad status, defaults time to now', () => {
  const s = S(); assert.throws(() => L.recordDose(s, 'k', 'maybe')); const e = L.recordDose(s, 'k', 'skipped', '', 'zz', '', at('2026-11-26', 9, 5)); assert.strictEqual(e.at, '09:05');
});
t('summarize counts', () => {
  const s = S(); const sum = L.summarize(L.dosesFor(s, '2026-11-26'), at('2026-11-26', 23, 59));
  assert.strictEqual(sum.total, sum.overdue); assert.strictEqual(sum.done, 0);
});
t('reminders include yesterday missed and sorted', () => {
  const s = S(); const r = L.reminders(s, at('2026-11-26', 12, 0), 24, 2);
  assert(r.some(x => x.date === '2026-11-25' && x.status === 'overdue'));
  for (let i = 1; i < r.length; i++) assert(r[i - 1].inMinutes <= r[i].inMinutes);
  assert(!r.some(x => x.entry));
  assert(r.every(x => x.status === 'overdue' || x.inMinutes <= 1440));
});
t('sameTimeNotes', () => { const s = S(); s.meds.push({ id: 'mx', name: 'X', recipient: 'p_amal', times: [{ t: '08:00', who: '' }], days: [] }); assert.strictEqual(L.sameTimeNotes(s, s.meds[5]).length, 1); assert.strictEqual(L.sameTimeNotes(s, s.meds[2]).length, 0); });
t('logRows sorted desc and filtered', () => { const s = S(); const r = L.logRows(s); assert(r.length > 5); for (let i = 1; i < r.length; i++) assert(r[i - 1].date >= r[i].date); assert(L.logRows(s, '2026-11-25').every(x => x.date >= '2026-11-25')); });
t('CSV quoting and formula guard', () => {
  const s = S(); const k = Object.keys(s.log)[0]; s.log[k].note = '=HYPERLINK("x"),a'; const csv = L.toCSV(s); assert(csv.includes("\"'=HYPERLINK(\"\"x\"\"),a\"")); assert(csv.split('\n')[0].startsWith('date,'));
});
t('validateState accepts sample, rejects junk', () => {
  assert.strictEqual(L.validateState(S()), ''); assert(L.validateState(null)); assert(L.validateState({ people: [], meds: [{}], log: {} }));
  const s = S(); s.meds[0].times[0].t = '99:99'; assert.strictEqual(L.validateState(s), 'bad time');
  const s2 = S(); s2.meds[0].recipient = 'ghost'; assert.strictEqual(L.validateState(s2), 'bad medication');
});
t('sample JSON roundtrip valid', () => { assert.strictEqual(L.validateState(JSON.parse(JSON.stringify(S()))), ''); });
console.log(n + ' tests passed');

// round 2: stricter import validation
{
  const base = () => JSON.parse(JSON.stringify(L.sample('2026-11-26')));
  let s = base(); s.log['m1|2026-11-25|08:00'] = { status: 'weird' }; assert.ok(L.validateState(s), 'unknown log status rejected');
  s = base(); s.log['garbage'] = { status: 'taken' }; assert.ok(L.validateState(s), 'bad log key rejected');
  s = base(); s.meds[0].days = [9]; assert.ok(L.validateState(s), 'weekday 9 rejected');
  s = base(); s.meds[0].start = '2026-02-30'; assert.ok(L.validateState(s), 'impossible start date rejected');
  s = base(); s.meds[0].times = [null]; assert.ok(L.validateState(s), 'null time slot rejected');
  assert.strictEqual(L.validateState(base()), '', 'sample still valid');
  console.log('ok stricter import validation');
}
