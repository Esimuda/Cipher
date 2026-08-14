/**
 * One-shot: create extensions/cipher-ai/.env from .env.example with a fresh Coston2 deploy wallet.
 * Prints ONLY the address (for faucet). Never prints the private key.
 */
const { createRequire } = require('module');
const path = require('path');
const fs = require('fs');

const root = path.resolve(__dirname, '..');
const webRequire = createRequire(path.join(root, '../../apps/web/package.json'));
const { generatePrivateKey, privateKeyToAccount } = webRequire('viem/accounts');

const examplePath = path.join(root, '.env.example');
const envPath = path.join(root, '.env');

if (fs.existsSync(envPath)) {
  console.error('REFUSED: .env already exists. Delete it first if you want a new wallet.');
  process.exit(1);
}

const pk = generatePrivateKey();
const account = privateKeyToAccount(pk);
const pkHex = pk.startsWith('0x') ? pk.slice(2) : pk;

let out = fs.readFileSync(examplePath, 'utf8');
out = out.replace(/INITIAL_OWNER=".*"/, `INITIAL_OWNER="${account.address}"`);
out = out.replace(/DEPLOYMENT_PRIVATE_KEY=".*"/, `DEPLOYMENT_PRIVATE_KEY="${pkHex}"`);
out = out.replace(/PROXY_PRIVATE_KEY=".*"/, `PROXY_PRIVATE_KEY="${pkHex}"`);
out = out.replace(/^LOCAL_MODE=.*/m, 'LOCAL_MODE=false');
out = out.replace(/^SIMULATED_TEE=.*/m, 'SIMULATED_TEE=true');
out = out.replace(/^CHAIN_URL=.*/m, 'CHAIN_URL=https://coston2-api.flare.network/ext/C/rpc');
out = out.replace(/^ADDRESSES_FILE=.*/m, 'ADDRESSES_FILE=./config/coston2/deployed-addresses.json');
out = out.replace(/^EXT_PROXY_URL=.*/m, 'EXT_PROXY_URL=https://REPLACE_WITH_TUNNEL_URL');

fs.writeFileSync(envPath, out, { encoding: 'utf8' });
console.log(account.address);
