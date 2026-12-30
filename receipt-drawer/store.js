/** A small promise layer over IndexedDB. */
const done = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
let opening = null;
function open() {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("receipt-drawer", 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore("receipts", { keyPath: "id" });
      // Lets the browser hand receipts back in date order without sorting them here
      store.createIndex("day", ["day", "added"]);
    };
    request.onsuccess = () => {
      // Another tab may bring a newer version. Letting go keeps it from waiting forever.
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
  return opening;
}
const store = async (mode) => (await open()).transaction("receipts", mode).objectStore("receipts");

export async function put(...receipts) {
  const box = await store("readwrite");
  for (const receipt of receipts) box.put(receipt);
  // Saved only once the whole transaction is, not when each request is
  await new Promise((resolve, reject) => {
    box.transaction.oncomplete = resolve;
    box.transaction.onabort = () => reject(box.transaction.error);
  });
}
export const remove = async (id) => done((await store("readwrite")).delete(id));
/** Newest first, read through the date index. */
export async function all() {
  const cursor = (await store("readonly")).index("day").openCursor(null, "prev");
  const found = [];
  return new Promise((resolve, reject) => {
    cursor.onsuccess = () => {
      if (!cursor.result) return resolve(found);
      found.push(cursor.result.value);
      cursor.result.continue();
    };
    cursor.onerror = () => reject(cursor.error);
  });
}
