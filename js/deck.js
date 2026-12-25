/* World Tour: the deck of city cards next to the rulebook (rules.html).
   A click on the deck deals all cards on the table, face up. A click on a card picks it up and turns it over. */
(function () {
  'use strict';
  const table = document.getElementById('cards'), grid = table.querySelector('.cards'), held = table.querySelector('.held'), place = held.querySelector('.place');
  const book = document.querySelector('.book'), turns = document.querySelector('.turns'), deck = document.querySelector('.deck'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const holds = Book.holds, name = i => Route.stops[holds[i]].name;
  let from = deck, now = -1, pushed = false, leaving = false, moves = [], run = 0;

  const sides = i => '<div class="turner"><div class="front">' + Book.card(holds[i]) + '</div><div class="back">' + Book.back() + '</div></div>';
  function build() {
    if (grid.children.length) return;
    grid.innerHTML = holds.map((n, i) => '<div class="playing" role="button" tabindex="0" data-i="' + i + '" style="--r:' + ((i * 37 % 7 - 3) * 0.45).toFixed(2) + 'deg" aria-label="' + name(i) + ', stop ' + n + '">' + sides(i) + '</div>').join('');
  }
  // Every move ends here, so no card can stay in the air or on its side
  function settle() { moves.forEach(m => m.cancel()); moves = []; }
  // Moves a card between its own place and another place. turn: the card turns over on the way
  function fly(card, spot, o) {
    const r = card.getBoundingClientRect(), k = spot.w / r.width;
    const away = { transform: 'translate(' + (spot.x - r.left - r.width / 2) + 'px,' + (spot.y - r.top - r.height / 2) + 'px) scale(' + k + ') rotate(' + (o.tilt || 0) + 'deg)' }, home = { transform: 'none' };
    const over = { transform: 'rotateY(180deg)' }, open = { transform: 'rotateY(0deg)' }, t = { duration: o.time, delay: o.wait || 0, easing: o.out ? 'ease-in' : 'cubic-bezier(.2,.75,.3,1)', fill: 'both' };
    moves.push(card.animate(o.out ? [home, away] : [away, home], t), card.querySelector('.turner').animate(o.out ? [open, over] : [over, open], t));
  }
  const middle = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; };
  // Where the deck is on the screen. Not in sight? Then the cards come from below.
  function pile() {
    const m = middle(from === deck ? deck.querySelector('.pile') : from), inside = m.w && m.y > -80 && m.y < innerHeight + 80;
    return inside ? { x: m.x, y: m.y, w: from === deck ? m.w : 60 } : { x: innerWidth / 2, y: innerHeight + 90, w: 80 };
  }
  // Waits for all moves. Says false when something newer started in the meantime.
  async function done() {
    const mine = ++run;
    try { await Promise.all(moves.map(m => m.finished)); } catch (e) { /* stopped on purpose */ }
    if (mine !== run) return false;
    settle(); return true;
  }
  const seen = () => [...grid.children].filter(c => { const r = c.getBoundingClientRect(); return r.bottom > -40 && r.top < innerHeight + 40; });

  function deal() {
    build(); settle(); run++;
    const spot = pile();
    table.hidden = false; table.scrollTop = 0; held.hidden = true; now = -1;
    [...grid.children].forEach(c => c.classList.remove('gone'));
    document.body.classList.add('dealt'); book.inert = turns.inert = true;
    table.focus({ preventScroll: true });
    if (calm.matches) return;
    seen().forEach((c, i) => fly(c, spot, { time: 480, wait: i * 32, tilt: i % 2 ? 24 : -24 }));
    done();
  }
  async function collect() {
    settle(); run++; held.hidden = true; now = -1;
    [...grid.children].forEach(c => c.classList.remove('gone'));
    document.body.classList.remove('dealt'); book.inert = turns.inert = false;
    if (!calm.matches) { const spot = pile(); seen().reverse().forEach((c, i) => fly(c, spot, { time: 260, wait: i * 9, out: true })); if (!await done()) return; }
    table.hidden = true;
    if (from.offsetParent !== null) from.focus({ preventScroll: true });
  }

  function pick(i) {
    if (!isOpen()) return;
    settle(); run++;
    if (now >= 0) grid.children[now].classList.remove('gone');
    const slot = grid.children[i]; now = i;
    slot.scrollIntoView({ block: 'nearest' });
    const spot = middle(slot);
    slot.classList.add('gone'); held.hidden = false;
    place.innerHTML = '<div class="playing" tabindex="-1">' + sides(i) + '</div>';
    const card = place.firstChild; card.focus({ preventScroll: true });
    if (!calm.matches) { fly(card, spot, { time: 520 }); done(); }
  }
  async function put() {
    if (now < 0 || !isOpen()) return;
    const slot = grid.children[now]; now = -1; settle();
    if (!calm.matches) { fly(place.firstChild, middle(slot), { time: 240, out: true }); if (!await done()) { slot.classList.remove('gone'); return; } }
    slot.classList.remove('gone'); held.hidden = true; slot.focus({ preventScroll: true });
  }
  const step = d => pick((now + d + holds.length) % holds.length);

  // The address ends in #cards when the cards are open, so the back button of a phone closes them.
  // Not inside the game: there the back button belongs to the game page and closes the whole book.
  const inGame = window.parent !== window;
  const isOpen = () => document.body.classList.contains('dealt');
  function open(el) { if (isOpen()) return; from = el || deck; if (!inGame) { history.pushState(null, '', '#cards'); pushed = true; } deal(); }
  function close() { if (!isOpen() || leaving) return; if (pushed) { leaving = true; history.back(); } else { if (!inGame) history.replaceState(null, '', location.pathname + location.search); collect(); } }
  if (!inGame) addEventListener('popstate', () => { leaving = false; const want = location.hash === '#cards'; if (want && !isOpen()) { from = deck; pushed = true; deal(); } else if (!want && isOpen()) { pushed = false; collect(); } });

  document.querySelectorAll('[data-deck]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); open(el); }));
  table.querySelector('[data-close]').addEventListener('click', close);
  grid.addEventListener('click', e => { const c = e.target.closest('.playing'); if (c) pick(+c.dataset.i); });
  grid.addEventListener('keydown', e => { const c = e.target.closest('.playing'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); pick(+c.dataset.i); } });
  held.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); else put(); });
  addEventListener('keydown', e => {
    if (!isOpen()) return;
    if (e.key === 'Escape') { if (now >= 0) put(); else close(); } else if (now >= 0 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); step(e.key === 'ArrowRight' ? 1 : -1); }
  });
  let x0 = null;
  held.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  held.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 50 && now >= 0) { e.preventDefault(); step(dx < 0 ? 1 : -1); } });

  if (location.hash === '#cards') deal();
})();
