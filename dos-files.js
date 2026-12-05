(() => {
  'use strict';

  const maxArchiveSize = 256 * 1024 * 1024;
  let database;

  function openDatabase() {
    if (!database) {
      database = new Promise((resolve, reject) => {
        const request = indexedDB.open('XboxArcadeDOS', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('files');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      }).catch(error => {
        database = null;
        throw error;
      });
    }
    return database;
  }

  async function storage(mode, operation) {
    const db = await openDatabase();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('files', mode);
      const request = operation(transaction.objectStore('files'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error);
    });
  }

  function checkSize(size) {
    if (size > maxArchiveSize) throw new Error('Choose a game ZIP smaller than 256 MB.');
  }

  async function downloadZip(address) {
    const url = new URL(address);
    if (url.protocol !== 'https:' && url.origin !== location.origin) {
      throw new Error('Use a direct HTTPS link to your game ZIP.');
    }
    let response;
    try {
      response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    } catch {
      throw new Error('Could not download the ZIP. Check the link and the file host’s CORS settings.');
    }
    if (!response.ok) throw new Error('Could not download the ZIP. Check that the link is still valid.');
    checkSize(Number(response.headers.get('content-length')));
    return response.arrayBuffer();
  }

  function unzip(buffer, limit = maxArchiveSize) {
    if (limit === maxArchiveSize) checkSize(buffer.byteLength);
    let expandedSize = 0;
    return new Promise((resolve, reject) => {
      window.fflate.unzip(new Uint8Array(buffer), {
        filter(file) {
          if (file.name.startsWith('__MACOSX/') || file.name.endsWith('/')) return false;
          expandedSize += file.originalSize;
          if (expandedSize > limit) throw new Error('The unpacked DOS files exceed the size limit.');
          return true;
        }
      }, (error, entries) => error ? reject(error) : resolve(entries));
    });
  }

  async function restore(snapshot) {
    const entries = await unzip(snapshot, maxArchiveSize * 2);
    return Object.entries(entries)
      .filter(([path]) => !path.startsWith('.jsdos/'))
      .map(([path, contents]) => ({ path, contents }));
  }

  async function prepare(game, buffer) {
    const entries = await unzip(buffer);
    const files = new Map();
    for (const [name, bytes] of Object.entries(entries)) {
      const path = name.replaceAll('\\', '/').toUpperCase();
      if (path.split('/').some(part => !part || part === '.' || part === '..' || part.includes(':'))) continue;
      files.set(path, bytes);
    }

    const resourceMap = '/RESOURCE.MAP';
    const installs = [];
    for (const path of files.keys()) {
      if (path !== 'RESOURCE.MAP' && !path.endsWith(resourceMap)) continue;
      const directory = path.slice(0, -'RESOURCE.MAP'.length);
      const executable = game.dos.executables.find(name => files.has(directory + name));
      if (executable && files.has(directory + 'RESOURCE.CFG') &&
          (files.has(directory + 'RESOURCE.000') || files.has(directory + 'RESOURCE.001'))) {
        installs.push({ directory, executable });
      }
    }
    if (installs.length !== 1) {
      throw new Error('ZIP one installed DOS game folder with its Sierra executable, RESOURCE.CFG, RESOURCE.MAP, and resource files.');
    }

    const { directory, executable } = installs[0];
    const initFs = [];
    for (const [path, contents] of files) {
      if (path.startsWith(directory)) initFs.push({ path: path.slice(directory.length), contents });
    }

    const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', buffer));
    const saveKey = game.id + ':' + Array.from(hash, byte => byte.toString(16).padStart(2, '0')).join('');
    const dosboxConf = [
      '[sdl]', 'autolock=false',
      '[dosbox]', 'memsize=16',
      '[cpu]', 'cycles=12000',
      '[autoexec]', 'mount c .', 'c:', executable + ' RESOURCE.CFG'
    ].join('\n');
    return { initFs, dosboxConf, saveKey };
  }

  window.ArcadeDOSFiles = {
    checkSize, downloadZip, prepare, restore,
    get: key => storage('readonly', store => store.get(key)),
    put: (key, value) => storage('readwrite', store => store.put(value, key))
  };
})();
