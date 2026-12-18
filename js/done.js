/* Bucket — done.html: photos of everything that is ticked off, most recent first. */
(() => {
  "use strict";

  const { KEY, esc, creditHtml, load, setImg } = window.BucketStore;
  const box = document.getElementById("done-photos");
  const month = new Intl.DateTimeFormat("en", { month: "long", year: "numeric" });

  function render() {
    const items = load();
    const done = items.filter((i) => i.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));

    document.getElementById("done-empty").hidden = done.length > 0;
    document.getElementById("done-count").textContent = done.length ? `${done.length} of ${items.length} on my list.` : "";

    box.innerHTML = done.map((i, n) => `
      <figure class="done__item${n ? "" : " done__item--lead"}">
        <img alt="" decoding="async"${n > 2 ? ' loading="lazy"' : ""}>
        <figcaption>
          <h2>${esc(i.title)}</h2>
          <p class="done__meta">${esc([i.place, i.doneAt && `Done in ${month.format(i.doneAt)}`].filter(Boolean).join(" · "))}</p>
          <p class="done__note">${esc(!i.sid || i.ownNote ? i.note : "")}</p>
          <p class="done__credit">${creditHtml(i.photo)}</p>
        </figcaption>
      </figure>`).join("");

    done.forEach((i, n) => {
      const figure = box.children[n];
      const img = figure.querySelector("img");
      img.addEventListener("load", () => {
        const ratio = img.naturalWidth / img.naturalHeight;
        figure.style.setProperty("--r", Math.min(2.4, Math.max(0.6, ratio)).toFixed(3));
        figure.classList.toggle("is-tall", ratio < 1.2);
      });
      setImg(img, i.photo, true);
    });
  }

  window.addEventListener("storage", (e) => { if (e.key === KEY) render(); });
  window.addEventListener("pageshow", (e) => { if (e.persisted) render(); });
  render();
})();
