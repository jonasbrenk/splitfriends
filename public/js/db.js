// Minimal key-value store on IndexedDB (survives app updates; not limited like localStorage).
const open = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open('splitfriends', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

let dbp;
const tx = async (mode, fn) => {
  const db = await (dbp ??= open());
  return new Promise((resolve, reject) => {
    const t = db.transaction('kv', mode);
    const req = fn(t.objectStore('kv'));
    t.oncomplete = () => resolve(req?.result);
    t.onerror = () => reject(t.error);
  });
};

export const db = {
  get: (k) => tx('readonly', (s) => s.get(k)),
  set: (k, v) => tx('readwrite', (s) => s.put(v, k)),
  clear: () => tx('readwrite', (s) => s.clear()),
};
