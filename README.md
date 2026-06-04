# Reze — Scroll-Driven 3D Story

A single-page, scroll-driven 3D storytelling site introducing **Reze** from
*Chainsaw Man* — from the girl at the café to the Bomb Devil. Dark, cinematic,
film-grain-and-vignette aesthetic, with a cold-teal → orange-red accent shift at
the transition.

## Stack

- **Vite** + vanilla **ES modules** (no framework)
- **Three.js** + `GLTFLoader` for the 3D models
- **GSAP** + **ScrollTrigger** for scroll-driven choreography
- Optional `UnrealBloomPass` post-processing; CSS film grain + vignette
- Deploys to **Netlify** (`netlify.toml` included)

## Run locally

```bash
npm install
npm run dev      # launches Vite dev server
npm run build    # production build → dist/
npm run preview  # preview the production build
```

The two GLB models load over the network from raw GitHub URLs (see
`src/ui/content.js`), so the dev machine needs internet access on first load.

## Structure

```
src/
├── main.js                  entry: scene boot, model preload, reveal
├── scene/
│   ├── SceneManager.js      renderer, camera, dual light rigs, embers, rAF loop
│   ├── ModelLoader.js       GLB load + normalize/recenter + show/hide
│   └── PostFX.js            optional bloom composer
├── scroll/
│   └── ScrollController.js  DOM build + all ScrollTrigger timelines
├── ui/content.js            ← all narrative text + model URLs (edit here)
└── styles/main.css          all styling
```

## Editing the story

All copy lives in [`src/ui/content.js`](src/ui/content.js). Camera/model
choreography is keyframed in `KEYFRAMES` inside
[`src/scroll/ScrollController.js`](src/scroll/ScrollController.js) — one keyframe
per scroll "stop", in DOM order.

## Notes

- Both models preload behind a progress loader; the page reveals once the human
  model is ready. A failed model logs to console and shows a quiet fallback note
  without breaking the rest of the page.
- `prefers-reduced-motion` is respected (reduced idle spin, softer flash).
- Three.js resources are disposed via each module's `dispose()`.
