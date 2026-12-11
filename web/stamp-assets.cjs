// Adds ?v=<content hash> to every /assets/js|css reference in the built pages, so browsers never keep an old file (assets are cached 1 day).
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const SITE = path.join(__dirname, 'site');
const hash = (f) => { try { return crypto.createHash('sha256').update(fs.readFileSync(path.join(SITE, f))).digest('hex').slice(0, 10); } catch { return null; } };
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.html') && !e.name.startsWith('_') ? [path.join(d, e.name)] : []);
let n = 0;
for (const f of walk(SITE)) {
  const h = fs.readFileSync(f, 'utf8');
  const o = h.replace(/(["'])(\/?assets\/(?:js|css)\/[\w.-]+\.(?:js|css))(?:\?v=[\w]+)?\1/g, (m, q, p) => { const v = hash(p); return v ? (n++, `${q}${p}?v=${v}${q}`) : m; });
  if (o !== h) fs.writeFileSync(f, o);
}
console.log('stamped', n, 'asset links');
