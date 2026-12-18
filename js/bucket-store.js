/* ==========================================================================
   Bucket — storage shared by the list (index.html) and the done page (done.html).
   Items live in localStorage; uploaded photos live in IndexedDB.
   ========================================================================== */
window.BucketStore = (() => {
  "use strict";

  const KEY = "bucket.items";
  const FALLBACK = "assets/img/sky-1440.webp";
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  const safeUrl = (u) => (/^https:\/\//.test(u || "") ? esc(u) : "#");
  function creditHtml(p) {
    if (!p?.page) return "";
    return `Photo: <a href="${safeUrl(p.page)}" target="_blank" rel="noopener">${esc(p.credit || "Wikimedia Commons")}</a>, ${esc(p.license)}, via Wikimedia Commons`;
  }

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(data) ? data.filter((i) => i && i.id && i.title) : [];
    } catch { return []; }
  }
  function save(items) {
    try { localStorage.setItem(KEY, JSON.stringify(items)); return true; } catch { return false; }
  }

  let dbPromise;
  function db() {
    dbPromise ||= new Promise((resolve, reject) => {
      const req = indexedDB.open("bucket", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("photos");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }
  async function photos(mode, run) {
    const tx = (await db()).transaction("photos", mode);
    const req = run(tx.objectStore("photos"));
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }
  const blobUrls = new Map();
  async function photoUrl(photo, large) {
    if (!photo) return FALLBACK;
    if (!photo.key) return (large && photo.large) || photo.src;
    if (!blobUrls.has(photo.key)) {
      try {
        const blob = await photos("readonly", (s) => s.get(photo.key));
        if (!blob) return FALLBACK;
        blobUrls.set(photo.key, URL.createObjectURL(blob));
      } catch { return FALLBACK; }
    }
    return blobUrls.get(photo.key);
  }
  async function setImg(img, photo, large) {
    img.style.objectPosition = photo?.focus || "50% 50%";
    img.onerror = () => { img.onerror = null; img.src = FALLBACK; };
    img.src = await photoUrl(photo, large);
  }

  return { KEY, esc, safeUrl, creditHtml, load, save, photos, setImg };
})();
