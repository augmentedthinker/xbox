(() => {
  'use strict';

  const game = window.XBOX_ARCADE_GAME_MAP[new URLSearchParams(location.search).get('game')];
  if (!game?.dos) {
    location.replace('index.html?console=dos');
    return;
  }

  const byId = id => document.getElementById(id);
  const setup = byId('setup');
  const screen = byId('dos-screen');
  const pauseMenu = byId('pause-menu');
  const keyboard = byId('keyboard');
  const status = byId('status');
  const play = byId('play');
  const choose = byId('choose');
  const archive = byId('archive');
  const linkImport = byId('link-import');
  const pauseButton = byId('pause-button');
  const files = window.ArcadeDOSFiles;
  const cdn = 'https://cdn.jsdelivr.net/npm/js-dos@8.5.4/dist/';
  let storedArchive;
  let playerAssets;
  let player;
  let machine;
  let saveKey;
  let busy = true;
  let previousButtons;
  let focusedButton;
  let keyboardReturn = setup;
  let heldMouseButtons = [false, false];

  document.title = game.title + ' · Xbox Arcade';
  document.documentElement.style.setProperty('--accent', game.accent);
  byId('game-title').textContent = game.title;
  byId('game-subtitle').textContent = game.subtitle;
  byId('game-source').href = game.dos.sourceUrl;

  function showStatus(message) {
    status.textContent = message;
    status.hidden = !message;
  }

  function updateSetup() {
    play.hidden = !storedArchive;
    choose.textContent = storedArchive ? 'Replace ZIP' : 'Choose ZIP';
    byId('import-help').textContent = storedArchive
      ? 'Your game is saved in this browser.'
      : 'Choose a ZIP of the installed DOS game folder. Include the Sierra executable, RESOURCE.CFG, RESOURCE.MAP, and the game data files. The arcade keeps the copy in this browser.';
  }

  function backToShelf() {
    if (parent !== window) {
      parent.postMessage({ type: 'xbox-arcade-shelf' }, location.origin);
    } else {
      location.href = 'index.html?console=dos';
    }
  }

  function toggleFullscreen() {
    if (parent !== window) {
      parent.postMessage({ type: 'xbox-arcade-fullscreen' }, location.origin);
    } else if (document.fullscreenElement) {
      document.exitFullscreen()?.catch(() => {});
    } else {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  }

  function loadPlayer() {
    if (playerAssets) return playerAssets;
    const script = document.createElement('script');
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = cdn + 'js-dos.css';
    script.src = cdn + 'js-dos.js';
    playerAssets = Promise.all([script, style].map(asset => new Promise((resolve, reject) => {
      asset.onload = resolve;
      asset.onerror = () => reject(new Error('DOSBox could not download. Try again when the arcade is online.'));
      document.head.append(asset);
    }))).catch(error => {
      script.remove();
      style.remove();
      playerAssets = null;
      throw error;
    });
    return playerAssets;
  }

  async function startGame(prepared) {
    const savedFiles = await files.get(prepared.saveKey);
    const initFs = savedFiles
      ? await files.restore(savedFiles)
      : prepared.initFs;
    await loadPlayer();
    saveKey = prepared.saveKey;
    screen.hidden = false;
    setup.hidden = true;

    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('DOSBox did not start. Try importing the installed DOS folder again.')), 45000);
      try {
        player = window.Dos(screen, {
          pathPrefix: cdn + 'emulators/',
          dosboxConf: prepared.dosboxConf,
          initFs,
          backend: 'dosbox',
          autoStart: true,
          kiosk: true,
          mouseCapture: false,
          noCursor: true,
          renderAspect: '4/3',
          offscreenCanvas: false,
          onEvent(event, instance) {
            if (event === 'ci-ready') {
              clearTimeout(timeout);
              machine = instance;
              resolve();
            }
          }
        });
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    });
    pauseButton.hidden = false;
  }

  async function openGame(readArchive, remember) {
    if (busy) return;
    busy = true;
    showStatus(remember ? 'Reading game ZIP…' : 'Starting DOSBox…');
    try {
      const buffer = await readArchive();
      const prepared = await files.prepare(game, buffer);
      if (remember) {
        await files.put(game.id, buffer);
        storedArchive = buffer;
        updateSetup();
      }
      showStatus('Starting DOSBox…');
      await startGame(prepared);
      showStatus('');
    } catch (error) {
      if (player) await player.stop().catch(() => {});
      player = null;
      machine = null;
      screen.hidden = true;
      setup.hidden = false;
      showStatus(error.message || 'Could not open the game. Check the ZIP and try again.');
    } finally {
      busy = false;
    }
  }

  function pause() {
    if (!machine || busy) return;
    setMouseButtons(false, false);
    player.setPaused(true);
    pauseMenu.hidden = false;
  }

  function resume() {
    pauseMenu.hidden = true;
    player.setPaused(false);
  }

  async function saveAndReturn() {
    if (!machine || busy) return;
    busy = true;
    showStatus('Saving DOS game files…');
    try {
      const snapshot = await machine.persist(false);
      if (!snapshot) throw new Error('DOSBox did not return the game files. Try saving again.');
      await files.put(saveKey, snapshot);
      await player.stop();
      backToShelf();
    } catch (error) {
      showStatus(error.message || 'The arcade could not save your game files.');
      busy = false;
    }
  }

  function showKeyboard() {
    if (!machine) return;
    setMouseButtons(false, false);
    keyboardReturn = pauseMenu.hidden ? screen : pauseMenu;
    pauseMenu.hidden = true;
    player.setPaused(false);
    keyboard.hidden = false;
  }

  function hideKeyboard() {
    keyboard.hidden = true;
    if (keyboardReturn === pauseMenu) pause();
  }

  function sendKey(code) {
    machine?.simulateKeyPress(code);
  }

  function setMouseButtons(left, right) {
    const buttons = [left, right];
    buttons.forEach((pressed, index) => {
      if (pressed !== heldMouseButtons[index]) {
        machine?.sendMouseButton(index === 0 ? 0 : 1, pressed);
      }
    });
    heldMouseButtons = buttons;
  }

  byId('setup-back').addEventListener('click', event => {
    event.preventDefault();
    backToShelf();
  });
  play.addEventListener('click', () => openGame(() => storedArchive, false));
  choose.addEventListener('click', () => { if (!busy) archive.click(); });
  archive.addEventListener('change', () => {
    const selected = archive.files[0];
    archive.value = '';
    if (selected) openGame(() => {
      files.checkSize(selected.size);
      return selected.arrayBuffer();
    }, true);
  });
  byId('import-form').addEventListener('submit', event => {
    event.preventDefault();
    openGame(() => files.downloadZip(byId('archive-url').value), true);
  });

  pauseButton.addEventListener('click', pause);
  byId('resume').addEventListener('click', resume);
  byId('save-return').addEventListener('click', saveAndReturn);
  byId('fullscreen').addEventListener('click', toggleFullscreen);
  byId('keyboard-button').addEventListener('click', showKeyboard);
  byId('close-keyboard').addEventListener('click', hideKeyboard);
  byId('space').addEventListener('click', () => sendKey(32));
  byId('delete').addEventListener('click', () => sendKey(259));
  byId('enter').addEventListener('click', () => { sendKey(257); hideKeyboard(); });

  for (const letter of '1234567890QWERTYUIOPASDFGHJKL-ZXCVBNM,./') {
    const key = document.createElement('button');
    key.type = 'button';
    key.textContent = letter;
    key.addEventListener('click', () => sendKey(letter.charCodeAt(0)));
    byId('keys').append(key);
  }

  function moveFocus(panel, buttons, step) {
    if (!buttons.includes(focusedButton)) {
      focusedButton?.classList.remove('pad-selected');
      focusedButton = buttons[0];
    } else if (step) {
      focusedButton.classList.remove('pad-selected');
      const next = Math.min(buttons.length - 1, Math.max(0, buttons.indexOf(focusedButton) + step));
      focusedButton = buttons[next];
    }
    focusedButton.classList.add('pad-selected');
    if (step && panel === keyboard) focusedButton.scrollIntoView({ block: 'nearest' });
  }

  function pollGamepad() {
    requestAnimationFrame(pollGamepad);
    const pad = Array.from(navigator.getGamepads?.() || []).find(candidate =>
      candidate?.connected !== false && candidate?.buttons.length >= 10);
    if (!pad) {
      previousButtons = null;
      setMouseButtons(false, false);
      return;
    }
    const down = index => {
      const button = pad.buttons[index];
      return typeof button === 'number' ? button > 0.5 : Boolean(button?.pressed || button?.value > 0.5);
    };
    const x = pad.axes[0] || 0;
    const y = pad.axes[1] || 0;
    const next = {
      a: down(0), b: down(1), x: down(2), y: down(3),
      pause: (down(8) && down(9)) || (down(10) && down(11)),
      up: down(12) || y < -0.55, down: down(13) || y > 0.55,
      left: down(14) || x < -0.55, right: down(15) || x > 0.55
    };
    const pressed = key => previousButtons != null && next[key] && !previousButtons[key];
    const panel = !setup.hidden ? setup : !keyboard.hidden ? keyboard : !pauseMenu.hidden ? pauseMenu : null;

    if (!busy && panel) {
      let buttons = [...panel.querySelectorAll('button, summary, input[type=url], a[href]')]
        .filter(button => button.getClientRects().length > 0);
      if (panel === setup) {
        // Start with Play or Choose ZIP, keeping the back link reachable via Up or B.
        const back = byId('setup-back');
        if (!buttons.includes(focusedButton)) {
          focusedButton?.classList.remove('pad-selected');
          focusedButton = storedArchive ? play : choose;
        }
        buttons = [back, ...buttons.filter(button => button !== back)];
      }
      const row = panel === keyboard ? 10 : 1;
      const step = pressed('up') ? -row : pressed('down') ? row : pressed('left') ? -1 : pressed('right') ? 1 : 0;
      moveFocus(panel, buttons, step);
      if (pressed('a')) {
        if (focusedButton.matches('input')) focusedButton.focus();
        else focusedButton.click();
      } else if (pressed('b')) {
        if (panel === keyboard) hideKeyboard();
        else if (panel === pauseMenu) resume();
        else backToShelf();
      } else if (panel === keyboard && pressed('x')) sendKey(259);
      else if (panel === keyboard && pressed('y')) { sendKey(257); hideKeyboard(); }
      else if (panel === pauseMenu && pressed('pause')) resume();
    } else if (!busy && machine) {
      if (pressed('pause')) pause();
      else if (pressed('y')) showKeyboard();
      else {
        const deadZone = axis => Math.abs(axis) < 0.19 ? 0 : axis;
        const dx = down(14) ? -0.75 : down(15) ? 0.75 : deadZone(x);
        const dy = down(12) ? -0.75 : down(13) ? 0.75 : deadZone(y);
        if (dx || dy) machine.sendMouseRelativeMotion(dx * 6, dy * 6);
        setMouseButtons(next.a && (pressed('a') || heldMouseButtons[0]), next.b && (pressed('b') || heldMouseButtons[1]));
        if (pressed('x')) sendKey(256);
      }
    }
    previousButtons = next;
  }

  window.addEventListener('keydown', event => {
    if (event.key === 'F10' && machine && !busy) {
      event.preventDefault();
      if (!keyboard.hidden) hideKeyboard();
      else if (pauseMenu.hidden) pause();
      else resume();
    }
  }, true);

  files.get(game.id).then(buffer => {
    storedArchive = buffer;
    updateSetup();
  }).catch(() => showStatus('This browser could not open local storage. Check your browser storage settings.'))
    .finally(() => { busy = false; });
  requestAnimationFrame(pollGamepad);
})();
