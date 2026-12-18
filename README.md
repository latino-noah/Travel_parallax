# Bucket

A personal bucket list website with a multilingual welcome loader and a layered
parallax hero (sky → "BUCKET" → mountain → interface). Plain HTML/CSS/JS, with
GSAP + ScrollTrigger and Lenis loaded from jsDelivr.

## Run

Any static server works, e.g.

```sh
python3 -m http.server 8000
# open http://localhost:8000
```

## Structure

- `index.html`: hero, my list, suggestions, dialogs
- `css/style.css`: base and hero; `css/bucket.css`: list, suggestions, dialogs
- `js/main.js`: hero layout, loader, scroll choreography
- `js/bucket.js`: add, edit, tick off and remove items, photo upload and paste
- `done.html` + `js/done.js`: photo page of everything that is ticked off
- `js/bucket-store.js`: storage shared by both pages
- `js/suggestions.js` + `assets/img/bucket/`: the 40 suggestions and their photos (author and licence per photo)

The list is stored in the visitor's browser (localStorage, uploaded photos in IndexedDB).
There is no account or sync between devices.

## Left over from the hiking site (no longer linked)

`your-hike/`, `css/your-hike.css`, `js/hike-*.js`, `js/your-hike.js`, `js/world-map.js`,
`js/destination*.js`, `assets/world-map.svg`, `assets/img/dest/`, `assets/img/destinations/`.
Keep `assets/img/hikes/`: six suggestions use photos from it.
