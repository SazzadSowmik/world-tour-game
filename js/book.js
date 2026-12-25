/* World Tour: the pictures for the rulebook and the city cards (rules.html).
   The words are in rules.html and in cards.js. This file only draws. */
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
  // The edge of a painted picture: a little rough, like paint on old paper. sides: which of the four are rough (top, right, bottom, left)
  function edge(w, h, sides) {
    let seed = w * 31 + h * 7, d = 4; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, p = [];
    [[0, 0, w, 0, 0, 1], [w, 0, w, h, -1, 0], [w, h, 0, h, 0, -1], [0, h, 0, 0, 1, 0]].forEach(([x, y, x2, y2, nx, ny], i) => {
      const n = Math.round(Math.hypot(x2 - x, y2 - y) / 9);
      for (let j = 0; j < n; j++) { d = Math.max(1, Math.min(10, d + (rnd() - 0.5) * 7)); const k = sides[i] ? d : 0, t = j / n; p.push((x + (x2 - x) * t + nx * k).toFixed(1) + ' ' + (y + (y2 - y) * t + ny * k).toFixed(1)); }
    });
    return 'M' + p.join('L') + 'Z';
  }
  const frame = (w, h, inner, bg, sides) => { const id = 'c' + (++clip); return '<svg viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><defs><clipPath id="' + id + '"><path d="' + edge(w, h, sides || [1, 1, 1, 1]) + '"/></clipPath></defs><g clip-path="url(#' + id + ')"><rect width="' + w + '" height="' + h + '" fill="' + (bg || '#e8edf0') + '"/>' + inner + '</g></svg>'; };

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
  const line = 'M' + R.stops.slice(1).map(s => px(s.lon).toFixed(0) + ' ' + py(s.lat).toFixed(0)).join('L');
  const small = fill => M.small.map((d, i) => '<path d="' + d + '" fill="' + (fill || M.colors[i]) + '"/>').join('');
  // The compass rose: eight points around the middle of a circle with radius 100
  const spike = (a, r, w) => { const q = (b, k) => (Math.sin(b) * k).toFixed(1) + ' ' + (-Math.cos(b) * k).toFixed(1); return ['M0 0L' + q(a, r) + 'L' + q(a - Math.PI / 4, w) + 'Z', 'M0 0L' + q(a, r) + 'L' + q(a + Math.PI / 4, w) + 'Z']; };
  const rose = (ink, paper) => [1, 3, 5, 7].map(i => spike(i * Math.PI / 4, 66, 20)).concat([0, 2, 4, 6].map(i => spike(i * Math.PI / 4, 100, 22))).map(p => '<path d="' + p[0] + '" fill="' + ink + '"/><path d="' + p[1] + '" fill="' + paper + '" stroke="' + ink + '" stroke-width="1.5" stroke-linejoin="round"/>').join('');
  function world() {
    const grid = [-120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map(a => 'M' + px(a).toFixed(0) + ' 0V900').join('') + [60, 30, 0, -30].map(a => 'M0 ' + py(a).toFixed(0) + 'H1848').join('');
    return '<svg viewBox="0 6 1848 870" role="img" aria-label="The road from Dhaka to Makkah on the world map"><defs><clipPath id="wm"><path d="' + edge(1848 / 3, 876 / 3, [0, 0, 1, 0]) + '" transform="scale(3)"/></clipPath></defs><g clip-path="url(#wm)"><rect width="1848" height="876" fill="#b9d3cf"/><path d="' + grid + '" stroke="#7d9d9c" stroke-width="2" fill="none"/>' + small() +
      '<path d="' + line + '" fill="none" stroke="#fdf6e3" stroke-width="13" stroke-linejoin="round"/><path d="' + line + '" fill="none" stroke="#3a1f14" stroke-width="5" stroke-linejoin="round" stroke-dasharray="12 9"/>' +
      Object.keys(R.special).map(n => '<circle cx="' + px(R.stops[n].lon).toFixed(0) + '" cy="' + py(R.stops[n].lat).toFixed(0) + '" r="11" fill="' + tone(+n) + '" stroke="#fdf6e3" stroke-width="4"/>').join('') +
      [1, R.MAKKAH].map(n => '<circle cx="' + px(R.stops[n].lon).toFixed(0) + '" cy="' + py(R.stops[n].lat).toFixed(0) + '" r="16" fill="' + GOLD + '" stroke="' + INK + '" stroke-width="5"/>').join('') + at(170, 660, 1.25, rose('#5b3a22', '#f3e6c6')) + '</g></svg>';
  }
  // The world as a golden globe, for the cover. The middle is between Dhaka and Makkah.
  function globe() {
    const D = Math.PI / 180, L0 = 66 * D, P0 = 20 * D, r = 150;
    const see = (lon, lat) => { const l = lon * D - L0, p = lat * D, c = Math.sin(P0) * Math.sin(p) + Math.cos(P0) * Math.cos(p) * Math.cos(l); let x = Math.cos(p) * Math.sin(l), y = Math.cos(P0) * Math.sin(p) - Math.sin(P0) * Math.cos(p) * Math.cos(l); if (c < 0) { const k = Math.hypot(x, y) || 1; x /= k; y /= k; } return [x * r, -y * r, c >= 0]; };
    const xy = q => q[0].toFixed(1) + ' ' + q[1].toFixed(1);
    const land = M.land.map(l => l[2].split('Z').map(part => { const pts = part.replace('M', '').split('L').map(t => t.trim().split(' ').map(Number)).filter(t => t.length === 2 && !isNaN(t[1])).map(([x, y]) => see(x / 1848 * 298 - 134, 77.5 - y / 878 * 135)); return pts.some(q => q[2]) ? 'M' + pts.map(xy).join('L') + 'Z' : ''; }).join('')).join('');
    const run = pts => { let d = '', pen = false; pts.forEach(q => { if (q[2]) d += (pen ? 'L' : 'M') + xy(q); pen = q[2]; }); return d; };
    const lines = Array.from({ length: 12 }, (_, i) => run(Array.from({ length: 57 }, (_, j) => see(i * 30 - 180, -84 + j * 3)))).join('') + [-60, -30, 0, 30, 60].map(a => run(Array.from({ length: 121 }, (_, j) => see(j * 3 - 180, a)))).join('');
    const ticks = Array.from({ length: 72 }, (_, i) => { const a = i * 5 * D, b = i % 6 ? 176 : 172; return 'M' + (Math.sin(a) * b).toFixed(1) + ' ' + (-Math.cos(a) * b).toFixed(1) + 'L' + (Math.sin(a) * 182).toFixed(1) + ' ' + (-Math.cos(a) * 182).toFixed(1); }).join('');
    const G = '#e3bb5c', dot = n => { const q = see(R.stops[n].lon, R.stops[n].lat); return '<circle cx="' + q[0].toFixed(1) + '" cy="' + q[1].toFixed(1) + '" r="7" fill="#fff3cf" stroke="#0f2f26" stroke-width="3"/>'; };
    return '<svg viewBox="-262 -262 524 524" role="img" aria-label="A golden globe with the road from Dhaka to Makkah"><defs><clipPath id="gl"><circle r="150"/></clipPath></defs><g transform="scale(2.5)">' + rose('#c9993c', '#17443a') + '</g><circle r="190" fill="#123b31" stroke="' + G + '" stroke-width="3"/><path d="' + ticks + '" stroke="' + G + '" stroke-width="2"/><circle r="164" fill="none" stroke="' + G + '" stroke-width="1.5"/><circle r="150" fill="#0f332a"/>' +
      '<g clip-path="url(#gl)"><path d="' + lines + '" fill="none" stroke="' + G + '" stroke-width="0.8" stroke-opacity="0.45"/><path d="' + land + '" fill="' + G + '" stroke="#0f332a" stroke-width="0.7"/><path d="' + run(R.stops.slice(1).map(s => see(s.lon, s.lat))) + '" fill="none" stroke="#7d1f12" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="5 3.5"/></g><circle r="150" fill="none" stroke="' + G + '" stroke-width="3"/>' + dot(1) + dot(R.MAKKAH) + '</svg>';
  }

  /* ---------- the pictures ---------- */
  const phone = (x, y, w, inner) => '<g transform="translate(' + x + ' ' + y + ') scale(' + w / 100 + ')"><rect width="100" height="176" rx="15" fill="' + INK + '"/><rect x="7" y="9" width="86" height="158" rx="9" fill="#ffffff"/>' + inner + '</g>';
  const bubble = (x, y, w, h, tail) => '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="16" fill="#ffffff"/><path d="' + tail + '" fill="#ffffff"/>';
  const lamp = (x, y, k) => at(x, y, k, '<path d="M12 36V26a12 12 0 0 1 24 0v10z" fill="' + RED + '"/><path d="M24 14a12 12 0 0 1 12 12v10H24z" fill="#a82510"/><rect x="7" y="36" width="34" height="7" rx="2" fill="#aeb6bc"/><path d="M24 3v6M7 9l4 5M41 9l-4 5M2 24h5M41 24h5" stroke="' + RED + '" stroke-width="3" stroke-linecap="round"/>');
  const bars = (w, h) => '<path d="' + [0.1, 0.3, 0.5, 0.7, 0.9].map(u => 'M' + (w * u).toFixed(0) + ' 0V' + h).join('') + 'M0 24H' + w + 'M0 ' + (h - 24) + 'H' + w + '" stroke="' + INK + '" stroke-width="9"/>';
  const PICTURE = {
    world, globe,
    desk: () => '<svg viewBox="0 20 1848 850" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + small('#1b3f49') + '</svg>',
    // Night. The police car shines its light on somebody who says a 5.
    night() {
      const city = [[0, 70, 46], [40, 44, 40], [84, 92, 54], [132, 60, 38], [176, 84, 60], [232, 38, 42], [270, 74, 50], [324, 52, 44], [372, 88, 56], [424, 62, 40], [468, 34, 46], [512, 78, 50], [566, 56, 60]];
      return frame(620, 344, '<g transform="translate(0 30)"><circle cx="520" cy="58" r="28" fill="#f3e3b0"/><circle cx="532" cy="50" r="25" fill="#223250"/>' + [[60, 30], [130, 56], [212, 24], [300, 46], [372, 20], [430, 66], [590, 104], [24, 92]].map(q => '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="2.2" fill="#f3e3b0"/>').join('') +
        city.map(([x, y, w], i) => '<path d="M' + x + ' ' + (y + 60) + 'H' + (x + w) + 'V240H' + x + 'Z" fill="' + (i % 2 ? '#2f4266' : '#293a5b') + '"/>' + [0, 1, 2, 3, 4, 5, 6, 7].filter(j => (i * 5 + j * 3) % 4 === 0).map(j => '<rect x="' + (x + 8 + (j % 2) * (w / 2 - 4)) + '" y="' + (y + 72 + Math.floor(j / 2) * 22) + '" width="8" height="11" fill="#f0c65a"/>').join('')).join('') +
        '<path d="M0 226H620V300H0Z" fill="#3a4350"/><path d="M0 270H620" stroke="#e9dcb8" stroke-width="4" stroke-dasharray="34 26"/><path d="M452 206L60 120V268L452 236Z" fill="#ffe9a3" fill-opacity="0.32"/>' +
        beast('Tiger', 96, 118, 132) + bubble(232, 84, 82, 82, 'M246 146L222 172L264 162Z').replace(/#ffffff/g, '#fffaf0') + die(5, 246, 98, 54) + at(446, 140, 1.12, A.pic('carWhite')) + lamp(476, 86, 1.36) + '<path d="M0 300H620V340H0Z" fill="#3a4350"/></g>', '#223250', [0, 0, 1, 0]);
    },
    roll: () => frame(240, 170, phone(78, 14, 84, at(20, 50, 0.6, A.dieShapes(2, RED, '#ffffff')) + text(50, 134, 'Secret', 17, MUTE, 'middle')), '#dfe9ee'),
    say: () => frame(240, 170, bubble(118, 22, 100, 100, 'M122 74L102 90L122 100Z') + die(5, 132, 36, 72) + beast('Tiger', 8, 58, 108), '#f3dfb4'),
    call: () => frame(240, 170, phone(22, 14, 84, text(50, 42, 'Is it a lie?', 13, INK, 'middle', 700) + '<rect x="15" y="60" width="70" height="36" rx="5" fill="#ffffff" stroke="' + INK + '" stroke-width="2"/>' + text(50, 83, 'Believe', 14, INK, 'middle') + '<rect x="15" y="106" width="70" height="36" rx="5" fill="' + RED + '"/>' + text(50, 129, 'Call 999', 14, '#ffffff', 'middle')) + beast('Owl', 122, 52, 104), '#f0d3cd'),
    go: () => frame(240, 170, '<path d="M-10 146L250 92" stroke="#ffffff" stroke-width="20"/><path d="M-10 146L250 92" stroke="' + INK + '" stroke-width="7" stroke-dasharray="18 13"/>' + [24, 72, 120, 168, 216].map((x, i) => '<circle cx="' + x + '" cy="' + (139 - i * 10) + '" r="13" fill="#ffffff" stroke="' + INK + '" stroke-width="4"/>').join('') + '<path d="M40 96Q112 14 176 40" fill="none" stroke="' + INK + '" stroke-width="5" stroke-dasharray="3 11" stroke-linecap="round"/>' + beast('Tiger', 162, 22, 74), '#a9d1ad'),
    start: () => frame(394, 330, '<path d="M0 250H394V330H0Z" fill="#c9b08a"/><rect x="34" y="58" width="258" height="172" rx="12" fill="' + INK + '"/><rect x="44" y="68" width="238" height="152" rx="4" fill="' + SEA + '"/>' +
      '<svg x="44" y="82" width="238" height="124" viewBox="0 20 1848 850" preserveAspectRatio="xMidYMid slice">' + small() + '<path d="' + line + '" fill="none" stroke="' + INK + '" stroke-width="10"/></svg>' +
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

  const SC = "'Alegreya SC', Alegreya, serif";
  // The back of a city card: green leather with a gold compass, the same as the cover of the book
  function back() {
    const word = '<text x="100" y="62" font-size="25" font-weight="800" fill="#e3bb5c" text-anchor="middle" style="font-family:' + SC + '">World Tour</text>';
    return '<svg viewBox="0 0 200 310" aria-hidden="true"><rect width="200" height="310" rx="11" fill="#f4e8cc"/><rect x="8" y="8" width="184" height="294" rx="6" fill="#123b31"/><path d="M32 18H168a14 14 0 0 0 14 14V278a14 14 0 0 0-14 14H32a14 14 0 0 0-14-14V32a14 14 0 0 0 14-14Z" fill="none" stroke="#e3bb5c" stroke-width="2.4"/>' +
      at(100, 155, 0.78, rose('#c9993c', '#17443a')) + '<g fill="none" stroke="#e3bb5c"><circle cx="100" cy="155" r="58" stroke-width="2"/><circle cx="100" cy="155" r="51" stroke-width="5" stroke-dasharray="1.6 7.3"/></g>' + word + '<g transform="rotate(180 100 155)">' + word + '</g></svg>';
  }
  window.Book = { holds, card, back };

  /* ---------- the things on the pages ---------- */
  // A postage stamp from a stop on the road. The value of the stamp is the number of the stop.
  function stamp(el) {
    const n = +el.dataset.stop, name = R.stops[n].name, [w, h] = A.PICS[el.dataset.art], k = Math.min(84 / w, 74 / h);
    let d = 'M8 8'; const hole = (dx, dy, c) => { for (let i = 0; i < c; i++) d += 'l' + dx * 0.2 + ' ' + dy * 0.2 + 'a' + 3.2 + ' ' + 3.2 + ' 0 0 0 ' + dx * 0.6 + ' ' + dy * 0.6 + 'l' + dx * 0.2 + ' ' + dy * 0.2; };
    hole(10.4, 0, 10); hole(0, 10.4, 12); hole(-10.4, 0, 10); hole(0, -10.4, 12);
    el.innerHTML = '<svg viewBox="0 0 158 142" role="img" aria-label="Stop ' + n + ': ' + name + '"><path d="' + d + 'Z" fill="#fffaf0"/><rect x="17" y="17" width="86" height="107" fill="#f4dfae"/><circle cx="60" cy="66" r="33" fill="#f9efd2"/>' + at(60 - w * k / 2, 99 - h * k, k, A.pic(el.dataset.art)) +
      '<rect x="17" y="102" width="86" height="22" fill="#7c1d10"/><text x="60" y="118" font-size="' + (name.length > 7 ? 15 : 17) + '" font-weight="800" fill="#fffaf0" text-anchor="middle" style="font-family:' + SC + '">' + name + '</text><text x="22" y="35" font-size="19" font-weight="800" fill="#7c1d10" style="font-family:' + SC + '">' + n + '</text><g transform="translate(77 21)">' + flag(name, 22) + '</g>' +
      '<g fill="none" stroke="#3a1f14" stroke-opacity="0.55" stroke-width="2"><circle cx="112" cy="34" r="25"/><circle cx="112" cy="34" r="17"/><path d="M137 24q5-5 10 0t10 0M138 34q5-5 10 0t10 0M137 44q5-5 10 0t10 0"/></g></svg>';
  }
  // A rubber stamp, like the one in a passport
  function seal(el) { const n = +el.dataset.stop, name = R.stops[n].name; el.innerHTML = '<b>' + n + ' ' + name + flag(name, 26) + '</b><span>' + el.innerHTML + '</span>'; }
  function jumps(el) {
    const up = el.dataset.jumps === 'up', k = Object.keys(R.jumps).map(Number).sort((a, b) => a - b).filter(n => (R.jumps[n] > n) === up);
    el.innerHTML = '<h3 class="' + (up ? 'good' : 'bad') + '">' + A.icon(up ? 'ladder' : 'down', 26) + k.length + ' ' + (up ? 'ladders' : 'jumps back') + '</h3><p>' + (up ? 'Green. They take you forward.' : 'Red. They take you back.') + '</p><table class="jumps"><tr><th>Stop</th><th>From</th><th>To</th><th>Moves</th></tr>' +
      k.map(n => '<tr><td><i style="background:' + tone(n) + '">' + n + '</i></td><td><b>' + R.stops[n].name + '</b></td><td>' + R.stops[R.jumps[n]].name + '</td><td>' + (up ? '+' : '−') + Math.abs(R.jumps[n] - n) + '</td></tr>').join('') + '</table>';
  }
  // One story from the road, with its picture
  function scene(el) {
    const n = R.at(el.dataset.scene), s = R.stops[n];
    el.innerHTML = frame(394, 270, '<g transform="translate(0 -44)">' + Stories.draw(s.name, 'Tiger', A.names.filter(a => a !== 'Tiger')) + '</g>') + (!('tell' in el.dataset) ? '' : '<p><b>' + s.name + ', stop ' + n + '.</b> ' + R.special[n].story.replace('{name}', 'Rahim') + '</p>');
  }
  // The foot of every page is a piece of the road, with landmarks on it. The page number is a stop.
  const SIGHTS = ['rickshaw pagoda taj charminar', 'peaks elephant domes palm', 'opera kangaroo lighthouse fruit', 'fuji wall panda towers', 'yurt pines clocktower balloon', 'colosseum windmill eiffel bigben', 'iceberg whale liberty bridge', 'maya cactus llama sugarloaf', 'baobab giraffe camel pyramids'];
  function foot(page, i) {
    if (!i) return;
    const left = i % 2, sights = SIGHTS[(i - 1) % SIGHTS.length].split(' '), d = page.dataset;
    let x = 0; const row = sights.map(k => { const [w, h] = A.PICS[k], q = 40 / h * (w > 1.6 * h ? 0.75 : 1), g = at(x, 40 - h * q, q, A.pic(k)); x += w * q + 26; return g; }).join('');
    page.insertAdjacentHTML('beforeend', '<div class="foot"><svg viewBox="0 0 ' + (x - 26) + ' 40" aria-hidden="true">' + row + '</svg><p>' + (d.chapter ? '<b>Chapter ' + d.chapter + '</b> ' : '') + d.name + '</p><i>' + (i + 1) + '</i></div>');
    page.classList.add(left ? 'left' : 'right');
    const h2 = page.querySelector('h2'); if (d.chapter && h2 && !h2.classList.contains('less')) h2.insertAdjacentHTML('beforebegin', '<p class="chapter">Chapter ' + d.chapter + '</p>');
  }
  const pages = [...document.querySelectorAll('.page')];
  const toc = el => { const seen = new Set(); el.innerHTML = pages.map((p, i) => { const d = p.dataset; if (!d.name || p.id === 'contents' || seen.has(d.name)) return ''; seen.add(d.name); return '<li><a href="#' + p.id + '"><i>' + (d.chapter || '') + '</i><span>' + d.name + '</span><b>' + (i + 1) + '</b></a></li>'; }).join(''); };

  all('[data-pic]', el => { el.innerHTML = PICTURE[el.dataset.pic](); });
  all('[data-die]', el => { el.innerHTML = A.die(+el.dataset.die, 30, 'red' in el.dataset ? RED : INK); });
  all('.stamp', stamp);
  all('.seal', seal);
  all('[data-toc]', toc);
  all('[data-scene]', scene);
  all('[data-pile]', el => { el.innerHTML = '<span class="back">' + back() + '</span><span class="back">' + back() + '</span><span class="back">' + back() + '</span>'; });
  pages.forEach(foot);
  all('[data-jumps]', jumps);
  all('[data-cards]', el => { el.innerHTML = el.dataset.cards.split(',').map(R.at).map(card).join(''); });
  all('[data-print]', el => el.addEventListener('click', () => print()));
})();
