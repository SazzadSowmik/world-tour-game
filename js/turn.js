/* World Tour: turns the pages of the rulebook (rules.html).
   On a laptop two pages lie side by side. On a phone the pages are one below the other and this file does nothing. */
(function () {
  'use strict';
  const book = document.querySelector('.book'), pages = [...book.querySelectorAll('.page')], wide = matchMedia('(min-width: 1000px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const buttons = [...document.querySelectorAll('[data-turn]')], last = Math.ceil((pages.length - 1) / 2);
  // Opening 0 is the closed cover. Opening n shows page 2n-1 on the left and page 2n on the right.
  const left = n => pages[2 * n - 1], right = n => pages[2 * n], openingOf = el => Math.ceil(pages.indexOf(el.closest('.page')) / 2);
  let at = 0, moves = [];

  function show() {
    pages.forEach((p, i) => { const on = Math.ceil(i / 2) === at; p.classList.toggle('on', on); p.classList.remove('up'); p.inert = wide.matches && !on; });
    book.classList.toggle('shut', at === 0);
    book.style.setProperty('--read', at / last);
    buttons[0].disabled = at === 0; buttons[1].disabled = at === last;
  }
  // Every move that ever started must end here. A move that is forgotten keeps its page standing on its side, and then the page looks blank.
  function settle() { moves.forEach(m => m.cancel()); moves = []; }
  // One half of a page turn. The page swings on the middle of the book.
  function swing(el, from, to, ease) {
    const o = { duration: 330, easing: ease, fill: 'both' };
    const a = el.animate([{ transform: 'rotateY(' + from + 'deg)' }, { transform: 'rotateY(' + to + 'deg)' }], o);
    const b = el.animate([{ opacity: Math.abs(from) / 90 }, { opacity: Math.abs(to) / 90 }], Object.assign({ pseudoElement: '::after' }, o));
    moves.push(a, b);
    return a.finished;
  }
  async function turn(to) {
    to = Math.max(0, Math.min(last, to));
    if (to === at) return;
    settle();
    const old = at, on = to > old, away = on ? right(old) : left(old), come = on ? left(to) : right(to), stay = on ? left(old) : right(old);
    at = to; show();
    const id = to ? left(to).id : '';
    history.replaceState(null, '', id ? '#' + id : location.pathname + location.search);
    if (!wide.matches || calm.matches || !away.animate) return;
    try {
      if (stay) stay.classList.add('on');
      if (come) come.classList.remove('on');
      away.classList.add('on', 'up');
      await swing(away, 0, on ? -90 : 90, 'ease-in');
      away.classList.remove('on', 'up');
      if (come) { come.classList.add('on', 'up'); await swing(come, on ? 90 : -90, 0, 'ease-out'); }
      settle(); show();
    } catch (e) { /* a new turn started before this one was finished */ }
  }
  function open(hash) {
    const el = hash.length > 1 && document.getElementById(decodeURIComponent(hash.slice(1)));
    return el && book.contains(el) ? el : null;
  }

  buttons.forEach(b => b.addEventListener('click', () => turn(at + +b.dataset.turn)));
  pages[0].addEventListener('click', () => wide.matches && turn(1));
  addEventListener('keydown', e => {
    if (!wide.matches || book.inert || e.metaKey || e.ctrlKey || e.altKey) return;
    const step = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[e.key];
    if (step) { e.preventDefault(); turn(at + step); } else if (e.key === 'Home') turn(0); else if (e.key === 'End') turn(last);
  });
  // A swipe, for tablets
  let x0 = null, y0 = 0;
  book.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; y0 = e.touches[0].clientY; }, { passive: true });
  book.addEventListener('touchend', e => {
    if (x0 === null || !wide.matches) return;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0; x0 = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) turn(at + (dx < 0 ? 1 : -1));
  });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'), el = a && wide.matches && open(a.hash);
    if (el) { e.preventDefault(); turn(openingOf(el)); }
    // Opened from the game on a phone: go to the page without a new step for the back button, because that one closes the book
    const near = a && !wide.matches && window.parent !== window && open(a.hash);
    if (near) { e.preventDefault(); near.scrollIntoView(); }
  });
  addEventListener('hashchange', () => { const el = open(location.hash); if (el && wide.matches) turn(openingOf(el)); });
  wide.addEventListener('change', () => { settle(); show(); });

  const start = open(location.hash);
  if (start) at = openingOf(start);
  show();
  if (start && wide.matches) scrollTo(0, 0);
  // Nothing moves while the page opens for the first time
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('ready')));
})();
