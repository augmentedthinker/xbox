# Perihelion · Six Sectors / 10
December 22, 2026. An original browser FPS by the Neighborhood.

Run from this directory with **python3 -m http.server 8080 --bind 127.0.0.1** and open http://localhost:8080/ on the same computer. No package installation or external downloads. A separate console needs a reachable HTTPS game host for the Gamepad API. Never expose the Window server.

Press **A** to play or **X** to practice against drones that never fire. **D-pad Down** pauses. **A** or **D-pad Down** resumes. **X** from pause returns to the title.

**Xbox Edge** handles View (overlapping windows) for fullscreen and Menu (three lines) for changing between game and browser controls. The game leaves both buttons alone. When the browser temporarily takes control, the simulation waits for the controller without opening the pause menu. If the browser cursor appears, select Use game controls in Edge. Press A if needed when returning. A deliberate pause stays in place across display changes.

## Countershots and pulse recovery

Watch for an amber targeting ring and listen for a rising chirp from the direction of the shooter. A gold halo marks the drone on radar. Fire while **COUNTER** is lit to stop the attack, deal one extra point of damage and cut 1.5 seconds from your pulse cooldown. The Scout gives you 0.78 seconds, the Striker 0.70 and the Warden 0.82. The Regent resists countershots. Use pulse against its spread.

Use **LB** or **Q** to clear incoming bolts and interrupt drone fire. A pulse that catches incoming fire recovers ammo for the equipped special, up to one ammo pack for four bolts. It recharges in nine seconds. Switch to Kestrel with RB or G to save ammo. Practice starts with one of each weapon displayed in front of you.

## Six sectors

Each sector has three waves. There are 114 hostiles in the starting formations, plus reinforcements in the final battle. After **ALL CLEAR**, follow the green arrow and square on the radar. Walk through the passage to start the next fight.

1. **Glasshouse** — Defend the solar observatory. Turn away from the sun to find the first airlock.
2. **Undertow** — Use paired barriers on the submerged deck to interrupt crossfire. Solid cover stops shots in both directions.
3. **The Foundry** — Watch the radar for flanking attacks among the furnace turbines.
4. **Verdant** — Cut between the diagonal planter beds and look up for drones diving out of the canopy.
5. **Cryovault** — Break the Warden formation from behind the refrigeration towers. The central lane is exposed.
6. **Zenith** — The Regent calls in escorts. Collect their supplies and save a pulse for the wider spread below half health.

Airlocks restore hull, shield and pulse. You carry your weapons, magazines and reserves through. Press **A** after a defeat to retry the sector with full health, full shield and just Kestrel. The timer continues. Returning to the title or reloading clears the checkpoint. The fastest Build 10 run is recorded separately.

## Armory

Walk through a floating gun to collect it. With Kestrel out, the first pickup of a new gun equips it. Otherwise it goes on the rack. **Y / E** cycles loaded weapons, including Kestrel. **RB / G** toggles between Kestrel and your last special. Press **1–5** on desktop for direct selection in the order below.

| Weapon | Magazine | Ammo pack | Best use |
|---|---:|---:|---|
| Kestrel | Unlimited | — | Reliable single shots, no reload |
| Rapid | 36 | 12 | Sustained fire at 16 rounds per second |
| Spread | 10 | 3 | Five rays with one shell. Aim to narrow the fan |
| Laser | 8 | 2 | Pierces up to three drones for four damage each. Solid cover stops it |
| Nova | 4 | 1 | Seven damage on a direct hit and three to nearby drones within 4.5 m. Slow recovery |

Any hit, even on the shield, costs the equipped special and switches you to Kestrel. Stored guns and ammunition are safe. Find that gun again to use its remaining ammunition. A dry special switches back to Kestrel once its firing cycle ends. You still own it and can select it after collecting ammo.

A new gun brings a full magazine. An extra copy gives its ammo pack amount. Each gun carries up to two magazines of ammunition including the loaded rounds. Reloading draws only from that weapon’s reserve. Swapping guns preserves partially loaded magazines.

## Supplies

The first, third, fifth and seventh kills each drop a different gun in shuffled order. The next set reshuffles. Gold cartridges supply all owned specials. White crosses on red cases restore up to 35 hull. Radar letters match the weapon rack. The arrow and distance point to useful pickups. A dim marker indicates that you cannot use that pickup yet.

Orange cores signal incoming fire. Move sideways to evade. Your 60-point shield starts recharging after five seconds without damage. Hull repairs require a pickup or an airlock.

| Action | Xbox | Desktop |
|---|---|---|
| Move / turn | Left / right sticks | WASD / mouse |
| Fire / aim | RT / LT | Left / right click |
| Cycle weapons | Y | E or 1–5 |
| Kestrel and back | RB | G |
| Next track | D-pad Right | M |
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

Build 10 adds Neon’s weapon models and gun pickups, Antigravity’s ordnance and combat changes, Helium’s club lighting and Wren’s weapon mechanics, playlist, new music, controls and interface.

Babylon.js 8.32.0 (Apache 2.0, license.md and NOTICE.md). DM Sans (SIL OFL, font-license.txt). Assets and scripts are served locally. No telemetry.

## Night lighting

The music drives the observatory’s pillar lamps, underwater pressure gauges, furnace columns, greenhouse grow lights, cryogenic reactor banks and orbital spires. The solar corona responds behind the glass. For less motion or brightness variation, open Settings with LB and press L3 to choose Off or Low before starting. With reactive lighting off the arena stays illuminated at a steady level between combat effects.

## Soundtrack

The playlist cycles through Wren’s **Afterburn** (142 BPM), **Icebreaker** (166 BPM) and Sunny’s **More Than Iron, Take A** (Solarium, Suno v6-mini). Use D-pad Right or M in play to skip a track. The current song pauses with the game. Each recording has its own frequency and beat data. The same playback clock drives the architectural lights, sweeping club beams, solar corona and drone gyroscopes. Combat timing is independent of the music. To regenerate the two new tracks and their timing data, run python3 score.py with NumPy and ffmpeg installed.

Open settings with LB or O. R3 cycles music level. L3 cycles reactive lights. The sound switch mutes everything. If browser autoplay is blocked, click Play or Resume with the browser cursor. No microphone or live analysis is required.
