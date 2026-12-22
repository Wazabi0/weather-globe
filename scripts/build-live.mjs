#!/usr/bin/env node
// Finds live video of current events for the globe's event media window.
//
// When something big happens (a volcano erupts, a hurricane comes ashore, a city is
// struck, a crowd fills a square), news agencies and channels stream it live on
// YouTube, and some volcanoes, skies and coasts have cameras that never stop. YouTube
// lists each channel's live streams, running and past, in a public feed of their own.
// This reads those feeds, keeps the streams that are on right now, and writes live.json
// next to news.json on the news-data branch (.github/workflows/news.yml runs it every
// 15 minutes). The page matches them to events by name, kind and place, and offers them
// as live views.
//
// On right now: the feeds don't say, but YouTube makes still pictures from a stream some
// time after it is over (i.ytimg.com/vi/<id>/1.jpg), so a stream that has them has ended.
// One without them is live, or ended in the last hours: on 22 December 2026, YouTube's own
// player called 31 of 36 of them live. For a channel whose still pictures come many hours
// late, a stream also counts as over once YouTube has changed its entry in the feed, which
// happens when it ends (all 5 that had ended that day, and none of the 3 still on). The page
// asks that player when it opens a stream, and drops one that is over. Channels that call
// nearly every video LIVE are not listed.
//
// Some channels let a stream play only on YouTube itself. YouTube's oEmbed answer says
// so (HTTP 401), so those are marked x and the page links to YouTube instead of showing
// a player that refuses to play.
//
// No dependencies. Node 18 or newer. Usage: node scripts/build-live.mjs out/live.json
// Env: LIVE_PREV (the previous live.json, default prev/live.json): a channel whose feed
// fails this time keeps the streams it had last time, if they are still on.
import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const OUT = process.argv[2] || 'out/live.json', PREV = process.env.LIVE_PREV || 'prev/live.json';
const NEWS_AGE_H = 72; // a news channel's stream older than this is its round-the-clock broadcast, which the page offers anyway
const TIMEOUT_MS = 15000, MAX_ITEMS = 400;
const UA = 'Mozilla/5.0 (compatible; feed-reader/1.0)';

// [YouTube channel id, name, and 'cam' for cameras, whose streams can run for months, 'us' for channels that follow
// American storms and seldom say so in a title, or 'slow' where the still pictures come many hours late]
const CHANNELS = [
  // agencies and international channels
  ['UChqUTb7kYRX8-EiaN3XFrSQ', 'Reuters'],
  ['UC52X5wxOL_s5yw0dQk7NtgA', 'Associated Press'],
  ['UCNye-wNBqNL5ZzHSJj3l8Bg', 'Al Jazeera English'],
  ['UC16niRr50-MSBwiO3YDb3RA', 'BBC News'],
  ['UCknLrEdhRCp1aegoMqRaCZg', 'DW News'],
  ['UCQfwfsi5VrQ8yKZ-UWmAEFg', 'France 24'],
  ['UCSrZ3UV4jOidv8ppoVuvW9Q', 'Euronews'],
  ['UCIALMKvObZNtJ6AmdCLP7Lg', 'Bloomberg'],
  // Europe
  ['UCoMdktPbSTixAyNGwb-UYkQ', 'Sky News'],
  ['UCTrQ7HXWRRxr7OsOtodr2_w', 'Channel 4 News'],
  ['UCBjUPsHj7bXt24SUWNoZ0zA', 'TVP World'],
  // Middle East and Africa
  ['UC7fWeaHhqgM4Ry-RMpM2YYw', 'TRT World'],
  ['UCvHDpsWKADrDia0c99X37vg', 'i24NEWS'],
  ['UC1_E8NeF5QHY2dtdLRBCCLA', 'Africanews'],
  ['UCgp4A6I8LCWrhUzn-5SbKvA', 'TVC News', 'slow'],
  // Asia and Oceania
  ['UCSPEjw8F2nQDtmUKPFNF7_A', 'NHK World'],
  ['UC83jt4dlz1Gjl58fzQrrKZg', 'CNA'],
  ['UCE2606prvXQc_noEqKxVJXA', 'ABS-CBN News'],
  ['UCqYw-CTd1dU2yGI71sEyqNw', 'GMA News'],
  ['UCGDQNvybfDDeGTf4GtigXaw', 'DD India'],
  ['UCVgO39Bk5sMo66-6o6Spn6Q', 'ABC News Australia'],
  // the Americas
  ['UCBi2mrWuNuyYy4gbM6fU18Q', 'ABC News'],
  ['UC8p1vwvWtl6T73JiExfWs1g', 'CBS News'],
  ['UCeY0bbntWzzVIaj2z3QigXg', 'NBC News'],
  ['UCupvZG-5ko_eiXAupbDfxWw', 'CNN'],
  ['UCJg9wBPyKMNA5sRDnvzmkdg', 'LiveNOW from FOX'],
  ['UCTln5ss6h6L_xNfMeujfPbg', 'Scripps News'],
  ['UCuFFtHWoLl5fauMMD5Ww2jA', 'CBC News'],
  ['UChLtXXpo4Ge1ReTEboVvTDg', 'Global News'],
  // weather and space
  ['UC1FbPiXx59_ltnFVx7IxWow', 'FOX Weather', 'us'],
  ['UCuYqi3hOfz6-3Hdp6tEJjAg', 'AccuWeather', 'us'],
  ['UCshCsg1YVKli8yBai-wa78w', 'Agenda-Free TV'],
  ['UCLA_DiR1FfKNvjuUpBHmylQ', 'NASA'],
  ['UCtI0Hodo5o5dUb67FeUjDeA', 'SpaceX'],
  // storm coverage and storm chasers
  ['UCJHAT3Uvv-g3I8H3GhHWV7w', 'Ryan Hall, Y’all', 'us'],
  ['UCvBVK2ymNzPLRJrgip2GeQQ', 'Max Velocity', 'us'],
  ['UCV6hWxB0-u_IX7e-h4fEBAw', 'Reed Timmer', 'us'],
  ['UCr7wmRGObn4Mmiuk_MmgeTQ', 'Force Thirteen'],
  ['UC1nJElGcVcTpeZJVyxEbzJw', 'Live Storms Media', 'us'],
  ['UCD3KREyo3IqCLBC-4khGgIw', 'WXChasing', 'us'],
  // volcano and aurora cameras
  ['UCeXH8GZyV3sVqAr45AvupOA', 'USGS', 'cam'],
  ['UCaG0IHN1RMOZ4-U3wDXAkwA', 'afarTV', 'cam'],
  ['UCKf4eP8Sjl-hIu9WYB_ATYw', 'Vísir', 'cam'],
  ['UCUtGnX65osNPQ98Y3-SSgpg', 'explore.org', 'cam'],
  ['UCrEfDv09Q2suoiSDt1hZIlg', 'Aurora Borealis (LIVE!)', 'cam'],
];

/* ---------- feed parsing ---------- */
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
});
const tag = (x, n) => { const m = x.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i')); return m ? decode(m[1].replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')).trim() : ''; };
const clip = (s, n) => s.length > n ? s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…' : s;
// the start of a description, without links, hashtags and the channel's standard sign-off
const blurb = d => clip(d.replace(/https?:\/\/\S+/g, ' ').replace(/(^|\s)[#@][\w-]+/g, ' ').split(/\n\s*\n|\bSubscribe\b|\bFollow us\b|\bWatch more\b|\bRead more\b/i)[0].replace(/\s+/g, ' ').trim(), 280);

export function parseYouTubeFeed(xml) { // Atom: one <entry> per video, newest first
  const out = [];
  for (const m of xml.matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const e = m[1], v = tag(e, 'yt:videoId'), t = tag(e, 'title') || tag(e, 'media:title'), p = Date.parse(tag(e, 'published'));
    if (!/^[\w-]{11}$/.test(v) || !t || !isFinite(p)) continue;
    const u = Date.parse(tag(e, 'updated'));
    out.push({ v, t: t.replace(/\s+/g, ' '), p: Math.round(p / 1000), d: blurb(tag(e, 'media:description')), changed: u - p > 120e3 }); // changed: since it began
  }
  return out;
}

const ask = (url, o = {}) => fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(TIMEOUT_MS), ...o, headers: { 'user-agent': UA, ...o.headers } });
async function streams(id) { // the channel's 15 latest live streams; a channel that never streamed has no such list
  const r = await ask(`https://www.youtube.com/feeds/videos.xml?playlist_id=UULV${id.slice(2)}`, { headers: { accept: 'application/atom+xml, application/xml;q=0.9, */*;q=0.5' } });
  if (r.status === 404) return [];
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const xml = await r.text();
  if (!/<feed\b/i.test(xml)) throw new Error('not a feed');
  return parseYouTubeFeed(xml);
}
async function running(v) { // true: on now, false: over, null: no answer
  const r = await ask(`https://i.ytimg.com/vi/${v}/1.jpg`, { method: 'HEAD' });
  return r.status === 404 ? true : r.ok ? false : null;
}
async function embeddable(v) { // 1: other sites may play it, 0: only YouTube may, -1: gone, null: no answer
  const r = await ask(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent('https://www.youtube.com/watch?v=' + v)}`);
  return r.ok ? 1 : r.status === 401 || r.status === 403 ? 0 : r.status === 404 || r.status === 400 ? -1 : null;
}
async function pool(list, n, fn) {
  const out = new Array(list.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await fn(list[k], k); } }));
  return out;
}

/* ---------- main ---------- */
async function main() {
  const now = Date.now() / 1000, last = new Map(); // the streams that were on last time
  try { const D = JSON.parse(await readFile(PREV, 'utf8')); for (const { c, ...x } of D.items) last.set(x.v, { ...x, id: D.channels[c].id }); } catch {}
  const results = await pool(CHANNELS, 6, async ([id, name, is]) => {
    try { const all = await streams(id); return { id, name, ok: true, n: all.length, list: all.filter(x => is === 'cam' || now - x.p < NEWS_AGE_H * 3600) }; }
    catch (e) { return { id, name, ok: false, err: String(e.message || e).slice(0, 120), n: 0, list: [...last.values()].filter(x => x.id === id).map(({ id, ...x }) => x) }; }
  });
  if (!results.some(r => r.ok)) throw new Error('no channel answered'); // YouTube is out of reach: the published streams stay
  const seen = new Set(), all = [];
  results.forEach((r, c) => { for (const x of r.list) if (!seen.has(x.v)) { seen.add(x.v); all.push({ ...x, c }); } });
  const on = await pool(all, 12, x => running(x.v).catch(() => null));
  let items = all.filter((x, i) => (on[i] ?? last.has(x.v)) && !(x.changed && CHANNELS[x.c][2] === 'slow')); // no answer: it is on if it was on last time
  const over = all.length - items.length;
  const play = await pool(items, 4, x => last.has(x.v) ? (last.get(x.v).x ? 0 : 1) : embeddable(x.v).catch(() => null)); // no answer: assume it plays
  items = items.filter((x, i) => { if (play[i] === 0) x.x = 1; if (!x.d) delete x.d; delete x.changed; return play[i] !== -1; });
  items.sort((a, b) => b.p - a.p); items.length = Math.min(items.length, MAX_ITEMS);
  const channels = results.map((r, c) => ({ id: r.id, name: r.name, ok: r.ok, n: r.n, live: items.filter(x => x.c === c).length, ...(CHANNELS[c][2] === 'us' ? { us: 1 } : {}), ...(r.ok ? {} : { err: r.err }) }));
  for (const c of channels) console.log(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name.padEnd(22)} ${String(c.live).padStart(2)} on now${c.err ? '  ' + c.err : ''}`);
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({ generated: new Date().toISOString(), channels, items }));
  console.log(`${items.length} streams on now from ${channels.filter(c => c.ok).length} of ${channels.length} channels (${over} of ${all.length} are over, ${items.filter(x => x.x).length} play only on YouTube)`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main().catch(e => { console.error(e); process.exit(1); });
