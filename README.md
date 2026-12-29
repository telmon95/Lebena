# LEBENA

The games that shaped us deserve to live on.

LEBENA is a digital home for traditional childhood games. The first game is **Di'ali**, the marble contest many of us grew up playing outdoors: flick a glass marble across packed earth and send it through a brick gate.

Play it in the browser: **[https://telmon95.github.io/Lebena/](https://telmon95.github.io/Lebena/)**

![Play view: Green and Gold on the start line, facing the brick gate in a township yard](docs/screenshots/play.png)

## Screenshots

### Start and setup

The start page sits over the live yard. Choose two players on one phone, or play the computer.

![Start page with Two players, Play computer, and How to play](docs/screenshots/start.png)

Against the computer, pick Easy, Medium, or Hard. Easy misses often. Hard still aims well, but it can miss.

![Computer difficulty picker](docs/screenshots/difficulty.png)

Each side chooses a different marble: Blue, Red, Green, Gold, Purple, or Clear.

![Player 1 choosing a marble](docs/screenshots/choose-players.png)

![Choosing a marble against the computer](docs/screenshots/choose-marble.png)

### Match views

**Play view** sits behind your marble and looks toward the gate. Flick from the marble. Drag anywhere else to look around the yard.

![Play view from behind the marbles](docs/screenshots/play.png)

**Top view** looks straight down and keeps the gate, the start line, and both marbles in frame.

![Top view of the dirt circle, gate, start line, and marbles](docs/screenshots/top.png)

**Yard view** pulls back over the neighbourhood: houses, washing, the taxi, cars, the street seller, streetlights, and the streets behind the gate.

![Yard view of the township around the marble circle](docs/screenshots/yard.png)

Drag to turn a full circle. The sides and back of the yard are houses, walls, washing lines, JoJo tanks, and dusty grass, with the marble ground kept clear.

![Looking left across the side houses and grass](docs/screenshots/look-around.png)

![Looking toward the back street, walls, and houses](docs/screenshots/back-street.png)

### Phone layout

The game is built for a phone held in the hand, including portrait play.

| Start | Play | Top view |
| --- | --- | --- |
| ![Portrait start page](docs/screenshots/mobile-start.png) | ![Portrait play view](docs/screenshots/mobile-play.png) | ![Portrait top view](docs/screenshots/mobile-top.png) |

### Help and leaving

How to play is always one tap away. Leaving a match asks first, so a stray tap does not throw the game away.

![How to play](docs/screenshots/help.png)

![Leave confirmation](docs/screenshots/leave.png)

## How to play

1. Open the live game, or run it locally.
2. Choose **Two players** or **Play computer**.
3. If you play the computer, choose Easy, Medium, or Hard.
4. Each player chooses a marble.
5. Flick: swipe starting on your marble. Finger speed at release sets power.
6. Look around: drag anywhere else to turn. Pinch or scroll to zoom.
7. Use the view button to cycle **Play view → Top view → Yard view**.
8. **Throw** is only for the opening shot. It lifts the marble over the ground.
9. A full-power flick makes the marble jump.
10. Near the gate, **Spin** bends the shot left or right.

Score by sending your marble through the gap, under the top brick, from the front. The opening is about two fingers wide.

Both players get an opening shot. If both score, it is a draw and you replay. If only one scores on that first shot, that is **LEBENA**. After the opening round, the first player to score wins. If neither scores on the opening shots, the marble closer to scoring plays first.

## What is in the yard

The match happens on a packed-earth circle. Around it is a township afternoon:

- brick and precast yard walls, zinc gates, and washing lines
- houses with pitched zinc or tile roofs, stoeps, and fading rows in the distance
- side streets, back streets, and streetlights
- a white Quantum taxi, older neighbourhood cars, a street seller, and kids playing soccer
- JoJo tanks, satellite dishes, trees, and grass that starts beyond the playing dirt

The scenery is visual only. It does not change the marble rules, the gate, or the ground the shot rolls on.

Sound is generated in the browser: a glass clack on marble, a dull tock on brick, a thud on landing, and a quiet scrape while a marble rolls.

## Run locally

```bash
npm install
npm run dev
```

Open the local address Vite prints. On a phone, use the **Network** address on the same Wi-Fi.

```bash
npm run build
npm run preview
```

`npm run build` typechecks with TypeScript, then writes the static site to `dist/`.

## Project layout

```text
lebena/
  index.html              Page shell, title, and visit counting
  public/                 Manifest and static files
  src/
    main.tsx              React root
    App.tsx               Match flow, menus, HUD, and input
    Game.tsx              Marbles, brick gate, physics, cameras
    Scenery.tsx           Township yard, houses, streets, sky
    ground.ts             Generated soil and grain textures
    config.ts             Tunable match numbers
    input.ts              Shared camera and aim state
    sound.ts              Marble, brick, and roll sounds
    stats.ts              Named play events
    style.css             Start page, HUD, and phone layout
    brick.jpg             Photo source for the gate bricks
  docs/screenshots/       Images used in this README
  .github/workflows/      GitHub Pages deploy
```

## Architecture

The app is a Vite + React + TypeScript page with a Three.js scene.

- **`App.tsx`** owns the match: start page, marble choice, computer difficulty, turns, scoring, help, mute, and leave confirmation. Pointer input lives here. A swipe that starts on the marble is a flick. A drag anywhere else turns the camera.
- **`Game.tsx`** owns the playable world: Rapier rigid bodies for the marbles, the brick gate, the start line, aim preview, scoring, and the three cameras.
- **`Scenery.tsx`** owns the visual township. Ground textures, houses, roads, and street life are generated in the browser. Nothing in this layer is a physics collider.
- **`config.ts`** holds the numbers worth tuning: marble size, gate gap, drag, flick scale, start line, spin, and computer aim.
- **`sound.ts`** builds every sound with the Web Audio API, so the game ships with no audio files.
- **`ground.ts`** paints compacted soil, worn patches, and the fade into grass.

Cameras:

| View | What it is for |
| --- | --- |
| Play | Follow the current marble, pull back as the shot travels, look toward the gate |
| Top | Read the whole dirt circle, including the start line |
| Yard | See the neighbourhood around the match |

Shared view state (`yaw`, `zoom`, camera mode, aim, spin) lives in `input.ts` so the touch layer and the 3D loop can talk without prop drilling.

## Stack

- React 19
- TypeScript
- Vite
- Three.js
- React Three Fiber
- Rapier physics (`@react-three/rapier`)

The production build uses relative asset paths, so the same `dist/` works at `/Lebena/` on GitHub Pages.

## Deploy

Pushing to `main` builds the site and publishes it to GitHub Pages:

**[https://telmon95.github.io/Lebena/](https://telmon95.github.io/Lebena/)**

The workflow is in [`.github/workflows/pages.yml`](.github/workflows/pages.yml).

## Tuning

Open [`src/config.ts`](src/config.ts) to change the feel of the game: earth and grass drag, flick power, throw lift, spin range, and how the computer aims on Easy, Medium, and Hard.

## Why this exists

Di'ali belongs to streets, schoolyards, and late afternoons. LEBENA keeps that contest playable on a phone: one gate, two marbles, and the same argument about who flicked true.
