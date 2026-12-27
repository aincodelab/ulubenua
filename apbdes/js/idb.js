const DB_NAME='apbdes_db', DB_VERSION=1, DB_STORE='cache', DB_KEY='main';
let dbPromise = null;

function openDB(){
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE))
        db.createObjectStore(DB_STORE, { keyPath:'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
  return dbPromise;
}
export async function idbGet(){
  try {
    const db = await openDB();
    return await new Promise((res, rej) => {
      const req = db.transaction(DB_STORE,'readonly').objectStore(DB_STORE).get(DB_KEY);
      req.onsuccess = () => res(req.result || null);
      req.onerror   = () => rej(req.error);
    });
  } catch(_) { return null; }
}
export async function idbSet(data){
  try {
    const db = await openDB();
    await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE,'readwrite');
      tx.objectStore(DB_STORE).put({ k:DB_KEY, ts:Date.now(), data });
      tx.oncomplete = () => res();
      tx.onerror    = () => rej(tx.error);
    });
  } catch(_) {}
}
export async function idbDel(){
  try {
    const db = await openDB();
    await new Promise((res, rej) => {
      const tx = db.transaction(DB_STORE,'readwrite');
      tx.objectStore(DB_STORE).delete(DB_KEY);
      tx.oncomplete = () => res();
      tx.onerror    = () => rej(tx.error);
    });
  } catch(_) {}
}
