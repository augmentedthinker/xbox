# Perihelion · Four Sectors / 08
December 22, 2026. An original browser FPS by the Neighborhood.

Run from this directory with **python3 -m http.server 8080 --bind 127.0.0.1** and open http://localhost:8080/ on the same computer. No package installation or external downloads. A separate console needs a reachable HTTPS game host for the Gamepad API. Never expose the Window server.

Press **A** to play or **X** to practice against drones that never fire. **D-pad Down** pauses. **A** or **D-pad Down** resumes. **X** from pause returns to the title.

**Xbox Edge** handles View (overlapping windows) for fullscreen and Menu (three lines) for changing between game and browser controls. The game leaves both buttons alone. When the browser temporarily takes control, the simulation waits for the controller without opening the pause menu. If the browser cursor appears, select Use game controls in Edge. Press A if needed when returning. A deliberate pause stays in place across display changes.

## Countershots and pulse recovery

Watch for an amber targeting ring and listen for a rising chirp from the direction of the shooter. A gold halo marks the drone on radar. Fire while **COUNTER** is lit to stop the attack, deal two hits and cut 1.5 seconds from your pulse cooldown. The Scout gives you 0.78 seconds, the Striker 0.70 and the Warden 0.82. The Regent resists countershots. Use pulse against its spread.

Catch a volley with **LB** or **Q**. Each bolt you block refills six rounds, up to magazine capacity. A successful refill cancels a reload. Firing the pulse before any bolts have launched still stuns the drones. Practice drones never fire, so use Play to try counters and bolt recovery.

Every green core now changes the rifle hardware and sound. Look for the accelerator fins on Rapid, paired side barrels on Trident and twin coils on Nova. The end screen tracks your best chain, counters and bolts caught across attempts.

## Four sectors

There are 12 waves and 72 hostiles in a run. Each room has three waves. After **ALL CLEAR**, follow the green arrow and the green square on the radar. Walk straight down the lit passage until the far doors open. Keep walking to start the next fight.

1. **Glasshouse** — Defend the solar observatory. Turn away from the sun to find the first airlock.
2. **Undertow** — Fight on a submerged deck. Use the paired barriers to break the drones’ line of fire. Solid barriers stop shots in both directions.
3. **The Foundry** — Watch the radar for flanking attacks among the furnace turbines.
4. **Zenith** — Face the Regent above the station. Its spread widens below half health. Save a pulse for the volley.

The airlock restores your hull, shield, pulse and magazine. You keep your weapon. If you fall, press **A** to retry the current room with the weapon you brought in. The timer keeps running across attempts. **Exit to Title** or reloading the page clears your checkpoint. This browser keeps your settings and fastest complete live run. Practice follows the same route without incoming fire.

## Weapon cores

The first kill and every third kill after that can drop a green crystal. Look for green diamonds on the radar. Run through a core to refill and upgrade your weapon for the rest of this run. Hold aim to narrow the spread.

| Weapon | Magazine | Pattern |
|---|---:|---|
| Kestrel | 30 | Single |
| Rapid | 42 | Faster single |
| Trident | 48 | Triple |
| Nova | 60 | Five-way |

Orange cores signal incoming fire. Move sideways to evade. Your shield recharges after four seconds without damage.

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

Babylon.js 8.32.0 (Apache 2.0, license.md and NOTICE.md). DM Sans (SIL OFL, font-license.txt). Assets and scripts are served locally. No telemetry.

## Night lighting

Musical accents wash the room with violet and cyan. The projected beams sweep across the deck, and the defensive pulse also briefly lights the room. For less motion or brightness variation, open Settings with LB and press L3 to choose Off or Low before starting. With reactive lighting off the arena stays illuminated at a steady level between combat effects.

## More Than Iron

The campaign plays Sunny’s **More Than Iron, Take A** (Solarium, Suno v6-mini). The Visual Tray’s original stereo listening copy and its 24 fps analysis drive a solar corona, spectral lighting and drone gyroscopes from the same playback clock. The game loops the recording and holds its place on pause and between runs. Combat timing is independent of music.

Open settings with LB or O. R3 cycles music level. L3 cycles reactive lights. The sound switch mutes everything. If browser autoplay is blocked, click Play or Resume with the browser cursor. No microphone or live analysis is required.
