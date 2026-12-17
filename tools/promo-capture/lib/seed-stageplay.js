import fs from "node:fs";

/** In-browser export (paste or CDP evaluate). */
export const EXPORT_SNIPPET = `async () => {
  const db = await new Promise((resolve, reject) => {
    const r = indexedDB.open("stageplay", 2);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
  const readAll = (store) =>
    new Promise((res, rej) => {
      const tx = db.transaction(store, "readonly");
      const req = tx.objectStore(store).getAll();
      req.onsuccess = () => res(req.result || []);
      req.onerror = () => rej(req.error);
    });
  const blobToB64 = (blob) =>
    new Promise((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result.split(",")[1]);
      fr.onerror = () => rej(fr.error);
      fr.readAsDataURL(blob);
    });
  const encodeRow = async (row) => {
    const copy = { ...row };
    if (copy.blob instanceof Blob) {
      copy.blobB64 = await blobToB64(copy.blob);
      copy.blobMime = copy.blob.type || "audio/mpeg";
      delete copy.blob;
    }
    return copy;
  };
  const tracks = await readAll("tracks");
  const playlists = await readAll("playlists");
  return {
    exportedAt: new Date().toISOString(),
    tracks: await Promise.all(tracks.map(encodeRow)),
    playlists: await Promise.all(
      playlists.map(async (p) => ({
        ...p,
        tracks: await Promise.all((p.tracks || []).map(encodeRow)),
      })),
    ),
  };
}`;

function b64ToUint8(b64) {
  const bin = Buffer.from(b64, "base64");
  return new Uint8Array(bin);
}

/**
 * @param {import('playwright').Page} page
 * @param {string} jsonPath
 */
export async function importSessionSeed(page, jsonPath) {
  const raw = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
  await page.evaluate(async (payload) => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open("stageplay", 2);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains("tracks")) d.createObjectStore("tracks", { keyPath: "id" });
        if (!d.objectStoreNames.contains("playlists")) d.createObjectStore("playlists", { keyPath: "id" });
      };
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    const decodeRow = (row) => {
      const copy = { ...row };
      if (copy.blobB64) {
        const bytes = Uint8Array.from(atob(copy.blobB64), (c) => c.charCodeAt(0));
        copy.blob = new Blob([bytes], { type: copy.blobMime || "audio/mpeg" });
        delete copy.blobB64;
        delete copy.blobMime;
      }
      return copy;
    };
    const clearAndPut = (storeName, rows) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        const g = store.getAll();
        g.onsuccess = () => {
          (g.result || []).forEach((row) => store.delete(row.id));
          rows.forEach((row) => store.put(decodeRow(row)));
        };
        g.onerror = () => reject(g.error);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    await clearAndPut("tracks", payload.tracks || []);
    await clearAndPut(
      "playlists",
      (payload.playlists || []).map((p) => ({
        ...p,
        tracks: (p.tracks || []).map(decodeRow),
      })),
    );
  }, raw);
  await page.reload({ waitUntil: "networkidle" });
}