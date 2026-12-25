/* World Tour: the "Closed Beta" sticker, on the host screen, the join screen of the phones and the cover of the rulebook.
   When the test is over, change ON to false: the sticker is gone everywhere. */
(function () {
  'use strict';
  const ON = true;
  const EDGE = 'M22 8H200Q212 8 212 20V28A8 8 0 0 0 212 44V46L194 64H22Q8 64 8 50V44A8 8 0 0 0 8 28V22Q8 8 22 8Z';   // a ticket with one corner that peels off
  window.Beta = () => (!ON ? '' : '<span class="beta"><svg viewBox="0 0 220 72" role="img" aria-label="Closed Beta"><path d="' + EDGE + '" fill="#ffffff" stroke="#ffffff" stroke-width="11" stroke-linejoin="round"/>' +
    '<path d="' + EDGE + '" fill="#efb92f"/><path d="M212 46L194 64V53Q194 46 201 46Z" fill="#fff1c4" stroke="#c98f12" stroke-width="1" stroke-linejoin="round"/>' +
    '<text x="108" y="46.5" text-anchor="middle" font-size="30" font-weight="700" fill="#15171a">Closed Beta</text></svg></span>');
  document.querySelectorAll('[data-beta]').forEach(e => { e.innerHTML = window.Beta(); });
})();
