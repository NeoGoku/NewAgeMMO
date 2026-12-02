import type { RegionPersist } from '../../../server/src/geo-property-regions';
/** IndexedDB-Zwischenspeicher für nachgeladene Immobilienregionen (Solo). Höchstens 80 Regionen; älteste werden verdrängt. */
const open = () => new Promise<IDBDatabase>((resolve, reject) => { const r = indexedDB.open('newagemmo-geo', 1); r.onupgradeneeded = () => r.result.createObjectStore('regions'); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
const wrap = <T,>(r: IDBRequest<T>) => new Promise<T>((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error); });
export const idbRegionCache: RegionPersist = {
  async get(id) { const db = await open(); try { return await wrap(db.transaction('regions').objectStore('regions').get(id)); } finally { db.close(); } },
  async put(id, value) {
    const db = await open();
    try {
      const store = db.transaction('regions', 'readwrite').objectStore('regions'); store.put({ ...value, at: Date.now() }, id);
      const keys = await wrap(store.getAllKeys()); if (keys.length > 80) { const all = await Promise.all(keys.map(async k => [k, (await wrap(store.get(k)))?.at ?? 0] as const)); all.sort((a, b) => a[1] - b[1]); for (const [k] of all.slice(0, keys.length - 80)) store.delete(k); }
    } finally { db.close(); }
  },
};
