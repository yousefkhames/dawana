(function () {
  'use strict';
  var L = window.DawanaLogic, KEY = 'dawana.v1';
  var COLORS = ['#e4572e', '#2b7a78', '#8b5fbf', '#d98e04', '#3a6ea5', '#b5446e'];
  var state = load(), ui = { date: L.dateStr(new Date()), carer: '', logRange: '7', now: new Date() };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var view = $('#view'), dlg = $('#dlg');

  function blank() { return { v: 1, people: [], meds: [], log: {}, lang: (navigator.language || '').slice(0, 2) === 'ar' ? 'ar' : 'en' }; }
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && !L.validateState(s)) { s.lang = s.lang || 'en'; return s; } } catch (e) {}
    return blank();
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { toast('Storage full'); } }
  function t(k, v) { var s = (I18N[state.lang] || I18N.en)[k]; if (s == null) s = I18N.en[k]; if (s == null) return k; if (typeof s === 'string' && v) for (var x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function person(id) { return state.people.filter(function (p) { return p.id === id; })[0]; }
  function med(id) { return state.meds.filter(function (m) { return m.id === id; })[0]; }
  function pname(id) { var p = person(id); return p ? p.name : ''; }
  function dot(id) { var p = person(id); return '<i class="dot" style="background:' + COLORS[(p ? p.color : 0) % COLORS.length] + '"></i>'; }
  function toast(m) { var e = $('#toast'); e.textContent = m; e.className = 'show'; clearTimeout(toast.t); toast.t = setTimeout(function () { e.className = ''; }, 2200); }
  function nf(n) { return state.lang === 'ar' ? String(n).replace(/\d/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }) : String(n); }
  function tm(s) { return nf(s); }
  function dayLabel(date) {
    var today = L.dateStr(new Date());
    if (date === today) return t('today');
    if (date === L.addDays(today, 1)) return t('tomorrow');
    if (date === L.addDays(today, -1)) return t('yesterday');
    return L.parseDate(date).toLocaleDateString(state.lang === 'ar' ? 'ar-EG' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  }
  function rel(mins) { var a = Math.abs(mins), s = a >= 60 ? t('hrs', { h: nf(Math.round(a / 6) / 10) }) : t('mins', { m: nf(a) }); return mins >= 0 ? t('in', { m: s }) : t('ago', { m: s }); }
  function setLang() {
    document.documentElement.lang = state.lang; document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-t]').forEach(function (e) { e.textContent = t(e.getAttribute('data-t')); });
    $('#langBtn').textContent = t('lang');
  }
  function part(time) { var h = +time.slice(0, 2); return h < 11 ? 'morning' : h < 16 ? 'noon' : h < 21 ? 'evening' : 'night'; }

  // ---------- Today ----------
  function strip() {
    var base = L.dateStr(new Date()), h = '<div class="strip" role="tablist">';
    for (var i = -2; i <= 4; i++) {
      var d = L.addDays(base, i), dt = L.parseDate(d);
      h += '<button class="day' + (d === ui.date ? ' on' : '') + '" data-date="' + d + '" role="tab" aria-selected="' + (d === ui.date) + '"><small>' + esc(t('weekdays')[dt.getDay()]) + '</small><b>' + nf(dt.getDate()) + '</b></button>';
    }
    return h + '</div>';
  }
  function ring(done, total) {
    var r = 34, c = 2 * Math.PI * r, f = total ? done / total : 0;
    return '<svg class="ring" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="' + r + '" class="rbg"/><circle cx="42" cy="42" r="' + r + '" class="rfg" stroke-dasharray="' + (c * f).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 42 42)"/><text x="42" y="48" text-anchor="middle">' + nf(Math.round(f * 100)) + '%</text></svg>';
  }
  function doseCard(d, now, opts) {
    var m = med(d.medId); if (!m) return '';
    var st = L.statusOf(d, now), who = d.entry ? d.entry.by : d.who;
    var h = '<li class="dose ' + st + '" data-key="' + esc(d.key) + '"><div class="when"><b>' + tm(d.time) + '</b>' + (opts && opts.date ? '<small>' + esc(dayLabel(d.date)) + '</small>' : '') + '</div><div class="what"><div class="mn">' + esc(m.name) + (m.strength ? ' <span class="str">' + esc(m.strength) + '</span>' : '') + '</div>' +
      '<div class="meta">' + dot(d.recipient) + esc(pname(d.recipient)) + ' <span class="sep">&middot;</span> ' + (who ? dot(who) + esc(pname(who)) : esc(t('unassigned'))) + '</div>' +
      (m.note ? '<div class="nt">' + esc(m.note) + '</div>' : '');
    if (d.entry) h += '<div class="done">' + esc(t(d.entry.status === 'taken' ? 'takenBy' : 'skippedBy', { n: pname(d.entry.by) || '-', t: tm(d.entry.at) })) + (d.entry.note ? ' &ndash; ' + esc(d.entry.note) : '') + '</div>';
    h += '</div><div class="act"><span class="chip ' + st + '">' + esc(t(st)) + '</span>';
    h += d.entry ? '<button class="ghost" data-undo="' + esc(d.key) + '">' + esc(t('undo')) + '</button>' : '<button class="primary sm" data-log="' + esc(d.key) + '">' + esc(t('openNow')) + '</button>';
    return h + '</div></li>';
  }
  function renderToday() {
    var now = ui.now, doses = L.dosesFor(state, ui.date);
    if (ui.carer) doses = doses.filter(function (d) { return d.who === ui.carer || (d.entry && d.entry.by === ui.carer); });
    var sum = L.summarize(doses, now), carers = state.people.filter(function (p) { return p.role === 'caregiver'; });
    var h = strip() + '<section class="hero">' + ring(sum.done, sum.total) + '<div><h1>' + esc(dayLabel(ui.date)) + '</h1><p>' + esc(t('progress', { d: nf(sum.done), t: nf(sum.total) })) + '</p>' +
      (sum.overdue ? '<p class="warn">' + nf(sum.overdue) + ' ' + esc(t('overdue')) + '</p>' : '') + '</div></section>';
    if (carers.length) {
      h += '<div class="filter"><label for="carer">' + esc(t('filterCarer')) + '</label><select id="carer"><option value="">' + esc(t('allCarers')) + '</option>' + carers.map(function (c) { return '<option value="' + c.id + '"' + (ui.carer === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select></div>';
    }
    if (!state.meds.length) return h + empty(t('noMeds'), true);
    h += '<div class="row end noprint pr"><button class="ghost sm" id="printBtn">' + esc(t('print')) + '</button></div>';
    if (!doses.length) return h + '<p class="empty">' + esc(t('noDoses')) + '</p>';
    var groups = { morning: [], noon: [], evening: [], night: [] };
    doses.forEach(function (d) { groups[part(d.time)].push(d); });
    ['morning', 'noon', 'evening', 'night'].forEach(function (g) {
      if (!groups[g].length) return;
      h += '<section class="band ' + g + '"><h2>' + esc(t(g)) + '</h2><ol class="doses">' + groups[g].map(function (d) { return doseCard(d, now); }).join('') + '</ol></section>';
    });
    return h;
  }
  function empty(msg, sample) {
    return '<div class="empty"><img src="logo.svg" width="64" height="64" alt=""><p>' + esc(msg) + '</p>' + (sample ? '<button class="primary" id="loadSample">' + esc(t('loadSample')) + '</button> <a class="btn" href="#meds">' + esc(t('addMed')) + '</a>' : '') + '</div>';
  }

  // ---------- Reminders ----------
  function renderReminders() {
    var now = ui.now, r = L.reminders(state, now, 24, 2);
    var late = r.filter(function (x) { return x.status === 'overdue'; }), next = r.filter(function (x) { return x.status !== 'overdue'; });
    var perm = window.Notification ? Notification.permission : 'denied';
    var h = '<h1 class="pt">' + esc(t('reminders')) + '</h1><div class="card notif">';
    h += perm === 'granted' ? '<b>&#10003; ' + esc(t('notifOff')) + '</b>' : perm === 'denied' ? '<b>' + esc(t('notifDenied')) + '</b>' : '<button class="primary" id="notifBtn">' + esc(t('notifOn')) + '</button>';
    h += '<p class="small">' + esc(t('notifNote')) + '</p></div>';
    h += '<section><h2 class="sh warnh">' + esc(t('remOverdue')) + ' <em>' + nf(late.length) + '</em></h2>' + (late.length ? '<ol class="doses">' + late.map(function (d) { return doseCard(d, now, { date: true }); }).join('') + '</ol>' : '<p class="empty small">' + esc(t('remNone')) + '</p>') + '</section>';
    h += '<section><h2 class="sh">' + esc(t('remNext')) + ' <em>' + nf(next.length) + '</em></h2>' + (next.length ? '<ol class="doses">' + next.map(function (d) { return doseCard(d, now, { date: true }).replace('<div class="act">', '<div class="act"><small class="rel">' + esc(rel(d.inMinutes)) + '</small>'); }).join('') + '</ol>' : '<p class="empty small">' + esc(t('remNone')) + '</p>') + '</section>';
    var carers = state.people.filter(function (p) { return p.role === 'caregiver'; });
    if (carers.length) {
      var today = L.dosesFor(state, L.dateStr(now));
      h += '<section><h2 class="sh">' + esc(t('careWho')) + '</h2><ul class="duty">' + carers.map(function (c) { var n = today.filter(function (d) { return d.who === c.id; }).length; return '<li>' + dot(c.id) + '<b>' + esc(c.name) + '</b><span>' + esc(t('carerLoad', { n: nf(n) })) + '</span></li>'; }).join('') + '</ul></section>';
    }
    return h;
  }

  // ---------- Meds ----------
  function schedText(m) {
    var days = !m.days || !m.days.length || m.days.length === 7 ? t('everyDay') : m.days.slice().sort().map(function (d) { return t('weekdays')[d]; }).join(' ');
    return days + ' &middot; ' + m.times.map(function (s) { return tm(s.t); }).join(', ');
  }
  function renderMeds() {
    var h = '<div class="row between"><h1 class="pt">' + esc(t('meds')) + '</h1><button class="primary" id="addMed">+ ' + esc(t('addMed')) + '</button></div>';
    if (!state.meds.length) return h + empty(t('noMeds'), true);
    var rec = state.people.filter(function (p) { return p.role === 'recipient'; });
    rec.forEach(function (p) {
      var ms = state.meds.filter(function (m) { return m.recipient === p.id; }); if (!ms.length) return;
      h += '<section><h2 class="sh">' + dot(p.id) + esc(p.name) + '</h2><ul class="list">';
      ms.forEach(function (m) {
        var notes = L.sameTimeNotes(state, m);
        h += '<li class="card' + (m.paused ? ' paused' : '') + '"><div><b>' + esc(m.name) + '</b>' + (m.strength ? ' <span class="str">' + esc(m.strength) + '</span>' : '') + (m.paused ? ' <span class="chip skipped">' + esc(t('paused')) + '</span>' : '') +
          '<div class="meta">' + schedText(m) + '</div><div class="meta">' + m.times.map(function (s) { return s.who ? dot(s.who) + esc(pname(s.who)) : ''; }).join(' ') + '</div>' + (m.note ? '<div class="nt">' + esc(m.note) + '</div>' : '') +
          notes.slice(0, 1).map(function (n) { return '<div class="hint">' + esc(t('sameTime', { a: (med(n.other) || {}).name, t: tm(n.time) })) + '</div>'; }).join('') +
          '</div><div class="row"><button class="ghost" data-edit-med="' + m.id + '">' + esc(t('edit')) + '</button><button class="ghost" data-pause="' + m.id + '">' + esc(m.paused ? t('resume') : t('pause')) + '</button></div></li>';
      });
      h += '</ul></section>';
    });
    return h;
  }
  function medForm(id) {
    var m = id ? med(id) : { name: '', strength: '', recipient: '', times: [{ t: '08:00', who: '' }], days: [], start: L.dateStr(new Date()), end: '', note: '' };
    var rec = state.people.filter(function (p) { return p.role === 'recipient'; }), carers = state.people.filter(function (p) { return p.role === 'caregiver'; });
    if (!rec.length) { toast(t('needRecipient')); location.hash = '#family'; return; }
    var h = '<form method="dialog" id="medForm"><h2>' + esc(t(id ? 'editMed' : 'addMed')) + '</h2>' +
      '<label>' + esc(t('medName')) + '<input name="name" required maxlength="80" value="' + esc(m.name) + '"></label>' +
      '<label>' + esc(t('strength')) + '<input name="strength" maxlength="60" value="' + esc(m.strength) + '"></label>' +
      '<label>' + esc(t('recipient')) + '<select name="recipient">' + rec.map(function (p) { return '<option value="' + p.id + '"' + (m.recipient === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>'; }).join('') + '</select></label>' +
      '<fieldset><legend>' + esc(t('times')) + '</legend><div id="slots">' + m.times.map(function (s) { return slotRow(s, carers); }).join('') + '</div><button type="button" class="ghost" id="addSlot">+ ' + esc(t('addTime')) + '</button></fieldset>' +
      '<fieldset><legend>' + esc(t('days')) + '</legend><div class="wd">' + [0, 1, 2, 3, 4, 5, 6].map(function (d) { return '<label class="wdl"><input type="checkbox" name="d" value="' + d + '"' + (!m.days.length || m.days.indexOf(d) !== -1 ? ' checked' : '') + '><span>' + esc(t('weekdays')[d]) + '</span></label>'; }).join('') + '</div></fieldset>' +
      '<div class="two"><label>' + esc(t('startDate')) + '<input type="date" name="start" value="' + esc(m.start) + '"></label><label>' + esc(t('endDate')) + '<input type="date" name="end" value="' + esc(m.end || '') + '"></label></div>' +
      '<label>' + esc(t('note')) + '<input name="note" maxlength="140" value="' + esc(m.note || '') + '"></label>' +
      '<div class="row end">' + (id ? '<button type="button" class="danger" id="delMed">' + esc(t('del')) + '</button>' : '') + '<button type="button" class="ghost" data-close>' + esc(t('cancel')) + '</button><button class="primary" value="save">' + esc(t('save')) + '</button></div></form>';
    open(h);
    $('#addSlot').onclick = function () { $('#slots').insertAdjacentHTML('beforeend', slotRow({ t: '12:00', who: '' }, carers)); };
    dlg.onclick = function (e) {
      if (e.target.matches('[data-rm]')) { var rows = dlg.querySelectorAll('.slot'); if (rows.length > 1) e.target.closest('.slot').remove(); }
      if (e.target.matches('[data-close]') || e.target === dlg) dlg.close();
    };
    if (id) $('#delMed').onclick = function () { if (confirm(t('confirmDelete'))) { state.meds = state.meds.filter(function (x) { return x.id !== id; }); save(); dlg.close(); render(); } };
    $('#medForm').onsubmit = function (e) {
      var f = e.target, fd = new FormData(f), name = (fd.get('name') || '').trim(); if (!name) { e.preventDefault(); return; }
      var slots = [].map.call(f.querySelectorAll('.slot'), function (r) { return { t: r.querySelector('[name=t]').value, who: r.querySelector('[name=w]').value }; }).filter(function (s) { return L.validTime(s.t); });
      if (!slots.length) { e.preventDefault(); return; }
      var seen = {}; slots = slots.filter(function (s) { if (seen[s.t]) return false; seen[s.t] = 1; return true; }).sort(function (a, b) { return a.t < b.t ? -1 : 1; });
      var days = fd.getAll('d').map(Number); if (days.length === 7) days = [];
      var o = m; if (!id) { o = { id: L.uid('m') }; state.meds.push(o); }
      o.name = name; o.strength = (fd.get('strength') || '').trim(); o.recipient = fd.get('recipient'); o.times = slots; o.days = days; o.start = fd.get('start') || L.dateStr(new Date()); o.end = fd.get('end') || ''; o.note = (fd.get('note') || '').trim();
      save(); render(); toast(t('saved'));
    };
  }
  function slotRow(s, carers) {
    return '<div class="slot"><input type="time" name="t" required value="' + esc(s.t) + '" aria-label="' + esc(t('atTime')) + '"><select name="w" aria-label="' + esc(t('assignedTo')) + '"><option value="">' + esc(t('unassigned')) + '</option>' + carers.map(function (c) { return '<option value="' + c.id + '"' + (s.who === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '</select><button type="button" class="ghost sm" data-rm aria-label="remove">&times;</button></div>';
  }

  // ---------- Family ----------
  function renderFamily() {
    var h = '<div class="row between"><h1 class="pt">' + esc(t('family')) + '</h1><button class="primary" id="addPerson">+ ' + esc(t('addPerson')) + '</button></div>';
    if (!state.people.length) return h + empty(t('noPeople'), true);
    [['recipient', 'recipients'], ['caregiver', 'caregivers']].forEach(function (g) {
      var ps = state.people.filter(function (p) { return p.role === g[0]; }); if (!ps.length) return;
      h += '<section><h2 class="sh">' + esc(t(g[1])) + '</h2><ul class="list">' + ps.map(function (p) {
        var n = g[0] === 'recipient' ? state.meds.filter(function (m) { return m.recipient === p.id; }).length : L.dosesFor(state, L.dateStr(new Date())).filter(function (d) { return d.who === p.id; }).length;
        return '<li class="card person"><span class="avatar" style="background:' + COLORS[p.color % COLORS.length] + '">' + esc(Array.from(p.name)[0] || '?') + '</span><div><b>' + esc(p.name) + '</b><div class="meta">' + nf(n) + ' ' + esc(g[0] === 'recipient' ? t('meds') : t('today')) + '</div></div><div class="row"><button class="ghost" data-edit-p="' + p.id + '">' + esc(t('edit')) + '</button></div></li>';
      }).join('') + '</ul></section>';
    });
    return h;
  }
  function personForm(id) {
    var p = id ? person(id) : { name: '', role: 'recipient', color: state.people.length % COLORS.length };
    open('<form method="dialog" id="pForm"><h2>' + esc(t('addPerson')) + '</h2><label>' + esc(t('name')) + '<input name="name" required maxlength="40" value="' + esc(p.name) + '"></label>' +
      '<label>' + esc(t('role')) + '<select name="role"><option value="recipient"' + (p.role === 'recipient' ? ' selected' : '') + '>' + esc(t('recipientRole')) + '</option><option value="caregiver"' + (p.role === 'caregiver' ? ' selected' : '') + '>' + esc(t('caregiverRole')) + '</option></select></label>' +
      '<div class="row end">' + (id ? '<button type="button" class="danger" id="delP">' + esc(t('del')) + '</button>' : '') + '<button type="button" class="ghost" data-close>' + esc(t('cancel')) + '</button><button class="primary" value="save">' + esc(t('save')) + '</button></div></form>');
    dlg.onclick = function (e) { if (e.target.matches('[data-close]') || e.target === dlg) dlg.close(); };
    if (id) $('#delP').onclick = function () {
      if (!confirm(t('confirmDelete'))) return;
      state.meds = state.meds.filter(function (m) { return m.recipient !== id; });
      state.meds.forEach(function (m) { m.times.forEach(function (s) { if (s.who === id) s.who = ''; }); });
      state.people = state.people.filter(function (x) { return x.id !== id; }); if (ui.carer === id) ui.carer = ''; save(); dlg.close(); render();
    };
    $('#pForm').onsubmit = function (e) {
      var fd = new FormData(e.target), name = (fd.get('name') || '').trim(); if (!name) { e.preventDefault(); return; }
      var o = p; if (!id) { o = { id: L.uid('p'), color: p.color }; state.people.push(o); }
      o.name = name; o.role = fd.get('role');
      if (id && o.role === 'caregiver') state.meds = state.meds.filter(function (m) { return m.recipient !== id; });
      if (id && o.role === 'recipient') state.meds.forEach(function (m) { m.times.forEach(function (s) { if (s.who === id) s.who = ''; }); });
      save(); render(); toast(t('saved'));
    };
  }

  // ---------- Log ----------
  function renderLog() {
    var from = ui.logRange === 'all' ? '' : L.addDays(L.dateStr(new Date()), -(+ui.logRange - 1)), rows = L.logRows(state, from);
    var tk = rows.filter(function (r) { return r.status === 'taken'; }).length, sk = rows.length - tk;
    var h = '<h1 class="pt">' + esc(t('log')) + '</h1><div class="row wrap"><select id="range"><option value="7"' + (ui.logRange === '7' ? ' selected' : '') + '>' + esc(t('logRange7')) + '</option><option value="30"' + (ui.logRange === '30' ? ' selected' : '') + '>' + esc(t('logRange30')) + '</option><option value="all"' + (ui.logRange === 'all' ? ' selected' : '') + '>' + esc(t('logAll')) + '</option></select>' +
      '<button class="ghost" id="csv">' + esc(t('exportCsv')) + '</button></div>';
    h += '<div class="stats"><div><b>' + nf(tk) + '</b><span>' + esc(t('onTime')) + '</span></div><div><b>' + nf(sk) + '</b><span>' + esc(t('skippedN')) + '</span></div><div><b>' + nf(missedCount(from)) + '</b><span>' + esc(t('missed')) + '</span></div></div>';
    if (!rows.length) h += '<p class="empty">' + esc(t('logEmpty')) + '</p>';
    else h += '<div class="tablewrap"><table><thead><tr><th>' + esc(t('date')) + '</th><th>' + esc(t('medication')) + '</th><th>' + esc(t('status')) + '</th></tr></thead><tbody>' + rows.map(function (r) {
      var m = med(r.medId);
      return '<tr><td>' + esc(r.date.slice(5)) + '<br><small class="tm">' + tm(r.time) + (r.at !== r.time ? ' &rarr; ' + tm(r.at) : '') + '</small></td><td><b>' + esc(m ? m.name : '?') + '</b><br>' + dot(r.recipient) + esc(pname(r.recipient)) + (r.note ? '<br><small>' + esc(r.note) + '</small>' : '') + '</td><td><span class="chip ' + r.status + '">' + esc(t(r.status)) + '</span>' + (r.by ? '<br><small>' + esc(pname(r.by)) + '</small>' : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>';
    h += '<section class="card data"><p class="small">' + esc(t('privacy')) + '</p><div class="row wrap"><button class="ghost" id="backup">' + esc(t('backup')) + '</button><label class="btn ghostl">' + esc(t('restore')) + '<input type="file" id="restore" accept="application/json,.json" hidden></label><button class="danger" id="erase">' + esc(t('clearAll')) + '</button></div></section>';
    return h;
  }
  function missedCount(from) {
    var today = L.dateStr(ui.now), n = 0, start = from || (L.logRows(state).slice(-1)[0] || { date: today }).date, d = start;
    for (var i = 0; d <= today && i < 400; i++, d = L.addDays(start, i)) L.dosesFor(state, d).forEach(function (x) { if (!x.entry && L.statusOf(x, ui.now) === 'overdue') n++; });
    return n;
  }
  function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

  // ---------- Dialog helpers ----------
  function open(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
  function logForm(key) {
    var p = key.split('|'), m = med(p[0]); if (!m) return;
    var carers = state.people.filter(function (x) { return x.role === 'caregiver'; }), slot = m.times.filter(function (s) { return s.t === p[2]; })[0] || {};
    var now = new Date(), cur = ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2);
    open('<form method="dialog" id="lForm"><h2>' + esc(t('logDose')) + '</h2><p class="meta">' + dot(m.recipient) + esc(pname(m.recipient)) + ' &middot; <b>' + esc(m.name) + '</b> ' + esc(m.strength || '') + '<br>' + esc(t('scheduledFor', { t: tm(p[2]) })) + ' &middot; ' + esc(dayLabel(p[1])) + '</p>' +
      '<label>' + esc(t('givenBy')) + '<select name="by">' + carers.map(function (c) { return '<option value="' + c.id + '"' + (slot.who === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'; }).join('') + '<option value=""' + (carers.length && slot.who ? '' : ' selected') + '>-</option></select></label>' +
      '<label>' + esc(t('atTime')) + '<input type="time" name="at" value="' + (p[1] === L.dateStr(now) ? cur : p[2]) + '" required></label><label>' + esc(t('note')) + '<input name="note" maxlength="140"></label>' +
      '<div class="row end"><button type="button" class="ghost" data-close>' + esc(t('cancel')) + '</button><button class="ghostb" value="skipped" id="skipBtn">' + esc(t('skip')) + '</button><button class="primary" value="taken" id="takeBtn">' + esc(t('markTaken')) + '</button></div></form>');
    dlg.onclick = function (e) { if (e.target.matches('[data-close]') || e.target === dlg) dlg.close(); };
    var go = function (status) { var fd = new FormData($('#lForm')); L.recordDose(state, key, status, fd.get('by'), fd.get('at'), (fd.get('note') || '').trim(), new Date()); save(); dlg.close(); render(); toast(t(status)); };
    $('#takeBtn').onclick = function (e) { e.preventDefault(); go('taken'); };
    $('#skipBtn').onclick = function (e) { e.preventDefault(); go('skipped'); };
  }

  // ---------- Notifications ----------
  var notified = {};
  function checkAlerts() {
    ui.now = new Date();
    var due = L.reminders(state, ui.now, 0, 0).filter(function (d) { return d.status === 'due' && d.inMinutes <= 0 || d.status === 'overdue' && d.date === L.dateStr(ui.now); });
    var b = $('#badge'), n = L.reminders(state, ui.now, 0, 2).filter(function (d) { return d.status === 'overdue' || d.status === 'due'; }).length;
    b.hidden = !n; b.textContent = nf(n); document.title = (n ? '(' + n + ') ' : '') + 'Dawana | دواؤنا';
    if (window.Notification && Notification.permission === 'granted') due.forEach(function (d) {
      if (notified[d.key]) return; notified[d.key] = 1; var m = med(d.medId);
      if (m) try { new Notification(t('app') + ': ' + m.name, { body: pname(d.recipient) + ' - ' + d.time, icon: 'logo.svg', tag: d.key }); } catch (e) {}
    });
  }

  // ---------- Router ----------
  var tab = 'today';
  function render() {
    ui.now = new Date();
    tab = (location.hash || '#today').slice(1); if (['today', 'reminders', 'meds', 'family', 'log'].indexOf(tab) < 0) tab = 'today';
    view.innerHTML = { today: renderToday, reminders: renderReminders, meds: renderMeds, family: renderFamily, log: renderLog }[tab]();
    document.querySelectorAll('#tabs a').forEach(function (a) { a.classList.toggle('on', a.dataset.tab === tab); a.setAttribute('aria-current', a.dataset.tab === tab ? 'page' : 'false'); });
    setLang(); checkAlerts();
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('button, a, label'); if (!el) return;
    var d = el.dataset || {};
    if (d.date) { ui.date = d.date; render(); }
    else if (d.log) logForm(d.log);
    else if (d.undo) { L.undoDose(state, d.undo); save(); render(); }
    else if (d.editMed) medForm(d.editMed);
    else if (d.pause) { var m = med(d.pause); m.paused = !m.paused; save(); render(); }
    else if (d.editP) personForm(d.editP);
    else if (el.id === 'addMed') medForm();
    else if (el.id === 'addPerson') personForm();
    else if (el.id === 'loadSample') { state = L.sample(L.dateStr(new Date())); state.lang = state.lang || 'en'; var lang = document.documentElement.lang; state.lang = lang === 'ar' ? 'ar' : 'en'; save(); render(); }
    else if (el.id === 'printBtn') window.print();
    else if (el.id === 'langBtn') { state.lang = state.lang === 'ar' ? 'en' : 'ar'; save(); render(); }
    else if (el.id === 'notifBtn') { Notification.requestPermission().then(render); }
    else if (el.id === 'csv') download('dawana-log-' + L.dateStr(new Date()) + '.csv', '\ufeff' + L.toCSV(state, ui.logRange === 'all' ? '' : L.addDays(L.dateStr(new Date()), -(+ui.logRange - 1))), 'text/csv');
    else if (el.id === 'backup') download('dawana-backup-' + L.dateStr(new Date()) + '.json', JSON.stringify(state, null, 1), 'application/json');
    else if (el.id === 'erase') { if (confirm(t('confirmErase'))) { var lg = state.lang; state = blank(); state.lang = lg; save(); render(); } }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'carer') { ui.carer = e.target.value; render(); }
    else if (e.target.id === 'range') { ui.logRange = e.target.value; render(); }
    else if (e.target.id === 'restore' && e.target.files[0]) {
      var rd = new FileReader(); rd.onload = function () {
        try { var o = JSON.parse(rd.result); if (L.validateState(o)) throw 0; o.lang = o.lang === 'ar' ? 'ar' : 'en'; if ((state.meds.length || Object.keys(state.log).length) && !confirm(t('confirmImport'))) { return; } state = o; save(); render(); toast(t('importOk')); } catch (x) { toast(t('importBad')); }
      }; rd.readAsText(e.target.files[0]); e.target.value = '';
    }
  });
  window.addEventListener('hashchange', function () { render(); window.scrollTo(0, 0); });
  window.addEventListener('storage', function (e) { if (e.key === KEY) { state = load(); render(); } });
  setInterval(function () { if (!dlg.open) render(); }, 30000);
  render();
})();
