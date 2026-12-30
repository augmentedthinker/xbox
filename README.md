# Living Room · Augmented Thinker Xbox Hub

A single pinned, zero-typing couch launcher built for **Microsoft Edge on Xbox** with native **Xbox Controller** navigation across our original 3D rooms, spatial audio spaces, arcade fighters, and retro classics.

Live URL: **https://augmentedthinker.github.io/xbox/**

## Included Experiences

- **Resonance Hall** *(On the Bench)* — Walkable 3D spatial listening room with HRTF speakers, local binaural tracks, and Quest 2 WebXR (`https://augmentedthinker.github.io/resonance-hall/`)
- **SOLSTICE · Room 01** — Golden-hour sunlit botanical conservatory (`solstice-conservatory/`)
- **Sounding · The Narrows** — Underwater observation cabin 18 m below the surface (`sounding/`)
- **PERIHELION (Build 10)** — 6-sector music-synced 3D arena shooter (`perihelion/`)
- **Dungeon Quest** — 3-act 3D fantasy RPG & WebXR opening (`https://augmentedthinker.github.io/dungeon-quest/`)
- **Arcade Night** — *Solar Break* & *Bellbreak* 1–2P local fighters (`fight/`)
- **Retro Arcade** — 5-console couch arcade (NES, SNES, Sega Genesis, Master System, Classic PC) preserved at `retro.html`

## Adding a New Experience

Edit `catalog.js` (place the newest build at index `0` with `bench: true`) and bump `?v=N` on `catalog.js` in `index.html`.

## Xbox Browser Controls

- **On the Launcher:** D-Pad or Left Stick to browse, **`A`** to launch, **`X`** for Controls & Details, **`Y`** for Fullscreen, **`LB`** to jump back to *On the Bench*.
- **In Xbox Edge:** Press **Menu (≡)** → **Use game controls** so thumbsticks drive the experience directly; use Edge’s Back button to return to the Living Room Hub.
- **Retro Arcade (`retro.html`):** Press **`B`** from the Consoles screen to return to the Living Room Hub, or hold **BACK + START** (or **L3 + R3**) in-game for Save States and CRT scanlines.

## Classic PC

The [Classic PC shelf](https://augmentedthinker.github.io/xbox/?console=dos) includes King’s Quest VI and Quest for Glory I VGA. For each game, make a ZIP of its installed DOS folder, including the Sierra executable, `RESOURCE.CFG`, `RESOURCE.MAP`, and the resource files. Use **Choose ZIP** to import it. If the console file picker is unavailable, use **Import by link** with a direct HTTPS link from a host that allows cross-origin downloads.

The arcade stores the import and saves in the current browser. Select **Play** on later visits. Use the left stick or D-pad to move the mouse, A and B to click, and Y for the on-screen keyboard. Save from the game’s own menu, then open the pause menu with Back + Start or L3 + R3 and select **Save and Return**.

The PC player uses [js-dos](https://github.com/caiiiycuk/js-dos) and [fflate](https://github.com/101arrowz/fflate).
