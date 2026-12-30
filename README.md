# liquos

**Liquid glass for the web.** Not a blur with a border — an actual optical engine: the backdrop is
bent, the rim catches a specular highlight, the lenses lift and magnify what is under them, and
two controls close enough to each other fuse like mercury.

Vanilla CSS and one JavaScript file. No framework, no build step, no dependencies.

**Live:** https://obsidianepoxy.github.io/liquos/ · [demo](https://obsidianepoxy.github.io/liquos/demo.html) · [calculator](https://obsidianepoxy.github.io/liquos/calculator.html)

## Why this one

Most "glass" on the web is `backdrop-filter: blur(20px)` and a white border. It looks flat because
nothing actually refracts — the edge does not bend what is behind it, so the surface reads as a
frosted sticker.

Liquos renders the real thing in WebGL: a refraction pass per glass surface, chromatic fringing
at the rim, a specular highlight that follows the light, a drop shadow that respects the corner
radius, and a smooth-min SDF so nearby controls melt together instead of overlapping. It is the
closest a browser gets to the material on your phone, and you use it by adding attributes.

```html
<section class="glass-card" data-glass="card" data-layer="1" data-radius="24" data-blur="0.26">
  <h2 class="card-title frosted-ink">hello glass</h2>
</section>
```

## What's in the box

| File | What it is |
| --- | --- |
| `liquos.css` | The whole stylesheet — tokens, components, dialog, 25 animation presets, physics scroll. |
| `liquos.js` | The engine and the public API (`window.Liquos`). No dependencies. |
| `index.html` | The reference page: every component on one screen. |
| `demo.html` | A tiny page that shows the API doing the work. |
| `calculator.html` | A complete app built on the kit — a liquid glass calculator, stylesheet and engine inlined. |
| `docs.md` | The manual: every attribute, class, method and event. |

## Quick start

```html
<link rel="stylesheet" href="liquos.css">
<script src="liquos.js" defer></script>

<!-- four canvases, in this order -->
<canvas id="gl-canvas"></canvas>
<canvas id="floating-bars-canvas"></canvas>
<canvas id="submenu-canvas"></canvas>
<canvas id="gl-lens-canvas"></canvas>

<main id="scroll-root">
  <div class="page-shell">
    <section class="glass-card" data-glass="card" data-layer="1" data-radius="24" data-blur="0.26">
      <h2 class="card-title frosted-ink">hello glass</h2>
    </section>
  </div>
</main>
```

`Liquos` boots itself on `window.load`. Set `data-liquos-auto="false"` on `<html>` to stop that
and call `Liquos.init()` when you are ready.

## The API

Everything is on one global, and the chainable methods return `Liquos`.

```js
Liquos.init()                  // boot (automatic on load)
Liquos.isReady()               // true once the GL contexts are live
Liquos.refresh()               // re-measure after you inject markup
Liquos.destroy()               // stop the loop, drop the context

// put the material on any element at runtime
Liquos.glass(el, { kind: 'card', layer: 1, radius: 20, blur: 0.3, tint: [1, 1, 1, 0.16], merge: 'chips' })
Liquos.unglass(el)
Liquos.magnet(el, 'chips')     // add to a metaball group
Liquos.stretch(el, true)       // pull / squash with the pointer
```

- **Markup** — `data-glass`, `data-layer`, `data-radius`, `data-blur`, `data-tint`, `data-stretch`,
  `data-merge-group`, plus `data-slider`, `data-toggle`, `data-swatch`, `data-menu-item`, `data-key`,
  `data-dialog` for the controls.
- **Tuning** — `Liquos.setMergeTuning({ range, strength, curve, requiresPull })`,
  `Liquos.setLook(...)`, `Liquos.setMergeGroup('chips', { range: 24 })`.
- **Dialog** — `Liquos.openDialog(id)`, `Liquos.closeDialog()`.
- **Physics scroll** — `Liquos.physicsScroll(el, {...})`.
- **Gyroscope** — the parallax tilt, opt-in.
- **Events** — `liquos:ready`, `liquos:change` and friends.

The full list, with every option and default, is in [`docs.md`](docs.md).

## Notes

- **Fonts:** the stylesheet imports **Inter** from Google Fonts; on Apple hardware the system's
  SF Pro wins first. That single `@import` is the only network request the kit makes.
- **Browser support:** anything with WebGL2 — Chrome, Edge, Firefox, Safari 15+.
- **Performance:** it renders on demand and stops when the page is hidden.
- **Accessibility:** the real inputs are in the DOM; the glass is a layer on top of them.

MIT.
