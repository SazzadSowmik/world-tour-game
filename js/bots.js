/* World Tour: simple robot players.
   They fill empty seats and test the rules. A robot only uses what a real player could know. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Bots = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // lie: how much the robots like to lie (0 = never, 1 = normal, 2 = a lot). call: the same for calling 999.
  function create(game, opts = {}) {
    const rand = opts.rand || Math.random, lie = opts.lie === undefined ? 1 : opts.lie, call = opts.call === undefined ? 1 : opts.call;
    const G = game.G, P = id => G.players.find(p => p.id === id);

    function say(p, real) {
      const t = G.t, lead = n => game.gain(p.id, n);
      if (t.sixes === 2 && real === 6) return rand() < 0.7 * lie ? 5 : 6;          // hide a third 6
      let best = real;
      for (let n = 1; n <= 6; n++) if (lead(n) > lead(best)) best = n;
      const more = lead(best) - lead(real);
      const want = p.stuck && lead(real) === 0 ? 0.25 : lead(real) < 0 ? 0.4 : more >= 6 ? 0.3 : more >= 2 ? 0.15 : 0;
      return rand() < want * lie ? best : real;
    }
    function suspects(v) {                              // how fishy does it look, 0 to 1
      if (v.kind === 'visa') return 0.5;
      if (v.kind === 'delhi') return 0.35;
      const t = G.t, p = P(t.p), lead = game.gain(t.p, t.said);
      return Math.min(1, (lead > t.said ? 0.8 : 0) + (p.stuck && lead > 0 ? 0.6 : 0) + (t.said === 6 ? 0.4 : t.said === 5 ? 0.2 : 0.05));
    }
    function decide(p) {
      const t = G.t, v = G.vote, mine = t && t.p === p.id;
      if (G.phase === 'packing') return G.pack.among.includes(p.id) && !G.pack.rolls[p.id] ? { a: 'roll' } : null;
      if (G.phase === 'roll') return mine ? { a: 'roll' } : null;
      if (G.phase === 'choose' && mine) {
        if (p.pos === 0) return { a: t.real === 1 || rand() < 0.3 * lie ? 'visa' : 'stay' };
        return { a: 'say', n: say(p, t.real) };
      }
      if (G.phase === 'vote' && v.voters.includes(p.id) && v.votes[p.id] === undefined)
        return { a: 'vote', call: rand() < Math.min(0.9, suspects(v) * 1.3 * call * v.need / v.voters.length) };
      if (G.phase === 'playOn' && v.voters.includes(p.id) && v.votes[p.id] === undefined) return { a: 'vote', call: rand() < 0.5 };
      if (G.phase === 'reward' && G.reward.can[p.id] && G.reward.picks[p.id] === undefined) {
        const can = G.reward.can[p.id], far = Math.max(...can);
        return { a: 'go', to: far > p.pos ? far : 0 };
      }
      return null;
    }
    // Has this robot something to do right now?
    function todo(p) {
      const t = G.t, v = G.vote, mine = t && t.p === p.id;
      if (G.phase === 'packing') return G.pack.among.includes(p.id) && !G.pack.rolls[p.id];
      if (G.phase === 'roll' || G.phase === 'choose') return !!mine;
      if (G.phase === 'vote' || G.phase === 'playOn') return v.voters.includes(p.id) && v.votes[p.id] === undefined;
      if (G.phase === 'reward') return !!G.reward.can[p.id] && G.reward.picks[p.id] === undefined;
      return false;
    }
    // Let every robot that has something to do, do it. Returns true if anything happened.
    // With opts.think (a function that gives milliseconds), a robot waits that long first, like a person.
    // Then it also leaves the roll to the clock (SECS.botRoll), so people can read what just happened.
    const due = {};
    function step(now) {
      let did = false;
      for (const p of G.players.slice()) {
        if (!p.bot || p.hold || G.paused) continue;
        if (!todo(p) || (opts.think && G.phase === 'roll')) { delete due[p.id]; continue; }
        if (opts.think) {
          const key = G.phase + ':' + G.deadline, d = due[p.id];
          if (!d || d.key !== key) { due[p.id] = { key, at: now + opts.think(G.phase) }; continue; }
          if (now < d.at) continue;
          delete due[p.id];
        }
        const a = decide(p); if (a) { game.act(p.id, a, now); did = true; }
      }
      return did;
    }
    return { step, decide };
  }
  return { create };
});
