# Strike Court

Strike a reinforced ball with a racket, slip it past the defender and scatter the ten pins behind their baseline. Defend your own rack on the very same rally.

**Start in Chrome.** Serve the repository root as a static website. For GitHub Pages use the main branch and the root folder. The entry point is [index.html](index.html). The game uses relative ES modules, so opening a downloaded file directly with a file URL can fail. No build, package installation, API keys or external asset downloads are required to play.

## First match

1. Select **Play match** for Rally Bowling. Choose **Match setup** to adjust the court, athletes, difficulty, match length or assistance.
2. Aim between the front pin and one of its neighbors. Hold the left mouse button to charge, then release to serve. A full charge serves automatically.
3. Move toward the white intercept ring with WASD. Hold a shot as the incoming ball approaches. Assisted controls allow an early input and make small lateral corrections. A shot still has to come within reach.
4. Each pin earns 10 points. Clearing a full rack on one scoring delivery earns 50 extra, two earns 25 and later clears earn 15. A fault gives the other player five. The first player to 150 takes the set. Win two sets to take the default match.

### Controls

| Action | Default |
| --- | --- |
| Run, sprint | WASD, Shift |
| Aim | Mouse. Hold Alt to aim short or wide. Arrow keys adjust the target |
| Pick a pin | 1–9 or 0 for pin 10 |
| Flat shot, slice | Left click or Z, right click or X |
| Power, topspin, sidespin | Space, Q, E |
| Reverse lateral spin | Mouse wheel |
| Lob, volley, dive | R, F, L |
| Low drive, drop, pass | V, G, T |
| Bank, bounce smash, block | B, H, J |
| Adjust racket tilt with assistance off | [ and ] |
| Power-up when enabled | U |
| Cycle cameras, scoreboard, pause | C, hold Tab, Esc |
| Last rally | P. Space toggles playback, arrow keys step through frames |
| Free replay camera | Cycle to Free orbit. Drag and scroll |

Keys can be remapped in Settings. With a standard gamepad use the sticks to move and aim, A/B/X/Y for flat/slice/power/lob, LB/RB for topspin/sidespin and LT/RT for dive/sprint. Menus use a pointer or keyboard.

## Competition

- **Rally Bowling** and **Doubles** use alternating serves. In Doubles a teammate covers the net. All opponents and the teammate are local AI.
- **Traditional Strike** alternates frames between you and the CPU. Your opponent steps aside. Strike and spare totals wait for the necessary bonus balls. Hold Tab for the complete scorecard.
- **Pin Defender** tests defense against progressively tougher feeds. **Speed Strike** gives you 60 seconds starting with the first serve.
- **Split Master** gives you a single attempt at each of six splits. **Trick Shot Arena** calls for a particular shot per layout. **Moving Pins** gives you ten attempts at a sliding rack.
- **Multi-Ball Madness** starts rallies with two balls. The score resolves after both finish.
- **Tournament** advances through three knockout rounds. **Career** spans five tournament tiers. Earnings buy modest upgrades under Locker → Career. Wins unlock gear. A loss restarts the current bracket.
- **Practice Lab** supports custom pin selections, court dimensions, surfaces, wind, ball properties, racket power and several AI behaviors. Use the pause menu to return home and save practice statistics.

## Graphics and storage

Start with Medium and adaptive resolution. Try Low and disable spectators for a slower device. WebGL 2 is the default. Selecting WebGPU in Settings reloads the menu. Systems without an available adapter use the WebGL build. High and Ultra add a generated HDR lighting probe, shadow maps, more geometry and finer court shading. Frame rate depends on your hardware.

The local IndexedDB profile holds settings, completed results, athlete records, career progress and tournament history. It belongs to the current browser and site. In-progress rallies and replay clips are kept in memory. Use the replay camera button to capture the rendered court or Record to export a WebM where supported. Announcements require an installed English voice.

## Implementation

- [match.js](match.js) handles the 120 Hz match clock, control buffers, racket reach, CPU anticipation, mode transitions, rack resets and scoring. [rules.js](rules.js) defines equipment, scoring, profiles and ten-frame bonuses.
- [physics.js](physics.js) models drag, gravity, angular velocity, Magnus lift, frictional bounce and ball trajectories. The solver numerically estimates a launch velocity. Flight continues without target attraction. Cannon steps the compound pin bodies at 240 Hz or faster during impacts. Pin orientation, position and settling determine pinfall. Remaining upright pins are respotted between rallies.
- [athletes.js](athletes.js) builds the 16 original, stylized athletes with skinned meshes, procedural animation, two-bone limb IK, grip placement and distance detail. [Bob](https://github.com/Bndrwe/bob) 1.3.3 source for the head and shoes is in [sculpt.pipe](athletes/sculpt.pipe). Its compiled geometry is included in [sculpt.js](athletes/sculpt.js).
- [stadium.js](stadium.js) constructs the twelve courts with locally generated textures, instanced seating, scoreboards and sweep machinery. [display.js](display.js) draws live play and replay snapshots. [audio.js](audio.js) synthesizes original effects using Web Audio.
- Bundled dependencies are Three.js r180, cannon-es 0.20.0, Inter and Barlow Condensed. Their license files are in [vendor](vendor/). The original generated menu cover is a promotional illustration. The playable court uses real-time 3D geometry.

## Developer checks

With Node 22.12 or newer, from the repository root run the following optional tests. Playing in a browser does not require Node.

```sh
node tests/rules.mjs
node tests/physics.mjs
node tests/matches.mjs
```

The tests exercise scoring through 300, shot prediction and contact, physical strikes and gaps, rebound behavior, and automated play in all twelve modes. These tests do not measure frame rates on a particular Chromebook.
