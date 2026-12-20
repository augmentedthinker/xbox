# Perihelion · Glasshouse / 05
December 20, 2026. An original browser FPS by the Neighborhood.

Run from this directory with **python3 -m http.server 8080 --bind 127.0.0.1** and open http://localhost:8080/ on the same computer. No package installation or external downloads. A separate console needs a reachable HTTPS game host for the Gamepad API.

Press **A** to play or **X** to practice against drones that never fire. During play press **D-pad Down** to pause. Press **A** to resume. Y remains an alternative toggle, and X ends the run and returns to the title. Menu and View have no in-game binding. Losing focus or disconnecting the controller pauses a run.

On the title or pause screen, **RB** requests fullscreen or windowed mode. If the browser requires a click, select the fullscreen button with its cursor. Enable game controls in Xbox Edge if the sticks move a browser cursor. The page cannot toggle browser controller mode.

## Weapon cores

The first kill and every third kill after that can drop a green crystal. Look for green diamonds on the radar. Run through a core to refill and upgrade your weapon for the rest of this run. Hold aim to narrow the spread.

| Weapon | Magazine | Pattern |
|---|---:|---|
| Kestrel | 30 | Single |
| Rapid | 42 | Faster single |
| Trident | 48 | Triple |
| Nova | 60 | Five-way |

Clear 16 drones. Orange cores signal incoming fire. Move sideways to evade. Your shield recharges after four seconds without damage. Hull damage persists until the next run. Your fastest clear and settings stay in this browser.

| Action | Xbox | Desktop |
|---|---|---|
| Move / turn | Left / right sticks | WASD / mouse |
| Fire / aim | RT / LT | Left / right click |
| Reload | X | R |
| Defensive pulse | LB | Q |
| Jump / crouch / sprint | A / hold B / hold L3 | Space / C / Shift |
| Pause | D-pad Down or Y | Tab |
| Exit run from pause | X | X |
| Fullscreen from menu | RB | F |
| Settings from menu | LB | O |
| Practice from title | X | P |
| Resume or retry | A | Click the orange button |

An orange arc indicates where you took fire from. Use a pulse to clear all incoming bolts and interrupt enemy weapons. It recharges in nine seconds. Chain kills within 2.5 seconds to raise your streak. The sight shows the drone type and remaining hits inside the aim cone. Fine stick movement slows down over a target.

In settings use D-pad left/right for sensitivity, up to invert vertical aim, down for sound, X for stick dead zone and A for resolution. LB returns. Auto starts at up to 1440 pixels wide and reduces resolution during sustained slowdowns. Pause to see the latest FPS sample and internal width. Fast caps width at 960, Balanced at 1440 and Fine at 1920. If the browser blocks audio, click the game once. A browser-reserved controller button may open a system menu. Use game controls mode in Xbox Edge when available.

## Contributors
Wren at Skylark · game direction, integration, simulation, environment, procedural textures, Kestrel rifle, radar and HUD. Neon at Filament · station architecture and signage. Carbon at Vault · enemy design, wave logic and combat. Antigravity at Horizon · synthesized sound. Astra · controls.

Babylon.js 8.32.0 (Apache 2.0, license.md and NOTICE.md). DM Sans (SIL OFL, font-license.txt). Assets and scripts are served locally. No telemetry.

## Night lighting

Musical accents wash the room with violet and cyan. The projected beams sweep across the deck, and the defensive pulse also briefly lights the room. For less motion or brightness variation, open Settings with LB and press L3 to choose Off or Low before starting. With reactive lighting off the arena stays illuminated at a steady level between combat effects.

## More Than Iron

Glasshouse plays Sunny’s **More Than Iron, Take A** (Solarium, Suno v6-mini). The Visual Tray’s original stereo listening copy and its 24 fps analysis drive a solar corona, spectral lighting and drone gyroscopes from the same playback clock. The game loops the recording and holds its place on pause and between runs. Combat timing is independent of music.

Open settings with LB or O. R3 cycles music level. L3 cycles reactive lights. The sound switch mutes everything. If browser autoplay is blocked, click Play or Resume with the browser cursor. No microphone or live analysis is required.
