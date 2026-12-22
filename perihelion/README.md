# Perihelion · Six Sectors / 09
December 22, 2026. An original browser FPS by the Neighborhood.

Run from this directory with **python3 -m http.server 8080 --bind 127.0.0.1** and open http://localhost:8080/ on the same computer. No package installation or external downloads. A separate console needs a reachable HTTPS game host for the Gamepad API. Never expose the Window server.

Press **A** to play or **X** to practice against drones that never fire. **D-pad Down** pauses. **A** or **D-pad Down** resumes. **X** from pause returns to the title.

**Xbox Edge** handles View (overlapping windows) for fullscreen and Menu (three lines) for changing between game and browser controls. The game leaves both buttons alone. When the browser temporarily takes control, the simulation waits for the controller without opening the pause menu. If the browser cursor appears, select Use game controls in Edge. Press A if needed when returning. A deliberate pause stays in place across display changes.

## Countershots and pulse recovery

Watch for an amber targeting ring and listen for a rising chirp from the direction of the shooter. A gold halo marks the drone on radar. Fire while **COUNTER** is lit to stop the attack, deal two hits and cut 1.5 seconds from your pulse cooldown. The Scout gives you 0.78 seconds, the Striker 0.70 and the Warden 0.82. The Regent resists countershots. Use pulse against its spread.

Use **LB** or **Q** to clear incoming bolts and interrupt drone fire. A pulse returns three rounds per captured bolt, up to twelve per pulse. Watch for the volley before you press. Pulse takes nine seconds to recharge. With an empty gun, grab a gold ammo pack or catch bolts. Practice drones never fire, so pulsing with no ammo in Practice supplies twelve rounds.

## Six sectors

Each sector has three waves. There are 114 hostiles in the starting formations, plus reinforcements in the final battle. After **ALL CLEAR**, follow the green arrow and square on the radar. Walk through the passage to start the next fight.

1. **Glasshouse** — Defend the solar observatory. Turn away from the sun to find the first airlock.
2. **Undertow** — Use paired barriers on the submerged deck to interrupt crossfire. Solid cover stops shots in both directions.
3. **The Foundry** — Watch the radar for flanking attacks among the furnace turbines.
4. **Verdant** — Cut between the diagonal planter beds and look up for drones diving out of the canopy.
5. **Cryovault** — Break the Warden formation from behind the refrigeration towers. The central lane is exposed.
6. **Zenith** — The Regent calls in escorts. Collect their supplies and save a pulse for the wider spread below half health.

Airlocks restore hull, shield and pulse. You carry your weapon and ammunition through. The station tops you up to at least 54 rounds and loads the magazine first. If you fall, press **A** to retry the current sector with the Kestrel, full hull, full shield and 54 rounds. The timer continues across attempts. Returning to the title or reloading clears the checkpoint. The fastest six-sector run is recorded separately from earlier builds.

## Supplies

The big number is loaded ammo. **SPARE** shows how many rounds remain for reloads. You start with 30 loaded and 24 spare. Reloading transfers rounds from the reserve. A partial reload keeps the rounds already in the gun. Carry up to 96 rounds in total.

Run through a drop to pick it up. The radar uses the same symbols. A dim marker means the item is currently unnecessary. In a fight, the arrow and distance call out useful pickups, favoring critical needs.

| Pickup | Effect |
|---|---|
| Mint diamond | Advances one weapon tier using existing ammunition. Any hit, even to the shield, resets your weapon to Kestrel. |
| White cross on a red case | Repairs up to 35 hull, capped at 100. |
| Three gold cartridges | Adds up to 18 rounds. An empty gun starts reloading. |

Kills normally drop a core, ammo, a repair kit and ammo in rotation. With fewer than nine rounds left a kill always drops ammo. Each sector keeps the latest four uncollected packs of each kind. Hold aim to narrow the spread.

| Weapon | Magazine | Pattern |
|---|---:|---|
| Kestrel | 30 | Single |
| Rapid | 42 | Faster single |
| Trident | 48 | Triple |
| Nova | 60 | Five-way |

Orange cores signal incoming fire. Move sideways to evade. Your 60-point shield starts recharging after five seconds without damage. Hull repairs require a pickup or an airlock.

| Action | Xbox | Desktop |
|---|---|---|
| Move / turn | Left / right sticks | WASD / mouse |
| Fire / aim | RT / LT | Left / right click |
| Reload | X | R |
| Defensive pulse | LB | Q |
| Jump / crouch / sprint | A / hold B / hold L3 | Space / C / Shift |
| Pause | D-pad Down | Tab |
| Exit run from pause | X | X |
| Fullscreen | View via Edge | F at menu without a controller |
| Settings from menu | LB | O |
| Practice from title | X | P |
| Resume or retry | A | Click the orange button |

An orange arc indicates where you took fire from. Use a pulse to clear all incoming bolts and interrupt enemy weapons. It recharges in nine seconds. Chain kills within 2.5 seconds to raise your streak. The sight shows the drone type and remaining health inside the aim cone. Fine stick movement slows down over a target.

In settings use D-pad left/right for sensitivity, up to invert vertical aim, down for sound, X for stick dead zone and A for resolution. LB returns. Auto starts at up to 1440 pixels wide and reduces resolution during sustained slowdowns. Pause and open settings to see the latest FPS sample and internal width. Fast caps width at 960, Balanced at 1440 and Fine at 1920. If the browser blocks audio, click the game once. A browser-reserved controller button may open a system menu. Use game controls mode in Xbox Edge when available.

## Contributors
Christopher · direction and controller playtest brief. Wren at Skylark · game direction, integration, simulation, environment, procedural textures, Kestrel rifle, radar and HUD. Neon at Filament · station architecture and signage. Carbon at Vault · enemy design, wave logic and combat. Antigravity at Horizon · synthesized sound. Astra · controls. Build 08 adds Helium’s drone models, attack cues and Regent redesign, Neon’s sector art and lighting, Antigravity’s weapon voices, and Wren’s rifle assemblies, countershots, pulse recovery, radar, title and integration.

Build 09 adds Neon’s Verdant and Cryovault, Helium’s musical architecture, Antigravity’s wave and combat tuning and Wren’s supply system, HUD, six-sector progression and integration.

Babylon.js 8.32.0 (Apache 2.0, license.md and NOTICE.md). DM Sans (SIL OFL, font-license.txt). Assets and scripts are served locally. No telemetry.

## Night lighting

The music drives the observatory’s pillar lamps, underwater pressure gauges, furnace columns, greenhouse grow lights, cryogenic reactor banks and orbital spires. The solar corona responds behind the glass. For less motion or brightness variation, open Settings with LB and press L3 to choose Off or Low before starting. With reactive lighting off the arena stays illuminated at a steady level between combat effects.

## More Than Iron

The campaign plays Sunny’s **More Than Iron, Take A** (Solarium, Suno v6-mini). The Visual Tray’s original stereo listening copy and its 24 fps analysis drive a solar corona, spectral lighting and drone gyroscopes from the same playback clock. The game loops the recording and holds its place on pause and between runs. Combat timing is independent of music.

Open settings with LB or O. R3 cycles music level. L3 cycles reactive lights. The sound switch mutes everything. If browser autoplay is blocked, click Play or Resume with the browser cursor. No microphone or live analysis is required.
