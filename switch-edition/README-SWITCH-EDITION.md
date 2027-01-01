# Sports Online — Switch-Inspired Alternate Edition

This folder is a separate visual/game-presentation build based on the supplied Sports Online ZIP.
It does not overwrite the original project.

## What's changed

- Added a dedicated Switch-inspired visual theme with responsive cards, softer colors, rounded panels, stronger typography, and a redesigned match HUD.
- Improved the shared Three.js character model with more detailed shoes, facial features, ears, collar/neck details, and trim.
- Upgraded shared 3D lighting with a stronger key light, fill/rim lighting, soft shadows, and more restrained renderer pixel ratio for performance.
- Added venue lighting and branded stadium signage to tennis, baseball, golf, and boxing.
- Expanded baseball park presentation with a scoreboard panel and stadium lighting.
- Improved golf course tree silhouettes and distant course dressing.
- Improved boxing ring ropes, corner pads, and arena presentation.
- Added bowling-alley ceiling/side details, lane guide lighting, ball-rack dressing, and a lit scoring fascia.
- Added subtle idle character motion in tennis, baseball fielders, and golf.
- Refined the existing procedural sound effects with more layered and varied impacts and celebrations.

## Run locally

1. Extract this folder.
2. Open `index.html` through a local web server (recommended) rather than `file://`.
3. The project uses Three.js, PeerJS, QRCode.js, and Google Fonts from their existing CDN URLs, so internet access is needed for those dependencies.
4. WebGL must be enabled in the browser.

For example, from this folder run:

```bash
python -m http.server 8000
```

Then open `http://localhost:8000`.

## Deploy as a comparison build

Upload the *contents* of this folder to a new repository branch or a folder named `switch-edition/` in your existing GitHub Pages repository. Keep the original root files unchanged.

If deploying into `switch-edition/`, the alternate version will be available at:

`https://melojhovawitz.github.io/sports-online/switch-edition/`

## Validation performed

- JavaScript syntax checked with Node.js `--check` for every `.js` file.
- Verified that the alternate `index.html` loads the new stylesheet and retains the original game scripts and DOM IDs.

## Important scope note

This is a visual and presentation upgrade to the supplied codebase, not a full replacement of its gameplay architecture. It retains the existing sports rules, controls, AI, PeerJS networking, and generated sound system. It does not add licensed Nintendo assets, commercial game audio, motion-capture animation, a new matchmaking backend, or server-authoritative networking. Those would require separate asset/backend work and real multiplayer testing.
