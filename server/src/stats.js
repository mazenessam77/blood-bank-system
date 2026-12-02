// Summarises ACCESS lines from the app log. Usage:
//   journalctl -u bloodbank -o cat --since today | node src/stats.js
import readline from 'node:readline';

const entries = [];
for await (const line of readline.createInterface({ input: process.stdin })) {
  const i = line.indexOf('ACCESS ');
  if (i === -1) continue;
  try {
    entries.push(JSON.parse(line.slice(i + 7)));
  } catch {}
}

if (entries.length === 0) {
  console.log('No visits logged in this period.');
  process.exit(0);
}

const isPageView = (e) => e.method === 'GET' && !e.path.startsWith('/api/');
const device = (ua) => (/mobile|android|iphone|ipad/i.test(ua) ? 'Mobile' : /bot|crawl|spider|curl|wget/i.test(ua) ? 'Bot/other' : 'Desktop');
const count = (list, key) => {
  const m = new Map();
  for (const e of list) m.set(key(e), (m.get(key(e)) || 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};
const uniq = (list, key) => new Set(list.map(key)).size;
const pad = (s, n) => String(s).padEnd(n);

const pages = entries.filter(isPageView);
const logins = entries.filter((e) => e.path === '/api/auth/login');
const okLogins = logins.filter((e) => e.status === 200);

console.log(`Period: ${entries[0].t.slice(0, 16).replace('T', ' ')}  to  ${entries.at(-1).t.slice(0, 16).replace('T', ' ')} (UTC)\n`);
console.log(`Unique visitors (IP)   ${uniq(entries, (e) => e.ip)}`);
console.log(`Page loads             ${pages.length}`);
console.log(`Successful logins      ${okLogins.length}  (${uniq(okLogins, (e) => e.user)} accounts)`);
console.log(`Failed logins          ${logins.length - okLogins.length}`);
console.log(`Total requests         ${entries.length}\n`);

console.log('Per day                 visitors  page loads  logins');
const days = [...new Set(entries.map((e) => e.t.slice(0, 10)))];
for (const d of days) {
  const day = entries.filter((e) => e.t.startsWith(d));
  console.log(
    `  ${pad(d, 22)}${pad(uniq(day, (e) => e.ip), 10)}${pad(day.filter(isPageView).length, 12)}${day.filter((e) => e.path === '/api/auth/login' && e.status === 200).length}`
  );
}

const firstHitPerIp = [...new Map([...entries].reverse().map((e) => [e.ip, e])).values()];
console.log('\nDevices (per visitor)');
for (const [k, v] of count(firstHitPerIp, (e) => device(e.ua))) console.log(`  ${pad(k, 22)}${v}`);

console.log('\nCountries (per visitor)');
for (const [k, v] of count(firstHitPerIp, (e) => e.country || 'unknown').slice(0, 10)) console.log(`  ${pad(k, 22)}${v}`);

console.log('\nRecent visitors');
const recent = [...new Map([...entries].reverse().map((e) => [e.ip, e])).values()].slice(0, 10);
for (const e of recent) {
  console.log(`  ${e.t.slice(0, 16).replace('T', ' ')}  ${pad(e.ip, 40)}${pad(e.country || '-', 4)}${pad(device(e.ua), 10)}${e.user || ''}`);
}
