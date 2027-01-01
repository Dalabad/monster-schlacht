<p align="center">
  <a href="https://dalabad.github.io/monster-schlacht/"><img src="docs/images/logo.png" alt="Monster Schlacht" width="460"></a>
</p>

<p align="center">
  <b>A co-op monster survival game in 3D for 1–4 players that runs in your browser.</b><br>
  Pick an animal hero, clear the monster nests and beat the boss of the valley. Play alone, with a computer partner, or online with friends.
</p>

<p align="center">
  <a href="https://dalabad.github.io/monster-schlacht/"><b>▶ Play now</b></a> ·
  <a href="#how-to-play">How to play</a> ·
  <a href="#host-your-own-server">Host your own server</a> ·
  <a href="#development">Development</a>
</p>

<p align="center">
  <a href="https://github.com/Dalabad/monster-schlacht/actions/workflows/pages.yml"><img src="https://github.com/Dalabad/monster-schlacht/actions/workflows/pages.yml/badge.svg" alt="Release status"></a>
  <a href="https://threejs.org"><img src="https://img.shields.io/badge/three.js-0.188-049ef4" alt="Made with three.js 0.188"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0-blue" alt="License: AGPL 3.0"></a>
</p>

![Fenn the fox and Bruna the bear, joined by a bond of light, fight a pack of monsters beside their nest](docs/images/coop.jpg)

No download and no account. Your weapons attack on their own, and you decide where to run, when to jump and which upgrades to take.

Monster Schlacht is heavily based on [Megabonk](https://store.steampowered.com/app/3405340/Megabonk/). It is a fan project and has no connection to Megabonk or its developer.

## What you will find

- **1–4 players**: alone, with a computer partner, or online with a game code
- **12 animal heroes**, each with its own starting weapon and special strength
- **15 weapons**, from an acorn bow to angry bees, and **14 stats** to improve with cards from common to legendary
- **23 duo effects** that appear when two heroes with matching weapons stay close to each other
- **23 kinds of monsters and 6 bosses**, other ones in every game, on a hilly forest island with nests, chests, shrines and traders
- **Real teamwork**: revive each other, share XP, start team attacks and carry giant acorns
- **A guide in the game** that shows every duo effect live beside the normal weapon, explains teamwork and the valley, and collects the monsters you have beaten
- **Progress that stays**: golden acorns unlock weapon slots and let you switch off cards you do not want
- **Three difficulties** and a leaderboard
- **Keyboard and mouse or touch**, with graphics levels for slower devices

| | |
| --- | --- |
| ![Heroes fight a crowd of monsters](docs/images/fight.jpg) | ![Choosing an upgrade card, with cards for both players](docs/images/cards.jpg) |
| **Fight** your way from nest to nest | **Choose** one upgrade at every level |
| ![Main menu with twelve heroes](docs/images/menu.jpg) | ![Results of four players after a win](docs/images/end.jpg) |
| **Pick** one of twelve heroes | **Compare** your results after the run |

## How to play

1. **Destroy monster nests.** Until then they breed more monsters.
2. **Collect crystals and coins.** Crystals bring the next level and its cards. Coins pay for chests and for the goods of the traders.
3. **Beat the boss.** It comes after eight minutes. After a win you can stop, or go on to the next valley with everything you have.

To play with friends, choose **Online with friends** and share the game code or the link.

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Run | <kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> or arrow keys | left joystick |
| Look around | mouse | right joystick or swipe |
| Jump | <kbd>Space</kbd> | jump button |
| Open a chest or trader, revive | <kbd>E</kbd> | tap the button that appears |
| Pick a card | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> or click | tap |
| Large map | <kbd>Tab</kbd> | tap the small map |
| Pause | <kbd>Esc</kbd> or <kbd>P</kbd> | pause button |

On an iPhone, add the page to the Home Screen to play in full screen.

<details>
<summary><b>All heroes</b></summary>

| Hero | Animal | Starting weapon | Special strength |
| --- | --- | --- | --- |
| Fenn | Fox | Acorn bow | Attacks 15% faster |
| Bruna | Bear | Splitter axes | 12% armour |
| Otto | Otter | River rocks | 20% more luck |
| Juno | Owl | Storm feather | 20% more XP |
| Hazel | Hare | Spore cloud | Heals 0.5 health per second |
| Rocco | Raccoon | Chimney cannon | 20% off every purchase |
| Pip | Frog | Rope whip | Collects from 60% further away |
| Magda | Badger | Forge hammer | Hits 12% harder |
| Iggy | Hedgehog | Quill burst | 8% more critical hits |
| Tilda | Squirrel | Boomerang | Runs 10% faster |
| Nils | Penguin | Frost horn | Monsters nearby are 20% slower |
| Mo | Mole | Fuse mines | 15% bigger blasts and circles |

</details>

## Host your own server

The version on GitHub Pages links the browsers of the players directly, which some networks block. Your own server passes the messages on instead and adds a shared leaderboard. It is one container:

```sh
curl -O https://raw.githubusercontent.com/Dalabad/monster-schlacht/main/compose.yml
docker compose up -d
```

The game then listens on `127.0.0.1:8080`. [server/README.md](server/README.md) explains HTTPS, reverse proxies, backups and game logs.

## Development

You need [Node.js](https://nodejs.org) 22 or newer.

```sh
git clone https://github.com/Dalabad/monster-schlacht.git
cd monster-schlacht
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | game with live reload |
| `npm run build` | finished files in `dist/` |
| `npm test` | unit tests |
| `npm run lint` | finds mistakes in the code |
| `npm run format` | formats all files |

The game is plain JavaScript with [three.js](https://threejs.org) for the 3D graphics, [PeerJS](https://peerjs.com) for direct links between players and [Vite](https://vite.dev) for the build. The server runs on Node.js with SQLite. [docs/architecture.md](docs/architecture.md) shows how the code is organised and which conventions it follows.

Changes reach `main` only through pull requests that pass the linter, the tests and the build. Every merge is released to GitHub Pages and as a container. The version number is the number of commits.

Found a bug or have an idea? [Open an issue](https://github.com/Dalabad/monster-schlacht/issues).

## Credits

The recorded sounds are CC0, from [Kenney](https://kenney.nl) and from rubberduck, artisticdude, BMacZero, bretbernhoft, AntumDeluge, bart and the pack "Medieval sound effects - Weapon Textures" on [OpenGameArt](https://opengameart.org). The game makes the music and all other sounds itself.

## License

Copyright (C) 2026 Dalabad

Monster Schlacht is free software under the [GNU Affero General Public License](LICENSE), version 3 or later. You may use, change and share it. If you publish a changed version or let others play it on your server, you must offer them its source code under the same license.

The recorded sounds stay CC0. three.js, PeerJS and the other packages keep their own licenses.
