/* ==========================================================================
   Bucket — the list itself: add, edit, tick off, remove, suggestions.
   Storage helpers are in js/bucket-store.js.
   ========================================================================== */
(() => {
  "use strict";

  const { KEY, esc, safeUrl, creditHtml, load, save, photos, setImg } = window.BucketStore;
  const PAGE = 12; // suggestions shown before "Show more"
  const $ = (id) => document.getElementById(id);
  const suggestions = window.SUGGESTIONS || [];

  const ICON = {
    plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.5L19 7.5"/></svg>',
    bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5"/></svg>',
  };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  let items = load();

  // Uploaded photos of removed items stay until the next visit, so "Undo" can bring them back.
  async function cleanPhotos() {
    try {
      const used = new Set(items.map((i) => i.photo?.key));
      const keys = await photos("readonly", (s) => s.getAllKeys());
      for (const k of keys) if (!used.has(k)) await photos("readwrite", (s) => s.delete(k));
    } catch { /* no IndexedDB: nothing to clean */ }
  }

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  const toast = $("toast");
  let toastTimer;
  function notify(text, undo, label = "Undo") {
    clearTimeout(toastTimer);
    toast.innerHTML = `<span>${esc(text)}</span>`;
    if (undo) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      b.onclick = () => { toast.classList.remove("is-open"); undo(); };
      toast.append(b);
    }
    toast.classList.add("is-open");
    toastTimer = setTimeout(() => toast.classList.remove("is-open"), undo ? 7000 : 3500);
  }

  /* ------------------------------------------------------------------------
     My list
     ------------------------------------------------------------------------ */
  const grid = $("list-grid");
  let status = "all";
  let refreshTimer;

  function commit(message, undo, newId, label) {
    const ok = save(items);
    render(newId);
    notify(ok ? message : "Could not save. Your browser storage is full or blocked.", ok && undo, label);
  }

  function render(newId) {
    const done = items.filter((i) => i.done).length;
    const shown = items.filter((i) => status === "all" || (status === "done") === Boolean(i.done));
    const focused = document.activeElement?.closest("#list-grid [data-act]");
    const back = focused && [focused.closest("li").dataset.id, focused.dataset.act];

    grid.innerHTML = shown.map((i) => `
      <li class="bl-card${i.done ? " is-done" : ""}${i.id === newId ? " is-new" : ""}" data-id="${esc(i.id)}">
        <div class="bl-card__media">
          <button class="photo" type="button" data-act="open" aria-label="Open ${esc(i.title)}"><img alt="" loading="lazy" decoding="async"></button>
          <div class="bl-card__tools">
            <button class="bl-round" type="button" data-act="remove" aria-label="Remove ${esc(i.title)}" title="Remove">${ICON.bin}</button>
          </div>
        </div>
        <div class="bl-card__row">
          <div class="bl-card__text">
            <h3>${esc(i.title)}</h3>
            <p>${esc([i.place, i.when].filter(Boolean).join(" · "))}</p>
          </div>
          <button class="bl-round check${i.done ? " is-on" : ""}" type="button" data-act="done" aria-pressed="${Boolean(i.done)}" aria-label="Done: ${esc(i.title)}" title="${i.done ? "Mark as to do" : "Mark as done"}">${ICON.check}</button>
        </div>
      </li>`).join("");
    shown.forEach((i, n) => setImg(grid.children[n].querySelector("img"), i.photo));

    if (back) {
      const card = [...grid.children].find((c) => c.dataset.id === back[0]);
      (card?.querySelector(`[data-act="${back[1]}"]`) || $("list-title")).focus({ preventScroll: true });
    }

    $("list-empty").hidden = items.length > 0;
    $("list-bar").hidden = items.length === 0;
    $("list-none").hidden = !items.length || shown.length > 0;
    $("list-none").textContent = status === "done" ? "Nothing ticked off yet." : "Everything on your list is done. Time to add something new.";
    $("progress-text").textContent = `${done} of ${items.length} done`;
    $("progress-fill").style.transform = `scaleX(${items.length ? done / items.length : 0})`;
    markSuggestions();

    // The page height changed: keep the scroll choreography in sync.
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => {
      if (window.__introStarted && !document.documentElement.classList.contains("is-loading")) window.ScrollTrigger.refresh();
    }, 200);
  }

  function toggleDone(id) {
    const item = items.find((i) => i.id === id);
    if (!item) return;
    item.done = !item.done;
    if (item.done) {
      item.doneAt = Date.now();
      commit("Done! It's on your Done page now.", () => { location.href = "done.html"; }, null, "View");
    } else {
      delete item.doneAt;
      commit("Back on your to-do list.");
    }
  }

  function remove(id) {
    const at = items.findIndex((i) => i.id === id);
    if (at < 0) return;
    const [item] = items.splice(at, 1);
    commit(`Removed “${item.title}”`, () => {
      items.splice(Math.min(at, items.length), 0, item);
      commit("Put back on your list.", null, item.id);
    });
  }

  grid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const { id } = btn.closest("li").dataset;
    if (btn.dataset.act === "done") toggleDone(id);
    if (btn.dataset.act === "remove") remove(id);
    if (btn.dataset.act === "open") openView(items.find((i) => i.id === id));
  });

  function press(group, btn) {
    group.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  }
  $("list-bar").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-status]");
    if (!btn) return;
    status = btn.dataset.status;
    press(btn.parentElement, btn);
    render();
  });

  /* ------------------------------------------------------------------------
     Suggestions
     ------------------------------------------------------------------------ */
  const suggGrid = $("sugg-grid");
  const cats = ["All", ...new Set(suggestions.map((s) => s.category))];
  let cat = "All";
  let expanded = false;

  $("sugg-filters").innerHTML = cats.map((c) => `<button type="button" data-cat="${c}" aria-pressed="${c === "All"}">${c}</button>`).join("");
  $("sugg-filters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    cat = btn.dataset.cat;
    expanded = false;
    press(btn.parentElement, btn);
    renderSuggestions();
  });

  function renderSuggestions() {
    const all = suggestions.filter((s) => cat === "All" || s.category === cat);
    const shown = expanded ? all : all.slice(0, PAGE);
    suggGrid.innerHTML = shown.map((s) => `
      <li class="sg-card" data-sid="${s.id}">
        <button class="photo" type="button" data-act="open" aria-label="Open ${esc(s.title)}">
          <img src="${s.src}" srcset="${s.src} 800w, ${s.large} 1920w" sizes="(max-width: 760px) 80vw, 640px" alt="" loading="lazy" decoding="async" style="object-position:${s.focus}">
        </button>
        <div class="sg-card__text"><h3>${esc(s.title)}</h3><p>${esc(s.place)}</p></div>
        <button class="bl-round" type="button" data-act="toggle"></button>
      </li>`).join("");
    $("sugg-more").parentElement.hidden = shown.length === all.length;
    markSuggestions();
  }

  function markSuggestions() {
    const on = new Set(items.map((i) => i.sid));
    suggGrid.querySelectorAll(".sg-card").forEach((card) => {
      const has = on.has(card.dataset.sid);
      const btn = card.querySelector('[data-act="toggle"]');
      const { title } = suggestions.find((s) => s.id === card.dataset.sid);
      btn.classList.toggle("is-on", has);
      btn.innerHTML = has ? ICON.check : ICON.plus;
      btn.title = has ? "On your list. Click to remove" : "Add to my list";
      btn.setAttribute("aria-label", has ? `Remove ${title} from my list` : `Add ${title} to my list`);
    });
  }

  function addSuggestion(s) {
    const { src, large, focus, credit, license, page } = s;
    const item = {
      id: uid(), sid: s.id, title: s.title, place: s.place, when: s.when, note: s.note, done: false,
      photo: { src, large, focus, credit, license, page },
    };
    items.unshift(item);
    commit(`Added “${s.title}”`, () => { items = items.filter((i) => i !== item); commit("Removed again."); }, item.id);
  }

  suggGrid.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-act]");
    if (!btn) return;
    const s = suggestions.find((x) => x.id === btn.closest("li").dataset.sid);
    const mine = items.find((i) => i.sid === s.id);
    if (btn.dataset.act === "open") openView(mine || s);
    else if (mine) remove(mine.id);
    else addSuggestion(s);
  });
  $("sugg-more").addEventListener("click", () => {
    const from = suggGrid.children.length;
    expanded = true;
    renderSuggestions();
    suggGrid.children[from]?.querySelector("button").focus({ preventScroll: true });
    render();
  });

  /* ------------------------------------------------------------------------
     Dialogs
     ------------------------------------------------------------------------ */
  const view = $("view");
  const edit = $("edit");
  function show(dialog) {
    window.__lenis?.stop();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  [view, edit].forEach((d) => {
    d.addEventListener("close", () => { if (!view.open && !edit.open) window.__lenis?.start(); });
    d.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => d.close()));
  });
  view.addEventListener("click", (e) => { if (e.target === view) view.close(); });

  function openView(entry) {
    const mine = items.includes(entry);
    const photo = mine ? entry.photo : entry;
    $("view-img").removeAttribute("src");
    setImg($("view-img"), photo, true);
    $("view-title").textContent = entry.title;
    $("view-meta").textContent = [entry.place, entry.when].filter(Boolean).join(" · ");
    $("view-note").textContent = entry.note || "";
    $("view-credit").innerHTML = creditHtml(photo);

    const actions = $("view-actions");
    actions.innerHTML = "";
    const action = (label, run, solid) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = `bl-btn${solid ? " bl-btn--solid" : ""}`;
      b.textContent = label;
      b.onclick = () => { view.close(); run(); };
      actions.append(b);
    };
    if (mine) {
      action("Remove", () => remove(entry.id));
      action("Edit", () => openEdit(entry));
      action(entry.done ? "Mark as to do" : "Mark as done", () => toggleDone(entry.id), true);
    } else action("Add to my list", () => addSuggestion(entry), true);
    show(view);
  }

  /* ------------------------------------------------------------------------
     Add / edit form
     ------------------------------------------------------------------------ */
  const form = $("edit-form");
  const statusLine = $("photo-status");
  const HELP = statusLine.textContent;
  const NO_IMAGE = "There is no photo on your clipboard. Copy the picture itself, not its link.";
  let editing = null;
  let chosen = null; // photo object; uploads carry a `blob` until saved
  let previewUrl = null;
  let photoRun = 0;

  function choose(photo) {
    chosen = photo;
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
    const img = $("edit-preview");
    img.hidden = !photo;
    $("edit-preview-empty").hidden = Boolean(photo);
    if (!photo) return;
    if (photo.blob) {
      previewUrl = URL.createObjectURL(photo.blob);
      img.style.objectPosition = "50% 50%";
      img.src = previewUrl;
    } else setImg(img, photo);
  }

  // form.title is the form element's own property, so address fields through elements.
  const field = (name) => form.elements.namedItem(name);

  function openEdit(item) {
    editing = item || null;
    photoRun++;
    form.reset();
    statusLine.textContent = HELP;
    ["title", "place", "when", "note"].forEach((n) => { field(n).value = item?.[n] || ""; });
    showError("");
    choose(item?.photo || null);
    $("edit-title").textContent = item ? "Edit" : "Add to your list";
    $("edit-save").textContent = item ? "Save changes" : "Add to my list";
    show(edit);
    field("title").focus();
  }
  function showError(text) {
    $("title-error").textContent = text;
    field("title").setAttribute("aria-invalid", String(Boolean(text)));
  }
  field("title").addEventListener("input", () => showError(""));

  document.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", (e) => { e.preventDefault(); openEdit(); }));

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const values = Object.fromEntries(["title", "place", "when", "note"].map((n) => [n, field(n).value.trim()]));
    if (!values.title) {
      showError("Give it a name first.");
      field("title").focus();
      return;
    }
    const saveBtn = $("edit-save");
    if (saveBtn.disabled) return;
    saveBtn.disabled = true;
    let photo = chosen;
    try {
      if (chosen?.blob) {
        const key = uid();
        await photos("readwrite", (s) => s.put(chosen.blob, key));
        photo = { key };
      }
    } catch {
      statusLine.textContent = "This photo could not be saved in your browser. Try a smaller one.";
      return;
    } finally { saveBtn.disabled = false; }

    edit.close();
    // Look the item up again: another tab may have changed the list meanwhile.
    const current = editing && items.find((i) => i.id === editing.id);
    if (current) {
      if (values.note !== current.note) current.ownNote = true; // a suggestion's own tip is not shown on done.html
      Object.assign(current, values, { photo });
      commit("Changes saved.");
    } else {
      const item = { id: uid(), ...values, photo, done: false };
      items.unshift(item);
      if (status === "done") { status = "all"; press($("list-bar"), $("list-bar").querySelector('[data-status="all"]')); }
      commit(`Added “${item.title}”`, null, item.id);
      const list = $("list");
      if (window.__lenis) { window.__lenis.start(); window.__lenis.scrollTo(list, { duration: 1.2 }); } else list.scrollIntoView();
    }
  });

  // Upload: shrink to 1920px so dozens of photos fit comfortably.
  async function usePhoto(file) {
    const run = ++photoRun;
    statusLine.textContent = "Preparing your photo…";
    try {
      const bmp = await createImageBitmap(file);
      const scale = Math.min(1, 1920 / Math.max(bmp.width, bmp.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bmp.width * scale);
      canvas.height = Math.round(bmp.height * scale);
      canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
      if (!blob) throw new Error("encode");
      if (run !== photoRun) return;
        choose({ blob });
      statusLine.textContent = "Your photo stays on this device.";
    } catch {
      if (run === photoRun) statusLine.textContent = "This file can't be opened as a photo. Try a JPG or PNG.";
    }
  }
  $("photo-file").addEventListener("change", (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (file) usePhoto(file);
  });

  // Paste anywhere in the form. Text copied together with a picture still goes into a text field.
  edit.addEventListener("paste", (e) => {
    const file = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
    if (!file) {
      if (!e.target.closest("input, textarea")) statusLine.textContent = NO_IMAGE;
      return;
    }
    if (e.target.closest("input, textarea") && e.clipboardData.getData("text/plain")) return;
    e.preventDefault();
    usePhoto(file);
  });

  // Button for phones and anyone without a Ctrl+V at hand.
  $("photo-paste").hidden = !navigator.clipboard?.read;
  $("photo-paste").addEventListener("click", async () => {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) { usePhoto(await item.getType(type)); return; }
      }
      statusLine.textContent = NO_IMAGE;
    } catch {
      statusLine.textContent = "Your browser blocked the paste button. Press Ctrl+V (Cmd+V on a Mac) instead.";
    }
  });

  /* ------------------------------------------------------------------------
     Start
     ------------------------------------------------------------------------ */
  $("credits").innerHTML = suggestions.map((s) =>
    `<li>${esc(s.title)}: <a href="${safeUrl(s.page)}" rel="noopener">${esc(s.credit)}</a>, Wikimedia Commons, ${esc(s.license)}, resized</li>`).join("");

  window.addEventListener("storage", (e) => { if (e.key === KEY) { items = load(); render(); } });
  renderSuggestions();
  render();
  cleanPhotos();
  if (location.hash === "#add") openEdit(); // "Add your own" on done.html
})();
