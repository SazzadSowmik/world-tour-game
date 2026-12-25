/* World Tour: the pictures for the rulebook (rules.html) and the city cards (cards.html).
   The words are in those pages and in cards.js. This file only draws. */
(function () {
  'use strict';
  const R = Route, A = Art, M = window.WorldMap, INK = '#15171a', RED = '#cf2f16', GOOD = '#17803f', GOLD = '#efb92f', MUTE = '#555c63', SEA = '#93c3d8';
  const all = (sel, fn) => document.querySelectorAll(sel).forEach(fn);
  const at = (x, y, k, inner) => '<g transform="translate(' + x + ' ' + y + ') scale(' + k + ')">' + inner + '</g>';
  const beast = (name, x, y, w) => at(x, y, w / 106, A.pieces(name));
  const die = (n, x, y, w, bg) => at(x, y, w / 100, A.dieShapes(n, bg || INK, '#ffffff'));
  const text = (x, y, t, size, fill, anchor, weight) => '<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="' + (weight || 600) + '" fill="' + (fill || INK) + '" text-anchor="' + (anchor || 'start') + '">' + t + '</text>';
  const halo = (x, y, t, size, anchor) => '<text class="halo" x="' + x + '" y="' + y + '" font-size="' + size + '" text-anchor="' + (anchor || 'start') + '">' + t + '</text>';
  const flag = (city, w) => (window.Flags ? Flags.svg(city, w) : '');
  const tone = n => { const s = R.special[n]; return s ? (s.to > n ? GOOD : RED) : n === R.DELHI ? GOLD : '#ffffff'; };
  const dark = n => tone(n) === '#ffffff' || tone(n) === GOLD;
  let clip = 0;
  // A picture with round corners
  const frame = (w, h, inner, bg) => { const id = 'c' + (++clip); return '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><defs><clipPath id="' + id + '"><rect width="' + w + '" height="' + h + '" rx="14"/></clipPath></defs><g clip-path="url(#' + id + ')"><rect width="' + w + '" height="' + h + '" fill="' + (bg || '#e8edf0') + '"/>' + inner + '</g></svg>'; };

  /* ---------- small maps, on the real map of the world ---------- */
  const px = lon => (lon + 134) / 298 * 1848, py = lat => (77.5 - lat) / 135 * 878;
  const circle = (n, x, y, r) => '<circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="' + tone(n) + '" stroke="' + (dark(n) ? INK : '#ffffff') + '" stroke-width="3"/>' +
    text(x.toFixed(1), (y + r * 0.36).toFixed(1), n, n > 99 ? r * 0.86 : r * 1.05, dark(n) ? INK : '#ffffff', 'middle', 700);
  // names: stop -> [x, y, side] next to its circle. push: stop -> [x, y] when two stops are too close
  function map(from, to, w, h, k, X, Y, names, push = {}) {
    const x0 = px(X) - w / 2 / k, y0 = py(Y) - h / 2 / k, p = {};
    for (let n = from; n <= to; n++) { const s = R.stops[n], d = push[n] || [0, 0]; p[n] = [(px(s.lon) - x0) * k + d[0], (py(s.lat) - y0) * k + d[1]]; }
    const path = 'M' + Object.values(p).map(q => q.map(v => v.toFixed(1)).join(' ')).join('L');
    return frame(w, h, '<g transform="scale(' + k + ') translate(' + -x0 + ' ' + -y0 + ')">' + M.land.map(l => '<path d="' + l[2] + '" fill="' + M.colors[l[0]] + '" stroke="#ffffff" stroke-opacity="0.75" stroke-width="' + 2 / k + '"/>').join('') + '</g>' +
      '<path d="' + path + '" fill="none" stroke="#ffffff" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><path d="' + path + '" fill="none" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="13 11"/>' +
      Object.keys(p).map(n => circle(+n, p[n][0], p[n][1], 15)).join('') +
      Object.keys(names).map(n => halo((p[n][0] + names[n][0]).toFixed(1), (p[n][1] + names[n][1]).toFixed(1), R.stops[n].name, 20, names[n][2])).join(''), SEA);
  }
  function world() {
    const route = 'M' + R.stops.slice(1).map(s => px(s.lon).toFixed(0) + ' ' + py(s.lat).toFixed(0)).join('L');
    return '<svg viewBox="0 20 1848 850" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The road from Dhaka to Makkah on the world map">' + M.small.map((d, i) => '<path d="' + d + '" fill="' + M.colors[i] + '"/>').join('') +
      '<path d="' + route + '" fill="none" stroke="#ffffff" stroke-width="9" stroke-linejoin="round"/><path d="' + route + '" fill="none" stroke="' + INK + '" stroke-width="3.5" stroke-linejoin="round" stroke-dasharray="9 7"/>' +
      Object.keys(R.special).map(n => '<circle cx="' + px(R.stops[n].lon).toFixed(0) + '" cy="' + py(R.stops[n].lat).toFixed(0) + '" r="9" fill="' + tone(+n) + '" stroke="#ffffff" stroke-width="3.5"/>').join('') +
      [1, R.MAKKAH].map(n => '<circle cx="' + px(R.stops[n].lon).toFixed(0) + '" cy="' + py(R.stops[n].lat).toFixed(0) + '" r="12" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="4"/>').join('') + '</svg>';
  }

  /* ---------- the pictures ---------- */
  const phone = (x, y, w, inner) => '<g transform="translate(' + x + ' ' + y + ') scale(' + w / 100 + ')"><rect width="100" height="176" rx="15" fill="' + INK + '"/><rect x="7" y="9" width="86" height="158" rx="9" fill="#ffffff"/>' + inner + '</g>';
  const bubble = (x, y, w, h, tail) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="16" fill="#ffffff"/><path d="' + tail + '" fill="#ffffff"/>';
  const lamp = (x, y, k) => at(x, y, k, '<path d="M12 36V26a12 12 0 0 1 24 0v10z" fill="' + RED + '"/><path d="M24 14a12 12 0 0 1 12 12v10H24z" fill="#a82510"/><rect x="7" y="36" width="34" height="7" rx="2" fill="#aeb6bc"/><path d="M24 3v6M7 9l4 5M41 9l-4 5M2 24h5M41 24h5" stroke="' + RED + '" stroke-width="3" stroke-linecap="round"/>');
  const bars = (w, h) => '<path d="' + [0.1, 0.3, 0.5, 0.7, 0.9].map(u => 'M' + (w * u).toFixed(0) + ' 0V' + h).join('') + 'M0 24H' + w + 'M0 ' + (h - 24) + 'H' + w + '" stroke="' + INK + '" stroke-width="9"/>';
  const PICTURE = {
    world,
    roll: () => frame(240, 170, phone(78, 14, 84, at(20, 50, 0.6, A.dieShapes(2, RED, '#ffffff')) + text(50, 134, 'Secret', 17, MUTE, 'middle')), '#dfe9ee'),
    say: () => frame(240, 170, bubble(118, 22, 100, 100, 'M122 74L102 90L122 100Z') + die(5, 132, 36, 72) + beast('Tiger', 8, 58, 108), '#f3dfb4'),
    call: () => frame(240, 170, phone(22, 14, 84, text(50, 42, 'Is it a lie?', 13, INK, 'middle', 700) + '<rect x="15" y="60" width="70" height="36" rx="5" fill="#ffffff" stroke="' + INK + '" stroke-width="2"/>' + text(50, 83, 'Believe', 14, INK, 'middle') + '<rect x="15" y="106" width="70" height="36" rx="5" fill="' + RED + '"/>' + text(50, 129, 'Call 999', 14, '#ffffff', 'middle')) + beast('Owl', 122, 52, 104), '#f0d3cd'),
    go: () => frame(240, 170, '<path d="M-10 146L250 92" stroke="#ffffff" stroke-width="20"/><path d="M-10 146L250 92" stroke="' + INK + '" stroke-width="7" stroke-dasharray="18 13"/>' + [24, 72, 120, 168, 216].map((x, i) => '<circle cx="' + x + '" cy="' + (139 - i * 10) + '" r="13" fill="#ffffff" stroke="' + INK + '" stroke-width="4"/>').join('') + '<path d="M40 96Q112 14 176 40" fill="none" stroke="' + INK + '" stroke-width="5" stroke-dasharray="3 11" stroke-linecap="round"/>' + beast('Tiger', 162, 22, 74), '#a9d1ad'),
    start: () => frame(394, 330, '<path d="M0 250H394V330H0Z" fill="#c9b08a"/><rect x="34" y="58" width="258" height="172" rx="12" fill="' + INK + '"/><rect x="44" y="68" width="238" height="152" rx="4" fill="' + SEA + '"/>' +
      '<svg x="44" y="82" width="238" height="124" viewBox="0 20 1848 850" preserveAspectRatio="xMidYMid slice">' + M.small.map((d, i) => '<path d="' + d + '" fill="' + M.colors[i] + '"/>').join('') + '<path d="M' + R.stops.slice(1).map(s => px(s.lon).toFixed(0) + ' ' + py(s.lat).toFixed(0)).join('L') + '" fill="none" stroke="' + INK + '" stroke-width="10"/></svg>' +
      '<path d="M14 230H312L330 254H-4Z" fill="#3a4046"/><path d="M132 230H194L198 240H128Z" fill="#6b737a"/>' + phone(268, 128, 92, beast('Rabbit', 21, 36, 58) + '<rect x="15" y="112" width="70" height="34" rx="5" fill="' + RED + '"/>' + text(50, 134, 'Join', 17, '#ffffff', 'middle')), '#d9e8ef'),
    visa: () => frame(394, 330, '<path d="M0 238H394V330H0Z" fill="#b7c0c6"/><g transform="translate(214 58) scale(1.0)"><path d="M10 34H84V212H14Z" fill="#f4f6f7"/><path d="M84 34H158L154 212H84Z" fill="#dfe4e7"/><path d="M16 0H84V38H2Z" fill="#2b2f34"/><path d="M84 0H152L166 38H84Z" fill="' + INK + '"/>' + text(84, 27, 'Visa', 26, '#ffffff', 'middle', 700) + '<rect x="40" y="66" width="88" height="64" rx="4" fill="#a9c6d3"/><rect x="26" y="130" width="116" height="13" fill="#8d6a3c"/>' + at(61, 72, 0.44, A.pieces('Cow')) + '<rect x="62" y="152" width="44" height="60" fill="#c3ccd1"/></g>' +
      beast('Penguin', 122, 176, 98) + beast('Frog', 48, 188, 92) + beast('Giraffe', -36, 184, 98) +
      '<path d="M16 206V292M196 206V292" stroke="#b98a24" stroke-width="7"/><path d="M16 214Q106 262 196 214" fill="none" stroke="#7b3b49" stroke-width="8"/><circle cx="16" cy="202" r="9" fill="' + GOLD + '"/><circle cx="196" cy="202" r="9" fill="' + GOLD + '"/><path d="M0 294H32M180 294H212" stroke="#b98a24" stroke-width="7"/>', '#e4ebee'),
    kadina: () => map(1, 7, 394, 330, 2.3, 81.6, 21.1, { 1: [6, -23, 'middle'], 2: [-2, 36, 'middle'], 3: [23, 2, 'start'], 4: [23, 8, 'start'], 5: [-16, 36, 'middle'], 6: [22, 14, 'start'], 7: [-22, -4, 'end'] }, { 1: [10, -6], 2: [-6, 8], 6: [10, 12], 7: [-8, -10] }),
    arrive: () => map(R.LAST + 1, R.MAKKAH, 394, 330, 3.0, 37.6, 27.7, { 194: [-22, 2, 'end'], 195: [22, 2, 'start'], 196: [22, 12, 'start'], 197: [-22, 10, 'end'], 198: [22, 6, 'start'], 199: [-22, 6, 'end'], 200: [22, 10, 'start'] }, { 194: [-16, -8], 195: [14, -8], 196: [0, 6], 197: [-8, 4], 198: [8, 10] }),
    secret: () => frame(394, 330, '<path d="M0 262H394V330H0Z" fill="#8fbf9b"/>' + phone(14, 122, 100, text(50, 38, 'You rolled', 14, INK, 'middle') + at(22, 48, 0.56, A.dieShapes(2, RED, '#ffffff')) + [1, 2, 3, 4, 5, 6].map((n, i) => at(16 + (i % 3) * 24, 114 + Math.floor(i / 3) * 24, 0.2, A.dieShapes(n, n === 2 ? RED : INK, '#ffffff'))).join('')) +
      beast('Tiger', 112, 128, 170) + bubble(238, 24, 138, 138, 'M262 156L236 190L292 158Z') + die(5, 257, 43, 100), '#f3dfb4'),
    siren: () => '<svg viewBox="0 0 48 48" aria-hidden="true">' + lamp(0, 0, 1).replace(/#aeb6bc/, '#e8edf0') + '</svg>',
    lie: () => frame(320, 190, beast('Tiger', 78, 22, 164) + bars(320, 190), '#e3e7ea'),
    true: () => frame(320, 190, beast('Tiger', 14, 34, 144) + die(0, 200, 60, 74, GOLD).replace(/#ffffff/g, INK) + '<path d="M172 118A66 66 0 0 1 276 44M302 76A66 66 0 0 1 198 150" fill="none" stroke="' + INK + '" stroke-width="7" stroke-linecap="round"/><path d="M292 58L264 54L282 32ZM182 136L210 140L192 162Z" fill="' + INK + '"/>', '#f6e8bf'),
    quiet: () => frame(320, 190, '<path d="M0 146H320V190H0Z" fill="#b9c3ca"/><rect x="26" y="46" width="132" height="108" fill="#5f93b8"/><path d="M12 48L92 12L172 48Z" fill="#325d7c"/>' + text(92, 74, 'Police', 22, '#ffffff', 'middle', 700) + '<rect x="72" y="90" width="40" height="64" fill="#2b3b47"/><rect x="36" y="94" width="26" height="26" fill="#f6d36b"/><rect x="122" y="94" width="26" height="26" fill="#f6d36b"/>' + beast('Turtle', 194, 78, 104) + text(222, 52, 'z', 26, MUTE, 'start', 700) + text(244, 36, 'z', 34, MUTE, 'start', 700), '#dbe5ea'),
    first: () => frame(394, 330, '<path d="M0 266H394V330H0Z" fill="#c9962b"/><rect x="30" y="44" width="334" height="110" rx="14" fill="#ffffff"/><path d="M268 58V140" stroke="#b4babf" stroke-width="3" stroke-dasharray="8 7"/>' + text(52, 92, 'First Class', 38, INK, 'start', 700) + text(52, 126, 'Roll again', 24, MUTE) + die(6, 288, 71, 56) + beast('Rabbit', 116, 140, 162), '#f4d98a'),
    // Seoul is stop 43. Five forward is Chongqing, five back is Kaohsiung.
    example() {
      const x = n => 60 + (n - 38) * 58, y = 150, arc = (a, b) => 'M' + (x(a) + (b > a ? 12 : -12)) + ' ' + (y - 24) + 'C' + (x(a) + (b > a ? 60 : -60)) + ' ' + (y - 88) + ' ' + x(b) + ' ' + (y - 110) + ' ' + x(b) + ' ' + (y - 30);
      let s = '<path d="M' + x(38) + ' ' + y + 'H' + x(48) + '" stroke="#e3e7ea" stroke-width="18" stroke-linecap="round"/><path d="M' + x(38) + ' ' + y + 'H' + x(48) + '" stroke="' + INK + '" stroke-width="6" stroke-dasharray="14 12"/>';
      for (let n = 38; n <= 48; n++) s += n % 5 === 3 ? '<circle cx="' + x(n) + '" cy="' + y + '" r="23" fill="' + (n === 43 ? GOLD : '#ffffff') + '" stroke="' + INK + '" stroke-width="5"/>' + text(x(n), y + 8, n, 23, INK, 'middle', 700) : '<circle cx="' + x(n) + '" cy="' + y + '" r="11" fill="#ffffff" stroke="' + INK + '" stroke-width="4"/>';
      const head = (n, c) => '<path d="M' + (x(n) - 12) + ' ' + (y - 46) + 'L' + x(n) + ' ' + (y - 26) + 'L' + (x(n) + 12) + ' ' + (y - 46) + '" fill="none" stroke="' + c + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>';
      s += '<path d="' + arc(43, 48) + '" fill="none" stroke="' + INK + '" stroke-width="6"/>' + head(48, INK) + '<path d="' + arc(43, 38) + '" fill="none" stroke="' + RED + '" stroke-width="6" stroke-dasharray="2 12" stroke-linecap="round"/>' + head(38, RED);
      s += [38, 43, 48].map(n => text(x(n), y + 58, R.stops[n].name, 24, INK, 'middle', 700)).join('') + text(x(45.5), 56, 'Nobody calls', 24, INK, 'middle') + text(x(40.5), 56, 'Caught', 24, RED, 'middle') + beast('Tiger', x(43) - 31, 40, 62);
      return '<svg viewBox="-14 24 728 200" role="img" aria-label="Rahim in Seoul: 5 stops forward to Chongqing, or caught and 5 stops back to Kaohsiung">' + s + '</svg>';
    },
  };

  /* ---------- the city cards ---------- */
  const holds = Object.keys(R.exits).map(Number).sort((a, b) => a - b);
  function card(n) {
    const s = R.stops[n], [story, goal] = Cards[s.name];
    // A different animal on every card, but never one that is already in the scene
    const list = A.names.filter(a => !(s.name === 'Mogadishu' && a === 'Camel')), i = holds.indexOf(n), me = list[i % list.length], others = A.names.filter(a => a !== me);
    const id = 'c' + (++clip), dice = s.exit ? s.exit.map(e => A.die(e, 60, RED)).join('') : '';
    const out = !s.exit ? '<b>Miss 1 turn</b><span>Then go on.</span>' : s.exit.length > 1 ? '<b>Two 6s</b><span>One by one is fine.</span>' : '<b>Roll a ' + s.exit[0] + '</b><span>' + (n === R.AGRA ? 'Only a real ' + s.exit[0] + ' counts.' : 'Then you may leave.') + '</span>';
    return '<article class="city"><svg class="scene" viewBox="0 0 394 330" role="img" aria-label="' + s.name + '"><defs><clipPath id="' + id + '"><rect width="394" height="330"/></clipPath></defs><g clip-path="url(#' + id + ')">' + Stories.draw(s.name, me, others.slice(i % 7).concat(others)) + '</g></svg>' +
      '<div class="tale"><h2><i>' + n + '</i><span' + (s.name.length > 9 && !s.name.includes(' ') ? ' class="long"' : '') + '>' + s.name.replace("'", '’') + '</span>' + flag(s.name, 42) + '</h2><p>' + story + '</p></div>' +
      '<div class="goal"><p><span>Objective</span>' + goal + '</p><div class="out">' + (dice || '<span class="lock">' + A.icon('lock', 44) + '</span>') + '<p>' + out + '</p></div></div></article>';
  }

  /* ---------- the road between two parts of the book ---------- */
  const SIGN = { visa: '<span class="sign gold">Real visa</span>', arriving: '<span class="sign">Arriving in Makkah<br>No lying from here</span>' };
  function leg(el) {
    const n = +el.dataset.stop, name = n ? R.stops[n].name : 'Visa line', art = el.dataset.art;
    el.innerHTML = '<div class="side">' + (art ? '<svg viewBox="0 0 ' + A.PICS[art][0] + ' ' + A.PICS[art][1] + '" aria-hidden="true">' + A.pic(art) + '</svg>' : '') + '</div>' +
      '<i style="background:' + tone(n) + ';color:' + (dark(n) ? INK : '#ffffff') + ';border-color:' + (dark(n) ? INK : '#ffffff') + '">' + (n || '') + '</i><div class="name"><b>' + name + (n ? flag(name, 34) : '') + '</b>' + (SIGN[el.dataset.sign] || '') + '</div>';
  }
  function jumps(el) {
    const keys = Object.keys(R.jumps).map(Number).sort((a, b) => a - b), dot = n => '<i style="background:' + tone(n) + '">' + n + '</i>';
    const list = (up, title, text) => { const k = keys.filter(n => (R.jumps[n] > n) === up);
      return '<div><h3 class="' + (up ? 'good' : 'bad') + '">' + A.icon(up ? 'ladder' : 'down', 26) + k.length + ' ' + title + '</h3><p>' + text + '</p><ul class="jumps">' + k.map(n => '<li>' + dot(n) + '<span><b>' + R.stops[n].name + '</b> to ' + R.stops[R.jumps[n]].name + '</span><em>' + (up ? '+' : '−') + Math.abs(R.jumps[n] - n) + '</em></li>').join('') + '</ul></div>'; };
    el.innerHTML = list(true, 'ladders', 'Green. They take you forward.') + list(false, 'jumps back', 'Red. They take you back.');
  }

  all('[data-pic]', el => { el.innerHTML = PICTURE[el.dataset.pic](); });
  all('[data-die]', el => { el.innerHTML = A.die(+el.dataset.die, 30, 'red' in el.dataset ? RED : INK); });
  all('.leg', leg);
  all('[data-jumps]', jumps);
  all('[data-cards]', el => { el.innerHTML = (el.dataset.cards === 'all' ? holds : el.dataset.cards.split(',').map(R.at)).map(card).join(''); });
  all('[data-print]', el => el.addEventListener('click', () => print()));
})();
