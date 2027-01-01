// Keeps captured frames in this browser (IndexedDB), so a reload, a language
// switch or a tap on a link doesn't lose them. Nothing leaves the device.
// Safari already clears such storage after about 7 days without a visit, so the
// same limit applies everywhere and the gallery can say so.
export const SHOT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const DB_NAME = "negative-viewer";
const STORE = "shots";

let opening = null;

function openDb() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(STORE, { keyPath: "id" });
    };
    request.onsuccess = () => {
      // Browsers may drop the connection, e.g. Safari in the background.
      request.result.onclose = () => {
        opening = null;
      };
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  }).catch((err) => {
    opening = null;
    throw err;
  });
  return opening;
}

async function inStore(mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, mode);
    const request = action(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request?.result);
    transaction.onabort = () => reject(transaction.error);
  });
}

export function saveShots(shots) {
  return inStore("readwrite", (store) => {
    for (const shot of shots) store.put(shot);
  });
}

export function deleteShots(ids) {
  return inStore("readwrite", (store) => {
    for (const id of ids) store.delete(id);
  });
}

export function isExpired(shot, now = Date.now()) {
  return now - shot.createdAt > SHOT_TTL_MS;
}

// The date and the number on the roll, so that files sort in the order they were
// captured and match the contact sheet, which has no number itself.
export function shotFileName({ createdAt, number, blob }) {
  const date = new Date(createdAt);
  const parts = [date.getFullYear(), date.getMonth() + 1, date.getDate()];
  const day = parts.map((part) => String(part).padStart(2, "0")).join("-");
  const name = number ? String(number).padStart(3, "0") : "contact-sheet";
  return `negative-viewer-${day}-${name}.${blob.type === "image/png" ? "png" : "jpg"}`;
}

// Newest first, each shot once.
export function mergeShots(...lists) {
  const byId = new Map(lists.flat().map((shot) => [shot.id, shot]));
  return [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
}

// Brings deleted shots back among the current ones. A shot taken since may have
// been given one of their numbers; it and those after it move up, to the numbers
// they would have had if nothing had been deleted.
export function restoreShots(removed, current) {
  const numbers = new Set(removed.map((shot) => shot.number));
  const oldestFirst = [...current].reverse();
  const from = oldestFirst.findIndex((shot) => numbers.has(shot.number));
  if (from < 0) return mergeShots(removed, current);
  const kept = oldestFirst.slice(0, from);
  const last = Math.max(...[...removed, ...kept].map((shot) => shot.number));
  const moved = oldestFirst.slice(from).map((shot, i) => ({ ...shot, number: last + 1 + i }));
  return mergeShots(removed, kept, moved);
}

export async function loadShots(now = Date.now()) {
  const stored = await inStore("readonly", (store) => store.getAll());
  const expired = stored.filter((shot) => isExpired(shot, now));
  if (expired.length) await deleteShots(expired.map((shot) => shot.id));
  const shots = mergeShots(stored.filter((shot) => !isExpired(shot, now)));
  // Photos saved before they were numbered.
  return shots.map((shot, i) => ({ number: shots.length - i, ...shot }));
}
