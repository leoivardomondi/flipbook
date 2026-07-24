export type FlipbookMeta = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  size: number;
};

const CATALOG_KEY = 'flipbook-catalog-v1';
const DB_NAME = 'flipbook-db';
const STORE_NAME = 'pdfs';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  callback: (store: IDBObjectStore) => Promise<T> | T
): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);

    Promise.resolve(callback(store))
      .then((result) => {
        tx.oncomplete = () => resolve(result);
      })
      .catch((error) => {
        tx.abort();
        reject(error);
      });

    tx.onerror = () => reject(tx.error);
  });
}

function readCatalog(): FlipbookMeta[] {
  const raw = localStorage.getItem(CATALOG_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as FlipbookMeta[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCatalog(items: FlipbookMeta[]) {
  localStorage.setItem(CATALOG_KEY, JSON.stringify(items));
}

export function loadCatalog(): FlipbookMeta[] {
  return readCatalog().sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function saveFlipbook(file: File, title: string): Promise<FlipbookMeta> {
  const id = crypto.randomUUID();
  const now = Date.now();
  const meta: FlipbookMeta = {
    id,
    title,
    createdAt: now,
    updatedAt: now,
    size: file.size,
  };

  await withStore('readwrite', (store) => {
    store.put(file, id);
  });

  const catalog = readCatalog();
  writeCatalog([meta, ...catalog]);
  return meta;
}

export async function updateFlipbookTitle(id: string, title: string) {
  const catalog = readCatalog();
  const next = catalog.map((item) =>
    item.id === id ? {...item, title, updatedAt: Date.now()} : item
  );
  writeCatalog(next);
}

export async function deleteFlipbook(id: string) {
  await withStore('readwrite', (store) => {
    store.delete(id);
  });

  const catalog = readCatalog().filter((item) => item.id !== id);
  writeCatalog(catalog);
}

export async function getFlipbookBlob(id: string): Promise<Blob | null> {
  return withStore('readonly', (store) =>
    new Promise((resolve, reject) => {
      const request = store.get(id);
      request.onsuccess = () => resolve(request.result ?? null);
      request.onerror = () => reject(request.error);
    })
  );
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
}
