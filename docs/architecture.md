# Architecture

How the code of Monster Schlacht is organised. Back to the [readme](../README.md).

## Structure

| Folder | Content |
| --- | --- |
| `src/main.js` | starts all parts |
| `src/config/` | balance numbers and content, no logic that needs a browser |
| `src/core/` | state of the run, settings, input, game step, loop |
| `src/render/` | renderer, scene, camera, materials, quality levels |
| `src/world/` | map, water, sky, chests, shrines, boss bell, the things that break a boss's armour |
| `src/entities/` | heroes, monsters, computer partner |
| `src/weapons/` | aiming, shots and the special weapons |
| `src/systems/` | rules: damage, health, spawning, cards, coins, revival, logs |
| `src/effects/` | particles and other short effects |
| `src/ui/` | menu, lobby, cards, display during a run |
| `src/net/` | links between players, checks of everything they send, account |
| `src/audio/` | sounds and music |
| `src/guide/` | the live pictures of the guide: the game opens its own page in a frame (`?stage`) and runs two small fights there, apart from a paused run |
| `src/styles/` | CSS; `index.css` sets the order |
| `server/` | optional server: game files, rooms, leaderboard, game logs |
| `tests/` | unit tests |

## Conventions

- How each boss is beaten stands in `src/config/bossFights.js`: its weakness, what it takes in each of the three phases, and what gets harder. `src/systems/bossFight.js` runs it.
- One module owns each variable. Other modules read it through the import and change it through its `set…` function.
- Modules do nothing to the page when they are loaded. Listeners are added in an `init…` function that `main.js` calls.
- The host simulates the run. Everything that comes from another player goes through `src/net/validate.js`.
- three.js has a fixed version (0.188.0), because new versions can change colours and light. After an update compare pictures of the game before and after.
- Each screen has its own address behind the `#`, because GitHub Pages only knows the one page. `src/core/route.js` reads an address, `src/ui/address.js` keeps the address, the back button and the screen together. Code that opens or closes a screen calls `showAddress()`.
- Colours are screen colours (sRGB) and three.js converts them. `src/render/colors.js` has helpers for the exceptions: lights, shaders that write screen colours, brightness and mixing. Pictures painted on a canvas become textures through `picture()`.
