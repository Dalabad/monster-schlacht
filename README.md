# Monster Schlacht

A co-op monster survival game in 3D for one to four players, made with [three.js](https://threejs.org).

## Start

    npm install
    npm run dev

`npm run dev` opens the game without its own server: players then link their browsers directly. For the leaderboard and the game logs start the server as well, see [server/README.md](server/README.md).

| Command | What it does |
| --- | --- |
| `npm run dev` | game with live reload |
| `npm run build` | finished files in `dist/` |
| `npm test` | unit tests |
| `npm run lint` | finds mistakes in the code |
| `npm run format` | formats all files |

## Structure

| Folder | Content |
| --- | --- |
| `src/main.js` | starts all parts |
| `src/config/` | balance numbers and content, no logic that needs a browser |
| `src/core/` | state of the run, settings, input, game step, loop |
| `src/render/` | renderer, scene, camera, materials, quality levels |
| `src/world/` | map, water, sky, chests, shrines, boss bell |
| `src/entities/` | heroes, monsters, computer partner |
| `src/weapons/` | aiming, shots and the special weapons |
| `src/systems/` | rules: damage, health, spawning, cards, coins, revival, logs |
| `src/effects/` | particles and other short effects |
| `src/ui/` | menu, lobby, cards, display during a run |
| `src/net/` | links between players, checks of everything they send, account |
| `src/audio/` | sounds and music |
| `src/styles/` | CSS; `index.css` sets the order |
| `server/` | optional server: game files, rooms, leaderboard, game logs |
| `tests/` | unit tests |

## Conventions

- One module owns each variable. Other modules read it through the import and change it through its `set…` function.
- Modules do nothing to the page when they are loaded. Listeners are added in an `init…` function that `main.js` calls.
- The host simulates the run. Everything that comes from another player goes through `src/net/validate.js`.
- three.js has a fixed version (0.188.0), because new versions can change colours and light. After an update compare pictures of the game before and after.
- Colours are screen colours (sRGB) and three.js converts them. `src/render/colors.js` has helpers for the exceptions: lights, shaders that write screen colours, brightness and mixing. Pictures painted on a canvas become textures through `picture()`.

## Release

Every push to `main` runs the linter and the tests, then releases to GitHub Pages and as a container. The version number is the number of commits.
