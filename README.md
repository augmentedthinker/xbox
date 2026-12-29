# Xbox Arcade

A couch-first living room retro arcade built for **Microsoft Edge on Xbox** with native **Xbox 360 / One / Series** controller support.

Live URL: **https://augmentedthinker.github.io/xbox/**

[Arcade Night](https://augmentedthinker.github.io/xbox/fight/) · [Solar Break](https://augmentedthinker.github.io/xbox/solar-break/) and [Bellbreak](https://augmentedthinker.github.io/xbox/bellbreak/) · 1–2 players. Choose with the D-pad and press A.

## Included Classics

- **Contra** (NES · 1987 · 1–2P Co-op) — with built-in Turbo Fire on `Y`
- **Street Fighter II Turbo** (SNES · 1993 · 1–2P Versus) — Xbox 6-Button & Classic SNES layouts + 12-Fighter Move List
- **The Legend of Zelda: A Link to the Past** (SNES · 1991 · 1P Adventure) — 1:1 SNES diamond layout + Save States
- **Sonic the Hedgehog 2** (Sega Genesis · 1992 · 1–2P Co-op / VS) — Player 2 controls Tails

## Xbox Browser Controls

- **On the Shelf:** Browse games with D-Pad / Left Stick, press `A` to launch, `X` for Controls, `Y` (or top-right button in Browse Controls) for Fullscreen.
- **In-Game Quick Menu:** Hold **BACK + START** (or click **L3 + R3**) to Save State, Load State, Switch Games, toggle CRT Scanlines, swap P1/P2, or return to the Shelf without leaving Fullscreen.
- **Zero Memory Leaks:** Switching games or returning to the Shelf cleanly unloads the active WebAssembly core.

## Classic PC

The [Classic PC shelf](https://augmentedthinker.github.io/xbox/?console=dos) includes King’s Quest VI and Quest for Glory I VGA. For each game, make a ZIP of its installed DOS folder, including the Sierra executable, `RESOURCE.CFG`, `RESOURCE.MAP`, and the resource files. Use **Choose ZIP** to import it. If the console file picker is unavailable, use **Import by link** with a direct HTTPS link from a host that allows cross-origin downloads.

The arcade stores the import and saves in the current browser. Select **Play** on later visits. Use the left stick or D-pad to move the mouse, A and B to click, and Y for the on-screen keyboard. Save from the game’s own menu, then open the pause menu with Back + Start or L3 + R3 and select **Save and Return**.

The PC player uses [js-dos](https://github.com/caiiiycuk/js-dos) and [fflate](https://github.com/101arrowz/fflate).
