// Smoke test: loads index.html in headless Chromium with every network feed mocked,
// then checks the page boots cleanly. Run: node tests/smoke.mjs   (needs `playwright`
// and `three@0.160.0` installed, e.g. `npm i --no-save playwright three@0.160.0`).
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.ROOT || join(dirname(fileURLToPath(import.meta.url)), '..');
const THREE_DIR = process.env.THREE_DIR || dirname(dirname(createRequire(import.meta.url).resolve('three'))); // node_modules/three
const now = Date.now(), iso = t => new Date(t).toISOString(), H = 3600e3;

// ---------- static server for the repo ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  try { const p = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); res.end(await readFile(p.endsWith('/') ? p + 'index.html' : p)); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ---------- fixtures (minimal shapes the page reads) ----------
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const grid = Array.from({ length: 17 * 30 }, () => ({ current: { time: iso(now).slice(0, 16), temperature_2m: 15, relative_humidity_2m: 60, pressure_msl: 1013, cloud_cover: 50, precipitation: 0, weather_code: 1, wind_speed_10m: 5, wind_direction_10m: 270, wind_gusts_10m: 8, cape: 100 } }));
const gdacs = { features: [{ type: 'Feature', geometry: { type: 'Point', coordinates: [140, 36] }, properties: { eventtype: 'EQ', eventid: 1, episodeid: 2, alertlevel: 'Orange', name: 'Earthquake in Japan', eventname: '', country: 'Japan', iscurrent: 'true', fromdate: iso(now - 6 * H).slice(0, 19), todate: iso(now - H).slice(0, 19), datemodified: iso(now - H).slice(0, 19), severitydata: { severitytext: 'Magnitude 6.4M, Depth:10km' }, url: { report: 'https://www.gdacs.org/report.aspx?eventid=1' } } }] };
const sigQuakes = { features: [{ geometry: { coordinates: [140.1, 36.1, 10] }, properties: { mag: 6.4, place: 'near Tokyo, Japan', time: now - 6 * H, url: 'https://earthquake.usgs.gov/earthquakes/eventpage/us7000test', alert: 'yellow', tsunami: 0, sig: 700 } }] };
const scales = { 0: { DateStamp: iso(now).slice(0, 10), TimeStamp: '12:00:00', G: { Scale: '1', Text: 'minor' }, S: { Scale: '0', Text: 'none' }, R: { Scale: '0', Text: 'none' } }, 1: { G: { Scale: '0' } }, 2: { G: { Scale: '0' } }, 3: { G: { Scale: '0' } } };
const kp = [['time_tag', 'Kp', 'a_running', 'station_count'], [iso(now - 3 * H).replace('T', ' ').slice(0, 19), '3.33', '18', '8']];
const who = { value: [{ Title: 'Mpox - Testland', PublicationDate: iso(now - 2 * 86400e3), UrlName: '2026-DON999', DonId: 'DON999' }] };
const wikiHtml = '<div class="current-events-content"><p>Armed conflicts and attacks</p><ul><li><a href="/wiki/Kyiv" title="Kyiv">Kyiv</a>: a drone strike kills three people in the city centre. <a class="external" href="https://example.com/r">(Reuters)</a></li></ul></div>';
const wikiCoords = { query: { pages: [{ title: 'Kyiv', coordinates: [{ lat: 50.45, lon: 30.52, type: 'city', globe: 'earth' }] }] } };
const fcdoIndex = { links: { children: [{ title: 'France travel advice', details: { country: { slug: 'france', name: 'France' } }, api_path: '/api/content/foreign-travel-advice/france', public_updated_at: '2026-01-01T00:00:00Z' }] } };
const fcdoPage = { details: { alert_status: [] } };
const topo = { type: 'Topology', transform: { scale: [1, 1], translate: [0, 0] }, arcs: [[[0, 0], [10, 0], [0, 10], [-10, 0], [0, -10]]], objects: { countries: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', arcs: [[0]], id: '999', properties: { name: 'Testland' } }] } } };
const launches = { results: [{ id: 'l1', name: 'Falcon 9 | Test', net: iso(now + 30 * H), status: { abbrev: 'Go', name: 'Go for Launch' }, launch_service_provider: { name: 'SpaceX' }, pad: { name: 'SLC-40', latitude: '28.56', longitude: '-80.57', location: { name: 'Cape Canaveral, FL, USA' } }, mission: { orbit: { name: 'LEO' }, description: 'Test' } }] };
const d0 = new Date(now), TODAY_PAGE = `Portal:Current_events/${d0.getUTCFullYear()}_${d0.toLocaleString('en', { month: 'long', timeZone: 'UTC' })}_${d0.getUTCDate()}`;
const HEADLINE = 'Floods hit Kenya as heavy rain continues';
const HEADLINE2 = 'Horrific floods hit Kenya after days of heavy rain, killing 12';
const news = { v: 1, generated: iso(now - 600e3), sources: [{ id: 'bbc', name: 'BBC', regions: ['WORLD'], country: null, ok: true, n: 1 }, { id: 'aljazeera', name: 'Al Jazeera', regions: ['WORLD'], country: null, ok: true, n: 1 }],
  items: [{ t: HEADLINE, u: 'https://example.com/a', s: [0], p: Math.round(now / 1e3) - 600 }, { t: HEADLINE2, u: 'https://example.com/b', s: [1], p: Math.round(now / 1e3) - 3000 }] };
const history = { v: 1, days: 30, outlets: ['BBC', 'Al Jazeera'], items: [[0, Math.round(now / 1e3) - 600, HEADLINE], [1, Math.round(now / 1e3) - 3000, HEADLINE2]] };
const radar = { host: 'https://tilecache.rainviewer.com', radar: { past: [{ time: Math.round(now / 1e3) - 600, path: '/v2/radar/test' }] } };
const aurora = { 'Forecast Time': iso(now), coordinates: [[0, 70, 10], [180, -70, 5]] };
const LIVE_ID = 'AbCdEfGhIjK', on = Math.round(now / 1e3) - 3600;
const live = { generated: iso(now - 600e3), channels: [{ id: 'UC1', name: 'NHK World', ok: true, n: 15, live: 1 }, { id: 'UC2', name: 'Storm chasers', ok: true, n: 15, live: 2, us: 1 }, { id: 'UC3', name: 'Cameras', ok: true, n: 15, live: 3 }, { id: 'UC4', name: 'Reuters', ok: true, n: 15, live: 3 }, { id: 'UC5', name: 'TVC News', ok: true, n: 15, live: 1 }], items: [
  { v: LIVE_ID, t: 'LIVE: Strong earthquake shakes Japan, tsunami advisory issued', c: 0, p: on },
  { v: 'tornadoes_1', t: 'MASSIVE Tornado Threat - Live Storm Chasers', c: 1, p: on }, { v: 'tornadoes_2', t: 'LIVE: Tornado Coverage With Storm Chasers - Northeast', c: 1, p: on },
  { v: 'semeru_cam1', t: '🔴 Live Now: 24/7 Erupting Semeru Volcano in Java, Indonesia in 4K Ultra HD', c: 2, p: on - 5e6 }, { v: 'subwayfune1', t: 'LIVE: Funeral for chef killed in New York subway attack', c: 2, p: on }, { v: 'kuwaitwar_1', t: 'US-Iran War LIVE: Iran’s DEADLY Missiles Pound US Sites In Kuwait', c: 2, p: on },
  { v: 'dhakarally1', t: 'LIVE: Crowds gather in Dhaka', d: 'Crowds gather in the capital of Bangladesh.', c: 3, p: on }, { v: 'studionews1', t: 'LIVE: Latest news headlines from London', c: 3, p: on }, { v: 'recording_1', t: 'LIVE REPLAY: Parade in Nairobi', c: 3, p: on }, { v: 'kanorally_1', t: 'LIVE [KANO]: CAMPAIGN RALLY OF THE EDUCATION SECTOR', c: 4, p: on }] };
const BMP = Buffer.alloc(54 + 3600, 120); // 40 x 30 grey pixels: satellite pictures under 3 KB count as not drawn yet
BMP.fill(0, 0, 54); BMP.write('BM'); [[BMP.length, 2], [54, 10], [40, 14], [40, 18], [30, 22]].forEach(([v, at]) => BMP.writeUInt32LE(v, at)); BMP.writeUInt16LE(1, 26); BMP.writeUInt16LE(24, 28);
const eumTimes = `<Layer><Dimension name="time" units="ISO8601">2024-09-23T00:00:00.000Z/${iso(Math.floor((now - 20 * 60e3) / 6e5) * 6e5)}/PT10M</Dimension></Layer>`;

// [host/path regex, body or fn(url)]; first match wins
const MOCKS = [
  [/api\.open-meteo\.com\/v1\/forecast/, grid],
  [/gdacs\.org\/gdacsapi\/api\/events\/geteventlist\//, gdacs],
  [/gdacs\.org\/gdacsapi\/api\/polygons\/getgeometry/, { type: 'FeatureCollection', features: [{ type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[139, 35], [141, 35], [141, 37], [139, 37], [139, 35]]] }, properties: {} }] }],
  [/earthquake\.usgs\.gov\/.*significant_week/, sigQuakes],
  [/earthquake\.usgs\.gov\/.*summary\//, { features: [] }],
  [/services\.swpc\.noaa\.gov\/products\/noaa-scales/, scales],
  [/services\.swpc\.noaa\.gov\/products\/noaa-planetary-k-index/, kp],
  [/services\.swpc\.noaa\.gov\/json\/ovation_aurora_latest/, aurora],
  [/who\.int\/api\/news\/diseaseoutbreaknews/, who],
  [/en\.wikipedia\.org\/w\/api\.php.*action=parse/, u => (new URL(u).searchParams.get('page') === TODAY_PAGE ? { parse: { text: wikiHtml } } : { error: { code: 'missingtitle' } })],
  [/en\.wikipedia\.org\/w\/api\.php.*action=query/, wikiCoords],
  [/gov\.uk\/api\/content\/foreign-travel-advice\/.+/, fcdoPage],
  [/gov\.uk\/api\/content\/foreign-travel-advice/, fcdoIndex],
  [/ll\.thespacedevs\.com\/2\.2\.0\/launch\/upcoming/, launches],
  [/raw\.githubusercontent\.com\/.*\/news-data\/news\.json/, news],
  [/raw\.githubusercontent\.com\/.*\/news-data\/local\//, { v: 1, places: {} }],
  [/raw\.githubusercontent\.com\/.*\/news-data\/history\.json/, history],
  [/eonet\.gsfc\.nasa\.gov\/api\/v3\/events/, { events: [] }],
  [/commons\.wikimedia\.org\/w\/api\.php/, { query: { geosearch: [] } }],
  [/api\.weather\.gov\/alerts\/active/, { features: [] }],
  [/api\.rainviewer\.com\/public\/weather-maps\.json/, radar],
  [/raw\.githubusercontent\.com\/.*\/news-data\/live\.json/, live],
  [/cdn\.jsdelivr\.net\/npm\/world-atlas@/, topo],
];
const IMAGE_HOSTS = /(cdn\.jsdelivr\.net\/npm\/three-globe@|gibs\.earthdata\.nasa\.gov|nowcoast\.noaa\.gov|tilecache\.rainviewer\.com|server\.arcgisonline\.com\/ArcGIS\/rest\/services\/|tiles\.maps\.eox\.at)/;

// ---------- run ----------
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [], unmocked = new Set(), fail = m => { throw new Error(m); };
page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
page.on('pageerror', e => errors.push('pageerror: ' + e.message));

await page.routeWebSocket(/blitzortung\.org/, ws => { ws.onMessage(() => {}); }); // opens, never sends strikes
await page.route('**/*', async route => {
  const url = route.request().url();
  if (url.startsWith(BASE)) return route.continue();
  const three = /cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/(.+)$/.exec(url);
  if (three) return route.fulfill({ contentType: 'text/javascript', body: await readFile(join(THREE_DIR, three[1])) });
  if (/youtube\.com\/embed\//.test(url)) return route.fulfill({ contentType: 'text/html', body: '' }); // the media window opens with an event card
  if (/view\.eumetsat\.int\/geoserver\//.test(url)) { const list = /GetCapabilities/.test(url); return route.fulfill({ contentType: list ? 'text/xml' : 'image/bmp', headers: { 'access-control-allow-origin': '*' }, body: list ? eumTimes : BMP }); }
  if (/fonts\.(googleapis|gstatic)\.com/.test(url)) return route.fulfill({ contentType: 'text/css', body: '' });
  if (IMAGE_HOSTS.test(url)) return route.fulfill({ contentType: 'image/png', body: PNG, headers: { 'access-control-allow-origin': '*' } });
  const m = MOCKS.find(([re]) => re.test(url));
  if (m) return route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(typeof m[1] === 'function' ? m[1](url) : m[1]) });
  unmocked.add(url.split('?')[0]); return route.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*' } });
});

const checks = [];
const check = async (name, fn) => { try { await fn(); checks.push(['ok', name]); } catch (e) { checks.push(['FAIL', name + ': ' + e.message]); } };
try {
  await page.addInitScript(() => localStorage.clear());
  await page.goto(BASE + 'index.html');
  await check('loader hides', () => page.waitForSelector('#loader.done', { state: 'attached', timeout: 20000 }));
  await check('threat badge scores', async () => {
    await page.waitForFunction(() => !/Loading|Unavailable/.test(document.querySelector('#threatBtn b').textContent), null, { timeout: 20000 });
    // the badge shows a score once two domains have data; wait for all five, or a slow runner reads it before the conflict feed lands
    await page.waitForFunction(() => window.__wg.threat?.dom?.length && window.__wg.threat.dom.every(d => d.have), null, { timeout: 20000 })
      .catch(async () => fail('domains without data: ' + JSON.stringify(await page.evaluate(() => window.__wg.threat?.dom?.filter(d => !d.have).map(d => d.key)))));
    const s = await page.evaluate(() => window.__wg.threat?.score); if (!Number.isFinite(s)) fail('score ' + s);
    // locks the calibration for these fixtures: update only when the scoring is changed on purpose
    if (Math.abs(s - 16.19) > 0.5) fail(`score ${s.toFixed(2)}, expected about 16.19 (Guarded)`);
    console.log('threat', s.toFixed(2), await page.textContent('#threatBtn b'), JSON.stringify(await page.evaluate(() => window.__wg.threat.dom.map(d => [d.key, d.have, +d.score.toFixed(2)]))));
  });
  await check('news ticker shows the headline', async () => {
    await page.waitForFunction(h => document.querySelector('#newsBtn .nb-txt').textContent === h, HEADLINE, { timeout: 20000 });
    if (await page.locator('#newsBtn.off').count()) fail('ticker still .off');
  });
  await check('outlet chips, compare coverage and outlet card', async () => {
    await page.click('#newsBtn');
    await page.waitForSelector('#newsList .oc span', { timeout: 10000 }); // trust scores appear once data/outlets.json loads
    const chip = await page.textContent('#newsList .oc'); if (!/BBC\s*75/.test(chip)) fail('BBC chip reads ' + chip);
    await page.click('#newsList .cv');
    await page.waitForSelector('#newsList .fv-o', { timeout: 5000 });
    const v = await page.evaluate(() => ({ n: document.querySelectorAll('#newsList .fv-o').length, marked: [...document.querySelectorAll('#newsList mark.ch')].map(m => m.textContent), facts: document.querySelector('#newsList .fv-facts')?.textContent || '' }));
    if (v.n !== 2) fail('story view lists ' + v.n + ' outlets');
    if (!v.marked.includes('Horrific')) fail('charged word not marked: ' + v.marked);
    if (!/12 killed/.test(v.facts)) fail('facts: ' + v.facts);
    await page.click('#newsList .fv-o .oc');
    await page.waitForFunction(() => /Trust score out of 100/.test(document.querySelector('#newsList .nl-b')?.textContent || ''), null, { timeout: 5000 });
    await page.waitForFunction(() => /last 30 days/.test(document.querySelector('#newsList .nl-b')?.textContent || ''), null, { timeout: 10000 });
    await page.click('[data-nclose]');
  });
  await check('feeds report ok', async () => {
    await page.waitForFunction(() => ['grid', 'gdacs', 'sigquakes', 'spacewx', 'who', 'wiki', 'fcdo', 'launches', 'headlines', 'textures', 'borders'].every(k => window.__wg.status[k]?.state === 'ok'), null, { timeout: 20000 })
      .catch(async () => fail(JSON.stringify(await page.evaluate(() => Object.fromEntries(Object.entries(window.__wg.status).map(([k, v]) => [k, v.state + ' ' + v.msg]))))));
  });
  await check('__wg data parsed', async () => {
    const d = await page.evaluate(() => { const D = window.__wg.data; return { g: D.gdacsData.length, q: D.sigQuakes.length, w: D.wikiEvents.length, who: D.whoData.length, l: D.launches.length, k: D.wikiEvents[0]?.killed }; });
    if (d.g !== 1 || d.q !== 1 || d.w !== 1 || d.who !== 1 || d.l !== 1) fail(JSON.stringify(d));
    if (d.k !== 3) fail('casualties parsed as ' + d.k);
  });
  await check('an event with a live stream: LIVE mark, Live view tab, its player', async () => {
    await page.waitForFunction(() => window.__wg.status.live?.state === 'ok', null, { timeout: 20000 });
    await page.click('#threatBtn');
    await page.waitForSelector('.evl .lvb', { timeout: 10000 });
    await page.click('.evl button[data-ev]:has(.lvb)');
    await page.waitForSelector('#pip:not([hidden]) .pip-c button.lv', { timeout: 10000 });
    const r = await page.evaluate(() => ({ tab: document.querySelector('#pip [data-ptab="live"] span').textContent, src: document.querySelector('#pip [data-pane="live"] iframe')?.src || '' }));
    if (r.tab !== 'Live view' || !r.src.includes('/embed/' + LIVE_ID)) fail(JSON.stringify(r));
    await page.evaluate(() => { window.__wg.closeMedia(); window.__wg.flyTo(20, 10, 3, 100); }); // opening it flew the camera in: leave it far out for the next check
    await page.waitForFunction(() => Math.abs(Math.hypot(...window.__wg.camPos()) - 3) < 0.02, null, { timeout: 15000 });
  });
  await check('streams go to the right events', async () => {
    const r = await page.evaluate(() => {
      const L = e => window.__wg.fn.liveFor(e).map(s => s.v).sort().join(), nws = (id, area, lat, lon) => L({ kind: 'nws', id, event: 'Tornado Warning', area, lat, lon }), volcano = (title, lat, lon) => L({ kind: 'volcano', id: title, title, lat, lon, t: Date.now() });
      return { tulsa: nws('t1', 'Tulsa, OK', 36.1, -95.9), boston: nws('t2', 'Suffolk, MA', 42.3, -71), semeru: volcano('Semeru Volcano, Indonesia', -8.11, 112.92), merapi: volcano('Merapi Volcano, Indonesia', -7.54, 110.45),
        kuwait: L({ kind: 'wiki', id: 'k', cat: 'conflict', ptype: 'country', lat: 29.4, lon: 48, links: ['Kuwait', 'Iran'], text: 'Kuwait says it intercepts missiles launched by Iran at United States bases in the country.' }) };
    });
    const want = { tulsa: 'tornadoes_1', boston: 'tornadoes_1,tornadoes_2', semeru: 'semeru_cam1', merapi: '', kuwait: 'kuwaitwar_1' };
    for (const k in want) if (r[k] !== want[k]) fail(`${k}: ${r[k] || 'none'}, expected ${want[k] || 'none'}`);
  });
  await check('live views come up by themselves: the top bar counts them, a list and marks on the globe open them', async () => {
    await page.waitForFunction(() => window.__wg.spots.length > 4, null, { timeout: 15000 }); // once the place names are in
    const r = await page.evaluate(() => ({ spots: window.__wg.spots.map(s => s.tag).sort().join(), chip: document.querySelector('#liveBtn').innerText.replace(/\s+/g, ' ') }));
    if (r.spots !== 'Dhaka,Japan,Kano,New York,Semeru' || !/5 to watch/i.test(r.chip)) fail(JSON.stringify(r)); // the studio show, the recording and the streams without a place get no mark
    await page.click('#liveBtn'); await page.click('.evl button[data-lv]:has-text("Semeru")');
    await page.waitForFunction(() => document.querySelector('#pip [data-pane="live"] iframe')?.src.includes('/embed/semeru_cam1') && /always on/.test(document.querySelector('#popup').textContent), null, { timeout: 10000 });
    await page.evaluate(() => { window.__wg.closeMedia(); window.__wg.flyTo(23.8, 90.4, 2.4, 100); });
    await page.waitForFunction(() => { const p = window.__wg.camPos(), at = p.map(x => x.toFixed(4)).join(), still = at === window.__at; window.__at = at; return still && Math.abs(Math.hypot(...p) - 2.4) < 0.02; }, null, { timeout: 15000 }); // there, and no longer turning
    const box = await page.waitForFunction(() => window.__wg.liveTags.find(t => t.name === 'Dhaka')?.box, null, { timeout: 5000 }).then(h => h.jsonValue());
    await page.evaluate(() => addEventListener('pointerdown', () => { const t = performance.now(); while (performance.now() - t < 700); }, { once: true })); // a slow frame between press and release: still a click
    await page.mouse.click((box[0] + box[2]) / 2, (box[1] + box[3]) / 2);
    await page.waitForFunction(() => document.querySelector('#pip [data-pane="live"] iframe')?.src.includes('/embed/dhakarally1') && /Live on Reuters/.test(document.querySelector('#popup').textContent), null, { timeout: 10000 });
    await page.evaluate(() => { window.__wg.closeMedia(); document.querySelector('.tabs [data-tab="layers"]').click(); });
    const sw = page.locator('[data-layer="live"]'); await sw.evaluate(e => e.click());
    await page.waitForFunction(() => document.querySelector('#liveBtn').hidden && !window.__wg.liveTags.some(t => t.box), null, { timeout: 5000 });
    await page.locator('[data-layer="live"]').evaluate(e => e.click());
    await page.waitForFunction(() => !document.querySelector('#liveBtn').hidden && window.__wg.spots.length === 5, null, { timeout: 5000 });
    await page.evaluate(() => window.__wg.flyTo(20, 10, 3, 100));
    await page.waitForFunction(() => Math.abs(Math.hypot(...window.__wg.camPos()) - 3) < 0.02, null, { timeout: 15000 });
  });
  await check('an eruption nobody streams: Meteosat shows it from above', async () => {
    await page.evaluate(() => window.__wg.openMedia({ kind: 'volcano', id: 'etna', title: 'Etna Volcano, Italy', lat: 37.75, lon: 15, t: Date.now() }));
    await page.waitForFunction(() => document.querySelectorAll('#pip .geo .fr img').length > 1 && document.querySelector('#pip .geo .fr img.on'), null, { timeout: 15000 });
    const who = await page.textContent('#pip .geo .tag.r'); if (!who.includes('Meteosat')) fail(who);
    await page.evaluate(() => window.__wg.closeMedia());
  });
  await check('flyTo / zoomBy / pick', async () => {
    await page.evaluate(() => window.__wg.flyTo(48.8, 2.3, 2.2, 300));
    await page.waitForFunction(() => Math.abs(Math.hypot(...window.__wg.camPos()) - 2.2) < 0.02, null, { timeout: 15000 }).catch(() => {});
    const r = await page.evaluate(() => { const p = window.__wg.camPos(), d = Math.hypot(...p); const c = window.__wg.pick(innerWidth / 2, innerHeight / 2); return { d, c }; });
    if (Math.abs(r.d - 2.2) > 0.05) fail('camera distance ' + r.d);
    if (!r.c || Math.abs(r.c.lat - 48.8) > 3 || Math.abs(r.c.lon - 2.3) > 3) fail('pick at centre ' + JSON.stringify(r.c));
    const before = r.d; await page.evaluate(() => window.__wg.zoomBy(0.5));
    await page.waitForFunction(b => Math.hypot(...window.__wg.camPos()) < b - 0.3, before, { timeout: 15000 }).catch(() => {});
    const after = await page.evaluate(() => Math.hypot(...window.__wg.camPos())); if (!(after < before)) fail(`zoomBy did not zoom in (${before} -> ${after})`);
  });
  await check('street-level tiles and markers', async () => {
    await page.evaluate(() => window.__wg.flyTo(48.8584, 2.2945, 1.0006, 300)); // about 4 km above the Eiffel Tower
    await page.waitForFunction(() => window.__wg.hi.ok > 20 && window.__wg.hi.z >= 15, null, { timeout: 30000 })
      .catch(async () => fail(JSON.stringify(await page.evaluate(() => ({ ok: window.__wg.hi.ok, err: window.__wg.hi.err, z: window.__wg.hi.z, d: Math.hypot(...window.__wg.camPos()) })))));
    const c = await page.evaluate(() => window.__wg.pick(innerWidth / 2, innerHeight / 2));
    if (!c || Math.abs(c.lat - 48.8584) > 0.01 || Math.abs(c.lon - 2.2945) > 0.01) fail('pick at centre ' + JSON.stringify(c));
    const m = await page.evaluate(() => window.__wg.lift.m); if (!(m < 0.05)) fail('markers not lowered: ' + m);
  });
  await check('event card shows its exact position and footprint', async () => {
    await page.evaluate(() => window.__wg.showFeature(window.__wg.data.gdacsData[0]));
    await page.waitForSelector('#popup .pp-loc [data-dive]', { timeout: 5000 });
    const t = await page.textContent('#popup .pp-loc'); if (!/36\.0000°N, 140\.0000°E/.test(t) || !/Exact position/.test(t)) fail(t);
  });
  await check('pure helpers', async () => {
    const r = await page.evaluate(() => {
      const f = window.__wg.fn, out = {};
      const ss = f.subsolar(new Date('2026-06-21T12:00:00Z')); out.solstice = Math.abs(ss.lat - 23.44) < 0.5;
      out.london_paris = Math.abs(f.gcDist(51.507, -0.128, 48.857, 2.352) - 344) < 5;
      out.wrap = f.wrapLon(190) === -170;
      out.kills = f.casualties('A drone strike kills three people').killed === 3;
      out.toll = f.casualties('The death toll rises to 1,240').killed === 1240;
      out.pager = f.quakeSev({ mag: 7, alert: 'red' }) === 98;
      out.marine = f.alertCat('Hurricane Force Wind Warning') === 'other' && f.alertCat('Hurricane Warning') === 'tropical';
      out.level = f.levelOf(16.2)[1] === 'Guarded';
      out.safeUrl = f.safeUrl('javascript:alert(1)') === null && f.safeUrl('https://a.b/c') === 'https://a.b/c';
      out.esc = f.esc('<img src=x onerror=1>') === '&lt;img src=x onerror=1&gt;';
      out.tc = f.tcKey('Super Typhoon Fung-Wong') === f.tcKey('FUNG-WONG-25');
      const h1 = f.readHeadline('Terrorists massacre 10 worshippers in horrific Kabul attack'), h2 = f.readHeadline('Gunmen kill 10 at Kabul mosque; dozens injured');
      out.framing = h1.charged.includes('horrific') && h1.labels.some(l => l[0] === 'terror') && h2.labels.some(l => l[0] === 'neutral')
        && h1.facts.some(x => x.kind === 'killed' && x.n === 10) && h2.facts.some(x => x.kind === 'killed' && x.n === 10) && h2.facts.some(x => x.kind === 'injured')
        && !f.readHeadline('Beirut port blast judge issues warrants').charged.length && !f.readHeadline('Nadal to face Shelton at MGM Slam').charged.length;
      out.trust = f.outletTrust({ factual: 'high', cred: 'high', bias: -3 }).score === 90 && f.outletTrust({ factual: 'low', cred: 'low', bias: 7.8, questionable: 'x' }).score === 10;
      // a country that crosses 180°: points far away must not hit it, points on either side of the line must
      const C = f.buildCountries({ type: 'Topology', transform: { scale: [1, 1], translate: [0, 0] }, arcs: [[[170, 60], [-340, 0], [0, 10], [340, 0], [0, -10]]],
        objects: { countries: { type: 'GeometryCollection', geometries: [{ type: 'Polygon', arcs: [[0]], id: '1', properties: { name: 'Dateland' } }] } } });
      out.antimeridian = !f.countryAt(C, 65, 0) && f.countryAt(C, 65, 175)?.name === 'Dateland' && f.countryAt(C, 65, -175)?.name === 'Dateland';
      return out;
    });
    const bad = Object.entries(r).filter(([, v]) => !v).map(([k]) => k); if (bad.length) fail(bad.join(', '));
  });
  await check('no unmocked requests', () => { if (unmocked.size) fail([...unmocked].join(', ')); });
  await check('no console errors', () => { if (errors.length) fail(errors.join(' | ')); });
} finally { await browser.close(); server.close(); }

for (const [s, n] of checks) console.log(`${s.padEnd(4)} ${n}`);
process.exit(checks.some(c => c[0] === 'FAIL') ? 1 : 0);
