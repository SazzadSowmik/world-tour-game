/* World Tour: the host screen. This is the big shared screen (a laptop, maybe plugged into a TV).
   It runs the rules, talks to the phones, and shows the map and the fun.
   Parts: 1 the game and the phones, 2 the map, 3 the tickets and panels, 4 showing what happens, 5 lobby and menu. */
(function () {
  'use strict';
  const R = Route, A = Art, M = WorldMap, INK = '#15171a', RED = '#cf2f16', GOOD = '#17803f', GOLD = '#efb92f', MUTE = '#555c63';
  const q = new URLSearchParams(location.search);
  const LOCAL = q.has('local'), SPEED = Math.max(1, +q.get('speed') || 1);      // ?speed=20 makes a fast game, for testing
  const clock = () => Date.now() * SPEED;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const put = (el, html) => { if (el._html !== html) { el._html = html; el.innerHTML = html; } };
  const ROBOTS = ['Babu', 'Mou', 'Tuli', 'Rana', 'Nila', 'Joy', 'Mitu', 'Sagor', 'Poly', 'Shuvo', 'Lima', 'Kajol', 'Ripa', 'Tareq', 'Bithi', 'Emon'];

  // The login of the connection helper (see net.js). It comes once in a private link, #helper=name:password, and then
  // stays only in this browser. The part after # is never sent to any server, and we take it out of the address.
  const HELPER = 'wt.helper';
  function learnHelper() {
    const m = /^#helper=([^:]+):(.+)$/.exec(location.hash); if (!m) return false;
    try { localStorage.setItem(HELPER, JSON.stringify({ username: decodeURIComponent(m[1]), credential: decodeURIComponent(m[2]) })); } catch (e) { /* storage is off */ }
    history.replaceState(null, '', location.pathname + location.search);
    return true;
  }
  learnHelper(); addEventListener('hashchange', () => { if (learnHelper()) location.reload(); });
  let helper = null; try { helper = JSON.parse(localStorage.getItem(HELPER)); } catch (e) { /* none */ }

  /* ================= 1. the game and the phones ================= */
  const SAVE = 'wt.host';
  let code, seats = {}, nextId = 0, game, bots, net, line = 'connecting';
  const links = {};                                   // phone key -> its connection

  // Robots wait a little before they tap, like people do
  const think = phase => (phase === 'vote' ? 1200 + Math.random() * 4500 : phase === 'choose' || phase === 'reward' ? 1500 + Math.random() * 2500 : 700 + Math.random() * 1400);

  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(SAVE)); } catch (e) { /* nothing saved */ }
    if (s && s.state && Date.now() - s.saved < 12 * 3600e3) {         // go on with the saved game
      code = s.code; seats = s.seats || {}; nextId = s.nextId || 0;
      game = Rules.load(s.state);
      if (s.stops !== R.MAKKAH) {                                      // the road has other stops now: same friends, new trip
        const old = game.G.players.filter(p => !p.gone); game = Rules.create();
        old.forEach(p => game.join(p.id, p.name, p.animal, p.bot));
      }
      const G = game.G, shift = clock() - s.at;                        // the time stood still while the page was closed
      if (!G.secs) G.events = [];                                      // saved by an older version: its news looks different
      if (G.deadline) G.deadline += shift;
      if (G.paused) G.paused.at += shift;
      if (G.ask) G.ask.until += shift;
    } else { code = Net.code(); seats = {}; nextId = 0; game = Rules.create(); }
    bots = Bots.create(game, { think });
  }
  function save() {
    try { localStorage.setItem(SAVE, JSON.stringify({ code, seats, nextId, stops: R.MAKKAH, at: clock(), saved: Date.now(), state: game.save() })); } catch (e) { /* storage is off */ }
  }
  const freeAnimals = () => A.names.filter(n => !game.G.players.some(p => p.animal === n));

  // Tell one phone what it may know
  function tell(key) {
    const conn = links[key]; if (!conn) return;
    const G = game.G;
    if (seats[key] && !G.players.some(p => p.id === seats[key])) delete seats[key];        // taken out in the lobby
    const id = seats[key], v = game.view(id), now = clock();
    v.events = v.events.slice(-12);
    const asking = G.ask && id && G.ask.by !== id && !G.ask.yes.concat(G.ask.no).includes(id);
    const total = asking ? Rules.SECS.pauseAsk : G.secs || 0;
    const left = asking ? G.ask.until - now : G.deadline ? G.deadline - now : 0;
    net.send(conn, { t: 'view', v, left: Math.max(0, left) / SPEED, total: total * 1000 / SPEED, free: freeAnimals() });
  }
  const tellAll = () => Object.keys(links).forEach(tell);

  function fromPhone(conn, m) {
    if (!m || typeof m.key !== 'string' || m.key.length > 40) return;
    links[m.key] = conn;
    const id = seats[m.key];
    if (m.t === 'join' && !id) {
      const name = String(m.name || '').replace(/\s+/g, ' ').trim().slice(0, 12), free = freeAnimals();
      if (name && free.length && game.join('p' + (++nextId), name, free.includes(m.animal) ? m.animal : free[0])) { seats[m.key] = 'p' + nextId; return changed(); }
    } else if (m.t === 'act' && id && m.a && typeof m.a === 'object') {
      const before = mark(); game.act(id, m.a, clock());
      if (mark() !== before) return changed();
    }
    tell(m.key);
  }

  // A cheap way to see if anything in the game changed
  function mark() {
    const G = game.G, n = o => (o ? Object.keys(o).length : 0);
    return [G.phase, G.seq, G.deadline, G.turn, G.players.length, G.players.filter(p => p.hold).length, n(G.vote && G.vote.votes), n(G.pack && G.pack.rolls),
      n(G.reward && G.reward.picks), G.paused ? 1 : 0, G.ask ? G.ask.yes.length + G.ask.no.length + 1 : 0].join('|');
  }
  function changed() { save(); tellAll(); sync(); }

  function beat() {                                   // a few times a second
    const before = mark(), now = clock();
    bots.step(now); game.tick(now);
    if (mark() !== before) changed();
    timers();
  }

  /* ================= 2. the map ================= */
  // Where each stop is on the flat world map
  const BX = [], BY = [], px = lon => (lon + 134) / 298 * M.W, py = lat => (77.5 - lat) / 135 * M.H;
  for (let n = 1; n <= R.MAKKAH; n++) { BX[n] = px(R.stops[n].lon); BY[n] = py(R.stops[n].lat); }
  const tone = n => { const s = R.special[n]; return s ? (s.to > n ? GOOD : RED) : n === R.DELHI ? GOLD : '#ffffff'; };
  const place = n => (n ? n + ' ' + R.stops[n].name : 'Visa line');

  const FIT = [612, 78, 1438, 862], FREE = [548, 6, 1508, 934];       // where the road goes; the tickets cover the rest
  const INFO = [1444, 24, 1512, 94];                                      // the i button: nothing of the road goes under it
  const SR = 20, FONT = 23, DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  const hit = (b, list) => list.reduce((s, c) => s + Math.max(0, Math.min(b[2], c[2]) - Math.max(b[0], c[0])) * Math.max(0, Math.min(b[3], c[3]) - Math.max(b[1], c[1])), 0);
  const outside = b => (b[0] < FREE[0] || b[2] > FREE[2] || b[1] < FREE[1] || b[3] > FREE[3] ? 1e6 : 0);
  const at2 = (x, y, k, inner) => '<g transform="translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ') scale(' + k.toFixed(3) + ')">' + inner + '</g>';
  const word = (x, y, t, size, fill, weight) => '<text x="' + x.toFixed(0) + '" y="' + y.toFixed(0) + '" font-size="' + size + '" font-weight="' + (weight || 600) + '" fill="' + (fill || INK) + '">' + t + '</text>';

  // The small sign next to a special stop: the dice to leave, or where the jump goes
  function sign(n) {
    const s = R.special[n], box = (w, c) => '<rect width="' + w + '" height="33" rx="7" fill="' + c + '"/>';
    if (n === R.DELHI) return { w: 134, svg: box(134, GOLD) + '<text x="67" y="24" text-anchor="middle" font-size="21" font-weight="600" fill="' + INK + '">Real visa</text>' };
    if (n === R.LAST + 1) return { w: 212, h: 62, svg: '<rect width="212" height="62" rx="8" fill="' + INK + '"/>' + word(12, 25, 'Arriving in Makkah', 20, '#ffffff', 700) + word(12, 49, 'No lying from here', 20, '#ffffff', 500) };
    if (!s) return null;
    if (s.to) { const w = s.to > 99 ? 108 : 94; return { w, svg: box(w, tone(n)) + '<g color="#ffffff" transform="translate(5 5) scale(0.95)">' + A.ICON[s.to > n ? 'ladder' : 'down'] + '</g>' + word(34, 24, 'to ' + s.to, 21, '#ffffff', 700) }; }
    if (!s.exit) return { w: 106, svg: box(106, RED) + '<g color="#ffffff" transform="translate(6 5) scale(0.95)">' + A.ICON.lock + '</g>' + word(34, 24, '1 turn', 21, '#ffffff', 700) };
    const w = s.exit.length * 31 + 40;
    return { w, svg: box(w, RED) + '<g color="#ffffff" transform="translate(6 5) scale(0.95)">' + A.ICON.lock + '</g>' + s.exit.map((e, i) => at2(33 + i * 31, 3.5, 0.26, A.dieShapes(e, '#ffffff', RED))).join('') };
  }

  // The zoom is about the same everywhere. ZOOM is what we want, MAX is the closest.
  // The last stops before Makkah are close together, so there the camera goes nearer.
  const ZOOM = 3.2, max = from => (from >= R.LAST ? 6.5 : 4);
  const zoomFor = (from, to) => {
    const x = BX.slice(from, to + 1), y = BY.slice(from, to + 1);
    return Math.min(max(from), (FIT[2] - FIT[0]) / Math.max(1, Math.max(...x) - Math.min(...x)), (FIT[3] - FIT[1]) / Math.max(1, Math.max(...y) - Math.min(...y)));
  };

  // One camera for a part of the road: fits the stops from..to on the screen, pushes them apart,
  // and finds free places for the names, the signs and the pictures.
  // With `only` (a jump, for example) it shows just these stops, and the others are small dots.
  function layout(from, to, only) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9;
    for (let n = from; n <= to; n++) if (!only || only.includes(n)) { a = Math.min(a, BX[n]); b = Math.max(b, BX[n]); c = Math.min(c, BY[n]); d = Math.max(d, BY[n]); }
    const K = Math.min((FIT[2] - FIT[0]) / Math.max(b - a, 60), (FIT[3] - FIT[1]) / Math.max(d - c, 60), max(from));
    const X0 = (a + b) / 2 - (FIT[0] + FIT[2]) / 2 / K, Y0 = (c + d) / 2 - (FIT[1] + FIT[3]) / 2 / K;
    const sx = x => (x - X0) * K, sy = y => (y - Y0) * K, P = [], at = {};
    for (let n = 1; n <= R.MAKKAH; n++) {
      const X = sx(BX[n]), Y = sy(BY[n]), near = only ? only.includes(n) : n >= from && n <= to;
      if (near || (X > -20 && X < 1940 && Y > -20 && Y < 960)) P.push(at[n] = { no: n, X, Y, tx: X, ty: Y, near, at: n, name: R.stops[n].name });
    }
    const N = P.filter(s => s.near), gap = SR * 2 + 22;
    for (let i = 0; i < 3000; i++) {                  // push the stops apart until no two touch
      for (let m = 0; m < N.length; m++) for (let n = m + 1; n < N.length; n++) {
        const p = N[m], s = N[n], dx = s.X - p.X, dy = s.Y - p.Y, l = Math.hypot(dx, dy) || 0.01;
        if (l < gap) { const f = (gap - l) / 2 / l; p.X -= dx * f; p.Y -= dy * f; s.X += dx * f; s.Y += dy * f; }
      }
      for (const s of N) {
        if (i < 2700) { s.X += (s.tx - s.X) * 0.03; s.Y += (s.ty - s.Y) * 0.03; }
        s.X = Math.min(FREE[2] - SR - 8, Math.max(FREE[0] + SR + 8, s.X)); s.Y = Math.min(FREE[3] - SR - 8, Math.max(FREE[1] + SR + 8, s.Y));
        const dx = s.X - (INFO[0] - SR - 6), dy = INFO[3] + SR + 6 - s.Y;             // not under the i button: go left or down, the shorter way
        if (dx > 0 && dy > 0) { if (dx < dy) s.X -= dx; else s.Y += dy; }
      }
    }
    const G = n => at[n] || { X: sx(BX[n]), Y: sy(BY[n]) };
    const box = P.map(s => { const r = s.near ? SR + 3 : 12; return [s.X - r, s.Y - r, s.X + r, s.Y + r]; }).concat([INFO]), hard = box.slice(), soft = [], road = [];
    for (let n = from; n < to; n++) { const p = G(n), s = G(n + 1); for (let i = 0.04; i < 1; i += 0.04) road.push([p.X + (s.X - p.X) * i, p.Y + (s.Y - p.Y) * i]); }
    const cross = b => road.filter(s => s[0] > b[0] - 4 && s[0] < b[2] + 4 && s[1] > b[1] - 3 && s[1] < b[3] + 3).length;
    const far = (b, s) => Math.hypot(Math.max(b[0] - s.X, 0, s.X - b[2]), Math.max(b[1] - s.Y, 0, s.Y - b[3]));

    // keep the road free where "Kadina Phase" is written
    if (at[5] && at[6] && at[5].near && at[6].near) {
      const [l, r] = at[5].X < at[6].X ? [at[5], at[6]] : [at[6], at[5]], d = Math.hypot(r.X - l.X, r.Y - l.Y) || 1, ux = (r.X - l.X) / d, uy = (r.Y - l.Y) / d;
      for (let i = -58; i <= 58; i += 14.5) { const x = (l.X + r.X) / 2 + ux * i + uy * 18, y = (l.Y + r.Y) / 2 + uy * i - ux * 18; box.push([x - 11, y - 11, x + 11, y + 11]); }
    }
    // names and signs, the stops with a sign first
    let names = '';
    N.map(s => [s, sign(s.no)]).sort((p, s) => (s[1] ? 1 : 0) - (p[1] ? 1 : 0)).forEach(([s, tag]) => {
      const tw = s.name.length * FONT * 0.57 + 6, tail = tag ? tag.w + 4 : 0;
      const th = tag && tag.h || 33, shapes = tail ? [[tw + tail + 6, th + 1, 0], [Math.max(tw, tail), th + 35, 1]] : [[tw, 32, 0]];
      let z;
      for (const [w, h, under] of shapes) for (const g of [5, 12, 22, 36, 54, 76]) for (const [ax, ay] of DIRS) {
        const l = SR + g, x = ax > 0 ? s.X + (ay ? l * 0.6 : l) : ax < 0 ? s.X - (ay ? l * 0.6 : l) - w : s.X - w / 2;
        const y = ay > 0 ? s.Y + l - (ax ? 8 : 0) : ay < 0 ? s.Y - l - h + (ax ? 8 : 0) : s.Y - h / 2, bb = [x, y, x + w, y + h];
        const cost = hit(bb, box) * 6 + cross(bb) * 60 + g * 5 + under * 20 + N.reduce((v, p) => v + (p !== s && far(bb, p) < far(bb, s) + 2 ? 2200 : 0), 0) + outside(bb);
        if (!z || cost < z.cost) z = { cost, bb, under };
      }
      box.push(z.bb); soft.push(z.bb);
      const [x, y] = z.bb;
      names += '<text class="halo" x="' + (x + 3).toFixed(0) + '" y="' + (y + 24).toFixed(0) + '" font-size="' + FONT + '" fill="' + INK + '">' + esc(s.name) + '</text>';
      if (tag) names += at2(z.under ? x : x + tw + 4, z.under ? y + 33 : y + 1, 1, tag.svg);
    });

    // small names for the other cities in view, where there is room
    let around = '';
    for (const s of P) {
      if (only || s.near || s.X < FREE[0] || s.X > FREE[2] || s.Y < FREE[1] || s.Y > FREE[3]) continue;
      const w = s.name.length * 9.4 + 4, h = 20;
      const z = [[13, -h / 2], [-13 - w, -h / 2], [-w / 2, 12], [-w / 2, -12 - h]].map(([x, y]) => [s.X + x, s.Y + y, s.X + x + w, s.Y + y + h]).find(bb => !hit(bb, box) && !cross(bb) && !outside(bb));
      if (!z) continue;
      box.push(z); around += '<text class="halo" x="' + (z[0] + 2).toFixed(0) + '" y="' + (z[1] + 16).toFixed(0) + '" font-size="17" fill="' + MUTE + '">' + esc(s.name) + '</text>';
    }

    // pictures of places, where there is room
    let art = '';
    const size = Math.min(1.3, Math.max(0.6, K / 2.7));
    for (const [name, w0, lon, lat] of PLACES) {
      const X = sx(px(lon)), Y = sy(py(lat)), w = w0 * size, h = w * A.PICS[name][1] / A.PICS[name][0];
      if (X < FREE[0] - 30 || X > FREE[2] + 30 || Y < -30 || Y > 970) continue;
      let z;
      for (let r = 0; r <= 168; r += 12) for (let i = 0; i < (r ? 16 : 1); i++) {
        const x = X + r * Math.cos(i * Math.PI / 8) - w / 2, y = Y + r * Math.sin(i * Math.PI / 8) - h / 2, bb = [x - 5, y - 5, x + w + 5, y + h + 5];
        const cost = hit(bb, box) * 4 + cross(bb) * 300 + r * 3 + outside(bb);
        if (!z || cost < z.cost) z = { cost, bb, x, y };
      }
      if (z.cost < 1100) { box.push(z.bb); art += at2(z.x, z.y, w / A.PICS[name][0], A.pic(name)); }
    }

    // the stops, and the faraway road as white dots
    const seg = (m, n) => { const p = G(m), s = G(n); return 'M' + p.X.toFixed(0) + ' ' + p.Y.toFixed(0) + 'L' + s.X.toFixed(0) + ' ' + s.Y.toFixed(0); };
    let dots = '', stops = '';
    for (let n = 1; n < R.MAKKAH; n++) if ((n < from || n >= to) && (at[n] || at[n + 1])) dots += seg(n, n + 1);
    for (const s of P) {
      const c = tone(s.no), dark = c === '#ffffff' || c === GOLD;
      stops += s.near ? '<circle cx="' + s.X.toFixed(0) + '" cy="' + s.Y.toFixed(0) + '" r="' + SR + '" fill="' + c + '" stroke="' + (dark ? INK : '#ffffff') + '" stroke-width="4"/>' +
        '<text x="' + s.X.toFixed(0) + '" y="' + (s.Y + 7.5).toFixed(0) + '" text-anchor="middle" font-size="' + (s.no > 99 ? 18 : 22) + '" font-weight="700" fill="' + (dark ? INK : '#ffffff') + '">' + s.no + '</text>'
        : '<circle cx="' + s.X.toFixed(0) + '" cy="' + s.Y.toFixed(0) + '" r="9" fill="' + c + '" stroke="#6b737a" stroke-width="3"/>';
    }
    let kadina = '';                                   // only small words on the road
    if (at[5] && at[6] && at[5].near && at[6].near) {
      const [l, r] = at[5].X < at[6].X ? [at[5], at[6]] : [at[6], at[5]];
      kadina = '<text class="halo" transform="translate(' + ((l.X + r.X) / 2).toFixed(0) + ' ' + ((l.Y + r.Y) / 2).toFixed(0) + ') rotate(' + (Math.atan2(r.Y - l.Y, r.X - l.X) * 180 / Math.PI).toFixed(1) + ')" y="-12" text-anchor="middle" font-size="15" fill="' + MUTE + '">Kadina Phase</text>';
    }
    return { from, to, only, K, X0, Y0, at, G, hard, soft, cross, seg, names: around + names, art, dots, stops, kadina };
  }

  // A ladder (green) or a jump back (red) between two stops
  function jumpCurve(a, b) {
    const p = L.G(a), s = L.G(b), bend = 0.22, c = [(p.X + s.X) / 2 + (s.Y - p.Y) * bend, (p.Y + s.Y) / 2 - (s.X - p.X) * bend];
    return { c, on: u => [(1 - u) ** 2 * p.X + 2 * u * (1 - u) * c[0] + u * u * s.X, (1 - u) ** 2 * p.Y + 2 * u * (1 - u) * c[1] + u * u * s.Y] };
  }
  function jumpLine(a, b) {
    const p = L.G(a), s = L.G(b), { c, on } = jumpCurve(a, b);
    if (b < a) {
      const dd = 'M' + on(0.05).map(v => v.toFixed(0)).join(' ') + 'Q' + c.map(v => v.toFixed(0)).join(' ') + ' ' + on(0.95).map(v => v.toFixed(0)).join(' ');
      return '<path d="' + dd + '" fill="none" stroke="#ffffff" stroke-width="22" stroke-linecap="round"/><path d="' + dd + '" fill="none" stroke="' + RED + '" stroke-width="11" stroke-linecap="round" stroke-dasharray="1 22"/>';
    }
    const off = (u, w) => { const e = on(u), f = on(u + 0.001), l = Math.hypot(f[0] - e[0], f[1] - e[1]) || 1; return (e[0] - (f[1] - e[1]) / l * w).toFixed(1) + ' ' + (e[1] + (f[0] - e[0]) / l * w).toFixed(1); };
    const rail = [15, -15].map(w => Array.from({ length: 41 }, (_, i) => (i ? 'L' : 'M') + off(0.04 + 0.92 * i / 40, w)).join('')).join('');
    const steps = Math.max(4, Math.round(Math.hypot(s.X - p.X, s.Y - p.Y) / 34));
    const rung = Array.from({ length: steps }, (_, i) => { const u = 0.06 + 0.88 * i / (steps - 1); return 'M' + off(u, 15) + 'L' + off(u, -15); }).join('');
    return '<g fill="none" stroke-linecap="round"><path d="' + rail + '" stroke="#ffffff" stroke-width="17"/><path d="' + rung + '" stroke="#ffffff" stroke-width="15"/><path d="' + rail + '" stroke="' + GOOD + '" stroke-width="8"/><path d="' + rung + '" stroke="' + GOOD + '" stroke-width="6"/></g>';
  }

  let L = null, moving = 0, lit = null;               // the camera now, a camera move in progress, a jump to light up
  function setCamera(from, to, only) {
    from = Math.max(1, from); to = Math.min(R.MAKKAH, to);
    if (L && L.from === from && L.to === to && String(L.only) === String(only)) return;
    const first = !L;
    L = layout(from, to, only);
    const land = $('land');
    land.style.setProperty('--k', L.K);
    land.style.transform = 'translate(' + (-L.X0 * L.K).toFixed(1) + 'px,' + (-L.Y0 * L.K).toFixed(1) + 'px) scale(' + L.K.toFixed(4) + ')';
    $('camera').setAttribute('x', L.X0); $('camera').setAttribute('y', L.Y0);
    $('camera').setAttribute('width', 1920 / L.K); $('camera').setAttribute('height', 940 / L.K);
    clearTimeout(moving); moving = 0;
    if (first) return;
    $('over').classList.add('fade');                  // the land glides, the names and stops fade over
    moving = setTimeout(() => { moving = 0; drawRoad(); drawBeasts(); $('over').classList.remove('fade'); }, 620);
  }
  function world() {                                  // the whole world, behind the lobby
    L = null; clearTimeout(moving); moving = 0;
    $('land').style.setProperty('--k', 1.23); $('land').style.transform = 'translate(-176px,0px) scale(1.23)';
  }
  // Always 1 stop back and the next 6 (one roll). Then as many more as fit without zooming out:
  // up to 17 ahead, the farthest move in one turn (6 + 6 + 5).
  function range(pos) {
    if (pos > R.LAST) return [R.LAST, R.MAKKAH];
    let a = Math.max(1, pos - 1), b = Math.min(R.MAKKAH, Math.max(1, pos) + 6);
    const z = Math.min(ZOOM, zoomFor(a, b));
    while (b < Math.min(R.MAKKAH, pos + 17) && zoomFor(a, b + 1) >= z) b++;
    while (a > Math.max(1, pos - 3) && zoomFor(a - 1, b) >= z) a--;
    return [a, b];
  }
  function aim(pos) {
    if (pos > R.LAST) return setCamera(R.LAST, R.MAKKAH);
    const a = Math.max(1, pos - 1), b = Math.min(R.MAKKAH, Math.max(1, pos) + 6);
    if (L && !L.only && L.from <= a && L.to >= b && L.K >= Math.min(ZOOM, zoomFor(a, b)) * 0.97) return;
    setCamera(...range(pos));
  }
  // Make sure these stops are on the screen. For a long jump the camera goes far away for a moment.
  function reveal(list) {
    list = list.filter(n => n >= 1);
    if (!list.length || list.every(n => L.at[n] && L.at[n].near)) return;
    const lo = Math.min(...list), hi = Math.max(...list);
    if (hi - lo <= 7) setCamera(...range(lo));
    else setCamera(lo, hi, list.flatMap(n => [n - 1, n, n + 1]).filter((n, i, a) => n >= 1 && n <= R.MAKKAH && a.indexOf(n) === i));
  }

  function drawLand() {
    $('land').innerHTML = '<svg width="' + M.W + '" height="' + M.H + '" viewBox="0 0 ' + M.W + ' ' + M.H + '" aria-hidden="true"><g class="shade">' +
      M.land.map(l => '<path d="' + l[2] + '"/>').join('') + '</g><g class="lands">' + M.land.map(l => '<path d="' + l[2] + '" fill="' + M.colors[l[0]] + '"/>').join('') + '</g></svg>';
    const route = 'M' + BX.slice(1).map((x, i) => x.toFixed(0) + ' ' + BY[i + 1].toFixed(0)).join('L');
    $('mini').innerHTML = '<svg viewBox="0 20 1848 850" role="img" aria-label="The whole trip on the world map">' + M.small.map((d, i) => '<path d="' + d + '" fill="' + M.colors[i] + '"/>').join('') +
      '<path d="' + route + '" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linejoin="round" opacity="0.6"/>' +
      Object.keys(R.special).map(n => '<circle cx="' + BX[n].toFixed(0) + '" cy="' + BY[n].toFixed(0) + '" r="' + (+n === R.SAHARA ? 34 : 19) + '" fill="' + tone(+n) + '" stroke="#ffffff" stroke-width="6"/>').join('') +
      '<circle cx="' + BX[R.DELHI].toFixed(0) + '" cy="' + BY[R.DELHI].toFixed(0) + '" r="19" fill="' + GOLD + '" stroke="#ffffff" stroke-width="6"/><rect id="camera" fill="none" stroke="' + INK + '" stroke-width="15"/></svg>';
  }

  // The road near the players: black where the player has been, dashes ahead
  function drawRoad() {
    if (!L || moving) return;
    const here = focusPos();
    let done = '', next = '';
    for (let n = L.from; n < L.to; n++) if (n < here) done += L.seg(n, n + 1); else next += L.seg(n, n + 1);
    let extra = '';
    if (lit) {
      if (lit.ring && L.at[lit.ring]) extra += '<circle class="ring" cx="' + L.at[lit.ring].X.toFixed(0) + '" cy="' + L.at[lit.ring].Y.toFixed(0) + '" r="' + (SR + 9) + '" fill="none" stroke="' + INK + '" stroke-width="6" stroke-dasharray="9 7"/>';
      if (lit.jump) extra += jumpLine(lit.jump[0], lit.jump[1]);
    }
    put($('draw'), '<path d="' + L.dots + '" fill="none" stroke="#ffffff" stroke-width="5" stroke-linecap="round" stroke-dasharray="2 13"/>' + L.art +
      '<path d="' + done + next + '" fill="none" stroke="#ffffff" stroke-width="16" stroke-linejoin="round" stroke-linecap="round"/><path d="' + done + '" fill="none" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="' + next + '" fill="none" stroke="' + INK + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="18 14"/>' + extra + L.kadina + L.stops + L.names);
  }

  // The animals on the map. Each one stands right next to its stop, on the side with the most room.
  const beasts = {};
  function drawBeasts() {
    if (!L || moving || !S) return;
    const taken = [], turn = focus, list = S.players.slice().sort((a, b) => (b.id === turn) - (a.id === turn));
    for (const p of list) {
      let el = beasts[p.id];
      if (!el) { el = beasts[p.id] = document.createElement('div'); el.innerHTML = A.animal(p.animal, 60); $('beasts').appendChild(el); }
      const d = D[p.id], s = d && d.pos ? L.at[d.pos] : null, big = p.id === turn, r = big ? 38 : 28;
      el.className = 'beast' + (big ? ' big' : '') + (s ? '' : ' away') + (d && d.hold ? ' hold' : '') + (d && d.jail ? ' jail' : '');
      if (!s) continue;
      const R0 = s.near ? SR : 9;
      let z;
      for (const g of [0, 10, 22, 36, 52, 70, 90]) for (let i = 0; i < 24; i++) {
        const l = R0 + r - 8 + g, x = s.X + l * Math.cos(i * Math.PI / 12), y = s.Y + l * Math.sin(i * Math.PI / 12), bb = [x - r, y - r, x + r, y + r];
        const cost = hit(bb, L.hard) * 8 + hit(bb, L.soft) * 1.5 + hit(bb, taken) * 8 + L.cross(bb) * 12 + g * 45 + outside(bb);
        if (!z || cost < z.cost) z = { cost, x, y, bb };
      }
      taken.push(z.bb);
      const was = el.at; el.at = { x: z.x, y: z.y, L };
      el.style.transform = 'translate(' + z.x.toFixed(0) + 'px,' + z.y.toFixed(0) + 'px)';
      if (trip && trip.id === p.id) { const t = trip; trip = null; travel(el, t, was && was.L === L ? was : null); }
    }
    Object.keys(beasts).forEach(id => { if (!S.players.some(p => p.id === id)) { beasts[id].remove(); delete beasts[id]; } });
  }

  // Sounds for the things that happen. A very fast test game is silent.
  const sound = (name, n) => { if (SPEED <= 8) Sound.play(name, n); };
  const HEAR = { rolled: 'dice', packed: 'dice', trap: 'stuck', stuck: 'stuck', rest: 'stuck', tooFar: 'stuck', jailed: 'jail', visa: 'visa', stamped: 'visa', extraTry: 'first', cancel: 'caught', arriving: 'arrive', win: 'win' };
  function hear(e) {
    if (e.type === 'voted') { if (e.enough) { sound('siren'); setTimeout(() => sound(e.lie ? 'caught' : 'honest'), 1500 / SPEED); } }
    else if (HEAR[e.type]) sound(HEAR[e.type]);
  }
  // Sounds while people decide: a vote starts, somebody calls 999 or believes, somebody may roll again
  let heard = {};
  function hearLive() {
    const v = S.vote, now = { at: S.phase + S.deadline, calls: v ? v.voters.filter(id => v.votes[id] === true).length : 0, taps: v ? Object.keys(v.votes).length : 0 };
    if (now.at !== heard.at) { if (S.phase === 'vote' || S.phase === 'playOn' || S.phase === 'reward') sound('ask'); else if (S.phase === 'roll') sound(S.rolls ? 'first' : 'tap'); }
    else if (S.phase === 'vote' && now.calls > heard.calls) sound('call'); else if (now.taps > heard.taps) sound('tap');
    heard = now;
  }

  // An animal on its way. trip = { id, from, to, how }; it waits here until the camera stands still.
  // how: hop (from stop to stop, forward or back), climb (a ladder), slide (a jump back), enter (from the visa line to Dhaka)
  let trip = null;
  const STILL = SPEED > 8 || matchMedia('(prefers-reduced-motion: reduce)').matches;      // no moving pictures
  function travel(el, t, was) {
    if (STILL || !el.animate) return;
    const at = n => { const s = L.G(n); return [s.X, s.Y - 8]; }, end = [el.at.x, el.at.y], frames = [], lands = [];
    const add = ([x, y], more, easing) => frames.push({ transform: 'translate(' + x.toFixed(0) + 'px,' + y.toFixed(0) + 'px)' + (more || ''), easing: easing || 'linear' });
    let ms;
    if (t.how === 'climb' || t.how === 'slide') {
      const { on } = jumpCurve(t.from, t.to), up = t.how === 'climb', n = up ? 16 : 10;
      ms = up ? 2700 : 1700;
      for (let i = 0; i <= n; i++) { const u = up ? i / n : (i / n) ** 1.6; add(on(0.02 + 0.96 * u), up ? ' rotate(' + (i % 2 ? 8 : -8) + 'deg)' : ' rotate(' + (-24 * Math.sin(Math.PI * i / n)).toFixed(0) + 'deg)'); }
      add(end);
    } else {
      let stops = [];
      if (t.how === 'enter') { const a = [t.x, 960], b = at(1); stops = [1, 2, 3, 4].map(i => [a[0] + (b[0] - a[0]) * i / 5, a[1] + (b[1] - a[1]) * i / 5]); }
      else {
        const dir = t.to > t.from ? 1 : -1; for (let n = t.from + dir; n !== t.to; n += dir) stops.push(at(n));
        const skip = Math.ceil(stops.length / 7); if (skip > 1) stops = stops.filter((_, i) => i % skip === 0);      // a long way back: bigger hops
      }
      stops.push(end);
      let p = t.how === 'enter' ? [t.x, 960] : was ? [was.x, was.y] : at(t.from);
      ms = stops.length * (stops.length > 6 ? 240 : 290);
      add(p, ' scale(1.06,0.9)', 'ease-out');
      for (const q of stops) {
        const high = 26 + Math.min(40, Math.hypot(q[0] - p[0], q[1] - p[1]) * 0.16);
        add([(p[0] + q[0]) / 2, Math.min(p[1], q[1]) - high], ' scale(0.96,1.08)', 'ease-in'); add(q, ' scale(1.08,0.88)', 'ease-out'); p = q;
      }
      add(end); stops.forEach((_, i) => lands.push((i + 1) / stops.length));
    }
    if (t.how === 'climb' || t.how === 'slide') sound(t.how); else lands.forEach((u, i) => setTimeout(() => sound('hop', i), u * ms / SPEED));
    el.classList.add('go');
    const run = el.animate(frames, { duration: ms / SPEED, easing: 'linear' });
    run.onfinish = run.oncancel = () => el.classList.remove('go');
  }

  /* ================= 3. the tickets and panels ================= */
  let S = null, D = {}, news = null, tally = null;    // the view on the screen, what it shows for each player, the event on show, the last vote
  const P = id => S.players.find(p => p.id === id);
  const nm = id => { const p = P(id); return p ? esc(p.name) : '?'; };
  const their = id => nm(id) + '’s';
  const names = ids => { const a = ids.map(nm); return a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1]; };
  let focus = null;                                   // the player the map is about. It stays with the last player until the next one rolls.
  const flag = (n, w) => (n && R.stops[n] ? Flags.svg(R.stops[n].name, w) : '');
  const city = n => place(n) + flag(n, 33);             // a city in a sentence, with its flag
  const focusPos = () => (focus && D[focus] ? D[focus].pos : 0);
  const die = (n, size, bg, dot) => A.die(n, size, bg, dot);
  const story = (n, id) => esc(R.special[n].story).replace(/\{name\}/g, nm(id));
  const needs = n => '<div class="row"><span>Roll</span>' + R.exits[n].map(e => die(e, 64, RED)).join('') + '<span>to leave</span></div>';

  /* pictures for the left ticket, all in a 394 x 326 frame */
  const frame = (inner, bg) => '<svg viewBox="0 0 394 326" aria-hidden="true"><rect width="394" height="326" rx="14" fill="' + (bg || '#e8edf0') + '"/>' + inner + '</svg>';
  const beast = (id, x, y, size) => { const p = P(id); return p ? at2(x, y, size / 106, A.pieces(p.animal)) : ''; };
  function scene(id, pos) {                            // the player at a place
    const hill = '<path d="M0 236Q130 196 394 242V312a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14Z" fill="#a5cfa6"/>';
    if (!pos) return frame('<path d="M0 250H394V312a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14Z" fill="#cfd6da"/><rect x="232" y="96" width="136" height="170" rx="6" fill="#ffffff"/><rect x="220" y="76" width="160" height="34" rx="6" fill="' + INK + '"/>' +
      '<text x="300" y="101" text-anchor="middle" font-size="22" font-weight="700" fill="#ffffff">VISA</text><rect x="256" y="140" width="88" height="62" rx="4" fill="#dfe5e9"/><rect x="232" y="216" width="136" height="10" fill="#cfd6da"/>' + beast(id, 18, 96, 196));
    const v = VIEWS[R.stops[pos].name], pic = v ? A.PICS[v] : null, k = pic ? Math.min(176 / pic[0], 210 / pic[1]) : 0;
    return frame(hill + (pic ? at2(376 - pic[0] * k, 292 - pic[1] * k, k, A.pic(v)) : '') + beast(id, pic ? 14 : 86, 92, pic ? 200 : 216), '#d9e8ef');
  }
  // The picture of the story at a special stop, with this player in it. In the background: animals nobody plays.
  function storyPic(id, pos) {
    const city = R.stops[pos].name, p = P(id); if (!p || !Stories.has(city)) return scene(id, pos);
    const free = A.names.filter(n => !S.players.some(q => q.animal === n)), other = A.names.filter(n => n !== p.animal);
    return '<svg viewBox="0 0 394 330" role="img" aria-label="' + esc(p.name) + ' in ' + esc(city) + '"><defs><clipPath id="round"><rect width="394" height="330" rx="14"/></clipPath></defs><g clip-path="url(#round)">' + Stories.draw(city, p.animal, free.length > 4 ? free : other) + '</g></svg>';
  }
  const says = (id, n, bg) => frame(beast(id, 10, 70, 186) + '<path d="M196 163l22-17v34z" fill="' + (bg || INK) + '"/>' + at2(212, 77, 1.72, A.dieShapes(n, bg || INK, '#ffffff')), '#ffffff');
  const truth = (said, real) => frame(at2(36, 62, 1.36, A.dieShapes(said, INK, '#ffffff')) + '<path d="M28 210L180 54" stroke="' + RED + '" stroke-width="12" stroke-linecap="round"/>' + at2(222, 62, 1.36, A.dieShapes(real, RED, '#ffffff')) +
    '<text x="104" y="250" text-anchor="middle" font-size="26" font-weight="600" fill="' + MUTE + '">said</text><text x="290" y="250" text-anchor="middle" font-size="26" font-weight="700" fill="' + RED + '">really</text>', '#ffffff');
  const cell = id => frame(beast(id, 92, 60, 210) + '<path d="M40 0v326M118 0v326M196 0v326M274 0v326M352 0v326M0 30h394M0 296h394" stroke="' + INK + '" stroke-width="11"/>');
  const crowd = ids => frame(ids.slice(0, 6).map((id, i, a) => { const n = a.length, w = n < 3 ? 150 : n < 5 ? 110 : 96, cols = Math.min(n, 3), gapX = (394 - cols * w) / (cols + 1), rows = Math.ceil(n / 3);
    return beast(id, gapX + (i % 3) * (w + gapX), (326 - rows * w) / 2 + Math.floor(i / 3) * w, w); }).join(''));
  const cup = id => frame('<path d="M236 70h110v50a55 55 0 0 1-110 0z" fill="' + GOLD + '"/><path d="M291 70h55v50a55 55 0 0 1-55 55z" fill="#d79b27"/><path d="M236 84h-22a14 14 0 0 0 0 46h26M346 84h22a14 14 0 0 1 0 46h-26" fill="none" stroke="' + GOLD + '" stroke-width="10"/>' +
    '<rect x="281" y="172" width="20" height="40" fill="#d79b27"/><rect x="246" y="210" width="90" height="20" rx="4" fill="' + INK + '"/>' + beast(id, 18, 92, 200), '#f6f1e2');

  const SHAPE = (w, h, cut, r, n) => 'M' + r + ' 0H' + (w - r) + 'Q' + w + ' 0 ' + w + ' ' + r + 'V' + (cut - n) + 'A' + n + ' ' + n + ' 0 0 0 ' + w + ' ' + (cut + n) + 'V' + (h - r) + 'Q' + w + ' ' + h + ' ' + (w - r) + ' ' + h + 'H' + r + 'Q0 ' + h + ' 0 ' + (h - r) + 'V' + (cut + n) + 'A' + n + ' ' + n + ' 0 0 0 0 ' + (cut - n) + 'V' + r + 'Q0 0 ' + r + ' 0Z';
  const PAPER = '<svg class="shape" viewBox="0 0 470 872" aria-hidden="true"><path d="' + SHAPE(470, 860, 690, 26, 20) + '" transform="translate(0 10)" fill="' + INK + '" opacity="0.16"/><path d="' + SHAPE(470, 860, 690, 26, 20) + '" fill="#ffffff"/><path d="M36 690H434" stroke="#b4babf" stroke-width="3" stroke-dasharray="10 9"/></svg>';
  const ticket = c => PAPER + '<div class="top' + (c.lines ? ' tell' : '') + '">' + (c.clock ? CLOCK : '') + '<h1' + (c.tone ? ' class="' + c.tone + '"' : '') + '>' + c.title + '</h1><div class="pic">' + (c.pic || '') + '</div>' +
    (c.name ? '<h2>' + c.name + flag(c.at, 52) + '</h2>' : '') + (c.text ? '<p>' + c.text + '</p>' : '') + (c.lines ? '<ul>' + c.lines.map(t => '<li>' + t + '</li>').join('') + '</ul>' : '') + '</div><div class="foot">' + (c.foot || '') + '</div>';
  const CLOCK = '<div class="clock"><b data-secs></b><div class="bar"><i data-bar></i></div><button data-do="skip">Skip</button></div>';
  const waitFor = ids => line2('Waiting for ' + (ids.length < 3 ? names(ids) : ids.length + ' players'));
  const open = k => k.voters.filter(id => k.votes[id] === undefined);
  const wait = t => '<div class="row">' + die(0, 94) + '<span class="big">' + t + '</span></div>';
  const line2 = t => '<div class="row"><span class="big">' + t + '</span></div>';

  // What a said number would do, and what happens if it was a lie
  function outcome(id, n) {
    const pos = D[id].pos, lead = S.leads ? S.leads[n - 1] : n, to = pos + lead, mid = pos + n, sp = R.special[to];
    if (!lead) return D[id].stuck ? 'stays stuck in ' + R.stops[pos].name : 'stays in ' + R.stops[pos].name;
    if (R.jumps[mid]) return (R.jumps[mid] > mid ? 'up the ladder to ' : 'the jump back to ') + place(to);
    return 'goes to ' + place(to) + (sp ? (sp.exit ? ', and gets stuck there' : ', and misses a turn there') : '');
  }
  function penalty(id, n) {
    const pos = D[id].pos, lost = Math.max(n, S.leads ? S.leads[n - 1] : n), to = pos - lost;
    if (D[id].stuck) return 'jail for ' + Rules.MISS.stuckJail + ' turns, and still stuck';
    return (to <= 1 ? 'back to the visa line' : 'back ' + lost + (lost > 1 ? ' stops to ' : ' stop to ') + place(to)) + ', and jail for ' + Rules.MISS.jail + ' turns';
  }

  // The left ticket while the game waits for somebody
  function phaseTicket() {
    const t = S.turn, d = t && D[t], pos = d ? d.pos : 0;
    if (S.phase === 'packing') return { title: 'Bag Packing Round', pic: crowd(S.pack.among), name: S.pack.tie ? 'A tie! Roll again' : 'Everybody rolls', text: 'The highest number goes first.', clock: 1, foot: waitFor(S.pack.among.filter(id => !S.pack.rolls[id])) };
    if (S.phase === 'waiting') return { title: 'Everybody is away', name: 'The trip waits', text: 'Tap “I am back” on your phone.' };
    if (!t) return { title: 'World Tour', name: 'Dhaka to Makkah' };
    if (S.phase === 'roll') { const c = recap(); if (c) return c; }
    if (S.phase === 'roll' || S.phase === 'choose') {
      const tip = !pos ? 'A 1 gives the Global Travel Visa. Or just say you got it.'
        : d.stuck ? story(pos, t)
        : pos < R.DELHI ? 'Kadina Phase: only real rolls until Delhi.'
        : pos >= R.LAST ? 'No lying from here. ' + goal(pos)
        : 'A secret roll. Then ' + nm(t) + ' may say any number.';
      const again = S.rolls > (S.phase === 'roll' ? 0 : 1);          // a 6, or honest and called: one more roll
      return { title: again ? 'First Class!' : their(t) + ' turn', tone: again ? 'gold' : '', pic: d.stuck ? storyPic(t, pos) : scene(t, pos), at: again ? 0 : pos, name: d.stuck ? 'Stuck in ' + R.stops[pos].name : again ? nm(t) + ' rolls again' : place(pos), text: tip,
        clock: 1, foot: wait(S.phase === 'roll' ? 'Rolling…' : !pos ? 'At the visa desk…' : 'Thinking…') };
    }
    if (S.phase === 'vote') {
      const k = S.vote.kind;
      if (k === 'delhi') return { title: 'Delhi', tone: 'gold', pic: scene(t, pos), name: 'Last visa check', text: 'Is ' + their(t) + ' visa fake? Call now, or it is real forever.', clock: 1, foot: waitFor(open(S.vote)) };
      if (k === 'visa') return { title: nm(t) + ' says', pic: says(t, 1), name: '“I got the Visa”', text: '<b class="good">Nobody stops ' + nm(t) + ':</b> on to Dhaka.<br><b class="bad">Fake visa found:</b> Dhaka Central Jail, 3 turns.', clock: 1, foot: waitFor(open(S.vote)) };
      return { title: nm(t) + ' says', pic: says(t, S.said), name: 'Is it a lie?', text: '<b class="good">Nobody stops ' + nm(t) + ':</b> ' + outcome(t, S.said) + '.<br><b class="bad">' + nm(t) + ' gets caught:</b> ' + penalty(t, S.said) + '.', clock: 1, foot: waitFor(open(S.vote)) };
    }
    if (S.phase === 'reward') return { title: 'Liar caught!', tone: 'good', pic: crowd(S.reward.callers), name: 'Good call', text: names(S.reward.choosing) + (S.reward.choosing.length > 1 ? ' pick' : ' picks') + ' a prize: up to 6 stops, forward or back.', clock: 1, foot: waitFor(S.reward.choosing) };
    if (S.phase === 'playOn') return { title: 'Play on?', pic: crowd(S.vote.voters), name: 'For 2nd and 3rd place', text: 'More than half must say yes.', clock: 1, foot: waitFor(open(S.vote)) };
    return { title: their(t) + ' turn', pic: scene(t, pos), at: pos, name: place(pos) };
  }

  const goal = pos => (R.MAKKAH - pos > 6 ? 'From here, only real rolls.' : 'Only a real ' + (R.MAKKAH - pos) + ' reaches Makkah.');
  const count = n => n + (n === 1 ? ' turn' : ' turns');
  const jailName = pos => (pos ? 'Jail in ' + R.stops[pos].name : 'Dhaka Central Jail');
  // Everything since the last tap on the dice
  function lastTurn() {
    let i = S.events.length - 1; while (i > 0 && S.events[i].type !== 'rolled' && S.events[i].type !== 'order') i--;
    return S.events.slice(Math.max(0, i));
  }
  // Between two rolls: a ticket that tells what just happened. It stays until the next player taps the dice.
  const TOP = ['win', 'arriving', 'jump', 'trap', 'rest', 'voted', 'cancel', 'stuck', 'tooFar', 'visa', 'moved', 'stay', 'order'];
  function recap() {
    const list = lastTurn(), t = S.turn, bot = P(t) && P(t).bot;
    const top = TOP.map(k => list.find(e => e.type === k && (k !== 'voted' || e.enough))).find(Boolean); if (!top) return null;
    const c = eventTicket(top), lines = [], dice = n => die(n, 30), all = k => list.filter(e => e.type === k).map(e => e.p).filter((id, i, a) => a.indexOf(id) === i);
    if (['jump', 'trap', 'rest'].includes(top.type)) lines.push(story(top.at || top.from, top.p));
    for (const e of list) {
      const who = e.p && nm(e.p);
      if (e.type === 'order') lines.push(c.text);
      else if (e.type === 'rolled' && e.n) lines.push(who + ' rolled ' + dice(e.n));
      else if (e.type === 'stay') lines.push(who + ' waits for a real 1.');
      else if (e.type === 'voted') {
        const said = e.kind === 'dice' ? who + ' said ' + dice(e.said) + ' ' : e.kind === 'visa' ? who + ' said “I got the Visa”. ' : 'The last visa check. ';
        lines.push(said + (!e.enough ? (e.callers.length ? 'Only ' + e.callers.length + ' of ' + e.need + ' called 999.' : 'Nobody called 999.')
          : e.kind === 'dice' ? (e.lie ? 'But it was ' + dice(e.real) : 'It was true.') : e.lie ? 'It was fake.' : 'It was real.'));
      } else if (e.type === 'wrong') lines.push((e.callers.length < 4 ? names(e.callers) : e.callers.length + ' players') + ' called 999. Wrong call: ' + (e.callers.length > 1 ? 'they miss ' : 'misses ') + count(e.turns) + '.');
      else if (e.type === 'visa') lines.push(who + ' is in Dhaka now' + flag(1, 33));
      else if (e.type === 'moved') lines.push(who + ' went to ' + city(e.to));
      else if (e.type === 'jump') lines.push((e.to > e.from ? 'Up to ' : 'Back to ') + city(e.to));
      else if (e.type === 'trap') lines.push('Only ' + R.exits[e.at].map(dice).join(' ') + ' gets ' + who + ' out.');
      else if (e.type === 'rest') lines.push(who + ' misses 1 turn.');
      else if (e.type === 'arriving') lines.push('No lying from here, only real rolls. ' + goal(e.at));
      else if (e.type === 'stuck') lines.push('Still stuck in ' + R.stops[D[e.p].pos].name + '.');
      else if (e.type === 'tooFar') lines.push(dice(e.n) + ' is too far. Makkah needs the exact number.');
      else if (e.type === 'penalty') lines.push('Back ' + e.lost + (e.lost > 1 ? ' stops' : ' stop') + ' to ' + (e.to ? city(e.to) : 'the visa line') + (e.stuck ? ' and stuck there.' : e.to ? '' : '.'));
      else if (e.type === 'jailed') lines.push('Jail for ' + count(e.turns) + '.');
      else if (e.type === 'cancel') lines.push('Back to ' + (e.to ? city(e.to) : 'the visa line.'));
      else if (e.type === 'bonus' && all('bonus').length < 3) lines.push(who + ' takes the prize: ' + city(e.to));
      else if (e.type === 'freed') lines.push(who + ' is out of jail.');
      else if (e.type === 'hold') lines.push(who + ' is on hold.');
    }
    const group = (ids, one, more) => { if (ids.length) lines.push((ids.length < 4 ? names(ids) : ids.length + ' players') + ' ' + (ids.length > 1 ? more : one)); };
    if (all('bonus').length > 2) group(all('bonus'), '', 'take a prize.');
    group(all('extraTry'), 'gets one more try for the visa.', 'get one more try for the visa.');
    group(all('missed'), 'misses a turn.', 'miss a turn.');
    const tip = bot ? 'The robot rolls by itself.' : D[t].stuck ? 'Stuck in ' + R.stops[D[t].pos].name + '.' : D[t].pos && D[t].pos < R.DELHI ? 'Kadina Phase: only real rolls.' : D[t].pos >= R.LAST ? goal(D[t].pos) : 'Tap the dice on your phone.';
    return { title: c.title, tone: c.tone, pic: c.pic, lines, clock: 1,
      foot: '<div class="row next">' + A.animal(P(t).animal, 92) + '<span><b>' + nm(t) + (S.rolls ? ' rolls again' : ' is next') + '</b>' + tip + '</span></div>' };
  }

  // The left ticket while the screen shows something that happened
  function eventTicket(e) {
    const id = e.p, who = id && nm(id), pos = id && D[id] ? D[id].pos : 0;
    switch (e.type) {
      case 'tie': return { title: 'A tie!', pic: crowd(e.among), name: names(e.among), text: 'They roll again.' };
      case 'order': return { title: nm(e.order[0]) + ' goes first', pic: crowd(e.order), name: 'Bags are packed', text: 'First stop: the visa line. Everybody needs a 1.' };
      case 'rolled': return e.n ? { title: who + ' rolled', pic: says(id, e.n), at: pos, name: place(pos) } : null;
      case 'stay': return { title: who + ' stays in line', pic: scene(id, 0), name: e.six ? 'But it was a 6!' : 'No visa this time', text: e.six && S.rolls < 3 ? 'First Class: ' + who + ' rolls again.' : '' };
      case 'voted':
        if (!e.enough) return { title: e.callers.length ? 'Not enough calls' : 'Everybody believes', pic: e.kind === 'delhi' ? scene(id, pos) : says(id, e.said), name: e.callers.length + ' of ' + e.need + (e.need > 1 ? ' calls' : ' call'), text: 'The police stay home. Nobody knows the truth.' };
        if (e.lie) return e.kind === 'dice' ? { title: 'Busted!', tone: 'bad', pic: truth(e.said, e.real), name: who + ' lied', text: 'The callers were right.' }
          : { title: 'Fake visa!', tone: 'bad', pic: e.kind === 'visa' ? truth(1, e.real) : cell(id), name: who + ' lied', text: 'The callers were right.' };
        return { title: e.kind === 'dice' ? 'Honest!' : 'Real visa!', tone: 'good', pic: e.kind === 'delhi' ? scene(id, pos) : says(id, e.said || 1, GOOD), name: who + ' told the truth', text: S.rolls < 3 ? 'First Class: ' + who + ' rolls again.' : 'The callers were wrong.' };
      case 'wrong': return { title: 'Wrong call!', tone: 'bad', pic: crowd(e.callers), name: names(e.callers), text: 'A long talk with the police. ' + (e.callers.length > 1 ? 'They miss' : nm(e.callers[0]) + ' misses') + ' ' + count(e.turns) + '.' };
      case 'visa': return { title: 'Visa!', tone: e.stamp ? 'gold' : '', pic: scene(id, 1), name: who + ' is in Dhaka', text: e.stamp ? 'A real visa, with a stamp. Nobody can call it fake.' : 'Real or fake? Nobody knows.' };
      case 'stamped': return { title: 'Real visa', tone: 'gold', pic: scene(id, pos), name: who + ' is safe', text: 'Delhi stamps the visa. It is real forever now.' };
      case 'moved': return { title: who + ' moves', pic: scene(id, e.to), at: e.to, name: place(e.to), text: '' };
      case 'arriving': return { title: 'Arriving in Makkah', tone: 'gold', pic: scene(id, e.at), name: 'No lying from here', text: 'Only real rolls now. ' + goal(e.at) };
      case 'jump': return { title: e.to > e.from ? 'Lucky!' : 'Oh no!', tone: e.to > e.from ? 'good' : 'bad', pic: storyPic(id, e.from), at: e.from, name: R.stops[e.from].name, text: story(e.from, id), foot: '<div class="row ' + (e.to > e.from ? 'good' : 'bad') + '">' + A.icon(e.to > e.from ? 'ladder' : 'down', 50) + '<span class="big">to ' + place(e.to) + '</span></div>' };
      case 'trap': return { title: 'Stuck!', tone: 'bad', pic: storyPic(id, e.at), at: e.at, name: R.stops[e.at].name, text: story(e.at, id), foot: needs(e.at) };
      case 'rest': return { title: 'A short stop', tone: 'bad', pic: storyPic(id, e.at), at: e.at, name: R.stops[e.at].name, text: story(e.at, id), foot: line2('Misses 1 turn') };
      case 'stuck': return { title: 'Still stuck', tone: 'bad', pic: storyPic(id, pos), at: pos, name: R.stops[pos].name, text: pos === R.SAHARA && e.six ? 'One 6 is done. One more 6 to go.' : 'That was not the right number.', foot: needs(pos) };
      case 'tooFar': return { title: 'Too far!', pic: scene(id, pos), at: pos, name: place(pos), text: goal(pos) };
      case 'jailed': return { title: e.at ? 'Jail!' : 'Dhaka Central Jail', tone: 'bad', pic: cell(id), name: who + ' misses ' + count(e.turns), text: !e.at ? 'Then back to the visa line.' : e.turns === Rules.MISS.stuckJail ? 'A lie while stuck costs more. After jail, still stuck in ' + R.stops[e.at].name + '.' : 'This jail is in ' + R.stops[e.at].name + '.' };
      case 'penalty': return { title: 'Back ' + e.lost + (e.lost > 1 ? ' stops' : ' stop'), tone: 'bad', pic: scene(id, e.to), at: e.to, name: place(e.to), text: e.to ? 'You lose what you tried to win.' : 'All the way back. The visa is gone too.' };
      case 'cancel': return { title: '6-6-6!', tone: 'bad', pic: scene(id, e.to), name: 'The turn is canceled', text: 'Three 6s in a row. ' + who + ' goes back to ' + place(e.to) + '.' };
      case 'missed': return { title: who + ' misses a turn', pic: e.jail ? cell(id) : scene(id, pos), name: e.jail ? jailName(pos) : place(pos), text: e.left ? e.left + ' more to miss.' : e.jail ? '' : 'Back in the game next time.' };
      case 'freed': return { title: 'Out of jail', pic: scene(id, pos), name: who + ' is back', text: !pos ? 'Back to the visa line.' : D[id].stuck ? 'But still stuck in ' + R.stops[pos].name + '.' : 'The trip goes on from ' + R.stops[pos].name + '.' };
      case 'extraTry': return { title: 'Good call!', tone: 'good', pic: scene(id, 0), name: who + ' gets one more try', text: 'A right call in the visa line gives one extra roll.' };
      case 'bonus': return { title: 'Good call!', tone: 'good', pic: scene(id, e.to), name: who + ' takes the prize', text: (e.to > e.from ? 'Forward' : 'Back') + ' to ' + place(e.to) + '.' };
      case 'win': return { title: e.place === 1 ? who + ' wins!' : (e.place === 2 ? '2nd' : '3rd') + ' place', tone: 'gold', pic: cup(id), name: 'Makkah', text: who + ' reached Makkah' + (e.place === 1 ? ' first' : '') + '. The trip of a lifetime.' };
      case 'playOn': return { title: e.yes ? 'The trip goes on' : 'The trip ends here', name: e.yes ? 'Who will be 2nd and 3rd?' : 'Thank you for travelling' };
      default: return null;
    }
  }

  const face = (id, cls) => { const p = P(id); return p ? '<div class="face ' + (cls || '') + '">' + A.animal(p.animal, 74) + '<span>' + esc(p.name) + '</span></div>' : ''; };
  const group = (title, ids, cls) => (ids.length ? '<div class="group ' + cls + '"><h3>' + title + '</h3><div class="faces">' + ids.map(id => face(id)).join('') + '</div></div>' : '');
  const siren = on => '<svg width="62" height="62" viewBox="0 0 48 48" aria-hidden="true"><path d="M12 36V26a12 12 0 0 1 24 0v10z" fill="' + (on ? RED : '#d3d9dd') + '"/>' +
    (on ? '<path d="M24 14a12 12 0 0 1 12 12v10H24z" fill="#a82510"/><path d="M24 4v5M8 10l4 4M40 10l-4 4" stroke="' + RED + '" stroke-width="4" stroke-linecap="round"/>' : '') + '<rect x="7" y="36" width="34" height="8" rx="2" fill="' + (on ? INK : '#b4babf') + '"/></svg>';

  // The right panel: the live vote, the packing dice, or the road ahead
  function sidePanel() {
    const after = tally && news && ['voted', 'wrong', 'jailed', 'penalty', 'cancel', 'visa', 'stamped'].includes(news.type);      // the vote stays up while its result is shown
    const v = after ? tally : S.phase === 'vote' && !news && { voters: S.vote.voters, votes: S.vote.votes, need: S.vote.need };
    if (v) {
      const yes = v.voters.filter(id => v.votes[id] === true), no = v.voters.filter(id => v.votes[id] === false), none = v.voters.filter(id => v.votes[id] === undefined);
      return '<div class="votes' + (v.voters.length > 6 ? ' many' : '') + '"><div class="sirens">' + Array.from({ length: v.need }, (_, i) => siren(i < yes.length)).join('') + '<b>' + Math.min(yes.length, v.need) + ' of ' + v.need + (v.need > 1 ? ' calls' : ' call') + '</b></div>' +
        group('Call Triple Nine (999)', yes, 'bad') + group('Believe', no, '') + group('Thinking…', none, 'mute') + '</div>';
    }
    if (S.phase === 'playOn') {
      const k = S.vote, yes = k.voters.filter(id => k.votes[id] === true), no = k.voters.filter(id => k.votes[id] === false), none = k.voters.filter(id => k.votes[id] === undefined);
      return '<div class="votes' + (k.voters.length > 6 ? ' many' : '') + '"><div class="sirens"><b>' + yes.length + ' of ' + k.need + ' needed</b></div>' + group('Play on', yes, 'good') + group('Finish', no, '') + group('Thinking…', none, 'mute') + '</div>';
    }
    if (S.phase === 'packing') return '<div class="pack' + (S.pack.among.length > 8 ? ' many' : '') + '"><h3>Who goes first?</h3>' + S.pack.among.map(id => '<div class="roll">' + A.animal(P(id).animal, 54) + '<span>' + nm(id) + '</span>' +
      (S.pack.rolls[id] ? die(S.pack.rolls[id], 46) : die(0, 46, '#c9ced2')) + '</div>').join('') + '</div>';
    if (S.phase === 'reward') return '<div class="votes"><div class="sirens"><b>Prize time</b></div>' + group('Choosing…', S.reward.choosing, 'mute') + group('Done', S.reward.callers.filter(id => !S.reward.choosing.includes(id)), '') + '</div>';
    const ahead = [];
    for (let n = focusPos() + 1; n <= R.MAKKAH && ahead.length < 4; n++) if (R.special[n]) ahead.push(n);
    if (!ahead.length && focusPos() < R.MAKKAH) return '<div class="ahead"><h3>Road ahead</h3><div class="stop"><i style="background:' + GOOD + '">' + R.MAKKAH + '</i><span>Makkah</span><b>' + (R.MAKKAH - focusPos()) + ' to go</b></div></div>';
    return '<div class="ahead"><h3>Road ahead</h3>' + ahead.map(n => {
      const s = R.special[n], c = tone(n);
      return '<div class="stop"><i style="background:' + c + '">' + n + '</i><span>' + esc(R.stops[n].name) + '</span>' + flag(n, 36) +
        (s.to ? '<b style="color:' + c + '">to ' + s.to + '</b>' : s.exit ? s.exit.map(e => die(e, 34, RED)).join('') : '<b style="color:' + RED + '">1 turn</b>') + '</div>';
    }).join('') + '</div>';
  }

  // The bottom of the screen: the visa line, or a row of small tickets, one for each player
  function stripRow() {
    const all = S.order.length ? S.order.concat(S.players.map(p => p.id).filter(id => !S.order.includes(id))) : S.players.map(p => p.id);
    const waits = all.filter(id => D[id] && !D[id].pos && !D[id].jail && !D[id].done), rest = all.filter(id => !waits.includes(id));
    $('strip').classList.toggle('line', waits.length > 0);
    return waits.length ? visaLine(waits, rest) : passes(all, all.length <= 6 ? '' : all.length <= 9 ? 'mid' : 'small');
  }
  // Everybody without a visa stands in line at the visa office. The others have a small ticket next to the line.
  const OFFICE = '<svg class="office" viewBox="0 0 196 140" aria-label="Visa office"><path d="M14 34H98V140H20Z" fill="#f4f6f7"/><path d="M98 34H182L176 140H98Z" fill="#dfe4e7"/><path d="M22 0H98V36H4Z" fill="#2b2f34"/><path d="M98 0H174L192 36H98Z" fill="#15171a"/><text x="98" y="26" text-anchor="middle" font-size="24" font-weight="700" fill="#ffffff">Visa</text>' +
    '<path d="M30 48H98V84H30Z" fill="#33414c"/><path d="M98 48H166V84H98Z" fill="#26323b"/><path d="M128 66H150V74a8 8 0 0 1-8 8H136a8 8 0 0 1-8-8Z" fill="#ffffff"/><path d="M150 68h4a5 5 0 0 1 0 10h-5" fill="none" stroke="#ffffff" stroke-width="3"/><path d="M134 61q-3-4 0-7M142 61q-3-4 0-7" fill="none" stroke="#ffffff" stroke-width="2"/>' +
    '<path d="M8 84H98V93H8Z" fill="#efb92f"/><path d="M98 84H188V93H98Z" fill="#d79b27"/><g transform="translate(80 98) scale(0.36)">' + A.dieShapes(1, INK, '#ffffff') + '</g></svg>';
  function visaLine(ids, rest) {
    const right = rest.length ? Math.min(rest.length * (rest.length > 5 ? 74 : 112), 780) + 16 : 0, room = 1920 - 236 - 24 - right, step = Math.min(150, room / ids.length);
    const size = Math.min(84, step - 6), font = Math.max(12, Math.min(20, step / 5.2)), W = 236 + step * ids.length;
    let rope = ''; const posts = Math.max(2, Math.round(W / 220)), gap = (W - 214) / posts;
    for (let i = 0; i <= posts; i++) { const x = 214 + i * gap; rope += '<path d="M' + x + ' 14V104" stroke="#b98a24" stroke-width="6"/><circle cx="' + x + '" cy="11" r="8" fill="' + GOLD + '"/><path d="M' + (x - 14) + ' 106h28" stroke="#b98a24" stroke-width="6"/>' + (i < posts ? '<path d="M' + x + ' 24Q' + (x + gap / 2) + ' 52 ' + (x + gap) + ' 24" fill="none" stroke="#7b3b49" stroke-width="6"/>' : ''); }
    return '<svg class="rope" viewBox="0 0 1920 140" aria-hidden="true"><rect y="96" width="1920" height="44" fill="#b7c0c6"/>' + rope + '</svg>' + OFFICE +
      ids.map((id, i) => { const p = P(id), x = 236 + step * i + step / 2; return '<div class="wait' + (id === S.turn ? ' on' : '') + (D[id].hold ? ' hold' : '') + '" data-id="' + id + '" style="left:' + x.toFixed(0) + 'px;width:' + step.toFixed(0) + 'px;font-size:' + font.toFixed(0) + 'px"><i></i>' + A.animal(p.animal, size.toFixed(0)) + '<b>' + esc(p.name) + '</b></div>'; }).join('') +
      (rest.length ? '<div class="beside" style="width:' + (right - 16) + 'px">' + passes(rest, 'small') + '</div>' : '');
  }
  function passes(ids, size) {
    return '<div class="passes ' + size + '">' + ids.map(id => {
      const p = P(id), d = D[id]; if (!p || !d) return '';
      const city = d.pos ? esc(R.stops[d.pos].name) : 'Visa line';
      const where = d.done ? 'Makkah' : d.hold ? 'On hold' : d.jail ? 'Jail, ' + d.miss + (d.miss === 1 ? ' turn' : ' turns') : d.miss ? 'Misses ' + d.miss : d.stuck ? 'Stuck' : city;
      return '<div class="pass' + (id === S.turn ? ' on' : '') + (d.hold ? ' hold' : '') + (d.jail || d.stuck || d.miss ? ' bad' : '') + '">' + A.animal(p.animal, 60) + '<div class="nm"><b>' + esc(p.name) + (d.stamp ? A.icon('check', 22) : '') + '</b><span>' + where + '</span></div><div class="no">' + (d.done ? ['', '1st', '2nd', '3rd'][d.done] : size === 'small' && d.jail ? 'Jail' : d.pos || '–') + '</div></div>';
    }).join('') + '</div>';
  }

  let lastTick = 0;
  function timers() {                                  // the seconds and the time bar
    const G = game.G, el = document.querySelector('[data-secs]'); if (!el) return;
    const left = G.paused ? G.paused.left : Math.max(0, G.deadline - clock()), total = (G.secs || 10) * 1000;
    const s = Math.ceil(left / 1000);
    if (s <= 5 && s > 0 && s !== lastTick && !G.paused && (G.phase === 'vote' || G.phase === 'choose' || G.phase === 'reward')) sound('tick');
    lastTick = s;
    el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
    document.querySelector('[data-bar]').style.width = Math.min(100, left / total * 100) + '%';
  }

  // Draw everything from S (the view), D (what we show for each player) and `news` (the event on show)
  function draw() {
    const stage = $('stage'), mode = S.phase === 'lobby' ? 'lobby' : S.phase === 'over' ? 'over' : 'game';
    stage.className = mode;
    $('lobby').hidden = mode !== 'lobby'; $('cover').hidden = mode !== 'over' && !S.paused;
    if (mode === 'lobby') { drawLobby(); world(); return; }
    if (mode === 'over') drawOver(); else if (S.paused) put($('cover'), '<div class="sheet small"><svg width="120" height="120" viewBox="0 0 100 100" aria-hidden="true"><rect x="22" y="10" width="20" height="80" fill="' + INK + '"/><rect x="58" y="10" width="20" height="80" fill="' + INK + '"/></svg><h1>Paused</h1><p>' + nm(S.paused.by) + ' starts the game again. Or it starts by itself after 5 minutes.</p></div>');
    const c = (news && eventTicket(news)) || (!news && phaseTicket());
    if (c) put($('card'), ticket(c));
    put($('side'), sidePanel());
    put($('strip'), stripRow());
    const ask = S.ask && !S.paused;
    $('toast').hidden = !ask;
    if (ask) put($('toast'), nm(S.ask.by) + ' wants a pause · ' + S.ask.yes.length + ' of ' + S.ask.need);
    drawRoad(); drawBeasts(); timers();
  }

  /* ================= 4. showing what happens, one thing after another ================= */
  let seat = 700;                                      // where in the line somebody stood
  let queue = [], busy = false, latest = null, lastSeq = 0;
  function sync() {
    const v = game.view(), live = v.phase !== 'show';   // while somebody must tap, nothing waits
    for (const e of v.events) if (e.i > lastSeq) queue.push({ e, ms: live ? 0 : (Rules.SHOW[e.type] || 0) * 1000 / SPEED });
    lastSeq = v.seq; latest = v;
    pump();
  }
  function pump() {
    if (busy) return;
    while (queue.length) {
      const it = queue.shift();
      if (S) play(it.e, it.ms > 0);
      if (it.ms > 0) { busy = true; setTimeout(() => { busy = false; pump(); }, it.ms); return; }
    }
    settle();
  }
  // Everything has been shown: the screen catches up with the game
  function settle() {
    const was = S && S.phase;
    S = latest; D = {};
    S.players.forEach(p => { D[p.id] = { pos: p.pos, jail: p.jail, miss: p.miss, stuck: p.stuck, stamp: p.stamp, hold: p.hold, done: p.done }; });
    if (S.phase !== 'show') { news = null; tally = null; lit = null; }
    const before = S.phase === 'roll' && !S.rolls && (lastTurn().find(e => e.type === 'rolled') || {}).p;
    if (before && P(before)) focus = before; else if (S.phase !== 'show' || !focus || !P(focus)) focus = S.turn;
    if (S.phase === 'vote' && S.vote.kind === 'dice' && S.turn) {                      // light up where the said number leads
      const pos = D[S.turn].pos, lead = S.leads[S.said - 1], mid = pos + S.said;
      lit = lead ? { ring: R.jumps[mid] ? mid : pos + lead, jump: R.jumps[mid] ? [mid, R.jumps[mid]] : null } : null;
      if (lit && lit.jump) reveal([pos, mid, lit.jump[1]]);
    }
    if (S.phase !== 'lobby' && S.phase !== 'show') hearLive();
    if (S.phase !== 'lobby' && S.phase !== 'over' && (S.phase !== 'show' || was === 'lobby' || !L)) aim(focusPos());
    draw();
  }
  // One thing that happened: change what the screen shows for the players, and show a ticket for it
  function play(e, shown) {
    const d = e.p && D[e.p], was = d ? d.pos : 0;
    if (e.type === 'voted') tally = { voters: (S.vote && S.vote.voters) || e.callers, votes: {}, need: e.need };
    if (e.type === 'voted') tally.voters.forEach(id => { tally.votes[id] = e.callers.includes(id); });
    if (d) {
      if (e.type === 'visa') { d.pos = 1; d.stamp = d.stamp || e.stamp; }
      else if (e.type === 'stamped') d.stamp = true;
      else if (e.type === 'moved' || e.type === 'jump' || e.type === 'bonus') d.pos = e.to;
      else if (e.type === 'trap') d.stuck = true;
      else if (e.type === 'rest') d.miss += 1;
      else if (e.type === 'jailed') { Object.assign(d, { jail: true, miss: e.turns, pos: e.at }); if (!e.at) d.stuck = d.stamp = false; }
      else if (e.type === 'penalty' || e.type === 'cancel') { d.pos = e.to; d.stuck = !!e.stuck; if (!e.to) d.stamp = false; }
      else if (e.type === 'missed') d.miss = e.left;
      else if (e.type === 'freed') d.jail = false;
      else if (e.type === 'win') { d.done = e.place; d.pos = R.MAKKAH; }
      else if (e.type === 'hold') d.hold = true;
    }
    if (e.type === 'wrong') e.callers.forEach(id => { if (D[id]) D[id].miss += e.turns; });
    hear(e);
    if (!shown) return;
    news = e; lit = e.type === 'jump' ? { jump: [e.from, e.to] } : null;
    if (L && S.phase !== 'lobby') {
      const back = e.type === 'penalty' || e.type === 'cancel';
      if (e.type === 'visa') { const w = document.querySelector('.wait[data-id="' + e.p + '"]'); seat = w ? parseFloat(w.style.left) : 700; }
      trip = e.type === 'visa' ? { id: e.p, from: 1, to: 1, how: 'enter', x: seat } : (e.type === 'moved' || e.type === 'bonus' || (back && e.to && was !== e.to)) ? { id: e.p, from: back ? was : e.from, to: e.to, how: 'hop' }
        : e.type === 'jump' ? { id: e.p, from: e.from, to: e.to, how: e.to > e.from ? 'climb' : 'slide' } : null;
      if (e.type === 'rolled' && focus !== e.p) { focus = e.p; aim(focusPos()); }
      if (e.type === 'moved' && e.p === focus) reveal([e.from, e.to]);
      else if (e.type === 'jump') reveal([e.from, e.to]);
      else if ((e.type === 'penalty' || e.type === 'cancel') && e.to) reveal([e.to]);
      else if (e.type === 'arriving') aim(e.at);
    }
    if (S.phase !== 'lobby') draw();
  }

  /* ================= 5. lobby, the end, menu ================= */
  const link = () => new URL('play.html?g=' + code + (LOCAL ? '&local=1' : ''), location.href).href;
  function qr(text) {
    const k = qrcode(0, 'M'); k.addData(text); k.make();
    const n = k.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (k.isDark(r, c)) d += 'M' + c + ' ' + r + 'h1v1h-1z';
    return '<svg viewBox="-2 -2 ' + (n + 4) + ' ' + (n + 4) + '" role="img" aria-label="QR code of the invitation link" shape-rendering="crispEdges"><rect x="-2" y="-2" width="' + (n + 4) + '" height="' + (n + 4) + '" fill="#ffffff"/><path d="' + d + '" fill="' + INK + '"/></svg>';
  }
  const invite = () => {
    const home = /^(localhost|127\.|\[::1\])/.test(location.hostname) || location.protocol === 'file:';
    const state = LOCAL ? 'Test mode: the link works only in this browser.' : line === 'open' ? (home ? 'This address works only on this computer. Put the game online to play with phones.' : helper ? 'Ready. Send the link to your friends.' : 'Ready. Phones should use the same Wi-Fi as this laptop.')
      : line === 'taken' ? 'This game is open in another tab. Close the other tab.' : line === 'lost' ? 'No connection. Trying again…' : 'Getting the link ready…';
    return '<div class="qr">' + qr(link()) + '</div><p class="url">' + esc(link().replace(/^https?:\/\//, '')) + '</p><button class="btn" data-do="copy">Copy the invitation link</button><p class="state">' + state + '</p>';
  };
  const SHEET = '<svg class="shape" viewBox="0 0 1500 832" aria-hidden="true"><path d="M26 0H980A20 20 0 0 0 1020 0H1474Q1500 0 1500 26V794Q1500 820 1474 820H1020A20 20 0 0 0 980 820H26Q0 820 0 794V26Q0 0 26 0Z" transform="translate(0 12)" fill="' + INK + '" opacity="0.16"/>' +
    '<path d="M26 0H980A20 20 0 0 0 1020 0H1474Q1500 0 1500 26V794Q1500 820 1474 820H1020A20 20 0 0 0 980 820H26Q0 820 0 794V26Q0 0 26 0Z" fill="#ffffff"/><path d="M1000 36V784" stroke="#b4babf" stroke-width="3" stroke-dasharray="10 9"/></svg>';
  function drawLobby() {
    const n = S.players.length;
    put($('lobby'), '<div class="sheet">' + SHEET + '<div class="left"><p class="eyebrow">Dhaka to Makkah · ' + R.MAKKAH + ' stops · 2 to 16 players</p><h1>World Tour</h1>' + Beta() +
      '<p class="lead">Roll in secret. Say any number you like. Friends who call your lie send you back. <a href="rules.html" data-do="book">Read the rulebook</a></p><div class="seats">' +
      (n ? S.players.map(p => '<div class="seat">' + A.animal(p.animal, 92) + '<b>' + esc(p.name) + '</b>' + (p.bot ? '<span>robot</span>' : '') + '<button data-do="out" data-id="' + p.id + '" aria-label="Take ' + esc(p.name) + ' out">×</button></div>').join('')
        : '<p class="empty">Nobody is here yet. Friends join with the link or the QR code.</p>') +
      '</div><div class="buttons"><button class="btn" data-do="robot"' + (n >= Rules.MAX_PLAYERS ? ' disabled' : '') + '>Add a robot</button><button class="btn red" data-do="start"' + (n < 2 ? ' disabled' : '') + '>' + (n < 2 ? '2 players needed' : 'Start the trip') + '</button></div></div>' +
      '<div class="right"><h2>Join with your phone</h2>' + invite() + '</div></div>');
  }
  function drawOver() {
    const place3 = ['1st', '2nd', '3rd'];
    put($('cover'), '<div class="sheet end"><p class="eyebrow">Dhaka to Makkah</p><h1>The trip is over</h1><div class="ranks">' + S.ranking.map((id, i) => {
      const p = P(id); return '<div class="rank' + (i === 0 ? ' first' : '') + '"><i>' + (place3[i] || i + 1) + '</i>' + A.animal(p.animal, i === 0 ? 96 : 64) + '<b>' + esc(p.name) + '</b><span>' + (p.done ? 'Makkah' : place(p.pos)) + '</span></div>';
    }).join('') + '</div><button class="btn red" data-do="again">Play again</button></div>');
  }
  const drawSound = () => { $('soundBtn').innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor"/><path d="' + (Sound.on ? 'M16 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13' : 'M16 9l6 6M22 9l-6 6') + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'; $('soundBtn').setAttribute('aria-label', Sound.on ? 'Turn the sound off' : 'Turn the sound on'); };
  function drawMenu() {
    $('menu').innerHTML = '<h2>Game ' + code + '</h2>' + invite() + '<button class="btn" data-do="sound">Sound: ' + (Sound.on ? 'on' : 'off') + '</button><button class="btn" data-do="book">Rulebook</button><button class="btn" data-do="full">Full screen</button><button class="btn" data-do="again">End this game</button><button class="btn" data-do="close">Close</button>';
  }

  // A new game with the same friends and the same link
  function again() {
    const old = game.G.players.filter(p => !p.gone);
    game = Rules.create(); bots = Bots.create(game, { think });
    old.forEach(p => game.join(p.id, p.name, p.animal, p.bot));
    queue = []; lastSeq = 0; news = null; tally = null; lit = null; S = null; L = null;
    changed();
  }

  // The rulebook lies on top of the game, and the game goes on under it. The Play button in the book closes it.
  // The book stays loaded, so it opens again on the same page.
  function book(open) {
    const el = $('book');
    if (open && !el.firstChild) el.innerHTML = '<iframe src="rules.html" title="Rulebook"></iframe>';
    el.classList.toggle('open', open); el.inert = !open; $('stage').inert = open;
    if (open) { $('menu').hidden = true; el.firstChild.focus(); } else $('infoBtn').focus({ preventScroll: true });
  }
  addEventListener('message', e => { const f = $('book').firstChild; if (f && e.source === f.contentWindow && e.data === 'wt.play') book(false); });
  // A rulebook in another tab asks if a game is open, before it opens a second one
  if (window.BroadcastChannel) { const ask = new BroadcastChannel('wt.host'); ask.onmessage = e => { if (e.data === 'anybody') ask.postMessage('here'); }; }

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-do]'); if (!b || b.disabled) return;
    const what = b.dataset.do, G = game.G;
    if (what === 'robot') {
      const free = freeAnimals(), name = ROBOTS.find(r => !G.players.some(p => p.name === r));
      if (free.length && name) { game.join('p' + (++nextId), name, free[Math.floor(Math.random() * free.length)], true); changed(); }
    } else if (what === 'out') { game.leave(b.dataset.id, clock()); changed(); }
    else if (what === 'skip') { if (S && !news && S.phase === G.phase && game.skip(clock())) changed(); }
    else if (what === 'start') { if (game.start(clock())) changed(); }
    else if (what === 'copy') {
      const done = () => { b.textContent = 'Copied!'; setTimeout(() => { b.textContent = 'Copy the invitation link'; }, 1500); };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(link()).then(done, () => prompt('Copy this link:', link())); else prompt('Copy this link:', link());
    } else if (what === 'again') { if (G.phase === 'over' || G.phase === 'lobby' || confirm('End this game and go back to the start?')) { $('menu').hidden = true; again(); } }
    else if (what === 'menu') { drawMenu(); $('menu').hidden = !$('menu').hidden; }
    else if (what === 'close') $('menu').hidden = true;
    else if (what === 'book') { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); book(true); }
    else if (what === 'sound') { Sound.toggle(); drawSound(); if (!$('menu').hidden) drawMenu(); sound('tap'); }
    else if (what === 'full') { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {}); $('menu').hidden = true; }
  });

  // The screen is drawn for 1920 x 1080 and then made to fit the window
  function fit() {
    const s = Math.min(innerWidth / 1920, innerHeight / 1080);
    $('stage').style.transform = 'translate(' + ((innerWidth - 1920 * s) / 2).toFixed(1) + 'px,' + ((innerHeight - 1080 * s) / 2).toFixed(1) + 'px) scale(' + s.toFixed(4) + ')';
  }

  /* ---------- go ---------- */
  load(); drawLand(); fit(); drawSound();
  addEventListener('resize', fit);
  lastSeq = game.G.seq;                                // after a refresh: do not show old news again
  net = Net.host(code, { state(s) { line = s; if (S && S.phase === 'lobby') drawLobby(); if (!$('menu').hidden) drawMenu(); }, message: fromPhone }, LOCAL, helper);
  sync(); save();
  setInterval(beat, Math.max(20, 200 / SPEED));
  setInterval(tellAll, 1500);                          // the phones hear from us often, so they know the line is alive
  window.Host = { get game() { return game; }, get code() { return code; }, link, poke: changed };
})();
