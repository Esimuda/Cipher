const fs = require('fs');
const lines = fs.readFileSync('C:/Users/HomePC/Desktop/Cipher/extensions/cipher-ai/.env', 'utf8').split(/\r?\n/);
for (const [i, l] of lines.entries()) {
  if (!/INITIAL_OWNER=|DEPLOYMENT_PRIVATE_KEY=|PROXY_PRIVATE_KEY=/.test(l)) continue;
  const m = l.match(/^(#\s*)?([A-Z_]+)="([^"]*)"/) || l.match(/^(#\s*)?([A-Z_]+)=(.*)$/);
  if (!m) {
    console.log(`${i + 1}|unparsed|len=${l.length}`);
    continue;
  }
  console.log(`${i + 1}|${m[1] ? 'comment' : 'active'}|${m[2]}|len=${m[3].length}`);
}
