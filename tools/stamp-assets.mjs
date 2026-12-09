#!/usr/bin/env node
/* Build hash stamp: HTML me `src="x.js?v=18"` / `href="x.css?v=3"` ko file ke content-hash se badal deta hai.
   File badli -> hash badla -> browser / service worker ko naya URL milta hai. File nahi badli -> URL wahi (cache bacha rehta hai).

   Use:
     node tools/stamp-assets.mjs                 # root ke saare *.html
     node tools/stamp-assets.mjs ask-chat.html   # sirf ye page(s)
     node tools/stamp-assets.mjs --check         # kuch likhe bina bata do ki kaunsa hash purana hai (exit 1 agar purana)
   Sirf wahi local .js / .css links badalte hain jinme pehle se ?v= ho. CDN / bina-?v= links ko haath nahi lagata. */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const check = args.includes('--check');
const pages = args.filter(a => !a.startsWith('--'));
const files = pages.length ? pages : readdirSync(root).filter(f => f.endsWith('.html'));

const hashOf = (p) => createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 8);
const RE = /((?:src|href)\s*=\s*["'])((?!https?:|\/\/)[^"'?#]+\.(?:js|css))\?v=([^"'&#]*)(["'])/gi;

let stale = 0, changed = 0;
for (const f of files) {
  const path = join(root, f);
  if (!existsSync(path)) { console.warn('skip (nahi mila):', f); continue; }
  const html = readFileSync(path, 'utf8');
  let touched = false;
  const out = html.replace(RE, (m, pre, url, old, q) => {
    const file = join(root, url);
    if (!existsSync(file)) return m;
    const h = hashOf(file);
    if (h === old) return m;
    touched = true; stale++;
    console.log(`${f}: ${url}  ?v=${old} -> ?v=${h}`);
    return `${pre}${url}?v=${h}${q}`;
  });
  if (touched && !check) { writeFileSync(path, out); changed++; }
}
console.log(check ? `${stale} link(s) purane hain.` : `${changed} page(s) update hue, ${stale} link(s) badle.`);
if (check && stale) process.exit(1);
