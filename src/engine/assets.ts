// Özel arka plan görseli/videosu ve şarkı klipleri için ayrı, küçük bir IndexedDB.
// Kitaplık veritabanına dokunmaz; dosyalar bu cihazda kalır.

const DB_NAME = 'hanami-assets';
const STORE = 'blobs';
let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDb(): Promise<IDBDatabase | null> {
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      try {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => req.result.createObjectStore(STORE);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return openDb().then(
    db =>
      new Promise<T | undefined>(resolve => {
        if (!db) return resolve(undefined);
        try {
          const tx = db.transaction(STORE, mode);
          const req = fn(tx.objectStore(STORE));
          tx.oncomplete = () => resolve(req.result);
          tx.onerror = () => resolve(undefined);
          tx.onabort = () => resolve(undefined);
        } catch {
          resolve(undefined);
        }
      })
  );
}

export async function assetPut(key: string, blob: Blob): Promise<boolean> {
  const db = await openDb();
  if (!db) return false;
  return new Promise(resolve => {
    try {
      const tx = db.transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(blob, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
      tx.onabort = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export const assetGet = (key: string) => run<Blob>('readonly', s => s.get(key));
export const assetDelete = (key: string) => run<undefined>('readwrite', s => s.delete(key) as IDBRequest<undefined>);
export const assetKeys = async (): Promise<string[]> =>
  ((await run<IDBValidKey[]>('readonly', s => s.getAllKeys())) ?? []).map(String);
