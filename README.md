# Robin Paulik — interactive 3D portfolio

A small 3D world in a glossy Frutiger Aero style, built from my résumé. You walk around as **Lumo**, a lime-green jelly character in a white trucker cap and wraparound sunglasses, and open glowing labels to read about my projects, experience and education. A plain-text résumé is one click away for anyone who would rather not play.

Live at **<https://b1l0o.github.io/portfolio/>**.

Built with plain JavaScript ES modules and [three.js](https://threejs.org/) r128 loaded from a CDN. There is no build step and nothing to install.

## Run it locally

The site uses ES modules, so browsers won't load it straight from the file system (`file://`). Serve the folder over HTTP instead:

```bash
cd frutiger
python3 -m http.server 8000
```

Then open <http://localhost:8000> in a recent desktop or mobile browser.

Any static server works, for example `npx serve .`. An internet connection is needed for three.js (cdnjs/jsDelivr) and the Google Fonts.

## What's inside

| Area | What you find |
| --- | --- |
| **Pavilion** (spawn) | Large white glass pavilion with a mirror floor. Has the About & Contact panel, the parked FPV drone and a teleport booth to Hawaii. |
| **Projects corridor** | One retro CRT TV per project, with animated screens. Filmed from the side by a fixed, almost-2D camera. |
| **Lounge** | Hub room linking the corridors. |
| **Experience** (west hall) | Space-station room with starry walls, floating planets and a rocket. Has one logo and one animated CRT per job (Space Applications Services, EPITA, Sopra Steria). |
| **Aero Riffs** (south hall) | Music store with guitar walls and amps. Pick up the electric guitar on the stage, or sit at the keyboard, to play a rhythm game (guitar frets or falling piano keys). |
| **Tennis wall** (behind the store) | Practice court: hit the ball against the wall and aim for a target that shrinks and moves after every hit, while returns get faster. 3 lives (the game ends and you leave the court after the third miss), best score saved. |
| **Education** (north hall) | The hall holds two trophies: ICPC silver and the gold cup for 1st place at the IQM QEC Challenge. The room has the EPITA, Boston University and Hawaii Pacific University boards, a floating graduation cap, and a yellow plane that starts a flight around the Earth over Paris, Brussels, Boston and Honolulu. |
| **Garden** (Parkour tab) | Timed parkour: stepping stones lead from the pavilion to the garden island, then 75 glass platforms get harder and harder up to the FINISH (best time is saved). |
| **Sea** | The plain is an anime-style animated sea (shimmering light web, foam on the shores, sparkles) around three islands: the house and garden, Hawaii, and the far mountains. You can swim between them. |
| **Hawaii** | Island with a sparkling lagoon, beach and the stylized Aloha Tower (HPU). Its door is a magic portal back to the pavilion. The hoverboard waits right where the Hawaii tab drops you. |

The room entrances have Frutiger-style sliding glass doors that open as you approach. Use the top bar to jump straight to a section, or **Résumé** for the text version (with a link to `CV.pdf`).


## Controls

**On foot**

| Key | Action |
| --- | --- |
| `W A S D` | Move |
| `Shift` | Sprint (leaves a bubble trail) |
| `Space` | Jump; press again in the air for a double jump |
| `Q` / `E` | Side roll |
| `F` or `Enter` | Open the label you're standing near; otherwise get on or off the hoverboard |
| `G` | Wave (Lumo turns to the camera and says hi) |
| `N` | Night mode |
| `P` | Show or hide the FPS counter |
| Arrows / mouse drag / wheel | Camera (keep zooming in for a first-person view with Lumo's arms; zoom out to leave it) |

**FPV drone** (mode 2)

| Key | Action |
| --- | --- |
| `W` / `S` | Throttle |
| `A` / `D` | Yaw |
| `↑` / `↓` | Pitch |
| `←` / `→` | Roll |
| `M` | Switch between Easy and Acro modes |
| `V` | Turn the analog filter on or off |
| `R` | Restart the whole course |
| `F` or `Esc` | Land and leave |

Fly through the 38 rings: 23 outdoors, then down through the pavilion's skylight and through every room to the tennis court. The green arrow points to the next ring (it can be turned off). A hard crash scrambles the video and restarts the course. Once you finish, the drone lands by itself a few seconds later. The start window lets you choose digital (clean) or analog (CRT) video.

**Around-the-world flight**

`A`/`D` steer, `W`/`S` speed up or slow down, `E`/`Q` climb or descend, `Shift` for super speed (wingtip trails appear in tight turns and at full speed). Arrow keys (or mouse drag) move the camera around the plane, the wheel, trackpad pinch or two-finger pinch zooms. A gauge shows speed and latitude/longitude. Countries and US states are separated by small walls and labelled with their names. A green 3D arrow (can be turned off) and the minimap show the next city; fly over each beacon to see what I did there. The start window offers three cameras: Default (close, tilted), Behind (low, behind the plane) and Top (straight down). `Esc` leaves.

**Guitar / piano rhythm game**

Each game picks one of 10 short original songs at random (the original guitar riff, the "Crystal Sky" synth track and eight generated tunes with guitar, bells, marimba, synth or 8-bit leads). Hit `D F J K` (or `← ↓ ↑ →`) when a note reaches its fret button. On touch screens, tap the lanes. `F` replays once the results are shown, `Esc` leaves.

**Tennis wall**

`W A S D` move on the baseline, mouse or arrow keys aim at the wall, `Space` (or click / `F`) hits the ball. `Esc` leaves.

Every mini-game opens with a *How to play* window (it can be skipped for good) and starts after a 3-2-1-GO countdown.

On phones and tablets, an on-screen joystick and buttons replace the keyboard.

## Project structure

```
index.html            page shell, HUD, overlays
css/style.css         glass UI, drone OSD, rhythm-game overlay
js/main.js            entry point and game loop
js/core.js            world constants, terrain height, collisions, camera zones
js/scene.js           renderer, sky, lights, shadows
js/player.js          Lumo: model, walking, jumps, wave emote, animation
js/gear.js            Lumo's cap and sunglasses
js/intro.js           How to play windows and 3-2-1-GO countdown
js/perf.js            room/outdoor culling, shadow pruning, adaptive resolution
js/audio.js           synthesized sounds (music pad, steps, babble, effects)
js/board.js           hoverboard
js/drone.js           FPV drone, ring course, analog filter
js/riff.js            guitar rhythm game and its synth
js/flight.js          around-the-world plane game
js/plane.js           yellow plane model
js/landmarks.js       one stylized building per country on the flight globe
js/data/countries.js  Natural Earth country outlines (borders, coastlines, minimap)
js/data/states.js     Natural Earth US state outlines
js/camera.js          follow camera, fixed side view in the halls
js/interact.js        3D pop-up labels and info cards
js/cards.js           card contents and the text résumé
js/data/cv.js         all résumé content (edit this to update the site)
js/data/models.js     TV model embedded as base64
js/world/*.js         pavilion, corridor and lounge, shop, education room, space room, tennis,
                      garden and parkour, beach, Aloha Tower, terrain, sea, teleport,
                      sliding doors, rounded roofs
tools/stamp.py        versions every module in index.html (run before each deploy)
assets/logos/         organization logos
```

To update the content, edit `js/data/cv.js`. The cards, labels, TVs and résumé page all read from it.

## Put it online (GitHub Pages, free)

The site is deployed from the `main` branch of <https://github.com/B1L0o/portfolio> (Settings → Pages → branch `main`, folder `/ (root)`).

To publish a change:

```bash
python3 tools/stamp.py        # version every module so browsers never mix old and new files
git add -A && git commit -m "What changed"
git push
```

GitHub Pages rebuilds in a minute or two. `tools/stamp.py` writes an import map into `index.html` that adds a content hash to every module URL: GitHub Pages caches each file for 10 minutes, and without it a browser could load a mix of old and new modules and break.

To use your own domain, add it under **Settings → Pages → Custom domain** and create the DNS record your registrar asks for.

Everything is static (no build step, no server), so any static host works the same way (Netlify, Cloudflare Pages, Vercel).

## Performance and lite mode

- Outdoor scenery is hidden while you are inside the house and drawn only within range outdoors. Rooms stay drawn from anywhere in the house.
- Small objects don't cast shadows, and the shadow map is 1024 px.
- The pixel ratio adapts every second to aim for 55-60 fps.

The site starts in **lite mode** automatically on phones, low-memory or low-core machines and software renderers, and switches to it if the frame rate stays under 28 fps. Lite mode turns off shadows, replaces the mirror floors with a cheap glossy look, renders at 1× pixel ratio and builds a lighter globe for the flight. Visitors can toggle it on the welcome screen (the choice is remembered), and `?lite=1` / `?lite=0` in the URL forces it. Press `P` for the FPS counter.

## Credits

- 3D rendering: [three.js](https://threejs.org/) (MIT).
- Country shapes and borders on the flight globe: [Natural Earth](https://www.naturalearthdata.com/) 1:110m admin-0 countries and admin-1 US states (public domain).
- Fonts: Varela Round, Istok Web and VT323 from Google Fonts.
- Low-poly CRT TV model: PS1-style asset (source in `old-crt-tv-psxps1-style-low-poly/`). **Before publishing: add the author's name, link and license from the page you downloaded it from** (the file itself carries no author info).
- Organization logos belong to their respective owners (Boston University, EPITA, Hawaii Pacific University, ICPC Foundation, IQM, Sopra Steria, Space Applications Services).
- Everything else (Lumo, the world, the sea shader, the music, the sound effects and the rhythm-game riff) was made for this site.
