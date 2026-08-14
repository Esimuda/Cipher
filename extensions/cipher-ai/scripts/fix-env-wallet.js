/** Promote commented Coston2 wallet lines to active .env values. Prints address only. */
const fs = require('fs');
const path = 'C:/Users/HomePC/Desktop/Cipher/extensions/cipher-ai/.env';
let text = fs.readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const lines = text.split('\n');

let owner = null;
let depKey = null;
let proxyKey = null;

for (const l of lines) {
  let m = l.match(/^#\s*INITIAL_OWNER="([^"]+)"/);
  if (m && m[1].startsWith('0x') && m[1].length === 42) owner = m[1];
  m = l.match(/^#\s*DEPLOYMENT_PRIVATE_KEY="([^"]+)"/);
  if (m && m[1].length === 64) depKey = m[1];
  m = l.match(/^PROXY_PRIVATE_KEY="([^"]+)"/);
  if (m && m[1].length === 64) proxyKey = m[1];
}

if (!owner || !depKey) {
  console.error('Could not recover wallet from commented lines');
  process.exit(1);
}

const key = depKey;
const fixed = lines.map((l) => {
  if (/^INITIAL_OWNER=/.test(l)) return `INITIAL_OWNER="${owner}"`;
  if (/^DEPLOYMENT_PRIVATE_KEY=/.test(l)) return `DEPLOYMENT_PRIVATE_KEY="${key}"`;
  if (/^PROXY_PRIVATE_KEY=/.test(l)) return `PROXY_PRIVATE_KEY="${key}"`;
  if (/^LOCAL_MODE=/.test(l)) return 'LOCAL_MODE=false';
  if (/^SIMULATED_TEE=/.test(l)) return 'SIMULATED_TEE=true';
  return l;
});

fs.writeFileSync(path, fixed.join('\n'), 'utf8');
console.log(owner);
if (proxyKey && proxyKey !== key) {
  console.error('NOTE: previous PROXY_PRIVATE_KEY differed; now aligned to deploy key');
}
