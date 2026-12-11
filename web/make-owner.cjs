// Builds site/owner/index.html (the owner panel page) from the same shell as the other pages. Not linked, noindex.
const fs = require('fs');
const body = fs.readFileSync(__dirname + '/owner-body.html', 'utf8');
const m = fs.readFileSync(__dirname + '/make-pages.cjs', 'utf8');
const i = m.indexOf('const shell = (page, title, desc, body) => `'), j = m.indexOf('`;', i) + 1;
const shell = eval('(' + m.slice(i, j).replace('const shell = ', '') + ')');
let html = shell('owner', 'Owner panel', 'AETERNA owner panel.', body);
html = html.replace('<meta name="description"', '<meta name="robots" content="noindex,nofollow">\n<meta name="description"')
  .replace('<script src="/assets/js/docs.js"></script>', '<script src="/assets/js/docs.js"></script>\n<script src="/assets/js/panel.js"></script>')
  .replace('href="/assets/css/docs.css"', 'href="/assets/css/docs.css?v=1796982586"').replace('src="/assets/js/panel.js"', 'src="/assets/js/panel.js?v=1796982586"')
  .replace(/<link rel="canonical"[^>]*>\n/, '');
fs.mkdirSync(__dirname + '/site/owner', { recursive: true });
fs.writeFileSync(__dirname + '/site/owner/index.html', html);
console.log('owner page', html.length, html.includes('noindex'), html.includes('panel.js'));
