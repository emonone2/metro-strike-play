# Bangladesh Metro Strike

[Play on GitHub Pages](https://emonone2.github.io/metro-strike-play/) or open the built `MetroStrike.html` locally in a browser supporting WebGL 2 and WebAssembly. The game contains flashes. All five missions share one station and three connected coaches. The original VOIDBREAK remains at the repository root.

## Controls and campaign

WASD moves, the mouse looks, left click fires and right click zooms. Select a weapon with 1–4. Press B or tap the ammo counter to change rounds. R reloads, Shift sprints, Ctrl crouches, Space jumps and Escape pauses. Touch players can drag to look, use MOVE and Fire together, tap ⇆ to switch weapons, Aim to zoom, R to reload and E to interact.

Open **Ammo** on the start or pause screen to choose a round for all four guns. Standard is the default. Heavy deals 35% more damage with 25% longer between shots. Tracer fires 15% faster with 10% less damage and a blue trail. Changing rounds keeps the current magazine and reserve. Each gun has a different sight, finish and ejected case. Bullet travel and trails are visual effects. The shot resolves at the time of firing.

The initial guards close in as soon as play starts. They pursue around cover and must have a clear shot to fire. After clearing it, watch the incoming train. Reinforcements walk out of coaches 01 and 03. Clear those units, then board coach 01 by the gold marker.

- Press E near the marker **inside** coach 01 for a moving fight. The train makes a round trip and comes back to the platform. To fight while parked, walk down the aisle without pressing E.
- Clear the guards and reach coach 03. Exit onto the platform and move clear of the door. It reopens if you step back in the way. The train returns with an elite squad. Defeat them and press E at the marked power cabinet.
- Start with 200 HP. A hit costs 4–6 HP. After three seconds without a hit you recover 8 HP per second up to 130. Use E at a Fresh machine for up to 90 HP and ammo once per mission. Checkpoints, graphics, sound, sensitivity and round choice are local to this browser. A restart restores breakable items. Damage persists across mission transitions during a continuous run.

## The neighbourhood

The platform measures 78 × 10.2 metres. Walk behind the kiosks for a view of the residential side, or face right as the train departs to see the utility poles, transformer cans and streetscape. The fictional neighbourhood draws on Dhaka apartment blocks, exposed brick, enclosed balconies and glass office towers. Mango trees, red-flowering krishnachura and coconut palms move with the breeze. Effects volume also controls the ambient wind.

The platform mesh, player boundary, navigation grid and collision floor use shared dimensions from `src/layout.js`. The scenery uses instanced solids and a shared procedural facade atlas. The tree shader bends the tips of leaf sprays and individual palm leaflets in street coordinates, keeping the wind consistent during train rides. The browser test renders a fixed view at two wind times and repeats the first to check for actual movement.

## Trying the upgrades

- In the main menu or pause screen, open **Settings → Display → Time of day**. Choose **Day**, **Dusk** or **Night**. The sky, fog, station lighting, reflections and apartment windows change together. This choice is saved in this browser and stays in effect when you change graphics quality.
- Shoot the same station sign or exterior window four times to start cracks. A fifth hit spreads the cracks. The sixth knocks out the first group of pieces. Aim at the remaining sections to break them away. Shots through a hole travel past that panel. Shotgun pellets from one blast count once per object.
- Station and coach ceiling strips break after three hits. The wide central coach lights take four. The diffuser drops in pieces and its reflection fades out. A small flame, intermittent sparks and a flickering tube remain until a restart. These effects do no damage. Disable blinking under **Settings → Display → Light flicker**. The game respects reduced motion for this switch on first launch. Gunfire still produces flashes.
- Hit the same seat, kiosk panel, display case, safety screen or other fitting five times to start cracks. Further hits release chips or glass before the part comes loose. Fixed supports, walking surfaces and door mechanisms shed chips while retaining their structural collision.
- The sliding gates open with the train at coaches 01 and 03. Inside, look for the bilingual line maps, next-stop displays, emergency intercom panels, tubular rails, hanging grips and blue priority seats.
- At the vending machines, shoot through a cracked pane to release a shelf or the products behind it. E still works for resupply. Restart the checkpoint to restore damaged objects.
- The Low preset is the mobile default. Medium through Ultra increase the number of simulated objects, light effects and detail range. Change individual limits under Settings → Display → Physics and effects. The total body budget overrides the individual shell and debris limits.

## Development

Run from `metro/` with Node 22 or newer.

- `npm ci` installs Three.js, Rapier 3D and the build tools.
- `npm run dev` starts Vite. Use port 5173 for the optional Chromium campaign test.
- `npm test` runs the Node tests for physics, damage, fracture geometry, acoustics, NPC behavior, the timetable, door safety and wave limits.
- With Python Playwright and Chromium installed, run `python tests/campaign.py` against the development server. It attaches instrumentation only to the test page, simulates combat and movement, and positions the camera at selected objectives.
- `npm run build` produces the Vite site in `dist/` and a self-contained `MetroStrike.html` with the same application, embedded Rapier WASM and both licenses. `npm run preview` serves the Vite site. `node verify-site.mjs <url>` checks sites that serve this multi-file build.

## Design and deployment

The station uses a low platform canopy, paired drink cabinets, illuminated destination boards, overhead wires and a warm side light inspired by the supplied video. The line and bilingual signs are fictionalized for gameplay. The video is not packaged with the game.

`src/train.js` defines the service timetable and reinforcement rosters. Each array in `services` lists up to six passenger roles, indexed from zero in this order — standard, tactical, heavy, elite, rail unit. The first six reinforcements all disembark. A separate three-person squad attacks from the aisle when the player secures the coach doors. The controller switches between platform and coach coordinates while stopped. When riding, the station moves relative to the player and the coach floor, so player motion and Rapier objects inside the train share a stable frame. Two local ray trees handle translated geometry and impacts. Doors have independent transforms.

Three.js renders the original world. The character controller uses the station's collision bounds. A spatial index finds exact triangle hits. Glass uses a clipped Voronoi fracture around the shot. Casings, major shards, released products and hinged trays use Rapier at a fixed 90 Hz. Tiny chips, smoke and spark trails use bounded instanced effects. Some visual details use approximations, including painted impact marks, a generated environment reflection map, soft contact shading and distance-based detail. The original GLB optic is embedded in both builds. Three.js positional audio tracks the train. Web Audio plays locally synthesized shot samples through four room responses.

The private source workflow checks changes to `rebuild`. The live site uses the separate public repository `emonone2/metro-strike-play`, where `index.html` is the standalone build, with an empty `.nojekyll`. Publish only these files to the public branches. GitHub Pages serves `gh-pages` at the root. The optional manual deployment in the source workflow targets that repository's own Pages site only.
