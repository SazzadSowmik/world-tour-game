/* World Tour: the rules of the game.
   - Runs in the host's browser, and in Node for the tests.
   - No drawing here. The state `G` is plain data, so it can be saved and loaded.
   - Time is passed in (`now`, in milliseconds), so tests can use their own clock. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./route.js'));
  else root.Rules = factory(root.Route);
})(typeof self !== 'undefined' ? self : this, function (Route) {
  'use strict';

  // Seconds a player gets for each thing
  // roll is long on purpose: between two rolls the host screen tells what just happened, and people read it.
  // The next player ends it with a tap on the dice. A robot (botRoll) gives people a moment to read, then rolls.
  const SECS = { pack: 20, roll: 300, botRoll: 10, choose: 120, vote: 120, reward: 120, playOn: 120, pauseAsk: 10 };
  // Turns a player misses: a wrong 999 call, a caught liar, a caught liar who was already stuck
  const MISS = { wrong: 1, jail: 3, stuckJail: 5 };
  // Seconds the host screen needs to show each thing that happens
  const SHOW = { packed: 0, tie: 2, order: 4, rolled: 1.5, stay: 1.5, claim: 1, said: 1, voted: 3.5, visa: 2.6, stamped: 2,
    moved: 2.8, jump: 5, trap: 5, rest: 4, stuck: 2.5, tooFar: 2.5, jailed: 4, penalty: 3, cancel: 4, wrong: 2,
    missed: 1.5, freed: 2, extraTry: 1.5, arriving: 4, bonus: 2, win: 6, playOn: 2 };
  const MAX_ROLLS = 3, MAX_PLAYERS = 16, PAUSE_LIMIT = 5 * 60000;

  // How many players must call 999 before the police come
  const callsNeeded = players => (players <= 4 ? 1 : players <= 8 ? 2 : players <= 12 ? 3 : 4);

  function create(opts = {}) {
    const R = opts.route || Route, rand = opts.rand || Math.random, fast = !!opts.fast, END = R.MAKKAH;
    const G = opts.state || {
      phase: 'lobby', players: [], order: [], turn: -1, round: 0,
      t: null, vote: null, reward: null, pack: null, then: null, deadline: 0, showMs: 0,
      events: [], seq: 0, winners: [], ranking: null, playOn: null, paused: null, ask: null,
      count: { rolls: 0, chooses: 0, votes: 0, rewards: 0, shown: 0 },
    };

    const P = id => G.players.find(p => p.id === id);
    const d6 = () => 1 + Math.floor(rand() * 6);
    const playing = () => G.players.filter(p => !p.hold && !p.done);
    const asked = ids => ids.forEach(id => { P(id).chance = true; });

    function ev(type, data) {
      G.events.push(Object.assign({ i: ++G.seq, type }, data));
      if (G.events.length > 80) G.events.shift();
      const ms = (SHOW[type] || 0) * 1000; G.count.shown += ms; if (!fast) G.showMs += ms;
    }
    function wait(phase, secs, now) { G.phase = phase; G.secs = secs; G.deadline = now + secs * 1000; G.showMs = 0; }
    // Let the host screen show what just happened, then go on
    function show(then, now) {
      G.phase = 'show'; G.then = then; G.deadline = now + G.showMs; G.showMs = 0;
      if (fast) go(now);
    }
    function go(now) {
      const then = G.then; G.then = null;
      if (then === 'roll') askRoll(now);
      else if (then === 'reward') askReward(now);
      else if (then === 'playOn') askPlayOn(now);
      else if (then === 'over') finish();
      else nextTurn(now);
    }

    /* ---------- joining ---------- */
    function join(id, name, animal, bot) {
      id = String(id);
      if (P(id)) return P(id);
      if (G.phase === 'over' || G.players.length >= MAX_PLAYERS) return null;
      const p = { id, name, animal, bot: !!bot, pos: 0, visa: 'none', stuck: false, six: 0, miss: 0, jail: false,
        extraTry: false, hold: false, idle: 0, acted: false, chance: false, done: 0 };
      G.players.push(p);
      if (G.phase !== 'lobby') G.order.push(id);          // late: last in the visa line
      return p;
    }
    function leave(id, now) {
      const p = P(String(id)); if (!p) return;
      if (G.phase === 'lobby') G.players = G.players.filter(q => q !== p);
      else { p.hold = true; p.gone = true; if (G.t && G.t.p === p.id) G.deadline = Math.min(G.deadline, now); }
    }

    /* ---------- the start: Bag Packing Round ---------- */
    function start(now) {
      if (G.phase !== 'lobby' || G.players.length < 2) return false;
      G.pack = { among: G.players.map(p => p.id), rolls: {}, tie: false };
      asked(G.pack.among); wait('packing', SECS.pack, now); return true;
    }
    function packRoll(id, now) {
      const k = G.pack;
      if (!k.among.includes(id) || k.rolls[id]) return;
      k.rolls[id] = d6(); ev('packed', { p: id, n: k.rolls[id] });
      if (k.among.every(i => k.rolls[i])) packDone(now);
    }
    function packDone(now) {
      const k = G.pack;
      k.among.forEach(id => { if (!k.rolls[id]) { k.rolls[id] = d6(); ev('packed', { p: id, n: k.rolls[id] }); } });
      const top = Math.max(...k.among.map(id => k.rolls[id])), best = k.among.filter(id => k.rolls[id] === top);
      if (best.length > 1) {                              // the highest rollers roll again
        G.pack = { among: best, rolls: {}, tie: true }; ev('tie', { among: best });
        asked(best); return wait('packing', SECS.pack, now);
      }
      const ids = G.players.map(p => p.id), i = ids.indexOf(best[0]);
      G.order = ids.slice(i).concat(ids.slice(0, i)); G.pack = null; G.turn = -1;
      ev('order', { order: G.order });
      show('turn', now);
    }

    /* ---------- turns ---------- */
    function newRound() {
      G.round++;
      G.players.forEach(p => {
        if (p.chance && !p.acted) p.idle++; else if (p.acted) p.idle = 0;
        if (p.idle >= 3 && !p.hold && !p.bot && !p.done) { p.hold = true; ev('hold', { p: p.id }); }
        p.chance = p.acted = false;
      });
    }
    function nextTurn(now) {
      while (playing().length) {
        G.turn = (G.turn + 1) % G.order.length; if (G.turn === 0) newRound();
        const p = P(G.order[G.turn]);
        if (!p || p.done || p.hold) continue;
        if (p.miss > 0) {                                 // a missed turn: no rolling
          p.miss--; ev('missed', { p: p.id, left: p.miss, jail: p.jail });
          if (p.jail && !p.miss) { p.jail = false; ev('freed', { p: p.id }); }
          continue;
        }
        G.t = { p: p.id, rolls: 0, sixes: 0, from: p.pos, stuck0: p.stuck, six0: p.six, miss0: p.miss, real: 0, said: 0 };
        return G.showMs ? show('roll', now) : askRoll(now);
      }
      G.t = null; G.phase = 'waiting'; G.deadline = 0;    // everybody is away
    }
    function askRoll(now) { asked([G.t.p]); wait('roll', P(G.t.p).bot ? SECS.botRoll : SECS.roll, now); }

    // Where is the player? line: waiting for a visa. kadina: Dhaka to Delhi, only real rolls.
    // road: may lie about the dice. end: the last stops before Makkah, only real rolls.
    function zone(p) {
      if (p.pos === 0) return 'line';
      if (p.pos < R.DELHI) return 'kadina';
      if (p.pos >= R.LAST) return 'end';
      return 'road';
    }
    function canLeave(p, n) {
      if (!p.stuck) return true;
      if (p.pos === R.SAHARA) return n === 6 && p.six >= 1;          // the second 6
      return R.exits[p.pos].includes(n);
    }
    // How far the number takes this player, ladders and jumps back included
    function gain(p, n) {
      if (!canLeave(p, n)) return 0;
      const to = p.pos + n; if (to > END) return 0;
      return (R.jumps[to] || to) - p.pos;
    }

    function doRoll(now) {
      const t = G.t, p = P(t.p);
      t.rolls++; t.real = d6(); t.said = 0; G.count.rolls++;
      const z = zone(p);
      if (z === 'line' || z === 'road') {                 // a secret roll: only this player sees it
        ev('rolled', { p: p.id }); G.count.chooses++;
        return wait('choose', SECS.choose, now);
      }
      t.said = t.real; ev('rolled', { p: p.id, n: t.real });
      const reach = canLeave(p, t.real) ? p.pos + t.real : p.pos;
      if (z === 'kadina' && p.visa !== 'proven' && reach >= R.DELHI) return askVote('delhi', now);   // last visa check
      settle(p, t.real, t.real === 6, now);
    }

    // a: {a:'visa'} or {a:'stay'} in the visa line, {a:'say', n} on the road
    function choose(a, now) {
      const t = G.t, p = P(t.p);
      if (zone(p) === 'line') {
        if (a.a === 'visa') { t.said = 1; ev('claim', { p: p.id }); return askVote('visa', now); }
        if (a.a !== 'stay') return;
        ev('stay', { p: p.id, six: t.real === 6 });
        let again = t.real === 6;
        if (!again && p.extraTry) { p.extraTry = false; again = true; }
        return after(p, again, now);
      }
      const n = a.n | 0;
      if (a.a !== 'say' || n < 1 || n > 6) return;
      t.said = n; ev('said', { p: p.id, n });
      askVote('dice', now);
    }

    /* ---------- votes ---------- */
    function askVote(kind, now) {
      const voters = playing().filter(p => p.id !== G.t.p).map(p => p.id);
      G.vote = { kind, need: callsNeeded(playing().length), voters, votes: {} };
      if (!voters.length) return countVotes(now);
      G.count.votes++; asked(voters); wait('vote', SECS.vote, now);
    }
    function countVotes(now) {
      const v = G.vote, t = G.t, p = P(t.p), kind = v.kind;
      const callers = v.voters.filter(id => v.votes[id] === true), enough = callers.length >= v.need;
      const lie = kind === 'visa' ? t.real !== 1 : kind === 'delhi' ? p.visa === 'fake' : t.said !== t.real;
      G.vote = null;
      // The truth comes out only when the police come
      ev('voted', { p: p.id, kind, said: t.said, callers, need: v.need, enough,
        lie: enough ? lie : null, real: enough && kind !== 'delhi' ? t.real : null });

      if (!enough) {                                      // nobody is punished, nobody is rewarded
        if (kind === 'visa') return enter(p, lie ? 'fake' : 'true', false, now);
        if (kind === 'delhi') { stamp(p); return settle(p, t.real, t.real === 6, now); }
        return settle(p, t.said, t.said === 6, now);
      }
      if (lie) {                                          // caught
        if (kind === 'dice') punish(p);
        else { Object.assign(p, { pos: 0, visa: 'none', stuck: false, six: 0, extraTry: false }); jail(p, MISS.jail); }
        G.reward = { callers, can: {}, picks: {} };
        return show('reward', now);
      }
      callers.forEach(id => { P(id).miss += MISS.wrong; });                // honest: the callers talk to the police
      ev('wrong', { callers, turns: MISS.wrong });
      if (kind === 'visa') return enter(p, 'proven', true, now);
      if (kind === 'delhi') { stamp(p); return settle(p, t.real, true, now); }
      settle(p, t.said, true, now);                       // First Class: roll again
    }
    function stamp(p) { p.visa = 'proven'; ev('stamped', { p: p.id }); }
    function enter(p, visa, again, now) {                 // out of the visa line, to Dhaka
      p.pos = R.DHAKA; p.visa = visa; p.extraTry = false;
      ev('visa', { p: p.id, stamp: visa === 'proven' });
      after(p, again, now);
    }

    /* ---------- moving ---------- */
    function settle(p, n, again, now) {
      const t = G.t;
      t.sixes = n === 6 ? t.sixes + 1 : 0;
      if (t.sixes === 3) { undo(p); return show('turn', now); }      // 6-6-6
      move(p, n);
      if (p.done) return won(now);
      after(p, again, now);
    }
    function after(p, again, now) { show(again && G.t.rolls < MAX_ROLLS ? 'roll' : 'turn', now); }

    function move(p, n) {
      const from = p.pos;
      if (p.stuck) {
        const out = canLeave(p, n);                       // in the Sahara: only the second 6
        if (p.pos === R.SAHARA && n === 6) p.six++;
        if (!out) return ev('stuck', { p: p.id, six: p.six });
        p.stuck = false; p.six = 0;
      }
      const to = from + n;
      if (to > END) return ev('tooFar', { p: p.id, n });                 // Makkah needs the exact number
      p.pos = to; ev('moved', { p: p.id, from, to });
      if (to === END) return win(p);
      const jump = R.jumps[to], exit = R.exits[to];
      if (jump) {                                         // ladder or jump back
        p.pos = jump; ev('jump', { p: p.id, from: to, to: jump });
        if (trapped(p)) ev('trap', { p: p.id, at: jump });
      } else if (from < R.LAST && to >= R.LAST) {         // the last stops before Makkah: no lying from here
        ev('arriving', { p: p.id, at: to });
      } else if (exit) {
        if (trapped(p)) ev('trap', { p: p.id, at: to });
        else { p.miss += R.special[to].rest || 1; ev('rest', { p: p.id, at: to }); }
      }
    }
    // A stuck stop holds everybody who comes there, also after a jump or on the way back
    function trapped(p) {
      if (!(R.exits[p.pos] || []).length) return false;
      p.stuck = true; p.six = 0; return true;
    }
    function jail(p, turns) { p.jail = true; p.miss = turns; ev('jailed', { p: p.id, at: p.pos, turns }); }
    // Caught lying about the dice: you lose what you tried to win, and you sit in jail there.
    // Already stuck? Then you do not go back, because that would set you free. You sit longer and stay stuck.
    function punish(p) {
      const t = G.t;
      if (t.real === 6 && t.sixes === 2) { undo(p); return jail(p, MISS.jail); }        // lied to hide a third 6
      if (p.stuck) return jail(p, MISS.stuckJail);
      const lost = Math.max(t.said, gain(p, t.said)), from = p.pos, to = from - lost;
      if (to <= R.DHAKA) { p.pos = 0; p.visa = 'none'; } else p.pos = to;        // back in the visa line
      ev('penalty', { p: p.id, from, to: p.pos, lost, stuck: trapped(p) });
      jail(p, MISS.jail);
    }
    // 6-6-6: the whole turn is canceled
    function undo(p) {
      const t = G.t;
      p.pos = t.from; p.stuck = t.stuck0; p.six = t.six0; p.miss = t.miss0;
      ev('cancel', { p: p.id, to: p.pos });
    }

    /* ---------- the reward for catching a liar ---------- */
    function targets(p) {
      if (p.jail || p.stuck || p.done || p.pos < 1 || zone(p) === 'end') return [];
      const out = [];
      for (let step = -6; step <= 6; step++) {
        const s = p.pos + step;
        if (!step || s < 2 || s > R.LAST || R.special[s] || s === R.DELHI) continue;       // never a special city
        if ((p.pos < R.DELHI) !== (s < R.DELHI)) continue;                               // nobody skips the visa check
        out.push(s);
      }
      return out;
    }
    function askReward(now) {
      const r = G.reward;
      r.callers.forEach(id => {
        const c = P(id);
        if (c.hold) return;
        if (c.pos === 0 && !c.jail) { c.extraTry = true; return ev('extraTry', { p: id }); }      // in the visa line: one more try
        const can = targets(c); if (can.length) r.can[id] = can;
      });
      const ids = Object.keys(r.can);
      if (!ids.length) { G.reward = null; return show('turn', now); }
      G.count.rewards++; asked(ids); wait('reward', SECS.reward, now);
    }
    function pick(id, to, now) {
      const r = G.reward;
      if (!r.can[id] || r.picks[id] !== undefined || (to !== 0 && !r.can[id].includes(to))) return;
      r.picks[id] = to;                                   // 0 = stay here
      if (Object.keys(r.can).every(k => r.picks[k] !== undefined)) giveRewards(now);
    }
    function giveRewards(now) {
      const r = G.reward;
      Object.keys(r.can).forEach(id => {
        const c = P(id), to = r.picks[id];
        if (to) { ev('bonus', { p: id, from: c.pos, to }); c.pos = to; }
      });
      G.reward = null; show('turn', now);
    }

    /* ---------- the end ---------- */
    function win(p) { G.winners.push(p.id); p.done = G.winners.length; p.stuck = false; ev('win', { p: p.id, place: p.done }); }
    function won(now) {
      const left = playing().length;
      if (G.winners.length === 1 && G.players.length > 2 && left > 1) return show('playOn', now);
      show(G.playOn && G.winners.length < 3 && left > 1 ? 'turn' : 'over', now);
    }
    function askPlayOn(now) {                             // play on for 2nd and 3rd place?
      const voters = G.players.filter(p => !p.hold).map(p => p.id);
      G.vote = { kind: 'playOn', need: Math.floor(voters.length / 2) + 1, voters, votes: {} };
      asked(voters); wait('playOn', SECS.playOn, now);
    }
    function countPlayOn(now) {
      const v = G.vote, yes = v.voters.filter(id => v.votes[id] === true).length;
      G.vote = null; G.playOn = yes >= v.need; ev('playOn', { yes: G.playOn });
      show(G.playOn ? 'turn' : 'over', now);
    }
    function finish() {
      const rest = G.players.filter(p => !p.done).sort((a, b) => b.pos - a.pos).map(p => p.id);
      G.ranking = G.winners.concat(rest); G.phase = 'over'; G.deadline = 0; G.t = null;
    }

    /* ---------- pause ---------- */
    function pauseAct(p, a, now) {
      if (a.a === 'resume') { if (G.paused && G.paused.by === p.id) resume(now); return; }
      if (G.paused || ['lobby', 'over', 'waiting'].includes(G.phase)) return;
      if (a.a === 'pause' && !G.ask) G.ask = { by: p.id, yes: [p.id], no: [], need: callsNeeded(playing().length), until: now + SECS.pauseAsk * 1000 };
      else if (a.a === 'pauseVote' && G.ask && !G.ask.yes.concat(G.ask.no).includes(p.id)) (a.yes ? G.ask.yes : G.ask.no).push(p.id);
      if (G.ask && G.ask.yes.length >= G.ask.need) pause(G.ask.by, now);
    }
    function pause(by, now) { G.paused = { by, at: now, left: G.deadline ? Math.max(0, G.deadline - now) : 0 }; G.ask = null; }
    function resume(now) { if (!G.paused) return; G.deadline = G.deadline ? now + G.paused.left : 0; G.paused = null; }

    /* ---------- what players do, and the clock ---------- */
    function act(id, a, now) {
      const p = P(String(id)); if (!p || !a) return;
      if (a.a === 'back') {                               // back from a break
        p.hold = false; p.gone = false; p.idle = 0; p.acted = true;
        if (G.phase === 'waiting') nextTurn(now);
        return;
      }
      if (a.a === 'pause' || a.a === 'pauseVote' || a.a === 'resume') return pauseAct(p, a, now);
      if (G.paused || p.hold) return;
      p.acted = true; p.idle = 0;
      const mine = G.t && G.t.p === p.id, v = G.vote;
      if (G.phase === 'packing' && a.a === 'roll') packRoll(p.id, now);
      else if (G.phase === 'roll' && mine && a.a === 'roll') doRoll(now);
      else if (G.phase === 'choose' && mine) choose(a, now);
      else if ((G.phase === 'vote' || G.phase === 'playOn') && a.a === 'vote' && v.voters.includes(p.id) && v.votes[p.id] === undefined) {
        v.votes[p.id] = !!a.call;                         // the first tap counts
        if (v.voters.every(i => v.votes[i] !== undefined)) (G.phase === 'vote' ? countVotes : countPlayOn)(now);
      } else if (G.phase === 'reward' && a.a === 'go') pick(p.id, a.to | 0, now);
    }
    // The host can end the waiting now. It is the same as when the time is over.
    function skip(now) {
      if (G.paused || !['packing', 'roll', 'choose', 'vote', 'reward', 'playOn'].includes(G.phase)) return false;
      G.deadline = now; tick(now); return true;
    }
    // Call this often. It moves the game on when the time for something is over.
    function tick(now) {
      if (G.paused) { if (now - G.paused.at >= PAUSE_LIMIT) resume(now); return; }
      if (G.ask && now >= G.ask.until) G.ask = null;
      if (!G.deadline || now < G.deadline) return;
      const t = G.t;
      if (G.phase === 'show') go(now);
      else if (G.phase === 'packing') packDone(now);
      else if (G.phase === 'roll') doRoll(now);
      else if (G.phase === 'choose') choose(zone(P(t.p)) === 'line' ? { a: t.real === 1 ? 'visa' : 'stay' } : { a: 'say', n: t.real }, now);
      else if (G.phase === 'vote') countVotes(now);       // no tap = believe
      else if (G.phase === 'playOn') countPlayOn(now);
      else if (G.phase === 'reward') giveRewards(now);
    }

    /* ---------- what each screen may know ---------- */
    // view() is for the host screen. view(id) adds the secrets of that one player.
    function view(id) {
      const t = G.t, r = G.reward, me = id !== undefined && P(String(id));
      const v = {
        phase: G.phase, round: G.round, deadline: G.deadline, order: G.order, turn: t && t.p,
        rolls: t ? t.rolls : 0, said: t ? t.said : 0, winners: G.winners, ranking: G.ranking, playOn: G.playOn,
        paused: G.paused && { by: G.paused.by }, ask: G.ask, pack: G.pack, vote: G.vote,
        reward: r && { callers: r.callers, choosing: Object.keys(r.can).filter(k => r.picks[k] === undefined) },
        players: G.players.map(p => ({ id: p.id, name: p.name, animal: p.animal, bot: p.bot, pos: p.pos, stuck: p.stuck,
          six: p.six, miss: p.miss, jail: p.jail, hold: p.hold, done: p.done, stamp: p.visa === 'proven',
          extraTry: p.extraTry, zone: zone(p) })),
        leads: t && G.phase !== 'roll' ? [1, 2, 3, 4, 5, 6].map(n => gain(P(t.p), n)) : null,       // where each number would lead
        events: G.events, seq: G.seq,
      };
      if (me) {
        v.me = me.id;
        if (t && t.p === me.id && G.phase === 'choose') v.real = t.real;
        if (r && r.can[me.id] && r.picks[me.id] === undefined) v.targets = r.can[me.id];
      }
      return v;
    }

    return { G, join, leave, start, act, tick, skip, view, pause, resume, targets: id => targets(P(String(id))),
      gain: (id, n) => gain(P(String(id)), n), zone: id => zone(P(String(id))), save: () => JSON.stringify(G) };
  }

  return { create, load: (json, opts) => create(Object.assign({}, opts, { state: JSON.parse(json) })), callsNeeded, SECS, MISS, SHOW, MAX_PLAYERS };
});
