const CSS_URL = 'https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const FILE_RE = /^s\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\.woff2$/;

module.exports = async function handler(req, res) {
if (req.method !== 'GET') {
res.setHeader('Allow', 'GET');
return res.status(405).end();
}
try {
const f = req.query && req.query.f;
if (!f) {
const r = await fetch(CSS_URL, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
if (!r.ok) throw new Error('css');
const css = (await r.text()).replace(/https:\/\/fonts\.gstatic\.com\/([^)\s'"]+)/g, (m, p) => '/api/fonts?f=' + encodeURIComponent(p));
res.setHeader('Content-Type', 'text/css; charset=utf-8');
res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
return res.status(200).send(css);
}
if (typeof f !== 'string' || !FILE_RE.test(f)) return res.status(400).end();
const r = await fetch('https://fonts.gstatic.com/' + f, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
if (!r.ok) throw new Error('font');
const buf = Buffer.from(await r.arrayBuffer());
res.setHeader('Content-Type', 'font/woff2');
res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
return res.status(200).send(buf);
} catch (e) {
res.setHeader('Cache-Control', 'public, s-maxage=60');
return res.status(502).end();
}
};
const CSS_URL = 'https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Space+Grotesk:wght@400;500;600;700&display=swap';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const FILE_RE = /^s\/[A-Za-z0-9_-]+\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\.woff2$/;
const PARAM_RE = /[?&]f=([^&]+)/;

module.exports = async function handler(req, res) {
if (req.method !== 'GET') {
res.setHeader('Allow', 'GET');
return res.status(405).end();
}
try {
const m = PARAM_RE.exec(req.url || '');
if (!m) {
const r = await fetch(CSS_URL, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
if (!r.ok) throw new Error('css');
const css = (await r.text()).replace(/https:\/\/fonts\.gstatic\.com\/([^)\s'"]+)/g, (x, p) => '/api/fonts?f=' + encodeURIComponent(p));
res.setHeader('Content-Type', 'text/css; charset=utf-8');
res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
return res.status(200).send(css);
}
const f = decodeURIComponent(m[1]);
if (!FILE_RE.test(f)) return res.status(400).end();
const r = await fetch('https://fonts.gstatic.com/' + f, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(6000) });
if (!r.ok) throw new Error('font');
const buf = Buffer.from(await r.arrayBuffer());
res.setHeader('Content-Type', 'font/woff2');
res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
return res.status(200).send(buf);
} catch (e) {
res.setHeader('Cache-Control', 'public, s-maxage=60');
return res.status(502).end();
}
};
