export type StoredPhoto = {
  id: string;
  blob: Blob;
  name?: string;
  width?: number;
  height?: number;
  added?: number;
};
export type Photo = Omit<StoredPhoto, 'blob'> & { url: string };
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('homehub-photos', 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains('photos'))
        request.result.createObjectStore('photos', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () =>
      reject(new Error('Close other HomeHub tabs to access photo storage.'));
  });
}
async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | undefined,
): Promise<T | undefined> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', mode);
    let result: T | undefined;
    const req = run(tx.objectStore('photos'));
    if (req)
      req.onsuccess = () => {
        result = req.result;
      };
    tx.oncomplete = () => {
      db.close();
      resolve(result);
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
    tx.onabort = () => {
      db.close();
      reject(tx.error || new Error('Photo storage transaction was aborted.'));
    };
  });
}
export async function readPhotos(): Promise<StoredPhoto[]> {
  type Row = Omit<StoredPhoto, 'blob'> & { blob: Blob | ArrayBuffer; mime?: string };
  const rows = (await transaction<Row[]>('readonly', (s) => s.getAll())) ?? [];
  return rows.map((row) => ({
    ...row,
    blob:
      row.blob instanceof Blob
        ? row.blob
        : new Blob([row.blob], { type: row.mime || 'image/jpeg' }),
  }));
}
export async function removePhotos(ids: string[]) {
  await transaction('readwrite', (s) => {
    ids.forEach((id) => s.delete(id));
    return undefined;
  });
}
export async function clearPhotos() {
  await transaction('readwrite', (s) => s.clear());
}
export async function importPhoto(file: File) {
  if (file.size > 40 * 1024 * 1024)
    throw new Error(`${file.name}: exceeds the 40 MB import limit.`);
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 2560 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image processing is unavailable.');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Image could not be converted.'))),
        'image/webp',
        0.88,
      ),
    );
    // Safari may return PNG when WebP encoding is unavailable; avoid huge JPEG imports.
    if (blob.type !== 'image/webp' && file.type !== 'image/png') {
      blob = await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Image could not be encoded.'))),
          'image/jpeg',
          0.88,
        ),
      );
    }
    const photo = {
      id: crypto.randomUUID(),
      // ArrayBuffer storage avoids Safari Blob transaction failures; old Blob records remain readable.
      blob: await blob.arrayBuffer(),
      mime: blob.type,
      name: file.name,
      width: canvas.width,
      height: canvas.height,
      added: Date.now(),
    };
    await transaction('readwrite', (s) => s.put(photo));
  } catch (e) {
    throw new Error(
      `${file.name}: ${e && typeof e === 'object' && 'message' in e ? String(e.message) : 'Image could not be saved. Check format and available storage.'}`,
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
