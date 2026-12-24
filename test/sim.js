// Robots play many full games, to see how long a game is and that nothing breaks.
// Run:  node test/sim.js            (or: node test/sim.js 500  for more games)
const Rules = require('../js/rules.js'), Bots = require('../js/bots.js'), Route = require('../js/route.js');
const GAMES = +process.argv[2] || 200;
// How long real people need, in seconds (a guess): tap to roll, pick a number, vote, pick a reward
const HUMAN = { rolls: 3, chooses: 4, votes: 6, rewards: 5 };

function play(players, opts = {}) {
  const g = Rules.create(Object.assign({ fast: true }, opts.rules)), b = Bots.create(g, opts.bots);
  for (let i = 0; i < players; i++) g.join('p' + i, 'P' + i, i, true);
  g.start(0);
  let steps = 0, worst = 0, waitAt = {}, liesCaught = 0, liesOk = 0, wrong = 0;
  let seen = 0, stuckTurns = 0, stay = {}, longest = 0;
  while (g.G.phase !== 'over') {
    if (++steps > 3e6) throw new Error('a game never ended');
    if (!b.step(0)) g.tick(1e15);
    for (const e of g.G.events) if (e.i > seen) {
      seen = e.i;
      if (e.type === 'voted' && e.enough) e.lie ? liesCaught++ : wrong++;
      if (e.type === 'stuck') { stuckTurns++; stay[e.p] = (stay[e.p] || 0) + 1; longest = Math.max(longest, stay[e.p]); }
      if (e.type === 'moved' || e.type === 'penalty' || e.type === 'cancel') stay[e.p] = 0;
    }
    for (const p of g.G.players) {
      if (p.pos < 0 || p.pos > Route.MAKKAH || !Number.isInteger(p.pos)) throw new Error('bad position ' + p.pos);
      if (p.stuck && !Route.exits[p.pos]) throw new Error('stuck on a normal stop ' + p.pos);
    }
  }
  const c = g.G.count, secs = c.shown / 1000 + c.rolls * HUMAN.rolls + c.chooses * HUMAN.chooses + c.votes * HUMAN.votes + c.rewards * HUMAN.rewards;
  return { rounds: g.G.round, minutes: secs / 60, liesCaught, wrong, stuck: stuckTurns / c.rolls, longest, first: g.G.order.indexOf(g.G.winners[0]) };
}
const avg = a => a.reduce((x, y) => x + y, 0) / a.length, pct = (a, q) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * q)];
function row(name, players, opts) {
  const r = Array.from({ length: GAMES }, () => play(players, opts)), m = r.map(x => x.minutes);
  console.log(name.padEnd(34), String(players).padStart(2), 'players |', String(Math.round(avg(r.map(x => x.rounds)))).padStart(4), 'rounds |',
    String(Math.round(avg(m))).padStart(4), 'min (most games', Math.round(pct(m, 0.1)) + '-' + Math.round(pct(m, 0.9)) + ')',
    '| rolls lost to being stuck', Math.round(avg(r.map(x => x.stuck)) * 100) + '%', '| longest wait', Math.round(avg(r.map(x => x.longest))), 'rolls');
}
if (require.main === module) {
  console.log(GAMES + ' robot games each. Minutes are a guess for real people.\n');
  for (const n of [2, 4, 8, 16]) row('Dhaka to Makkah', n);
  console.log();
  for (const n of [4]) { row('Robots never lie', n, { bots: { lie: 0 } }); row('Robots lie a lot', n, { bots: { lie: 2 } }); }
}
module.exports = { play };
