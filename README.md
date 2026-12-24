# World Tour

A party game for 2 to 16 friends. One big screen shows the map. Every player uses a phone.
The road goes from Dhaka to Makkah, 150 stops. You roll in secret and say any number you like.
Friends who catch your lie send you back.

**Play: https://sazzadsowmik.github.io/world-tour-game/** (open it on the laptop, then send the invitation link)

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

## Try it on your own computer

```
cd world_tour_game
python3 -m http.server 8000
```

- Open `http://localhost:8000/?local=1`, press **Add a robot** a few times, then **Start the trip**. Robots play by themselves.
- To play yourself, open the invitation link in a new tab. For a second player in the same browser, add `&p=2` to the link.
- `?local=1` is test mode: the tabs of one browser talk to each other, with no internet.
- `?speed=10` makes everything 10 times faster, for testing.
- Friends on the same Wi-Fi can also join without putting the game online: open the host screen with your
  computer's Wi-Fi address (like `http://192.168.0.12:8000/`) instead of `localhost`.

## How it works

- **No server of our own.** The rules run in the host's browser (`js/rules.js`).
- **Phones talk to the host directly** (WebRTC, through the free PeerJS service, which only helps them find each other).
  Names and moves do not pass through any server.
- **Saved in the browser** (`localStorage`): the host keeps the game, a phone keeps its name and its seat.

## The files

| File | What it is |
| --- | --- |
| `index.html` | the host screen |
| `play.html` | the phone page (the invitation link opens it) |
| `js/route.js` | the 150 stops, the special stops and their stories. **Change a story here.** |
| `js/rules.js` | all the rules of the game |
| `js/bots.js` | robot players |
| `js/host.js` | the host screen: map, tickets, lobby |
| `js/phone.js` | the phone screens |
| `js/net.js` | the connection between phones and host |
| `js/art.js`, `js/map.js` | the drawings and the world map (made by scripts, do not edit by hand) |
| `css/app.css` | how everything looks |
| `test/` | checks for the rules: `node test/rules.test.js`, and robot games: `node test/sim.js` |
| `vendor/` | two small libraries by other people: PeerJS and qrcode-generator (both MIT) |

The world map shapes come from Natural Earth (public domain). The font is Archivo (Open Font License).
