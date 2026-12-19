/* =========================================================
   IndexedDB engine — open + CRUD helpers (promise based)
   Every function creates its own transaction (safe pattern)
   ========================================================= */

import { DB_NAME, DB_VERSION, STORE_SCHEMA } from '../../database/db.js';

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('IndexedDB is not supported in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      const tx = request.transaction;

      STORE_SCHEMA.forEach((def) => {
        const store = db.objectStoreNames.contains(def.name)
          ? tx.objectStore(def.name)
          : db.createObjectStore(def.name, {
              keyPath: def.keyPath,
              autoIncrement: !!def.autoIncrement,
            });

        (def.indexes || []).forEach((ix) => {
          if (!store.indexNames.contains(ix.name)) {
            store.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique });
          }
        });
      });
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error('Database upgrade blocked — close other tabs of this app.'));
  });

  return dbPromise;
}

/* ---------- CRUD ---------- */

export async function add(storeName, record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const rq = tx.objectStore(storeName).add(record);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}

export async function put(storeName, record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const rq = tx.objectStore(storeName).put(record);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}

export async function get(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const rq = tx.objectStore(storeName).get(key);
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}

export async function getAll(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const rq = tx.objectStore(storeName).getAll();
    rq.onsuccess = () => resolve(rq.result || []);
    rq.onerror = () => reject(rq.error);
  });
}

export async function getByIndex(storeName, indexName, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const rq = tx.objectStore(storeName).index(indexName).getAll(value);
    rq.onsuccess = () => resolve(rq.result || []);
    rq.onerror = () => reject(rq.error);
  });
}

export async function count(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const rq = tx.objectStore(storeName).count();
    rq.onsuccess = () => resolve(rq.result);
    rq.onerror = () => reject(rq.error);
  });
}

export async function remove(storeName, key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const rq = tx.objectStore(storeName).delete(key);
    rq.onsuccess = () => resolve(true);
    rq.onerror = () => reject(rq.error);
  });
}

export async function update(storeName, key, changes) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const getReq = store.get(key);
    let updated = null;

    getReq.onsuccess = () => {
      const current = getReq.result;
      if (!current) {
        reject(new Error(`Record ${key} not found in "${storeName}".`));
        return;
      }
      updated = { ...current, ...changes };
      store.put(updated);
    };

    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Transaction aborted'));
  });
}

export async function addMany(storeName, records) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const ids = [];
    records.forEach((record) => {
      const rq = store.add(record);
      rq.onsuccess = () => ids.push(rq.result);
    });
    tx.oncomplete = () => resolve(ids);
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearStore(storeName) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const rq = tx.objectStore(storeName).clear();
    rq.onsuccess = () => resolve(true);
    rq.onerror = () => reject(rq.error);
  });
}

export { DB_NAME };