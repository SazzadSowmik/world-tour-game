/* World Tour: the phone page. A phone is only a controller: it shows what you must tap, nothing more.
   Every screen is a ticket. The top part shows what is happening, the tear-off part below is what you tap. */
(function () {
  'use strict';
  const R = Route, A = Art, q = new URLSearchParams(location.search);
  const CODE = (q.get('g') || '').toUpperCase(), LOCAL = q.has('local'), SEAT = q.get('p') || '';
  const app = document.getElementById('app');

  // What this phone remembers. ?p=2 gives a second player in the same browser, for testing.
  const store = {
    get(k) { try { return localStorage.getItem('wt.' + k + SEAT); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem('wt.' + k + SEAT, v); } catch (e) { /* private mode: nothing is saved */ } },
  };
  const key = store.get('key') || Net.code(16); store.set('key', key);

  let net, line = 'connecting', msg = null, calm = null, why = '', seen = 0;
  let name = store.get('name') || '', animal = store.get('animal') || '', pick = 0, pickFor = '';
  let lastHtml = '', lastKind = '', barEnd = 0, barKey = '', slow = false;

  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const place = n => (n ? n + ' ' + R.stops[n].name : 'Visa line');
  const turns = n => (n === 1 ? 'Miss 1 turn' : 'Miss ' + n + ' turns');

  /* ---------- the parts of a ticket ---------- */
  const info = '<button class="info" data-do="book" aria-label="Rulebook"><i>' + A.icon('info', 18) + '</i></button>';
  const ticket = (top, act) => '<div class="top">' + info + top + '</div><div class="tear"></div><div class="act">' + act + '</div>';
  const door = (top, act) => ticket(Beta() + top, act);                   // before you are in the game: with the Closed Beta sticker
  const who = (me, pause) => '<div class="who">' + A.animal(me.animal, 44) + '<span>' + esc(me.name) + '</span>' +
    (pause ? '<button class="pause" data-a=\'{"a":"pause"}\' aria-label="Ask for a pause">' + A.icon('pause', 22) + '</button>' : '') + '</div>';
  const mid = (...parts) => '<div class="mid">' + parts.join('') + '</div>';
  const h = t => '<h1>' + t + '</h1>';
  const say = t => '<p class="say">' + t + '</p>';
  const note = t => '<p class="note">' + t + '</p>';
  const fact = t => '<p class="fact">' + t + '</p>';
  const btn = (label, a, cls) => '<button class="btn ' + (cls || '') + '" data-a=\'' + JSON.stringify(a) + '\'>' + label + '</button>';
  const rollBtn = label => '<button class="roll" data-a=\'{"a":"roll"}\' aria-label="' + label + '">' + A.die(0, 216, A.RED) + '</button>';
  const big = n => '<div class="shown">' + A.die(n, 172) + '</div>';
  const leave = pos => '<p class="need">Roll this to leave</p><div class="dice">' +
    (pos === R.SAHARA ? [6, 6] : R.exits[pos]).map(n => A.die(n, 84)).join('') + '</div>';
  const bars = '<svg class="over" viewBox="0 0 286 270" aria-hidden="true"><path d="M23 0v270M71 0v270M119 0v270M167 0v270M215 0v270M263 0v270M0 22h286M0 248h286" stroke="#15171a" stroke-width="9"/></svg>';
  const tape = '<div class="tape" aria-hidden="true">' + '<span>999</span>'.repeat(6) + '</div>';

  /* ---------- which screen? ---------- */
  // Returns { kind, html, timed }. kind names the screen, timed shows the time bar.
  function screen() {
    if (!CODE) return { kind: 'nocode', html: door(mid(h('No game here'), note('Ask your host for the invitation link.')), '') };
    if (!msg) return { kind: 'wait', html: door(mid(h(line === 'nogame' ? 'Cannot find the game' : slow ? 'Still connecting' : 'Connecting'),
      note(line === 'nogame' ? 'Is the host screen open? Trying again.' : slow ? 'Use the same Wi-Fi as the laptop. If you have a VPN, turn it off.' : 'Game ' + esc(CODE))), '') };
    const v = msg.v, me = v.players.find(p => p.id === v.me);
    if (!me) return joinScreen(v);
    const P = id => v.players.find(p => p.id === id), turn = P(v.turn), mine = v.turn === me.id;
    const first = n => esc(n.name);

    if (v.phase === 'lobby') return { kind: 'in', html: ticket(who(me) + mid(A.animal(me.animal, 220), h('You are in!')), fact('Waiting for the start')) };
    if (v.phase === 'over') {
      const rank = v.ranking.indexOf(me.id) + 1;
      return { kind: 'over', html: ticket(who(me) + mid(A.animal(me.animal, 220), h(rank === 1 ? 'You won!' : rank === 2 ? '2nd place' : rank === 3 ? '3rd place' : 'Place ' + rank)), fact('The trip is over')) };
    }
    if (me.hold) return { kind: 'hold', html: ticket(who(me) + mid('<div class="dim">' + A.animal(me.animal, 220) + '</div>', h('You are on hold'), note('The game goes on without you')), btn('I am back', { a: 'back' }, 'red')) };
    if (v.paused) {
      const by = P(v.paused.by);
      return { kind: 'paused', html: ticket(who(me) + mid('<svg class="bigpause" viewBox="0 0 100 100" aria-hidden="true"><rect x="22" y="10" width="20" height="80" fill="#15171a"/><rect x="58" y="10" width="20" height="80" fill="#15171a"/></svg>', h('Paused')),
        by && by.id === me.id ? btn('I am back', { a: 'resume' }, 'red') : fact(by ? first(by) + ' will start it again' : 'Back soon')) };
    }
    if (v.ask && v.ask.by !== me.id && !v.ask.yes.concat(v.ask.no).includes(me.id)) {
      const by = P(v.ask.by);
      return { kind: 'ask', timed: true, html: ticket(who(me) + mid(A.animal(by.animal, 210), h(first(by) + ' wants a pause')),
        btn('Pause', { a: 'pauseVote', yes: true }, 'red tall') + btn('Keep playing', { a: 'pauseVote', yes: false }, 'tall')) };
    }

    if (v.phase === 'packing') {
      const k = v.pack, n = k.rolls[me.id];
      if (!k.among.includes(me.id)) return { kind: 'tie', html: ticket(who(me, 1) + mid(A.animal(me.animal, 200), h('A tie!')), fact('They roll again')) };
      if (!n) return { kind: 'pack', timed: true, html: ticket(who(me, 1) + mid(say(k.tie ? 'A tie! Roll again' : 'Bag Packing Round'), rollBtn('Roll the dice')), fact('Tap to roll')) };
      return { kind: 'packed', html: ticket(who(me, 1) + mid(say('You rolled'), big(n)), fact('The highest number goes first')) };
    }
    if (v.phase === 'roll' && mine) {
      if (me.stuck) return { kind: 'roll', timed: true, html: ticket(who(me, 1) + mid(h('Stuck in ' + R.stops[me.pos].name), rollBtn('Roll the dice'), say('Tap to roll')), leave(me.pos)) };
      if (v.rolls > 0) return { kind: 'roll', timed: true, html: ticket(who(me, 1) + mid(h('First Class!'), rollBtn('Roll the dice again')), fact('Roll again')) };
      return { kind: 'roll', timed: true, html: ticket(who(me, 1) + mid(me.zone === 'end' ? say('No lying from here') : '', rollBtn('Roll the dice')), fact('Tap to roll')) };
    }
    if (v.phase === 'choose' && mine && v.real) {
      if (me.pos === 0) return { kind: 'choose', timed: true, html: ticket(who(me, 1) + mid(say('You rolled'), big(v.real)),
        btn('<span class="with">' + A.die(1, 62, '#ffffff', A.RED) + '<span>I got the Visa</span></span>', { a: 'visa' }, 'red tall') + btn('Stay in line', { a: 'stay' })) };
      return { kind: 'choose', timed: true, html: ticket(who(me, 1) + mid(say('You rolled'), '<div class="shown small">' + A.die(v.real, 150) + '</div>'),
        '<p class="need">What will you say?</p><div class="six">' + [1, 2, 3, 4, 5, 6].map(n =>
          '<button data-a=\'{"a":"say","n":' + n + '}\' aria-label="Say ' + n + (n === v.real ? ', your real roll' : '') + '">' + A.die(n, 88, n === v.real ? A.RED : A.INK) + '</button>').join('') + '</div>') };
    }
    if (v.phase === 'vote' && turn) {
      const k = v.vote, mine999 = k.votes[me.id];
      const claim = k.kind === 'delhi' ? mid(say(first(turn) + ' is in Delhi'), h('Is the visa real?'))
        : mid(say((mine ? 'You say' : first(turn) + ' says')), big(v.said), k.kind === 'visa' ? say('I got the Visa') : '');
      if (mine) return { kind: 'voted', html: ticket(who(me, 1) + claim, fact('They are voting')) };
      if (k.voters.includes(me.id)) {
        if (mine999 === undefined) return { kind: 'vote', timed: true, html: ticket(who(me, 1) + claim,
          btn('Believe', { a: 'vote', call: false }, 'tall') + btn('Call Triple Nine (999)', { a: 'vote', call: true }, 'red tall')) };
        return { kind: 'voted', html: ticket(who(me, 1) + claim, fact(mine999 ? 'You called 999' : 'You believe it')) };
      }
    }
    if (v.phase === 'playOn') {
      const k = v.vote, mine2 = k.votes[me.id];
      if (k.voters.includes(me.id) && mine2 === undefined) return { kind: 'playOn', timed: true, html: ticket(who(me) + mid(h('Play on?'), say('For 2nd and 3rd place')),
        btn('Play on', { a: 'vote', call: true }, 'red tall') + btn('Finish the game', { a: 'vote', call: false }, 'tall')) };
      return { kind: 'played', html: ticket(who(me) + mid(h('Play on?'), say('For 2nd and 3rd place')), fact(mine2 === undefined ? 'They are voting' : mine2 ? 'You said: play on' : 'You said: finish')) };
    }
    if (v.phase === 'reward' && v.targets) return rewardScreen(v, me);

    // Nothing to tap. While the host screen is still showing what happened, the phone keeps the old news.
    const m = v.phase === 'show' && calm ? Object.assign({}, me, calm) : me;
    const foot = fact(turn && !mine && (v.phase === 'roll' || v.phase === 'choose') ? first(turn) + '’s turn' : '&nbsp;');
    if (m.done) return { kind: 'done', html: ticket(who(me) + mid(A.animal(me.animal, 220), h('You are in Makkah')), fact(m.done === 1 ? 'You won!' : m.done === 2 ? '2nd place' : '3rd place')) };
    if (m.jail) return { kind: 'jail', html: ticket(who(me, 1) + mid('<div class="cell">' + A.animal(me.animal, 208) + bars + '</div>', h(m.pos ? 'Jail in ' + R.stops[m.pos].name : 'Dhaka Central Jail')), fact(turns(m.miss))) };
    if (m.miss > 0 && why === 'wrong') return { kind: 'wrong', html: ticket(who(me, 1) + mid('<div class="cell up">' + A.animal(me.animal, 206) + tape + '</div>', h('Wrong call!')), fact(turns(m.miss))) };
    if (m.miss > 0) return { kind: 'miss', html: ticket(who(me, 1) + mid('<div class="dim">' + A.animal(me.animal, 200) + '</div>', h(place(m.pos))), fact(turns(m.miss))) };
    if (m.stuck) return { kind: 'stuck', html: ticket(who(me, 1) + mid(A.animal(me.animal, 180), h('Stuck in ' + R.stops[m.pos].name)), leave(m.pos)) };
    return { kind: 'calm', html: ticket(who(me, 1) + mid(A.animal(me.animal, 200), h(place(m.pos))), foot) };
  }

  function joinScreen(v) {
    const free = msg.free || [];
    if (v.phase === 'over') return { kind: 'late', html: door(mid(h('The trip is over'), note('Ask your host for a new game.')), '') };
    if (!free.length) return { kind: 'full', html: door(mid(h('The game is full'), note('16 players are already in.')), '') };
    if (!free.includes(animal)) animal = free[Math.floor(Math.random() * free.length)];
    return { kind: 'join', html: door(
      mid('<button class="pick" data-do="animal">' + A.animal(animal, 236) + '<span>Tap to change</span></button>'),
      '<div class="field"><label for="name">Passenger</label><input id="name" type="text" maxlength="12" autocomplete="off" autocapitalize="words" placeholder="Your name"></div>' +
      '<button class="btn red" data-do="join">Join</button>') };
  }

  // Caught a liar: move up to 6 stops, forward or back, or stay
  function rewardScreen(v, me) {
    const can = v.targets, id = v.seq + ':' + me.pos;
    if (pickFor !== id) { pickFor = id; pick = 0; }
    const cell = n => {
      const ok = can.includes(n), on = n === pick;
      return n < 1 || n > R.MAKKAH ? '<span class="spot none"></span>'
        : '<button class="spot' + (on ? ' on' : '') + '"' + (ok ? ' data-do="spot" data-n="' + n + '" aria-label="Stop ' + n + ' ' + esc(R.stops[n].name) + '"' : ' disabled aria-label="Stop ' + n + ', closed"') + '>' + n + '</button>';
    };
    const row = from => '<div class="spots">' + [0, 1, 2, 3, 4, 5].map(i => cell(from + i)).join('') + '</div>';
    return { kind: 'reward', timed: true, html: ticket(
      who(me, 1) + mid(h('You caught a liar!'), '<div class="trip"><span>' + place(me.pos) + '</span>' + A.icon('down', 36) + '<b>' + (pick ? place(pick) : 'Pick a stop') + '</b></div>'),
      '<p class="label">Forward</p>' + row(me.pos + 1) + '<p class="label">Back</p>' + row(me.pos - 6) +
      (pick ? btn('Go to ' + esc(R.stops[pick].name), { a: 'go', to: pick }, 'red') : btn('Stay here', { a: 'go', to: 0 }))) };
  }

  /* ---------- drawing ---------- */
  function render() {
    const s = screen(), box = document.activeElement && document.activeElement.id === 'name';
    if (s.html !== lastHtml) {
      lastHtml = s.html;
      app.innerHTML = '<div class="ticket"><div class="time"><i></i></div>' + s.html + '</div>';
      const input = document.getElementById('name');
      if (input) { input.value = name; input.oninput = () => { name = input.value; }; if (box) input.focus(); }
      barKey = '';
    }
    if (s.kind !== lastKind) {                              // something new to tap: a small buzz
      if (s.timed && navigator.vibrate) navigator.vibrate(120);
      lastKind = s.kind;
    }
    app.firstChild.classList.remove('sent');
    tellBook(!!s.timed);
    app.classList.toggle('off', !!msg && line !== 'open');   // shows "Connecting again"
    // the time bar
    const bar = app.querySelector('.time'), fill = bar.firstChild;
    bar.hidden = !s.timed;
    if (s.timed && msg && msg.total) {
      const end = performance.now() + msg.left, k = s.kind + lastHtml.length;
      if (k !== barKey || Math.abs(end - barEnd) > 500) {
        barKey = k; barEnd = end;
        fill.style.transition = 'none'; fill.style.width = Math.max(0, Math.min(100, msg.left / msg.total * 100)) + '%';
        fill.getBoundingClientRect();
        fill.style.transition = 'width ' + Math.max(0, msg.left) + 'ms linear'; fill.style.width = '0%';
      }
    }
  }

  // Remember why I miss turns, and how I was before the host screen started to show the news
  function learn(v) {
    const me = v.players.find(p => p.id === v.me); if (!me) return;
    for (const e of v.events) {
      if (e.i <= seen) continue;
      if (e.type === 'wrong' && e.callers.includes(me.id)) why = 'wrong';
      if ((e.type === 'rest' || e.type === 'jailed') && e.p === me.id) why = e.type;
    }
    seen = v.seq;
    if (!me.miss) why = '';
    if (v.phase !== 'show') calm = { pos: me.pos, jail: me.jail, miss: me.miss, stuck: me.stuck, done: me.done };
  }

  /* ---------- the rulebook, on top of the game ---------- */
  // The game goes on under the book. The Play button in the book and the back button of the phone close it.
  const shelf = document.getElementById('book'), reading = () => shelf.classList.contains('open');
  let waits = false, told = null;
  function book(open) {
    if (open === reading()) return;
    if (open && !shelf.firstChild) { shelf.innerHTML = '<iframe src="rules.html" title="Rulebook"></iframe>'; shelf.firstChild.onload = () => { told = null; tellBook(waits); }; }
    shelf.classList.toggle('open', open); shelf.inert = !open; app.inert = open;
    if (open) { history.pushState({ book: 1 }, ''); shelf.firstChild.focus(); }
  }
  // The game waits for a tap from me? Then the book says so.
  function tellBook(now) {
    waits = now;
    if (!shelf.firstChild || told === now) return;
    told = now; shelf.firstChild.contentWindow.postMessage(now ? 'wt.wait' : 'wt.calm', '*');
  }
  addEventListener('popstate', () => book(false));
  addEventListener('message', e => { const f = shelf.firstChild; if (f && e.source === f.contentWindow && e.data === 'wt.play' && reading()) { book(false); history.back(); } });

  /* ---------- taps ---------- */
  const send = m => net && net.send(Object.assign({ key }, m));
  app.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    keepAwake();
    if (b.dataset.do === 'book') return book(true);
    if (b.dataset.do === 'animal') {
      const free = (msg && msg.free) || A.names;
      animal = free[(free.indexOf(animal) + 1) % free.length]; lastHtml = ''; return render();
    }
    if (b.dataset.do === 'join') {
      const n = name.trim().slice(0, 12);
      if (!n) { const i = document.getElementById('name'); i.focus(); i.classList.add('empty'); return; }
      store.set('name', n); store.set('animal', animal); store.set('last', CODE);      // the rulebook finds the way back with it
      send({ t: 'join', name: n, animal });
    } else if (b.dataset.do === 'spot') {
      const n = +b.dataset.n; pick = pick === n ? 0 : n; return render();
    } else if (b.dataset.a) send({ t: 'act', a: JSON.parse(b.dataset.a) });
    app.firstChild.classList.add('sent');                   // no double taps
    setTimeout(() => app.firstChild && app.firstChild.classList.remove('sent'), 1500);
  });
  app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'name') app.querySelector('[data-do=join]').click(); });

  // Keep the phone screen on during the game, where the browser lets us
  let lock = null;
  function keepAwake() {
    if (lock || !navigator.wakeLock) return;
    navigator.wakeLock.request('screen').then(l => { lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => {});
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { keepAwake(); send({ t: 'hello' }); } });

  /* ---------- go ---------- */
  render();
  if (CODE) {
    net = Net.join(CODE, {
      state(s) { line = s; if (s === 'open') return send({ t: 'hello' }); if (s === 'nogame') msg = null; render(); },
      message(m) { if (m && m.t === 'view') { msg = m; learn(m.v); render(); } else send({ t: 'hello' }); },
    }, LOCAL);
    send({ t: 'hello' });
    setInterval(() => send({ t: 'hello' }), 2500);            // "I am still here"
    setTimeout(() => { slow = true; if (!msg) render(); }, 10000);
  }
  window.Phone = { key };
})();
