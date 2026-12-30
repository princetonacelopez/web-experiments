// For browsers where only a worker may write to the private file system
let last = Promise.resolve();
onmessage = ({ data: { id, folder, file, blob } }) => {
  last = last.then(async () => {
    const root = await navigator.storage.getDirectory();
    const handle = await (await root.getDirectoryHandle(folder, { create: true })).getFileHandle(file, { create: true });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const open = await handle.createSyncAccessHandle();
    try {
      open.truncate(0);
      open.write(bytes, { at: 0 });
      open.flush();
    } finally {
      open.close();
    }
    postMessage({ id });
  }).catch((error) => postMessage({ id, error: error.message, name: error.name }));
};
