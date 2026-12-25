// Checks every agreed rule with dice we choose ourselves.  Run:  node test/rules.test.js
const assert = require('assert');
const Rules = require('../js/rules.js'), Bots = require('../js/bots.js'), Route = require('../js/route.js');

// Dice that fall the way we say
const dice = list => () => { if (!list.length) throw new Error('no dice left'); return (list.shift() - 1) / 6 + 0.01; };
// A game with n players where p0 goes first, then p1, p2...
function mk(n, rolls = [], opts = {}) {
  const g = Rules.create(Object.assign({ rand: dice([6].concat(Array(n - 1).fill(1), rolls)), fast: true }, opts));
  for (let i = 0; i < n; i++) g.join('p' + i, 'P' + i, i);
  g.start(0);
  for (let i = 0; i < n; i++) g.act('p' + i, { a: 'roll' }, 0);
  return g;
}
const P = (g, i) => g.G.players[i];
// Put a player somewhere. If it is their turn, the turn starts from there.
const set = (g, i, o) => {
  const p = Object.assign(P(g, i), o), t = g.G.t;
  if (t && t.p === p.id) Object.assign(t, { from: p.pos, stuck0: p.stuck, six0: p.six, miss0: p.miss });
  return p;
};
const roll = (g, i) => g.act('p' + i, { a: 'roll' }, 0);
const say = (g, i, n) => { roll(g, i); g.act('p' + i, { a: 'say', n }, 0); };
const line = (g, i, a) => { roll(g, i); g.act('p' + i, { a }, 0); };                    // a: 'visa' or 'stay'
const vote = (g, callers = []) => g.G.vote.voters.slice().forEach(id => g.act(id, { a: 'vote', call: callers.includes(id) }, 0));
const turn = g => g.G.t && g.G.t.p;
const last = (g, type) => g.G.events.filter(e => e.type === type).pop();
const at = Route.at, B = at('Khatanga'), ROAD = { pos: B, visa: 'proven' };      // a long piece of road with no special stops on the way

const tests = {
  'calls needed: 1, 2, 3 or 4 by number of players'() {
    assert.deepStrictEqual([2, 4, 5, 8, 9, 12, 13, 16].map(Rules.callsNeeded), [1, 1, 2, 2, 3, 3, 4, 4]);
  },
  'the road has 200 stops and every special stop has a story'() {
    assert.strictEqual(Route.stops.length - 1, 200);
    assert.deepStrictEqual([Route.AGRA, Route.DELHI, Route.MADINAH, Route.MAKKAH], [6, 7, 199, 200]);
    for (const k in Route.special) assert.ok(Route.special[k].story, 'story for stop ' + k);
    for (const k in Route.jumps) assert.ok(!Route.special[Route.jumps[k]] || Route.exits[Route.jumps[k]], 'jump ' + k + ' does not chain to another jump');
  },
  'every special stop has a picture, every city has a flag, and every landmark on the map is drawn'() {
    global.self = global; for (const f of ['art', 'places', 'stories', 'flags']) require('../js/' + f + '.js');
    for (const k in Route.special) {
      const city = Route.stops[k].name; assert.ok(Stories.has(city), 'picture for ' + city);
      for (const a of Art.names) assert.ok(!/undefined|NaN|null/.test(Stories.draw(city, a, ['Owl', 'Cow', 'Frog'])), city + ' with ' + a);
    }
    assert.deepStrictEqual(Route.stops.slice(1).map(s => s.name).filter(n => !Flags.svg(n, 40)), ['Laayoune']);
    for (const p of PLACES) assert.ok(Art.PICS[p[0]], p[0]); for (const c in VIEWS) assert.ok(Route.at(c) && Art.PICS[VIEWS[c]], c);
    delete global.self;
  },
  'an escape never lands on another special stop'() {
    for (const k in Route.exits) for (const n of Route.exits[k]) {
      const to = +k + n;
      assert.ok(!Route.special[to], Route.stops[k].name + ' + ' + n + ' lands on ' + Route.stops[to].name);
    }
    assert.deepStrictEqual(Route.exits[Route.SAHARA], [6, 6], 'the Sahara keeps its two 6s');
  },
  'Bag Packing Round: highest roll goes first, a tie at the top rolls again'() {
    const g = Rules.create({ rand: dice([3, 5, 5, 2, 4]), fast: true });
    ['p0', 'p1', 'p2'].forEach((id, i) => g.join(id, id, i)); g.start(0);
    ['p0', 'p1', 'p2'].forEach(id => g.act(id, { a: 'roll' }, 0));
    assert.strictEqual(g.G.phase, 'packing'); assert.deepStrictEqual(g.G.pack.among, ['p1', 'p2']);
    g.act('p1', { a: 'roll' }, 0); g.act('p2', { a: 'roll' }, 0);
    assert.deepStrictEqual(g.G.order, ['p2', 'p0', 'p1']); assert.strictEqual(turn(g), 'p2');
  },
  'visa line: no 1 and "Stay in line" keeps you there'() {
    const g = mk(3, [4]); line(g, 0, 'stay');
    assert.strictEqual(P(g, 0).pos, 0); assert.strictEqual(turn(g), 'p1');
  },
  'fake visa, everyone believes: you are in Dhaka, but without a stamp'() {
    const g = mk(3, [4]); line(g, 0, 'visa');
    assert.strictEqual(g.G.vote.kind, 'visa'); vote(g);
    assert.strictEqual(P(g, 0).pos, 1); assert.strictEqual(P(g, 0).visa, 'fake');
    assert.strictEqual(g.view().players[0].stamp, false); assert.strictEqual(last(g, 'voted').real, null);
    assert.strictEqual(turn(g), 'p1');
  },
  'fake visa caught: Dhaka Central Jail for 3 turns, then back in the line'() {
    const g = mk(3, [4, 3, 2, 3, 3, 3, 3, 3, 3, 2]); line(g, 0, 'visa'); vote(g, ['p1']);
    assert.ok(P(g, 0).jail); assert.strictEqual(P(g, 0).miss, 3); assert.strictEqual(last(g, 'voted').real, 4);
    assert.ok(P(g, 1).extraTry, 'a right caller in the visa line gets one more try');
    line(g, 1, 'stay'); assert.strictEqual(turn(g), 'p1'); assert.strictEqual(g.G.t.rolls, 1);
    line(g, 1, 'stay'); assert.ok(!P(g, 1).extraTry);
    line(g, 2, 'stay'); line(g, 1, 'stay'); line(g, 2, 'stay'); line(g, 1, 'stay'); line(g, 2, 'stay');           // p0 misses three turns
    assert.ok(!P(g, 0).jail); line(g, 1, 'stay'); line(g, 2, 'stay');
    assert.strictEqual(turn(g), 'p0'); assert.strictEqual(P(g, 0).visa, 'none');
  },
  'honest visa, wrongly called: stamp, First Class roll, the caller misses 1 turn'() {
    const g = mk(3, [1, 3, 3]); line(g, 0, 'visa'); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).visa, 'proven'); assert.strictEqual(P(g, 1).miss, 1);
    assert.strictEqual(turn(g), 'p0'); assert.strictEqual(g.G.phase, 'roll');
    roll(g, 0); assert.strictEqual(P(g, 0).pos, 4);                         // Kadina Phase: a real roll, no vote
    assert.strictEqual(turn(g), 'p2'); assert.strictEqual(P(g, 1).miss, 0);
  },
  'too few calls: nobody is punished and nobody is rewarded'() {
    const g = mk(5, [4]); line(g, 0, 'visa'); assert.strictEqual(g.G.vote.need, 2); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, 1); assert.strictEqual(P(g, 1).miss, 0); assert.ok(!P(g, 1).extraTry);
  },
  'Kadina Phase: real rolls only, and Agra needs a real 1'() {
    const g = mk(2, [3, 3, 4, 3, 1]); set(g, 0, { pos: 3, visa: 'proven' });
    roll(g, 0); assert.strictEqual(g.G.phase, 'roll'); assert.strictEqual(P(g, 0).pos, 6); assert.ok(P(g, 0).stuck);
    line(g, 1, 'stay'); roll(g, 0); assert.strictEqual(P(g, 0).pos, 6);
    line(g, 1, 'stay'); roll(g, 0); assert.strictEqual(P(g, 0).pos, 7); assert.ok(!P(g, 0).stuck);
  },
  'Delhi: one last visa vote for a visa that was never checked'() {
    let g = mk(3, [3]); set(g, 0, { pos: 5, visa: 'fake' }); roll(g, 0);
    assert.strictEqual(g.G.vote.kind, 'delhi'); vote(g, ['p2']);
    assert.ok(P(g, 0).jail); assert.strictEqual(P(g, 0).pos, 0);
    g = mk(3, [3]); set(g, 0, { pos: 5, visa: 'fake' }); roll(g, 0); vote(g);
    assert.strictEqual(P(g, 0).visa, 'proven'); assert.strictEqual(P(g, 0).pos, 8);      // not caught: real forever
    g = mk(3, [3, 2]); set(g, 0, { pos: 5, visa: 'true' }); roll(g, 0); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, 8); assert.strictEqual(P(g, 1).miss, 1); assert.strictEqual(turn(g), 'p0');
    g = mk(3, [3]); set(g, 0, { pos: 5, visa: 'proven' }); roll(g, 0);
    assert.strictEqual(g.G.vote, null); assert.strictEqual(P(g, 0).pos, 8);              // stamped: no vote
  },
  'after Delhi: a believed lie moves the number you said'() {
    const g = mk(3, [2]); set(g, 0, ROAD); say(g, 0, 5);
    assert.strictEqual(g.G.vote.kind, 'dice'); vote(g);
    assert.strictEqual(P(g, 0).pos, B + 5); assert.strictEqual(last(g, 'voted').real, null); assert.strictEqual(turn(g), 'p1');
  },
  'a 6 is First Class: roll again, but never more than 3 rolls'() {
    const g = mk(3, [2, 1, 3]); set(g, 0, ROAD);
    say(g, 0, 6); vote(g); assert.strictEqual(turn(g), 'p0');
    say(g, 0, 4); vote(g); assert.strictEqual(P(g, 0).pos, B + 10); assert.strictEqual(turn(g), 'p1');
    const h = mk(3, [6, 4, 6]); set(h, 0, ROAD);
    say(h, 0, 6); vote(h, ['p1']); say(h, 0, 4); vote(h, ['p2']); say(h, 0, 6); vote(h);
    assert.strictEqual(P(h, 0).pos, B + 16); assert.strictEqual(h.G.t.rolls, 0, 'the third roll is the last: a new turn starts');
    assert.strictEqual(turn(h), 'p0', 'both wrong callers miss 1 turn, so it is p0 again'); assert.strictEqual(P(h, 1).miss, 0);
  },
  'caught: you lose what you tried to win, ladder included'() {
    const g = mk(3, [4]); set(g, 0, { pos: 9, visa: 'proven' }); set(g, 1, { pos: 20, visa: 'proven' });
    say(g, 0, 1); vote(g, ['p1']);                                          // 9 + 1 = Karachi, ladder to 24: +15
    assert.strictEqual(P(g, 0).pos, 0); assert.strictEqual(P(g, 0).visa, 'none'); assert.strictEqual(last(g, 'penalty').lost, 15);
    assert.strictEqual(g.G.phase, 'reward');
    assert.deepStrictEqual(g.view('p1').targets, [14, 15, 17, 19, 22, 23, 24, 25]);      // never a special city
    assert.strictEqual(g.view('p2').targets, undefined);
    g.act('p1', { a: 'go', to: 21 }, 0); assert.strictEqual(P(g, 1).pos, 20, 'Darwin is special: not allowed');
    g.act('p1', { a: 'go', to: 25 }, 0); assert.strictEqual(P(g, 1).pos, 25); assert.strictEqual(turn(g), 'p1');
  },
  'caught with a small lie: back the number you said'() {
    const g = mk(3, [2]); set(g, 0, ROAD); say(g, 0, 5); vote(g, ['p2']);
    assert.strictEqual(P(g, 0).pos, B - 5); assert.strictEqual(last(g, 'voted').real, 2);
  },
  'caught lying: jail for 3 turns at the place you go back to, then the trip goes on'() {
    const g = mk(2, [2, 3, 3, 3, 3, 3]); set(g, 0, ROAD); say(g, 0, 5); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, B - 5); assert.ok(P(g, 0).jail); assert.strictEqual(P(g, 0).miss, 3); assert.ok(!P(g, 0).stuck);
    assert.deepStrictEqual([last(g, 'jailed').at, last(g, 'jailed').turns], [B - 5, 3]);
    line(g, 1, 'stay');                                                     // the reward: one more try in the visa line
    for (let left = 2; left >= 0; left--) { assert.strictEqual(turn(g), 'p1'); line(g, 1, 'stay'); assert.strictEqual(P(g, 0).miss, left); }
    line(g, 1, 'stay'); assert.strictEqual(turn(g), 'p0'); assert.ok(!P(g, 0).jail); assert.strictEqual(P(g, 0).pos, B - 5);
  },
  'caught lying while stuck: 5 turns in jail, no going back, and still stuck after that'() {
    const g = mk(2, [1, 3, 3, 3, 3, 3, 3, 3, 4]); set(g, 0, { pos: at('Tokyo'), visa: 'proven', stuck: true });
    say(g, 0, 3); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, at('Tokyo')); assert.ok(P(g, 0).stuck); assert.ok(P(g, 0).jail); assert.strictEqual(P(g, 0).miss, 5);
    for (let i = 0; i < 7; i++) { assert.strictEqual(turn(g), 'p1'); line(g, 1, 'stay'); }      // the extra try, then p0 misses 5 turns
    assert.strictEqual(turn(g), 'p0'); assert.ok(!P(g, 0).jail); assert.ok(P(g, 0).stuck);
    say(g, 0, 4); vote(g); assert.strictEqual(P(g, 0).pos, at('Tokyo'), 'Tokyo still needs a 3');
  },
  'a stuck stop holds everybody: also on the way back and after a jump'() {
    const g = mk(2, [2]); set(g, 0, { pos: at('Tokyo') + 5, visa: 'proven' }); say(g, 0, 5); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, at('Tokyo')); assert.ok(P(g, 0).stuck); assert.strictEqual(P(g, 0).miss, 3); assert.ok(last(g, 'penalty').stuck);
    const k = mk(2, [1]); set(k, 0, { pos: at('Cairo') - 1, visa: 'proven' }); say(k, 0, 1); vote(k);
    assert.strictEqual(P(k, 0).pos, at('Durban')); assert.ok(P(k, 0).stuck, 'Cairo to Durban: the hippo holds you');
  },
  'the time to read: 5 minutes for the next player, a robot rolls after 10 seconds'() {
    const g = mk(2, [3, 3, 3]); line(g, 0, 'stay'); assert.strictEqual(turn(g), 'p1');
    g.tick(299000); assert.strictEqual(g.G.phase, 'roll'); g.tick(300000); assert.strictEqual(g.G.phase, 'choose');
    const b = mk(2, [3, 3, 3]); P(b, 1).bot = true; line(b, 0, 'stay'); assert.strictEqual(b.G.secs, 10);
    b.tick(9000); assert.strictEqual(b.G.phase, 'roll'); b.tick(10000); assert.strictEqual(b.G.phase, 'choose');
  },
  'honest but called: move, roll again, and wrong calls add up'() {
    const g = mk(3, [5, 2]); set(g, 0, ROAD); say(g, 0, 5); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, B + 5); assert.strictEqual(P(g, 1).miss, 1); assert.strictEqual(turn(g), 'p0');
    say(g, 0, 2); assert.ok(g.G.vote.voters.includes('p1'), 'a player who misses turns can still vote');
    vote(g, ['p1']); assert.strictEqual(P(g, 1).miss, 2);
  },
  '6-6-6 cancels the turn'() {
    const g = mk(3, [6, 6, 6]); set(g, 0, ROAD);
    say(g, 0, 6); vote(g); say(g, 0, 6); vote(g); assert.strictEqual(P(g, 0).pos, B + 12);
    say(g, 0, 6); vote(g); assert.strictEqual(P(g, 0).pos, B); assert.strictEqual(turn(g), 'p1');
  },
  'hiding a third 6 with a lie: caught = turn canceled, believed = fine'() {
    let g = mk(3, [6, 6, 6]); set(g, 0, ROAD);
    say(g, 0, 6); vote(g); say(g, 0, 6); vote(g); say(g, 0, 5); vote(g, ['p1']);
    assert.strictEqual(P(g, 0).pos, B); assert.strictEqual(P(g, 0).miss, 3); assert.ok(P(g, 0).jail);
    g = mk(3, [6, 6, 6]); set(g, 0, ROAD);
    say(g, 0, 6); vote(g); say(g, 0, 6); vote(g); say(g, 0, 5); vote(g);
    assert.strictEqual(P(g, 0).pos, B + 17);
  },
  'stuck in Tokyo: only a 3 gets you out, real or believed'() {
    const g = mk(2, [2, 3, 4, 3, 1]); const T = at('Tokyo'); set(g, 0, { pos: T - 2, visa: 'proven' });
    say(g, 0, 2); vote(g); assert.ok(P(g, 0).stuck); assert.strictEqual(P(g, 0).pos, T);
    line(g, 1, 'stay'); say(g, 0, 4); vote(g); assert.strictEqual(P(g, 0).pos, T);
    line(g, 1, 'stay'); say(g, 0, 3); vote(g); assert.strictEqual(P(g, 0).pos, T + 3); assert.ok(!P(g, 0).stuck);
  },
  'the Sahara needs two 6s, and a third 6 cancels the escape'() {
    const g = mk(2, [6, 3, 3, 6, 6, 6]); set(g, 0, { pos: Route.SAHARA, visa: 'proven', stuck: true });
    say(g, 0, 6); vote(g); assert.strictEqual(P(g, 0).six, 1); assert.strictEqual(P(g, 0).pos, Route.SAHARA);
    say(g, 0, 3); vote(g); line(g, 1, 'stay');
    say(g, 0, 6); vote(g); assert.strictEqual(P(g, 0).pos, Route.SAHARA + 6);           // out of the Sahara
    say(g, 0, 6); vote(g); say(g, 0, 6); vote(g);
    assert.strictEqual(P(g, 0).pos, Route.SAHARA); assert.ok(P(g, 0).stuck); assert.strictEqual(P(g, 0).six, 1);
  },
  'Birmingham: miss 1 turn'() {
    const g = mk(2, [4, 3, 3, 2]); set(g, 0, { pos: at('Birmingham') - 4, visa: 'proven' });
    say(g, 0, 4); vote(g); assert.strictEqual(P(g, 0).pos, at('Birmingham')); assert.strictEqual(P(g, 0).miss, 1);
    line(g, 1, 'stay'); assert.strictEqual(turn(g), 'p1'); line(g, 1, 'stay'); assert.strictEqual(turn(g), 'p0');
  },
  'ladders and jumps back'() {
    const g = mk(2, [2]); set(g, 0, { pos: at('Karachi') - 2, visa: 'proven' }); say(g, 0, 2); vote(g); assert.strictEqual(P(g, 0).pos, at('Fremantle'));
    const h = mk(2, [1]); set(h, 0, { pos: at('Moscow') - 1, visa: 'proven' }); say(h, 0, 1); vote(h); assert.strictEqual(P(h, 0).pos, at('Irkutsk'));
  },
  'the last 7 stops: only real rolls, no votes, and the exact number goes straight to Makkah'() {
    const E = Route.MAKKAH, g = mk(2, [6, 3, 4]); set(g, 0, { pos: E - 4, visa: 'proven' });
    roll(g, 0); assert.strictEqual(g.G.vote, null, 'no vote'); assert.strictEqual(P(g, 0).pos, E - 4, 'a 6 is too far');
    roll(g, 0); assert.strictEqual(P(g, 0).pos, E - 1, 'the 6 was First Class, then a 3: Madinah');
    line(g, 1, 'stay'); assert.strictEqual(turn(g), 'p0');
    const h = mk(2, [4]); set(h, 0, { pos: E - 4, visa: 'proven' }); roll(h, 0);
    assert.strictEqual(P(h, 0).pos, E); assert.strictEqual(h.G.phase, 'over'); assert.deepStrictEqual(h.G.ranking, ['p0', 'p1']);
    const k = mk(2, [3, 3, 1]); set(k, 0, { pos: E - 1, visa: 'proven' }); roll(k, 0); assert.strictEqual(P(k, 0).pos, E - 1, 'from Madinah only a 1');
    line(k, 1, 'stay'); roll(k, 0); assert.strictEqual(k.G.phase, 'over');
    assert.strictEqual(Route.LAST, E - 7);
    const q = mk(2, [3]); set(q, 0, { pos: Route.LAST - 1, visa: 'proven' }); say(q, 0, 3); vote(q);
    assert.deepStrictEqual([P(q, 0).pos, last(q, 'arriving').at], [Route.LAST + 2, Route.LAST + 2]); assert.strictEqual(last(k, 'arriving'), undefined, 'only once, when you get there');
    const m = mk(2, [2]); set(m, 0, { pos: E - 8, visa: 'proven' }); roll(m, 0); assert.strictEqual(m.G.phase, 'choose', 'before that you may still lie, but no number reaches Madinah');
  },
  'reward: up to 6 stops, never past Delhi or into the last stops, nothing when stuck or in jail'() {
    const E = Route.LAST, g = mk(4); set(g, 0, { pos: 5, visa: 'true' }); set(g, 1, { pos: 8, visa: 'proven' }); set(g, 2, { pos: E - 2, visa: 'proven' });
    assert.deepStrictEqual(g.targets('p0'), [2, 3, 4]);
    assert.deepStrictEqual(g.targets('p1'), [9, 11, 12, 14]);
    assert.ok(Math.max(...g.targets('p2')) <= E); for (const n of g.targets('p2')) assert.ok(!Route.special[n]);
    assert.deepStrictEqual(g.targets('p2'), [-6, -5, -4, -3, -2, -1, 1, 2].map(d => E - 2 + d).filter(n => !Route.special[n]));
    set(g, 1, { stuck: true }); assert.deepStrictEqual(g.targets('p1'), []);
    set(g, 2, { pos: Route.MADINAH }); assert.deepStrictEqual(g.targets('p2'), []);
    assert.deepStrictEqual(g.targets('p3'), []);
  },
  'first winner: vote to play on for 2nd and 3rd place'() {
    let g = mk(3, [1, 1]); set(g, 0, { pos: Route.MADINAH, visa: 'proven' }); set(g, 1, { pos: Route.MADINAH, visa: 'proven' }); roll(g, 0);
    assert.strictEqual(g.G.phase, 'playOn'); assert.strictEqual(g.G.vote.need, 2);
    g.act('p1', { a: 'vote', call: true }, 0); g.act('p2', { a: 'vote', call: true }, 0); g.act('p0', { a: 'vote', call: false }, 0);
    assert.strictEqual(g.G.playOn, true); assert.strictEqual(turn(g), 'p1');
    roll(g, 1); assert.strictEqual(g.G.phase, 'over'); assert.deepStrictEqual(g.G.ranking, ['p0', 'p1', 'p2']);
    g = mk(3, [1]); set(g, 0, { pos: Route.MADINAH, visa: 'proven' }); roll(g, 0); vote(g, ['p1']);
    assert.strictEqual(g.G.phase, 'over');
  },
  'no taps for 3 rounds: on hold, not counted, and "I am back" works'() {
    const g = mk(5, Array(40).fill(3));
    for (let r = 0; r < 3; r++) { for (let i = 0; i < 4; i++) line(g, i, 'stay'); g.tick(1e9 * (r + 1)); g.tick(1e9 * (r + 1) + 5e8); }
    line(g, 0, 'stay'); assert.ok(P(g, 4).hold);
    line(g, 1, 'visa'); assert.strictEqual(g.G.vote.need, 1, '4 players left: 1 call is enough'); assert.ok(!g.G.vote.voters.includes('p4'));
    vote(g); g.act('p4', { a: 'back' }, 0); assert.ok(!P(g, 4).hold);
  },
  'pause: enough players must agree, time stands still, the asker ends it'() {
    const g = mk(5, [2]); set(g, 0, ROAD); roll(g, 0);
    g.act('p1', { a: 'pause' }, 1000); assert.strictEqual(g.G.paused, null); assert.strictEqual(g.G.ask.need, 2);
    g.act('p2', { a: 'pauseVote', yes: true }, 2000); assert.strictEqual(g.G.paused.by, 'p1');
    g.tick(100000); assert.strictEqual(g.G.phase, 'choose');
    g.act('p2', { a: 'resume' }, 110000); assert.ok(g.G.paused);
    g.act('p1', { a: 'resume' }, 120000); assert.strictEqual(g.G.paused, null); assert.strictEqual(g.G.deadline, 120000 + 118000);
  },
  'time is up: real number is used, no tap = believe'() {
    const g = mk(3, [4]); set(g, 0, ROAD);
    g.tick(300000); assert.strictEqual(g.G.phase, 'choose');
    g.tick(300000 + 119000); assert.strictEqual(g.G.phase, 'choose', '2 minutes to decide');
    g.tick(420000); assert.strictEqual(g.G.t.said, 4); assert.strictEqual(g.G.phase, 'vote');
    g.tick(420000 + 119000); assert.strictEqual(g.G.phase, 'vote', '2 minutes to vote');
    g.tick(540000); assert.strictEqual(P(g, 0).pos, B + 4);
  },
  'skip: ends the waiting now, taps count, no tap = believe'() {
    let g = mk(5, [2]); set(g, 0, ROAD); assert.strictEqual(g.G.players.length, 5); roll(g, 0);
    g.act('p0', { a: 'say', n: 5 }, 0); g.act('p1', { a: 'vote', call: true }, 1000); assert.strictEqual(g.G.phase, 'vote');
    assert.ok(g.skip(2000)); assert.notStrictEqual(g.G.phase, 'vote'); assert.strictEqual(P(g, 0).pos, B + 5, '1 call of 2: the lie works');
    g = mk(5, [2]); set(g, 0, ROAD); roll(g, 0); g.act('p0', { a: 'say', n: 5 }, 0);
    g.act('p1', { a: 'vote', call: true }, 0); g.act('p2', { a: 'vote', call: true }, 0); g.skip(2000); assert.ok(P(g, 0).pos < B, 'enough calls: the lie is caught');
    g = mk(3, [2]); set(g, 0, ROAD); roll(g, 0); g.pause('p1', 0); assert.strictEqual(g.skip(10), false, 'not while paused'); assert.strictEqual(g.G.phase, 'choose');
  },
  'secrets: only the roller sees the real dice'() {
    const g = mk(3, [2]); set(g, 0, ROAD); roll(g, 0);
    assert.strictEqual(g.view('p0').real, 2); assert.strictEqual(g.view('p1').real, undefined); assert.strictEqual(g.view().real, undefined);
    assert.ok(!JSON.stringify(g.view()).includes('"real":2'));
    assert.deepStrictEqual(g.view().leads, [1, 2, 3, 4, 5, 6]);
  },
  'join late: last in the visa line. Leave: on hold'() {
    const g = mk(3, [3]); g.join('late', 'Late', 9);
    assert.deepStrictEqual(g.G.order, ['p0', 'p1', 'p2', 'late']); assert.strictEqual(g.G.players[3].pos, 0);
    g.leave('p1', 0); line(g, 0, 'stay'); assert.strictEqual(turn(g), 'p2');
  },
  'save and load: the game goes on from the same place'() {
    let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
    const a = Rules.create({ rand: rnd, fast: true }); for (let i = 0; i < 5; i++) a.join('p' + i, 'P' + i, i, true);
    const ba = Bots.create(a, { rand: rnd }); a.start(0); for (let i = 0; i < 300; i++) ba.step(0);
    const b = Rules.load(a.save(), { rand: rnd, fast: true }); assert.deepStrictEqual(b.G, JSON.parse(a.save()));
    const bb = Bots.create(b, { rand: rnd }); let n = 0; while (b.G.phase !== 'over' && n++ < 1e6) bb.step(0);
    assert.strictEqual(b.G.phase, 'over');
  },
};

Object.assign(tests, {
  'the rulebook says the same numbers as the game'() {
    const fs = require('fs'), path = require('path'), html = ['rules.html', 'cards.html'].map(f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8')).join('');
    const stuck = Object.values(Route.exits).filter(e => e.length).length, cards = Object.keys(Route.exits).length, M = Rules.MISS, call = Rules.callsNeeded;
    const real = { stops: Route.MAKKAH, jail: M.jail, stuckJail: M.stuckJail, wrong: M.wrong, calls4: call(4), calls8: call(8), calls12: call(12), calls16: call(16),
      stuck, rest: cards - stuck, cards, last: Route.MAKKAH - Route.LAST, choose: Rules.SECS.choose / 60 };
    const found = [...html.matchAll(/data-rule="(\w+)">([^<]+)</g)];
    assert.ok(found.length > 15);
    for (const [, name, value] of found) assert.strictEqual(value, String(real[name]), name);
    for (const name in real) assert.ok(found.some(f => f[1] === name), name + ' is not in the book');
    assert.strictEqual(Rules.SECS.vote, Rules.SECS.choose);
  },
  'every city that stops a player has a card'() {
    const Cards = require('../js/cards.js'), want = Object.keys(Route.exits).map(n => Route.stops[n].name).sort();
    assert.deepStrictEqual(Object.keys(Cards).sort(), want);
    for (const c in Cards) { assert.strictEqual(Cards[c].length, 2, c); assert.ok(Cards[c].every(t => t && !t.includes('{')), c); }
  },
});

let failed = 0;
for (const [name, fn] of Object.entries(tests)) {
  try { fn(); console.log('ok    ' + name); } catch (e) { failed++; console.log('FAIL  ' + name + '\n      ' + String(e.message).split('\n')[0]); }
}
console.log(failed ? `\n${failed} of ${Object.keys(tests).length} failed` : `\nAll ${Object.keys(tests).length} checks passed`);
process.exit(failed ? 1 : 0);
