# World Tour

A party game for 2 to 16 friends. One big screen shows the map. Every player uses a phone.
The road goes from Dhaka to Makkah, 200 stops. You roll in secret and say any number you like.
Friends who catch your lie send you back.

**Play: https://sazzadsowmik.github.io/world-tour-game/** (open it on the laptop, then send the invitation link)

New here? Read the [rulebook](https://sazzadsowmik.github.io/world-tour-game/rules.html). The [city cards](https://sazzadsowmik.github.io/world-tour-game/rules.html#cards) are a deck next to the book. Both can be printed.

## How to play it with friends

1. Open the **host screen** (`index.html`) on a laptop. Plug the laptop into a TV if you like.
2. Send the **invitation link** to your friends, or let them scan the QR code.
3. Everybody types a name and picks an animal on the phone.
4. Press **Start the trip**.

The laptop must stay open: it runs the game. If you close or refresh the page by mistake,
open it again. The game, the link and the players are still there.

## Put it online for free (GitHub Pages)

1. Make a new repository on GitHub and upload this whole folder.
2. In the repository: Settings, Pages, "Deploy from a branch", branch `main`, folder `/ (root)`.
3. After a minute the game is at `https://YOUR-NAME.github.io/REPOSITORY-NAME/`.

There is nothing to build and nothing to install. It is only files.

After a change, raise the number in `?v=14` in `index.html`, `play.html` and `rules.html`, so browsers do not mix old and new files.

## Phones on any network (the connection helper)

Some networks, often mobile data, do not let a phone and a laptop talk directly. Then a helper server (TURN) in the
middle passes the messages on. It needs a login, and a public page cannot keep a secret, so the login is not in this code:

1. Make a free TURN login (this game uses the servers of metered.ca).
2. Put it in a file named `.env`: `TURN_USERNAME=...` and `TURN_CREDENTIAL=...` on two lines. Git ignores this file.
3. Run `node tools/host-link.js` and open the link it prints, once, in the browser of the laptop that runs the game.

That browser remembers the login. The phones do not need it. Do not share this private link; share the invitation link.
Without the helper the game still works when the phones use the same Wi-Fi as the laptop.

## Try it on your own computer

```
cd world_tour_game
python3 -m http.server 8000 --bind localhost
```

- Open `http://localhost:8000/?local=1`, press **Add a robot** a few times, then **Start the trip**. Robots play by themselves.
- To play yourself, open the invitation link in a new tab. For a second player in the same browser, add `&p=2` to the link.
- `?local=1` is test mode: the tabs of one browser talk to each other, with no internet.
- `?speed=10` makes everything 10 times faster, for testing.

## How it works

- **No server of our own.** The rules run in the host's browser (`js/rules.js`).
- **Phones talk to the host directly** (WebRTC, through the free PeerJS service, which only helps them find each other).
  When they cannot, the helper server passes the locked messages on. It cannot read them.
- **Saved in the browser** (`localStorage`): the host keeps the game, a phone keeps its name and its seat.

## The files

| File | What it is |
| --- | --- |
| `index.html` | the host screen |
| `play.html` | the phone page (the invitation link opens it) |
| `rules.html` | the rulebook: an open book, two pages side by side, with the deck of city cards next to it. **Change a rule text here.** |
| `cards.html` | only keeps the old link to the city cards alive |
| `js/route.js` | the 200 stops, the special stops and their stories. **Change a story here.** |
| `js/rules.js` | all the rules of the game |
| `js/bots.js` | robot players |
| `js/host.js` | the host screen: map, tickets, lobby |
| `js/phone.js` | the phone screens |
| `js/net.js` | the connection between phones and host |
| `js/stories.js` | the pictures for the 49 stories (the words are in `route.js`) |
| `js/cards.js` | the words on the city cards: the story and the objective. **Change a card here.** |
| `js/book.js` | the pictures for the rulebook and the cards |
| `js/turn.js` | turns the pages of the rulebook |
| `js/deck.js` | deals the city cards and picks them up |
| `js/play.js` | the Play button in the rulebook: goes to the game, or back to it |
| `js/flags.js` | the flags next to the city names |
| `js/sound.js` | the sounds, made with code (no sound files) |
| `js/places.js` | the landmarks, and where they stand on the map |
| `js/beta.js` | the Closed Beta sticker. **When the test is over, change `ON` to `false`.** |
| `js/art.js`, `js/map.js` | the drawings and the world map (made by scripts, do not edit by hand) |
| `css/app.css` | how the game looks |
| `css/book.css` | how the rulebook and the city cards look, also on paper |
| `tools/host-link.js` | prints the private host link from `.env` |
| `test/` | checks for the rules: `node test/rules.test.js`, and robot games: `node test/sim.js` |
| `vendor/` | two small libraries by other people: PeerJS and qrcode-generator (both MIT) |

The flags come from country-flag-icons and flag-icons (both MIT). The world map shapes come from Natural Earth (public domain). The fonts are Archivo, Alegreya and Alegreya SC (all Open Font License).
