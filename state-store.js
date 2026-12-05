/**
 * Persistent IndexedDB Save State Store for Living Room Xbox Arcade
 * Stores EmulatorJS binary state snapshots per game ID + timestamp metadata.
 */
(function () {
  'use strict';

  const DB_NAME = 'xbox_arcade_states_v1';
  const STORE_NAME = 'states';

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        reject(new Error('IndexedDB unavailable'));
        return;
      }
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
    });
  }

  async function saveState(gameId, uint8Data) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const record = {
        id: gameId,
        savedAt: Date.now(),
        bytes: uint8Data instanceof Uint8Array ? uint8Data : new Uint8Array(uint8Data)
      };
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => {
        db.close();
        resolve({ id: record.id, savedAt: record.savedAt, size: record.bytes.byteLength });
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error || new Error('Save failed'));
      };
    });
  }

  async function loadState(gameId) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(gameId);
      req.onsuccess = () => {
        db.close();
        resolve(req.result || null);
      };
      req.onerror = () => {
        db.close();
        reject(req.error || new Error('Load failed'));
      };
    });
  }

  async function listMeta() {
    try {
      const db = await openDb();
      return await new Promise((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => {
          db.close();
          const map = {};
          for (const rec of (req.result || [])) {
            map[rec.id] = { savedAt: rec.savedAt, size: rec.bytes ? rec.bytes.byteLength : 0 };
          }
          resolve(map);
        };
        req.onerror = () => {
          db.close();
          resolve({});
        };
      });
    } catch (_) {
      return {};
    }
  }

  function formatRelativeTime(ts) {
    if (!ts) return '';
    const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  }

  window.ArcadeStateStore = {
    saveState,
    loadState,
    listMeta,
    formatRelativeTime
  };
})();
