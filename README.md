# P&K Mobility — concept site (2035 interface)

A one-page, English, static website for a mobility-scooter rental concept in development for Sint Maarten. **Published at Izlah's instruction:** https://dizang.github.io/pk-mobility-sint-maarten/ from public repo `Dizang/pk-mobility-sint-maarten` (GitHub Pages, `main` root). Sharon and Alberto's written approval of the public copy was not obtained before deployment and remains an open record-keeping item. The site accepts no bookings, payments, contact details or other user data.

## What this build is

A dark "2035" interface: iridescent gradient field, HUD chrome, kinetic typography, glass panels, an animated emblem, a scrolling ticker and a scroll-drawn concept schematic. Everything is local — no external fonts, images, CDNs, analytics or third-party assets.

## Preview locally

```bash
python -m http.server 8000
```

Then open `http://127.0.0.1:8000/`.

## Files

- `index.html` — semantic content, GitHub Pages-safe relative paths, `?v=` asset versioning.
- `ds/styles.css` — tokens, layout, the ambient/scroll motion layer, responsive rules, focus states, reduced-motion behaviour.
- `app/main.js` — motion controller: preference store (`localStorage['pk-motion']`), pause/play wiring, scroll-progress + schematic drawing, reveal engine, orb particle canvas, pointer tilt.
- `build-contract.json` — machine-checked publication contract (sections, required features, truth constraints, known deviation).

## Motion and accessibility

- Always-on ambient motion (aurora field, orbit rings, ticker, emblem particles) plus scroll-driven reveals, a scroll-progress bar and a schematic that draws as you scroll.
- WCAG 2.2.2 is met by the **Background-motion** control in the header and footer: it pauses every animation, persists the visitor's choice, and is verified by the release sweep.
- Timed animation only runs under `html.fx-live`, which `main.js` sets *after* wiring that control — if the bundle is blocked or throws, the page is fully static and every word is still visible.
- `prefers-reduced-motion: reduce` gets a static page by default; the same control is offered as an explicit opt-in.
- Reveals are transform + fade and are only applied when the motion layer is live, so no copy is ever hidden from a no-JS or failed-JS visitor.

## Publication gate

1. Sharon and Alberto must approve the public copy and operating-status wording.
2. Any change to availability, rates, service locations, equipment or booking details must be owner-approved and evidence-based.
3. The concept schematic is labelled as illustrative — never present it as a live map or a confirmed service area.
