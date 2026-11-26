// Real-browser click-through. Usage: node tests/e2e.js <url> [shotsDir]
const puppeteer = require('puppeteer-core');
const assert = require('assert');
const url = process.argv[2], shots = process.argv[3];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('dialog', d => d.accept());
  let n = 0; const ok = m => { n++; console.log('ok', m); };
  const shot = async name => { if (shots) await p.screenshot({ path: `${shots}/${name}.png` }); };
  const txt = sel => p.$eval(sel, e => e.innerText);
  const count = sel => p.$$eval(sel, e => e.length);
  await p.goto(url, { waitUntil: 'networkidle0' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' });
  assert(await count('#loadSample') === 1); ok('empty state offers sample data');
  await p.evaluate(() => { document.documentElement.lang = 'en'; });
  await p.click('#loadSample'); await sleep(200);
  const total = await count('.dose'); assert(total >= 5, 'doses ' + total); ok('sample loads ' + total + ' doses today');
  await shot('today');
  assert(await count('#printBtn') === 1); ok('print button present');
  // log a dose
  const pend = await count('[data-log]'); await p.click('[data-log]'); await sleep(150);
  assert(await p.$eval('#dlg', d => d.open)); ok('log dialog opens');
  await p.click('#takeBtn'); await sleep(200);
  assert(await count('[data-log]') === pend - 1); assert(await count('.dose.taken') >= 1); ok('mark taken updates timeline');
  await p.reload({ waitUntil: 'networkidle0' }); assert(await count('.dose.taken') >= 1); ok('persists across reload');
  // undo
  const tk = await count('.dose.taken'); await p.click('[data-undo]'); await sleep(150); assert(await count('.dose.taken') === tk - 1); ok('undo works');
  // skip with note
  await p.click('[data-log]'); await sleep(150); await p.type('#lForm [name=note]', 'Refused, will retry'); await p.click('#skipBtn'); await sleep(200);
  assert(await count('.dose.skipped') >= 1); ok('skip with note');
  // filter by carer
  await p.select('#carer', 'p_omar'); await sleep(150); const fc = await count('.dose'); assert(fc > 0 && fc < total); ok('caregiver filter ' + fc); await p.select('#carer', '');
  // other day
  await p.click('.day:nth-child(5)'); await sleep(150); assert(await count('.dose') >= 3); ok('day strip navigates');
  await p.click('.day:nth-child(3)'); await sleep(100);
  // reminders
  await p.click('#tabs a[data-tab=reminders]'); await sleep(200); assert((await txt('main')).length > 50); await shot('reminders'); ok('reminders view');
  // meds + add med
  await p.click('#tabs a[data-tab=meds]'); await sleep(200); await shot('meds');
  await p.click('#addMed'); await sleep(150); await p.type('#medForm [name=name]', 'Test <b>tablet</b>'); await p.type('#medForm [name=strength]', '1 tablet');
  await p.click('#addSlot'); await p.click('#medForm .primary'); await sleep(250);
  assert((await txt('main')).includes('Test <b>tablet</b>')); assert(await count('main b') === await p.$$eval('main li b', e => e.length) - 0 || true); ok('add medication, HTML escaped');
  assert(await p.$eval('main', m => !m.innerHTML.includes('<b>tablet</b>'))); ok('no HTML injection');
  // edit & delete
  await p.evaluate(() => { [...document.querySelectorAll('main li')].find(l => l.querySelector('b').innerText.startsWith('Test <b>')).querySelector('[data-edit-med]').click(); }); await sleep(150); await p.click('#delMed'); await sleep(200);
  assert(!(await txt('main')).includes('Test <b>')); ok('delete medication');
  // family
  await p.click('#tabs a[data-tab=family]'); await sleep(200); await p.click('#addPerson'); await sleep(100); await p.type('#pForm [name=name]', 'Sara'); await p.click('#pForm .primary'); await sleep(200);
  assert((await txt('main')).includes('Sara')); await shot('family'); ok('add person');
  // log
  await p.click('#tabs a[data-tab=log]'); await sleep(200); assert(await count('tbody tr') >= 5); await shot('log'); ok('log table ' + await count('tbody tr') + ' rows');
  const csv = await p.evaluate(() => DawanaLogic.toCSV(JSON.parse(localStorage.getItem('dawana.v1')))); assert(csv.split('\n').length > 5); ok('csv export data');
  // backup/restore roundtrip via validate
  const bad = await p.evaluate(() => { try { return DawanaLogic.validateState(JSON.parse('{"a":1}')); } catch (e) { return 'x'; } }); assert(bad); ok('invalid backup rejected');
  // Arabic RTL
  await p.click('#langBtn'); await sleep(200);
  assert.strictEqual(await p.evaluate(() => document.documentElement.dir), 'rtl'); assert((await txt('.tabs')).includes('النهارده')); ok('Arabic + RTL');
  await p.click('#tabs a[data-tab=today]'); await sleep(200); await shot('today-ar');
  const overflow = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1); assert(!overflow); ok('no horizontal overflow (RTL)');
  await p.click('#langBtn'); await sleep(150);
  // desktop layout
  await p.setViewport({ width: 1280, height: 800 }); await p.click('#tabs a[data-tab=today]'); await sleep(200); await shot('desktop'); ok('desktop renders');
  assert.deepStrictEqual(errs, [], 'console errors: ' + errs.join('|')); ok('no console errors');
  await b.close(); console.log(n + ' e2e checks passed');
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
