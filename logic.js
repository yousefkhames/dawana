(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DawanaLogic = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  function dateStr(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function parseDate(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 0, 0, 0, 0); }
  function addDays(s, n) { var d = parseDate(s); d.setDate(d.getDate() + n); return dateStr(d); }
  function minutes(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function validDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && dateStr(parseDate(s)) === s; }
  function validTime(t) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(t || ''); }
  function doseKey(medId, date, time) { return medId + '|' + date + '|' + time; }
  function uid(prefix) { return prefix + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3); }

  function medActiveOn(med, date) {
    if (med.start && date < med.start) return false;
    if (med.end && date > med.end) return false;
    var dow = parseDate(date).getDay();
    return !med.days || med.days.length === 0 || med.days.indexOf(dow) !== -1;
  }
  // All scheduled doses on a date, each with its log entry if any.
  function dosesFor(state, date) {
    var out = [];
    (state.meds || []).forEach(function (m) {
      if (m.paused || !medActiveOn(m, date)) return;
      (m.times || []).forEach(function (slot) {
        var key = doseKey(m.id, date, slot.t);
        out.push({ key: key, medId: m.id, date: date, time: slot.t, who: slot.who || '', recipient: m.recipient, entry: (state.log || {})[key] || null });
      });
    });
    out.sort(function (a, b) { return a.time < b.time ? -1 : a.time > b.time ? 1 : (a.medId < b.medId ? -1 : 1); });
    return out;
  }
  var GRACE = 60, SOON = 30;
  // status: taken | skipped | overdue | due | upcoming
  function statusOf(dose, now) {
    if (dose.entry) return dose.entry.status;
    var today = dateStr(now);
    if (dose.date < today) return 'overdue';
    if (dose.date > today) return 'upcoming';
    var diff = minutes(dose.time) - (now.getHours() * 60 + now.getMinutes());
    if (diff < -GRACE) return 'overdue';
    if (diff <= SOON) return 'due';
    return 'upcoming';
  }
  function summarize(doses, now) {
    var s = { total: doses.length, taken: 0, skipped: 0, overdue: 0, due: 0, upcoming: 0 };
    doses.forEach(function (d) { s[statusOf(d, now)]++; });
    s.done = s.taken + s.skipped;
    return s;
  }
  // Doses needing attention: overdue in last `back` days + due + upcoming within `hours`.
  function reminders(state, now, hours, back) {
    var today = dateStr(now), list = [], i;
    for (i = -(back || 2); i <= 2; i++) {
      dosesFor(state, addDays(today, i)).forEach(function (d) {
        if (d.entry) return;
        var st = statusOf(d, now);
        var at = parseDate(d.date); at.setMinutes(minutes(d.time));
        var mins = Math.round((at - now) / 60000);
        if (st === 'overdue' || st === 'due' || mins <= (hours || 24) * 60) { d.status = st; d.inMinutes = mins; list.push(d); }
      });
    }
    list.sort(function (a, b) { return a.inMinutes - b.inMinutes; });
    return list;
  }
  function recordDose(state, key, status, by, timeHHMM, note, now) {
    if (status !== 'taken' && status !== 'skipped') throw new Error('bad status');
    state.log = state.log || {};
    var at = (now || new Date());
    state.log[key] = { status: status, by: by || '', at: timeHHMM && validTime(timeHHMM) ? timeHHMM : pad(at.getHours()) + ':' + pad(at.getMinutes()), note: note || '', loggedAt: at.getTime() };
    return state.log[key];
  }
  function undoDose(state, key) { if (state.log) delete state.log[key]; }
  // Detect two meds for the same person scheduled at the same minute (a heads-up, never advice).
  function sameTimeNotes(state, med) {
    var notes = [];
    (state.meds || []).forEach(function (o) {
      if (o.id === med.id || o.recipient !== med.recipient || o.paused) return;
      (med.times || []).forEach(function (s) { if ((o.times || []).some(function (x) { return x.t === s.t; })) notes.push({ other: o.id, time: s.t }); });
    });
    return notes;
  }
  function logRows(state, fromDate) {
    var rows = [];
    Object.keys(state.log || {}).forEach(function (k) {
      var p = k.split('|'), e = state.log[k];
      if (fromDate && p[1] < fromDate) return;
      var med = (state.meds || []).filter(function (m) { return m.id === p[0]; })[0];
      rows.push({ key: k, medId: p[0], date: p[1], time: p[2], status: e.status, by: e.by, at: e.at, note: e.note || '', recipient: med ? med.recipient : '', loggedAt: e.loggedAt || 0 });
    });
    rows.sort(function (a, b) { return a.date === b.date ? (a.time < b.time ? 1 : -1) : (a.date < b.date ? 1 : -1); });
    return rows;
  }
  function csvCell(v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function toCSV(state, fromDate) {
    var nm = function (id, kind) { var l = (state.people || []).filter(function (p) { return p.id === id; })[0]; return l ? l.name : ''; };
    var med = function (id) { var m = (state.meds || []).filter(function (x) { return x.id === id; })[0]; return m || { name: '', strength: '' }; };
    var lines = [['date', 'scheduled', 'person', 'medication', 'strength', 'status', 'given_by', 'logged_at', 'note'].join(',')];
    logRows(state, fromDate).forEach(function (r) {
      var m = med(r.medId);
      lines.push([r.date, r.time, nm(r.recipient), m.name, m.strength, r.status, nm(r.by), r.at, r.note].map(csvCell).join(','));
    });
    return lines.join('\n');
  }
  function validateState(o) {
    if (!o || typeof o !== 'object') return 'not an object';
    if (!Array.isArray(o.people) || !Array.isArray(o.meds) || typeof o.log !== 'object' || o.log === null) return 'missing people/meds/log';
    var ids = {};
    for (var i = 0; i < o.people.length; i++) { var p = o.people[i]; if (!p || typeof p.id !== 'string' || typeof p.name !== 'string') return 'bad person'; ids[p.id] = 1; }
    for (var j = 0; j < o.meds.length; j++) {
      var m = o.meds[j];
      if (!m || typeof m.id !== 'string' || typeof m.name !== 'string' || !ids[m.recipient] || !Array.isArray(m.times)) return 'bad medication';
      for (var k = 0; k < m.times.length; k++) if (!m.times[k] || !validTime(m.times[k].t)) return 'bad time';
      if (m.days != null && (!Array.isArray(m.days) || m.days.some(function (d) { return d !== (d | 0) || d < 0 || d > 6; }))) return 'bad days';
      if (m.start && !validDate(m.start)) return 'bad start';
      if (m.end && !validDate(m.end)) return 'bad end';
    }
    for (var lk in o.log) {
      if (!Object.prototype.hasOwnProperty.call(o.log, lk)) continue;
      var e = o.log[lk];
      if (!e || typeof e !== 'object' || (e.status !== 'taken' && e.status !== 'skipped')) return 'bad log entry';
      var kp = lk.split('|'); if (kp.length !== 3 || !validDate(kp[1]) || !validTime(kp[2])) return 'bad log key';
    }
    return '';
  }
  function sample(today) {
    var t = today;
    var st = { v: 1, people: [
      { id: 'p_amal', name: 'Teta Amal', role: 'recipient', color: 0 },
      { id: 'p_hassan', name: 'Grandpa Hassan', role: 'recipient', color: 1 },
      { id: 'p_mona', name: 'Mona', role: 'caregiver', color: 2 },
      { id: 'p_omar', name: 'Omar', role: 'caregiver', color: 3 },
      { id: 'p_nour', name: 'Nour', role: 'caregiver', color: 4 }
    ], meds: [
      { id: 'm1', name: 'Blood pressure tablet', strength: 'as on label', recipient: 'p_amal', times: [{ t: '08:00', who: 'p_mona' }], days: [], start: addDays(t, -60), end: '', note: 'With breakfast.' },
      { id: 'm2', name: 'Vitamin D', strength: 'as on label', recipient: 'p_amal', times: [{ t: '13:30', who: 'p_omar' }], days: [1, 4], start: addDays(t, -60), end: '', note: '' },
      { id: 'm3', name: 'Diabetes tablet', strength: 'as on label', recipient: 'p_hassan', times: [{ t: '07:30', who: 'p_nour' }, { t: '19:30', who: 'p_omar' }], days: [], start: addDays(t, -60), end: '', note: 'After food.' },
      { id: 'm4', name: 'Eye drops', strength: '1 drop each eye', recipient: 'p_hassan', times: [{ t: '09:00', who: 'p_mona' }, { t: '15:00', who: 'p_mona' }, { t: '21:30', who: 'p_nour' }], days: [], start: addDays(t, -30), end: '', note: 'Wash hands first.' },
      { id: 'm5', name: 'Joint cream', strength: '', recipient: 'p_amal', times: [{ t: '21:00', who: 'p_nour' }], days: [], start: addDays(t, -10), end: '', note: '' }
    ], log: {}, lang: 'en' };
    [-6, -5, -4, -3, -2, -1].forEach(function (off) {
      dosesFor(st, addDays(t, off)).forEach(function (x, i) {
        if (off === -1 && i === 2) return; // missed yesterday
        if (off === -3 && i === 3) return; // missed earlier
        if (off === -2 && i === 4) { st.log[x.key] = { status: 'skipped', by: x.who, at: x.time, note: 'Felt dizzy, asked the nurse', loggedAt: 0 }; return; }
        st.log[x.key] = { status: 'taken', by: x.who || 'p_mona', at: x.time.slice(0, 3) + (i % 2 ? '05' : '10'), note: '', loggedAt: 0 };
      });
    });
    return st;
  }
  return { dateStr: dateStr, parseDate: parseDate, addDays: addDays, minutes: minutes, validTime: validTime, doseKey: doseKey, uid: uid, medActiveOn: medActiveOn, dosesFor: dosesFor, statusOf: statusOf, summarize: summarize, reminders: reminders, recordDose: recordDose, undoDose: undoDose, sameTimeNotes: sameTimeNotes, logRows: logRows, toCSV: toCSV, validateState: validateState, sample: sample, GRACE: GRACE, SOON: SOON };
});
