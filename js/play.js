/* World Tour: the Play button in the rulebook (rules.html).
   Opened from the game? Then the book lies on top of the game, and Play closes the book.
   Opened by itself? Then Play goes to the game. */
(function () {
  'use strict';
  const inGame = window.parent !== window, note = document.querySelector('.note');
  const phone = matchMedia('(pointer: coarse) and (max-width: 600px), (pointer: coarse) and (max-height: 480px)');
  if (inGame) document.documentElement.classList.add('in-game');

  // Two open tabs with the same game would disturb each other, so first ask if a game is open already
  const running = () => new Promise(answer => {
    if (!window.BroadcastChannel) return answer(false);
    const ask = new BroadcastChannel('wt.host'), end = yes => { ask.close(); answer(yes); };
    ask.onmessage = e => { if (e.data === 'here') end(true); };
    ask.postMessage('anybody'); setTimeout(end, 300, false);
  });
  let hide = 0;
  function say(text) { note.textContent = text; note.hidden = false; clearTimeout(hide); hide = setTimeout(() => { note.hidden = true; }, 6000); }

  async function play() {
    if (inGame) return parent.postMessage('wt.play', '*');
    if (phone.matches) {                                // a friend goes back to the game on this phone
      let last = null; try { last = localStorage.getItem('wt.last'); } catch (e) { /* storage is off */ }
      if (last) location.href = 'play.html?g=' + encodeURIComponent(last); else say('Ask your host for the invitation link.');
    } else if (await running()) say('Your game is already open in another tab.');
    else location.href = './';
  }
  document.querySelectorAll('[data-play]').forEach(el => el.addEventListener('click', e => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); play(); }));
  // Escape goes back to the game too, but not while the cards are on the table
  addEventListener('keydown', e => { if (e.key === 'Escape' && inGame && !document.body.classList.contains('dealt')) play(); });
})();
