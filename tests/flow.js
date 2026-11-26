// Data-flow test in real Chrome: sample -> backup -> erase -> restore; junk/hostile/invalid files; replace confirm; CSV; Arabic RTL.
// Usage: node tests/flow.js <url>   (e.g. http://localhost:8123/). Needs puppeteer-core + Chrome.
const puppeteer = require('puppeteer-core'); const assert = require('assert'); const fs = require('fs');
const url = process.argv[2]; const sleep = ms => new Promise(r => setTimeout(r, ms)); let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; console.log('ok', m); };
(async () => {
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844 }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  let confirms = 0, yes = true; p.on('dialog', d => { if (d.type() === 'confirm') { confirms++; yes ? d.accept() : d.dismiss(); } else d.accept(); });
  await p.goto(url, { waitUntil: 'networkidle0' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' });
  const st = () => p.evaluate(() => JSON.parse(localStorage.getItem('dawana.v1') || 'null'));
  const stats = async () => { const s = await st(); return s ? s.meds.length + '/' + Object.keys(s.log).length : 'none'; };
  const gotoData = async () => { await p.goto(url + '#' + (process.env.DATA_TAB || 'log'), { waitUntil: 'networkidle0' }); await sleep(250); };
  await p.waitForSelector('#loadSample'); await p.click('#loadSample'); await sleep(300); const s1 = await stats(); ok(/^[1-9]/.test(s1), 'sample loaded ' + s1);
  await gotoData(); ok(!!(await p.$('#backup')), 'backup button found');
  const exp = await p.evaluate(async () => { let blob; const o = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return o.call(URL, b) }; HTMLAnchorElement.prototype.click = function () { }; document.getElementById('backup').click(); URL.createObjectURL = o; return await blob.text(); });
  ok(JSON.parse(exp).meds.length > 0, 'backup contains medications'); fs.writeFileSync('/tmp/dw-back.json', exp);
  const bad = JSON.parse(exp); bad.log['m1|2026-11-25|08:00'] = { status: 'weird' }; fs.writeFileSync('/tmp/dw-bad.json', JSON.stringify(bad));
  fs.writeFileSync('/tmp/dw-junk.json', '{"hello":1}'); fs.writeFileSync('/tmp/dw-evil.json', JSON.stringify({ people: [{ id: 'a', name: '<img src=x onerror=window.__pwn=1>' }], meds: [{ id: 'z', name: '<b>x</b>', recipient: 'a', times: [{ t: '08:00' }] }], log: {} }));
  await (await p.$('#restore')).uploadFile('/tmp/dw-junk.json'); await sleep(300); ok(await stats() === s1, 'junk object is refused, data untouched');
  await (await p.$('#restore')).uploadFile('/tmp/dw-bad.json'); await sleep(300); ok(await stats() === s1 && confirms === 0, 'log entry with unknown status refused before any prompt');
  yes = false; await (await p.$('#restore')).uploadFile('/tmp/dw-evil.json'); await sleep(300); ok(confirms === 1 && await stats() === s1, 'declining the replace prompt keeps data');
  yes = true; await (await p.$('#restore')).uploadFile('/tmp/dw-evil.json'); await sleep(400); ok(await stats() === '1/0', 'confirmed import replaces data');
  await p.goto(url + '#today', { waitUntil: 'networkidle0' }).catch(() => { }); await sleep(300); ok(!(await p.evaluate(() => window.__pwn)), 'imported names are escaped');
  await gotoData(); await (await p.$('#restore')).uploadFile('/tmp/dw-back.json'); await sleep(400); ok(await stats() === s1, 'restore brings back the same medications and history (' + s1 + ')');
  await gotoData(); const csv = await p.evaluate(async () => { let blob; const o = URL.createObjectURL; URL.createObjectURL = b => { blob = b; return o.call(URL, b) }; document.getElementById('csv').click(); URL.createObjectURL = o; return blob ? await blob.text() : ''; });
  ok(csv.split('\n')[0].startsWith('date,scheduled,person') && csv.split('\n').length > 5, 'CSV has header and rows');
  await p.click('#langBtn'); await sleep(200); ok(await p.$eval('html', e => e.dir) === 'rtl', 'Arabic switches to RTL');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');
  ok(errs.length === 0, 'no page errors ' + errs.join('|')); console.log(n + ' checks passed'); await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
