// Shows which keys are set, missing, or still in test mode. Never prints a value.
// Usage: npm run check:env            (reads .env.local)
//        npm run check:env -- .env.production
import { readFileSync, existsSync } from 'node:fs';

const file = process.argv[2] || '.env.local';
if (!existsSync(file)) {
  console.error(`${file} not found. Copy .env.example to ${file} first.`);
  process.exit(1);
}

const env = Object.fromEntries(
  readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((l) => /^[A-Z0-9_]+=/.test(l))
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim()])
);

const isSet = (k) => env[k] && env[k] !== 'REPLACE_ME' && !/^x+$/i.test(env[k].replace(/^(pk|sk)_(test|live)_/, ''));

const groups = [
  ['Zoho Books (live products + orders)', ['ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REFRESH_TOKEN', 'ZOHO_ORG_ID'], true],
  ['Paystack (payments)', ['NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY', 'PAYSTACK_SECRET_KEY'], true],
  ['Trigger.dev (order → Zoho)', ['TRIGGER_SECRET_KEY'], true],
  ['Site address', ['NEXT_PUBLIC_SITE_URL'], true],
  ['Contact form email (SMTP)', ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS'], false],
  ['Google reviews (optional)', ['GOOGLE_MAPS_API_KEY'], false],
];

let blocking = 0;
console.log(`Checking ${file}\n`);
for (const [title, keys, required] of groups) {
  const missing = keys.filter((k) => !isSet(k));
  const mark = missing.length === 0 ? 'READY  ' : required ? 'MISSING' : 'skipped';
  if (missing.length && required) blocking++;
  console.log(`${mark}  ${title}${missing.length ? `  (need: ${missing.join(', ')})` : ''}`);
}

const pk = env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY || '';
const sk = env.PAYSTACK_SECRET_KEY || '';
if (isSet('PAYSTACK_SECRET_KEY')) {
  const mode = (s) => (s.startsWith('sk_live_') || s.startsWith('pk_live_') ? 'LIVE' : s.includes('_test_') ? 'TEST' : 'unknown');
  console.log(`\nPaystack mode: public=${mode(pk)}, secret=${mode(sk)}`);
  if (mode(pk) !== mode(sk)) { console.log('WARNING: public and secret keys are from different modes.'); blocking++; }
  if (pk.startsWith('sk_')) { console.log('DANGER: a SECRET key is in the PUBLIC variable. It would be visible to everyone.'); blocking++; }
}
const site = env.NEXT_PUBLIC_SITE_URL || '';
if (sk.startsWith('sk_live_') && !site.startsWith('https://')) {
  console.log('WARNING: live payments need the site on https://'); blocking++;
}

console.log(blocking ? `\n${blocking} item(s) to fix before taking real payments.` : '\nAll required keys are set.');
process.exit(blocking ? 1 : 0);
