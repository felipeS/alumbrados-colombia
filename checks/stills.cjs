// node checks/stills.cjs "<cities 0-11>" "<fractions 0-1>" [W H]  — pictures along the way, in out/
const { serve, browser } = require('../tools/serve.cjs'), fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), [, , cities, fractions, w = 960, h = 540] = process.argv, out = 'out'; fs.mkdirSync(out, { recursive: true });
(async () => {
  const srv = await serve(root), b = await browser();
  const pg = await b.newPage({ viewport: { width: +w, height: +h } }); pg.on('console', m => { const s = m.text(); if (m.type() === 'error' || /THREE|error/i.test(s)) console.log('[' + m.type() + ']', s.slice(0, 900)); }); pg.on('pageerror', e => console.log('[pageerror]', e.message, (e.stack || '').split('\n').slice(0, 4).join(' | ')));
    await pg.goto(srv.url); await pg.waitForFunction(() => window.alumbrados, null, { timeout: 60000 }).catch(() => console.log('no handle'));
    await pg.evaluate(() => document.fonts.ready); await pg.evaluate(() => document.body.classList.add('bare'));
    for (const c of cities.split(' ').map(Number)) for (const f of fractions.split(' ')) { const file = path.join(out, String(c).padStart(2, '0') + '-' + f + '.png'), r = await pg.evaluate(t => alumbrados.look(t, { tier: 2 }), c + +f).catch(e => 'ERR ' + e.message.slice(0, 600)); await pg.waitForTimeout(1100); await pg.screenshot({ path: file, timeout: 120000 }); console.log(file, JSON.stringify(r)); }
  await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
