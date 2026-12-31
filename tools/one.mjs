// puts the whole page into one file:  node tools/one.mjs [out.html]
import fs from 'node:fs';
const at = (p) => new URL('../' + p, import.meta.url), read = (p) => fs.readFileSync(at(p), 'utf8');
const css = read('style.css').replace(/url\(fonts\/besley\.woff2\)/, () => `url(data:font/woff2;base64,${fs.readFileSync(at('fonts/besley.woff2')).toString('base64')})`);
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="style.css">/, () => `<style>\n${css}</style>`)
  .replace(/<script src="(js\/[a-z]+\.js)"><\/script>/g, (_, f) => `<script>\n${read(f).replace(/<\/script/g, '<\\/script')}</script>`);
if (/(src|href)="(js|fonts|style)/.test(html) || /url\((?!data:)/.test(html)) throw new Error('something was left outside');
const out = process.argv[2] || 'hairtrigger.html';
fs.writeFileSync(out, html); console.log(out, (html.length / 1024).toFixed(0), 'kB');
