<div align="center">

# SFU Simulator

**A 1:1 scale, multiplayer 3D version of SFU's Burnaby campus that runs in your browser.**

Walk, bike, skydive or swing around campus and win back ten things stolen by the raccoons.

Played by **500+ people** since launching in December 2026.

[![Play now](https://img.shields.io/badge/Play_now-sfusimulator.com-a6192e?style=for-the-badge)](https://sfusimulator.com)

![three.js](https://img.shields.io/badge/three.js-000000?logo=threedotjs&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare_Workers-F38020?logo=cloudflare&logoColor=white)
![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)

<a href="https://sfusimulator.com"><img src="docs/demo.gif" alt="Convocation Mall, the Academic Quadrangle and a skydive over campus" width="540"></a>

Desktop only

</div>

## Features

- **Real campus data:** terrain, building heights, roof shapes and trees from LiDAR scans, with paths and footprints from OpenStreetMap
- **Multiplayer:** up to 20 players per server, automatic overflow to new servers, text chat and emotes
- **Ways to get around:** walking, biking, skydiving and a web slinger with swing physics
- **Raccoons:** ten thieves that run, tire, raid bins and pickpocket you
- **Seven landmarks** to find and a character you can customize
- **Fast to load:** the whole game is one HTML file of about 5 MB, with no outside requests for assets

## Controls

| Key | Action |
|---|---|
| `W` `A` `S` `D` | Move |
| `Shift` | Run, or pedal harder |
| `Space` | Jump, open the parachute, or let go of a web |
| `E` | Get on, get off or call the bike |
| `F` | Skydive |
| `R` | Web slinger, then click to shoot |
| `Enter` | Chat |
| `1` to `5` | Emotes |
| `M` or `T` | Map and teleport |
| `C` | Character |
| `L` | Landmarks |
| `H` | Show or hide the controls |
| `Esc` | Settings |

## How it works

```mermaid
flowchart LR
    A["OpenStreetMap and<br>LiDAR scans"] --> B[Python tools]
    B --> C[World data]
    C --> D[three.js game]
    D --> E[One HTML file]
    E <-->|WebSockets| F["Cloudflare Worker and<br>Durable Objects"]
```

**World.** Python scripts turn the map and scan data into roof levels, terrain, stairs, roads and tree positions. Landmark buildings are then modelled in code on top of that. Median roof height error against the scan is about 0.2 m.

**Game.** Written in plain JavaScript with three.js. Movement uses its own collision code for floors, walls and stairs. The web slinger tests against the real building triangles with a bounding volume hierarchy.

**Multiplayer.** A `Lobby` Durable Object picks a server with space, and each `Room` relays positions, chat and emotes over WebSockets. Position updates are batched every 80 ms. If the server is unreachable, the game keeps running solo.

**Security and privacy.** The server checks the origin, validates every field, limits message size and rate, and cleans chat text. A content security policy allows only the exact script it was built with. Only visit counts are stored, against a random ID from each browser.

## Tech stack

| Part | Built with |
|---|---|
| Game | JavaScript, three.js, WebGL, GLSL |
| Multiplayer | Cloudflare Workers, Durable Objects, WebSockets, SQLite |
| World data | Python, NumPy, OpenCV, Shapely |
| Build and tests | esbuild, Playwright |

## Run it locally

Needs [NodeJS](https://nodejs.org) 22 or newer.

```bash
npm install
npm run build
```

Then open `dist/index.html` to play solo.

For multiplayer:

```bash
npm --prefix server install
npm run dev
```

Open http://localhost:8787 in two browser windows.

## Tests

```bash
npm test
```

This builds the game and plays it in headless Chrome, checking stairs, walls, the bike, the raccoons and the ending. It uses your installed Chrome, or set `CHROME` to a browser path. More checks are in `tools/` (skydive, web slinger, menus, time of day) and `server/` (multiplayer, chat, load, visit counts).

## Project structure

```
src/           Game code: world, buildings, player, raccoons, multiplayer client
server/        Cloudflare Worker and its tests
tools/         Build script, map and LiDAR processing, automated checks
data/          Processed world data used by the game
docs/          Images for this page
index.html     Page, menus and styles
```

The raw scans, map extract and reference aerial photo are not included, so the Python scripts in `tools/` cannot be run as is. You do not need them to build or change the game.

## Limitations

- Desktop only, with no touch controls
- Some details are approximate, such as window patterns, doors and colours on ordinary buildings
- Raccoons and stolen items are separate for each player, not shared

## Data and credits

- **Map:** © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). `data/world.json` is derived from it and is available under the Open Database License (ODbL).
- **Terrain, building heights and trees:** LidarBC, Province of British Columbia. Contains information licensed under the Open Government Licence - British Columbia.
- **Far slopes:** Mapzen terrain tiles. Contains information licensed under the Open Government Licence - Canada.
- **Libraries:** [three.js](https://threejs.org) and [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) (MIT)
- **Fonts:** Big Shoulders and Bricolage Grotesque (SIL Open Font License)

Made by kul. This is an unofficial fan project and is not made by or connected to Simon Fraser University.
