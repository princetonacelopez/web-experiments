/** A folder in the browser’s own private file system. Only this site can see it. */
export async function openShelf(name) {
  if (!navigator.storage?.getDirectory) throw new Error("No private file system");
  const root = await navigator.storage.getDirectory();
  const folder = await root.getDirectoryHandle(name, { create: true });
  // Some browsers can only write from a worker
  const direct = "createWritable" in (globalThis.FileSystemFileHandle?.prototype ?? {});
  let worker = null, waiting = new Map(), count = 0;
  if (!direct) {
    worker = new Worker(new URL("./writer.js", import.meta.url));
    worker.onmessage = ({ data }) => {
      const [done, fail] = waiting.get(data.id);
      waiting.delete(data.id);
      data.error ? fail(new DOMException(data.error, data.name)) : done();
    };
  }
  return {
    read: async (file) => (await folder.getFileHandle(file)).getFile(),
    async write(file, blob) {
      if (!direct) {
        return new Promise((...ways) => {
          waiting.set(++count, ways);
          worker.postMessage({ id: count, folder: name, file, blob });
        });
      }
      const handle = await folder.getFileHandle(file, { create: true });
      const stream = await handle.createWritable();
      await stream.write(blob);
      await stream.close(); // The old file stays until this line, so a crash can’t leave half a page
    },
    async tidy(wanted) {
      const extra = [];
      for await (const file of folder.keys()) if (!wanted.has(file)) extra.push(file);
      for (const file of extra) await folder.removeEntry(file);
    },
    async size() {
      let total = 0;
      for await (const handle of folder.values()) if (handle.kind === "file") total += (await handle.getFile()).size;
      return total;
    },
  };
}
