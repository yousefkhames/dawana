// Clean README screenshots from sample data. Usage: node tests/shots.js <url> <dir>
const puppeteer = require('puppeteer-core'); const s = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox'] });
  const p = await b.newPage(); await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true });
  // freeze the clock at 10:40 so the sample timeline reads naturally
  await p.evaluateOnNewDocument(() => { const R = Date; const off = (() => { const n = new R(); const t = new R(n.getFullYear(), n.getMonth(), n.getDate(), 10, 40); return t - n; })(); class D extends R { constructor(...a) { if (a.length) super(...a); else super(R.now() + off); } static now() { return R.now() + off; } } window.Date = D; });
  const out = process.argv[3], u = process.argv[2];
  await p.goto(u, { waitUntil: 'networkidle0' }); await p.evaluate(() => localStorage.clear()); await p.reload({ waitUntil: 'networkidle0' });
  await p.click('#loadSample'); await s(300);
  const go = async h => { await p.evaluate(h => { location.hash = h; }, h); await s(300); };
  await p.screenshot({ path: out + '/today.png' });
  // log one dose so the timeline shows a taken card
  await p.click('[data-log]'); await s(200); await p.click('#takeBtn'); await s(2700); await p.screenshot({ path: out + '/today.png' });
  await p.click('[data-log]'); await s(200); await p.screenshot({ path: out + '/log-dose.png' }); await p.click('[data-close]'); await s(200);
  await go('#reminders'); await p.screenshot({ path: out + '/reminders.png' });
  await go('#meds'); await p.screenshot({ path: out + '/meds.png' });
  await go('#log'); await p.screenshot({ path: out + '/log.png' });
  await go('#today'); await p.click('#langBtn'); await s(300); await p.screenshot({ path: out + '/today-ar.png' });
  await b.close();
})();
