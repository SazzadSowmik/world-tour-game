/* World Tour: how the phones talk to the host screen.
   - The normal way: PeerJS. The phones and the host screen find each other through a free public
     service, and then they talk directly. Names and game moves never pass through a server of ours.
   - The test way (add ?local=1 to the address): tabs of one browser talk to each other. No internet needed.
   Both ways look the same from outside:
     Net.host(code, on, local, helper)  ->  { send(id, msg), close() }     on: { message(id, msg), state(text) }
     Net.join(code, on, local)          ->  { send(msg), close() }         on: { message(msg), state(text) }
   state is one of: 'connecting', 'open', 'lost', 'nogame', 'taken' */
(function (root) {
  'use strict';
  const NAME = 'world-tour-game-';                 // the host screen's address is this plus the game code
  const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // no I, O, 0 or 1: they look alike
  const code = (n = 5) => Array.from({ length: n }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

  /* ---------- the normal way: PeerJS ---------- */
  // Some networks (often mobile data) do not let two devices talk directly. Then a helper server in the
  // middle passes the messages on; they stay locked, so the helper cannot read them. It is enough when one
  // side knows the helper, so only the host screen has the login. The login is private and is never in these files.
  const RELAY = 'standard.relay.metered.ca', STUN = ['stun:stun.l.google.com:19302', 'stun:stun.relay.metered.ca:80'];
  function options(helper) {
    const iceServers = [{ urls: STUN }];
    if (helper) iceServers.push({ username: helper.username, credential: helper.credential,
      urls: ['turn:' + RELAY + ':80', 'turn:' + RELAY + ':80?transport=tcp', 'turn:' + RELAY + ':443', 'turns:' + RELAY + ':443?transport=tcp'] });
    return { debug: 1, config: { iceServers } };
  }

  function hostPeer(game, on, helper) {
    const conns = new Map();
    let peer, closed = false, timer, mend;
    const again = ms => { clearTimeout(timer); if (!closed) timer = setTimeout(open, ms); };
    // The phones stay connected even when the meeting service drops. We only need it back for new phones,
    // so we mend the line quietly and never hang up on the players.
    const mendLater = () => {
      clearTimeout(mend);
      mend = setTimeout(() => { if (!closed && peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 3000);
    };
    function open() {
      if (peer) peer.destroy();
      on.state('connecting');
      const p = peer = new root.Peer(NAME + game, options(helper));
      p.on('open', () => on.state('open'));
      p.on('connection', c => {
        c.on('open', () => conns.set(c.peer, c));
        c.on('data', msg => { conns.set(c.peer, c); on.message(c.peer, msg); });
        c.on('close', () => { if (conns.get(c.peer) === c) conns.delete(c.peer); });
        c.on('error', () => {});
      });
      p.on('disconnected', () => { if (p === peer && !p.destroyed) { on.state('lost'); mendLater(); } });
      p.on('error', e => {
        if (p !== peer) return;
        if (e.type === 'unavailable-id') { on.state('taken'); again(2500); }      // an old tab of this game is still open, or just closed
        else if (p.destroyed) { on.state('lost'); again(3000); }
        else if (p.disconnected) mendLater();
      });
    }
    open();
    return {
      send(id, msg) { const c = conns.get(id); if (c && c.open) c.send(msg); },
      close() { closed = true; clearTimeout(timer); clearTimeout(mend); if (peer) peer.destroy(); },
    };
  }

  function joinPeer(game, on) {
    let peer, conn, closed = false, timer, heard = 0, tries = 0, missing = false;
    const again = () => { clearTimeout(timer); if (!closed) timer = setTimeout(open, Math.min(4000, 800 + 700 * tries++)); };
    function open() {
      if (peer) peer.destroy();
      conn = null; on.state(missing && tries > 2 ? 'nogame' : 'connecting');
      clearTimeout(timer); timer = setTimeout(again, 20000);          // no answer at all: start over
      peer = new root.Peer(options());
      peer.on('open', () => {
        const c = conn = peer.connect(NAME + game, { reliable: true, serialization: 'json' });
        c.on('open', () => { clearTimeout(timer); tries = 0; missing = false; heard = Date.now(); on.state('open'); });
        c.on('data', msg => { heard = Date.now(); on.message(msg); });
        c.on('close', () => { if (conn === c) { on.state('lost'); again(); } });
        c.on('error', () => { if (conn === c) again(); });
      });
      peer.on('error', e => { missing = e.type === 'peer-unavailable'; again(); });     // missing: no host screen has this code
    }
    open();
    // The host screen sends something every second or two. Silence means the line is dead.
    const watch = setInterval(() => { if (conn && conn.open && Date.now() - heard > 9000) { on.state('lost'); tries = 0; open(); } }, 3000);
    const wake = () => { if (!document.hidden && !(conn && conn.open)) { tries = 0; open(); } };
    document.addEventListener('visibilitychange', wake);
    return {
      send(msg) { if (conn && conn.open) conn.send(msg); },
      close() { closed = true; clearTimeout(timer); clearInterval(watch); document.removeEventListener('visibilitychange', wake); if (peer) peer.destroy(); },
    };
  }

  /* ---------- the test way: tabs of one browser ---------- */
  function hostLocal(game, on) {
    const ch = new BroadcastChannel(NAME + game);
    ch.onmessage = e => { const d = e.data; if (d && d.to === 'host') on.message(d.from, d.msg); };
    setTimeout(() => { on.state('open'); ch.postMessage({ to: 'all', msg: { t: 'hi' } }); }, 0);
    return { send(id, msg) { ch.postMessage({ to: id, msg }); }, close() { ch.close(); } };
  }
  function joinLocal(game, on) {
    const ch = new BroadcastChannel(NAME + game), me = code(8);
    let heard = false;
    ch.onmessage = e => {
      const d = e.data; if (!d || (d.to !== me && d.to !== 'all')) return;
      if (!heard) { heard = true; on.state('open'); }
      on.message(d.msg);
    };
    setTimeout(() => on.state('connecting'), 0);
    return { send(msg) { ch.postMessage({ to: 'host', from: me, msg }); }, close() { ch.close(); } };
  }

  root.Net = {
    code,
    host: (game, on, local, helper) => (local ? hostLocal : hostPeer)(game, on, helper),
    join: (game, on, local) => (local ? joinLocal : joinPeer)(game, on),
  };
})(typeof self !== 'undefined' ? self : this);
