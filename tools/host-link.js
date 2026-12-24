/* Prints the private host link. Open it once in the browser of the laptop that runs the game:
   that browser then knows the connection helper, so phones can join from any network.
   The login is read from the file .env, which never goes to GitHub. Do not share the link.
   node tools/host-link.js [address of the game] */
const fs = require('fs'), path = require('path');
const site = process.argv[2] || 'https://sazzadsowmik.github.io/world-tour-game/';
const env = {};
for (const line of fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split('\n')) {
  const m = /^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/.exec(line); if (m) env[m[1]] = m[2];
}
if (!env.TURN_USERNAME || !env.TURN_CREDENTIAL) { console.error('TURN_USERNAME or TURN_CREDENTIAL is missing in .env'); process.exit(1); }
console.log(site + '#helper=' + encodeURIComponent(env.TURN_USERNAME) + ':' + encodeURIComponent(env.TURN_CREDENTIAL));
