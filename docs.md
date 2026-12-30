# Liquos 1.1

**iOS liquid glass for the web.** A dependency-free WebGL optical engine that turns plain HTML
into refractive glass: real backdrop bending, specular rims, lifted magnifying lenses,
metaball-merging controls, a burst-morphing menu, physics scroll, a glass dialog and a
25-animation pack — all driven by `data-*` attributes or a small JS API.

| File | What it is |
|---|---|
| `liquos.css` | The complete stylesheet — tokens, components, dialog, animations, physics-scroll classes. |
| `liquos.js` | The engine + public API (`window.Liquos`). Zero dependencies, no network requests. |
| `index.html` | Full reference page — every component on one screen. |
| `demo.html` | Small demo: ~30 lines of page CSS, shows the API doing the work. |
| `calculator.html` | A complete app built on this API — a liquid glass calculator. Self-contained: the stylesheet and engine are inlined, so it opens on its own. |
| `docs.md` | This file. |

---

## 1. Quick start

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="stylesheet" href="liquos.css">
  <script src="liquos.js" defer></script>   <!-- defer: the DOM must exist first -->
</head>
<body>
  <!-- required: four canvases -->
  <canvas id="gl-canvas"></canvas>
  <canvas id="floating-bars-canvas"></canvas>
  <canvas id="submenu-canvas"></canvas>
  <canvas id="gl-lens-canvas"></canvas>

  <!-- required: one scroll container -->
  <main id="scroll-root">
    <div class="page-shell">
      <section class="glass-card" data-glass="card" data-layer="1" data-radius="24" data-blur="0.26">
        <h2 class="card-title frosted-ink">Hello glass</h2>
      </section>
    </div>
  </main>
</body>
</html>
```

`Liquos` initialises itself on `window.load`. Call `Liquos.init()` yourself if you prefer, and
set `data-liquos-auto="false"` on `<html>` to stop the automatic run.

### Fonts

The stylesheet opens with one line:

```css
@import url("https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,100..900&display=swap");
```

and the stack is

```
'SF Pro Display', 'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text',
'Segoe UI Variable Text', 'Segoe UI', Roboto, system-ui, sans-serif
```

On Apple hardware `SF Pro Display` is the system font, so nothing is fetched there. Everywhere
else **Inter** loads from Google Fonts and carries the UI. That is the only network request the
kit makes — no images, no scripts, no trackers.

Want a different face? Change the `@import` and put your family at the front of that stack; the
rest of the stylesheet never names a font.

### The four canvases (required, in this order)

| id | z-index | Purpose |
|---|---|---|
| `gl-canvas` | 0 | Base pass: wallpaper, layers 1–4, refraction. Sits **behind** your text. |
| `floating-bars-canvas` | 15 | Copies of the top bar + bottom dock glass, above scrolling text. |
| `submenu-canvas` | 21 | The morphing menu + its motion-blur trail. |
| `gl-lens-canvas` | 25 (62 while a dialog is open) | Lifted lenses **and** the overlay glass (dialog sheet + its buttons). |

---

## 2. Data attributes

### 2.1 Glass surface

| Attribute | Values | Default | Meaning |
|---|---|---|---|
| `data-glass` | `bar` `button` `pill` `card` `nav-cta` `submenu` | `button` | Surface family. |
| `data-layer` | `1` … `4`, or `5` | `1` | Compositing pass. **`5` = overlay glass** (dialog sheet, dialog buttons, anything that must sit above the blur backdrop). |
| `data-radius` | number (px) | `24` | Corner radius. `999` = pill. |
| `data-blur` | `0` … `1` | `0.35` | Frost amount. |
| `data-tint` | `r,g,b,a` (0–1) | `0,0,0,0` | Colour tint mixed into the surface. `1,1,1,0.42` = milky iOS sheet. |
| `data-stretch` | `true` `false` | `false` | Pull / squash with a pointer. |
| `data-merge-group` | any string | — | Surfaces in the same group fuse into a metaball when close (max 3). |
| `data-no-base-gl` | `true` | `false` | Skip the WebGL body. |
| `data-action` | string | — | On tap: shows this as a toast. |
| `data-dialog` | string | — | On tap: opens the glass dialog. |

**Layer guide.** Cards are layer 1, the controls on those cards layer 2, fixed bars layer 3,
controls inside bars layer 4, and anything that must float above everything (dialog sheet,
dialog buttons, popovers) layer 5. Each layer refracts the one beneath it.

### 2.2 Sliders

```html
<div class="ios-slider" data-slider="blur" data-value="0.5"
     role="slider" aria-valuemin="0" aria-valuemax="100" aria-valuenow="50">
  <div class="ios-slider-track"><div class="ios-slider-fill" style="width:50%"></div></div>
  <div class="ios-slider-thumb" style="left:50%"></div>
</div>
```

| Attribute | Meaning |
|---|---|
| `data-slider` | Key — see §2.6. |
| `data-value` | Initial value, `0`–`1`. |

`<span id="val-blur">` is auto-updated with the percentage. Wrap in `.ios-slider-row` to widen
the grab area.

### 2.3 Toggles & checkboxes

```html
<div class="ios-toggle" data-toggle="prism" data-on="true" role="switch" aria-checked="true">
  <div class="ios-toggle-knob"></div>
</div>

<div class="lq-check" data-checked="true" role="checkbox" aria-checked="true"></div>
```

Toggles: `data-toggle` (key, §2.6) + `data-on`.
Checkboxes: `data-checked`, then `Liquos.checkbox(el)` to wire the tap and the tick.

### 2.4 Tint swatches

```html
<button class="tint-swatch active" data-swatch="sapphire" data-rgb="0.06,0.52,1.0">
  <span class="swatch-dot" style="background:#0a84ff"></span>Sapphire
</button>
```

Accents: `clear`, `sapphire`, `rose`, `emerald`, `amber`, `obsidian`.

### 2.5 Menu items

| `data-menu-action` | Effect |
|---|---|
| `wallpaper` | Cycle the wallpaper. |
| `preset-crystal` | Clear crystal preset. |
| `preset-frost` | Deep frost preset. |
| `preset-iridescent` | Prism / iridescence preset. |
| `ui-stack` | Open the glass dialog. |
| `reset` | Restore default optics. |

### 2.6 Keys

| `data-slider` | Drives |
|---|---|
| `refract` | Refraction strength |
| `blur` | Frost / blur scale |
| `depth` | Optical thickness |
| `specwidth` | Specular highlight width |
| `aberration` | Chromatic aberration |
| `vibrancy` | Colour vibrancy |
| `tint` | Global tint strength |

| `data-toggle` | Effect |
|---|---|
| `gyro` | Device-orientation specular (asks permission on iOS). |
| `prism` | Prismatic rim dispersion. |
| `iridescence` | Thin-film iridescence. |
| `caustics` | Internal liquid caustics. |
| `grain` | Micro-etched frost grain. |
| `damping` | Physics scroll on/off. |

### 2.7 Dialog & engine hooks

| Attribute | Where | Meaning |
|---|---|---|
| `data-liquos-dialog` | panel | The dialog sheet (add `data-glass="card" data-layer="5"` for real glass). |
| `data-liquos-dialog-backdrop` | overlay | The full-screen blur layer. |
| `data-liquos-dialog-close` | button | Closes the dialog. |
| `data-liquos-dialog-accept` | button | Fires `dialog:accept`, then closes. |
| `data-liquos-no-drag` | element | Excluded from physics-scroll dragging. |
| `data-liquos-dock` | dock | Fallback selector for the dock. |
| `data-liquos-auto` | `<html>` | `"false"` disables auto-init. |

---

## 3. Components (CSS classes)

| Class | What it is |
|---|---|
| `.page-shell` | Centered mobile column with bar-safe padding. |
| `.top-nav-wrap` / `.top-nav` / `.brand-group` / `.nav-cta` / `.submenu-slot` | Top glass bar. |
| `.hero` / `.hero-badge` / `.hero-title` / `.hero-subtitle` / `.cta-row` | Hero block. |
| `.btn-glass` | Standard glass button. |
| `.glass-card` / `.card-header` / `.card-title` / `.card-hint` / `.card-desc` | Glass card. |
| `.control-group` / `.slider-block` / `.control-meta` / `.control-label` / `.control-value` | Slider block. |
| `.ios-slider*` | Slider. |
| `.toggle-row` / `.toggle-text` / `.ios-toggle` / `.ios-toggle-knob` | Toggle. |
| `.lq-check` / `.lq-check-row` | Checkbox. |
| `.swatch-row` / `.tint-swatch` / `.swatch-dot` | Accent swatches. |
| `.chip-row` / `.glass-chip` | Mergeable chips. |
| `.bottom-dock-wrap` / `.bottom-dock` / `.dock-item` / `.dock-icon` / `.dock-flat-pill` | Bottom tab bar. |
| `.submenu-*` | The burst menu. |
| `.lq-dialog` / `.lq-dialog-backdrop` / `.lq-dialog-title` / `.lq-dialog-body` / `.lq-dialog-actions` / `.lq-dialog-x` / `.lq-btn` / `.lq-btn-glass` / `.lq-btn-accept` | Dialog. |
| `.lq-ripple` | Shockwave ring fired when the menu bursts. |
| `.frosted-ink` / `.frosted-sub` | Text legible on any wallpaper. |
| `.truncate` / `.clamp-2` / `.clamp-3` | Text fitting. |
| `#toast-pill` / `#toast-text` / `#fallback-notice` | Toast + no-WebGL notice. |

### CSS tokens

```css
:root {
  --lg-pad-x: clamp(8px, 4.4vw, 20px);
  --lg-nav-h: clamp(38px, 11vw, 50px);
  --lg-dock-h: clamp(46px, 13.5vw, 62px);
  --lg-accent-blue: #0a84ff;
  --lg-accent-green: #34c759;
  --lg-track-bg: rgba(120,132,150,.34);
  --ink-primary: rgba(255,255,255,.96);
  --ink-secondary: rgba(232,246,255,.84);
  --ink-muted: rgba(220,240,255,.72);
}
```

---

## 4. Animations (25 presets)

Add the class, or call `Liquos.play(el, 'name')`.

`pop` · `bounce` · `bounce-in` · `float` · `pulse` · `wobble` · `shake` · `jiggle` ·
`breathe` · `slide-up` · `slide-down` · `fade` · `blur-in` · `rotate-in` · `flip-in` ·
`spring-in` · `squash` · `shimmer` · `glow` · `sway` · `drop-in` · `elastic` · `blink` ·
`tilt` · `press`

```html
<div class="glass-card lq-anim-spring-in" style="--lq-dur:700ms; --lq-delay:80ms">…</div>
```

```js
Liquos.play(el, 'bounce', { duration: 500, delay: 60, iterations: 2, onEnd: fn });
```

Every preset respects `prefers-reduced-motion`.

---

## 5. JavaScript API

`Liquos` is a global; chainable methods return `Liquos`.

### 5.1 Lifecycle

| Method | Description |
|---|---|
| `Liquos.init()` | Boot the engine (automatic on `load`). |
| `Liquos.isReady()` | `true` once both GL contexts are live. |
| `Liquos.version` | `"1.1.0"`. |
| `Liquos.refresh()` | Re-measure layout after injecting markup. |
| `Liquos.destroy()` | Stop the loop and drop the GL context. |

```js
// the engine announces itself once both GL contexts are live
document.addEventListener('liquos:ready', () => { /* safe to call the API */ });
```

### 5.2 Runtime glass — apply the material to *any* element

```js
Liquos.glass(el, {
  kind: 'card',      // card | button | pill | bar
  layer: 1,          // 1..4, or 5 for overlay (above the dialog blur)
  radius: 20,
  blur: 0.3,
  tint: [1, 1, 1, 0.16],
  stretch: true,     // pull / squash with the pointer
  merge: 'chips'     // metaball group
});

Liquos.unglass(el);            // back to a plain element
Liquos.magnet(el, 'chips');    // add an element to a metaball group
Liquos.stretch(el, true);      // enable / disable the pull effect
```

### 5.3 Metaball proximity (universal + tunable)

Any two (or three) surfaces sharing a `data-merge-group` fuse when their edges come close —
in any direction, measured radially. The bridge is a real SDF smooth-min, not a shadow.

```js
Liquos.setMergeTuning({
  range: 18,           // px of edge gap where the bridge starts (0–120)
  strength: 24,        // px of smooth-min radius at full contact (0–80)
  curve: 1.5,          // >1 softer onset, <1 eager (0.3–4)
  requiresPull: true   // only bridge while something is being dragged
});
Liquos.getMergeTuning();

Liquos.setMergeGroup('chips', { range: 24, strength: 30 });   // per group
```

Per-group overrides in markup:

```html
<button data-glass="pill" data-stretch="true" data-merge-group="chips"
        data-merge-range="24" data-merge-strength="30">Chip</button>
```

Turn it global with `requiresPull: false` and two resting neighbours will bridge on their own.

### 5.4 Glass tuning

```js
Liquos.setGlassTuning({ refract: 1.2, blur: 0.4, depth: 0.6,
                        specular: 0.5, aberration: 0.3, vibrancy: 1.3, tint: 0.1 });
```

### 5.5 Controls

```js
Liquos.setSlider('blur', 0.9);   Liquos.getSlider('blur');    // 0.9
Liquos.setToggle('prism', false); Liquos.getToggle('prism');  // false
```

### 5.6 Look

```js
Liquos.setWallpaper(2);          // 0..4
Liquos.nextWallpaper();
Liquos.setAccent('rose');
Liquos.getSettings();            // full snapshot
```

`getSettings()` returns the **engine** values (post-curve): `wallpaper`, `refract`, `blur`,
`depth`, `specular`, `aberration`, `vibrancy`, `tint`, `tintRGB`, `gyro`, `prism`,
`iridescence`, `caustics`, `grain`, `damping`, `dialogOpen`.

### 5.7 Components

```js
Liquos.checkbox(el);             // wire a .lq-check (adds the tick, taps, bounce)
Liquos.setCheckbox(el, true);
Liquos.play(el, 'pop', opts);    // any animation preset
```

### 5.8 Dialog

```js
Liquos.dialog({ title: 'Delete preset?', message: 'This cannot be undone.',
                acceptText: 'Delete', cancelText: 'Keep',
                onAccept: () => doIt() });

Liquos.openDialog();             // open with the markup's own copy
Liquos.openDialog({ title, message, acceptText, cancelText, onAccept });  // same options
Liquos.closeDialog();
Liquos.isDialogOpen();
```

The sheet, the close button and the Cancel button are **real WebGL glass**
(`data-layer="5"`); the Accept button is the single opaque iOS-blue element. While open the
screen blurs behind it, page scroll locks, focus moves in, `Tab` is trapped and `Esc` closes.

One underdamped spring (ζ ≈ 0.56) drives the sheet's transform, its opacity and the glass
alpha together: it opens from 0.72 scale, springs past 1.0 by about 1.7 % and settles — the
material and the text can never drift apart. Frame zero is painted synchronously before the
sheet becomes interactive, so it can never flash at full size and then snap back (including
on re-open). Measured trajectory: 0.80 → 0.89 → 0.96 → 1.01 →
**1.017** → 1.013 → 1.008 → 1.000.

Tune the sheet in markup:

```html
<div class="lq-dialog" data-liquos-dialog
     data-glass="card" data-layer="5"
     data-radius="28" data-blur="0.92" data-tint="0.10,0.14,0.24,0.42">
```

**Material.** The sheet is the *same clear glass* as a page card — `data-tint="0,0,0,0"`, no
colour of its own. It refracts the page through it, so the wallpaper's colour comes through the
panel. Exposure is handled by dimming, not tinting: the backdrop sits at
`rgba(4,8,18,.50)` with a 14 px blur, and the engine bakes the same reduction into the glass
source, so the sheet darkens *with* the screen instead of glowing over it.

Want a milky or smoky sheet instead? It is one attribute: `data-tint="1,1,1,0.7"` for light,
`data-tint="0.1,0.14,0.24,0.4"` for dark. The default is deliberately clear.

### 5.9 Gyroscope

```js
Liquos.gyro.isAvailable();       // deviceorientation supported?
Liquos.gyro.needsPermission();   // iOS 13+ permission gate
Liquos.gyro.state();             // 'idle' | 'requesting' | 'active' | 'denied' | 'inactive' | 'unsupported'

const res = await Liquos.gyro.enable();   // 'active' | 'denied' | 'inactive' | 'unsupported'
Liquos.gyro.disable();
Liquos.gyro.isActive();          // true once real sensor events are arriving

Liquos.gyro.setStrength(1.4);    // 0..3 tilt response
Liquos.gyro.setSmoothing(0.06);  // 0..0.5 one-pole smoothing (0 = raw)
Liquos.gyro.setLightAngle(45);   // manual override in degrees, null to release
```

**How it initialises.** On Android and desktop the listeners attach at boot (no permission gate)
and the state stays `idle` until the first real sensor event arrives. On iOS the prompt must
come from a user gesture, so the toggle starts **off** and the first tap runs `enable()`.

`enable()` always resolves and never lies: if the permission is denied it resolves `denied`; if
no sensor event arrives within 1.5 s it resolves `inactive`, switches the gyro toggle back off
and emits `gyro:state`, so the UI can never claim a tilt that isn't happening. Both
`deviceorientation` and `deviceorientationabsolute` are handled.

```js
Liquos.on('gyro:state', ({ state }) => console.log('gyro', state));
```

### 5.10 Physics scroll

```js
Liquos.setScrollDamping(true);
Liquos.isScrollDamping();
Liquos.setScrollResponse(17);    // 4..40 — higher = tighter follow
```

### 5.11 Misc

```js
Liquos.toast('Saved');
Liquos.setIdleFps(24);           // idle frame cap, 0 = never throttle
```

### 5.12 Events

```js
const off = Liquos.on('change', e => console.log(e.type, e.key, e.value));
Liquos.on('dialog:open',  () => {});
Liquos.on('dialog:close', () => {});
Liquos.on('dialog:accept',() => {});
off();
```

| Event | Payload |
|---|---|
| `change` | `{ type: 'slider'\|'toggle'\|'checkbox'\|'wallpaper'\|'accent'\|'damping'\|'gyro'\|'tuning'\|'glass', key?, value }` |
| `dialog:open` / `dialog:close` | `{ open }` |
| `gyro:state` | `{ state }` |
| `dialog:accept` | `{}` |

---

## 6. Physics scroll

`data-toggle="damping"` (or `Liquos.setScrollDamping(true)`) replaces native scrolling with a
damped spring driven by the engine:

- **Wheel / trackpad** — the delta feeds the target, the spring smooths it.
- **Touch / pen** — pointer drag with velocity tracking; release flings and friction bleeds it.
  A violent flick is clamped at 6800 px/s.
- **Edges** — the target moves only 34 % past the ends, then springs back.
- **Taps still work** — a drag only consumes the gesture after the pointer moves.

Off by default: native scrolling is compositor-driven and cheaper.

---

## 7. Performance & battery

- **One render per frame** — a 6 ms guard stops the scroll listener and the rAF loop from
  drawing the same frame twice.
- **Fixed 1/120 s physics sub-steps** — springs behave identically at 60 Hz, 120 Hz and in a
  throttled tab.
- **Idle governor** — 24 fps once nothing is moving (`setIdleFps(0)` to disable).
- **Cached text metrics**, invalidated on resize / font load / accent change.
- **Adaptive text atlas** — refreshes alternate frames while moving if a rebuild costs > 4.5 ms.
- **Scissored canvas copies** — bar glass copies only the pill's pixels.
- **Overlay pass only when needed** — the third pass runs only while a layer-5 surface is visible.
- **DPR clamp** at 2.
- **Bundled font** — no CDN round-trip, no FOUT flash on a second load.

| Situation | Setting |
|---|---|
| Long static pages | `Liquos.setIdleFps(15)` |
| Low-end phones | fewer glass surfaces, low `data-blur`, `setIdleFps(20)` |
| Battery saver | `setIdleFps(10)` |

---

## 8. Accessibility

- Sliders and toggles are `role="slider"` / `role="switch"`, checkboxes `role="checkbox"` —
  `aria-*` stays in sync with the engine.
- The dialog is `role="dialog" aria-modal="true"`, labelled, focus-trapped, focus-restored.
- Text is plain DOM: selectable and readable by assistive tech. The atlas is only a refraction
  source.
- Without WebGL, `#fallback-notice` appears and the dialog falls back to CSS glass.

---

## 9. Browser support

Chromium 90+, Safari 15+, Firefox 90+ — anything with WebGL 1 and `backdrop-filter`.
Without `backdrop-filter` surfaces stay translucent but stop blurring; without WebGL the page
stays fully usable.

---

## 10. Recipes

**Any element → glass**

```js
const card = document.querySelector('#promo');
Liquos.glass(card, { radius: 22, blur: 0.32, tint: [1,1,1,0.14], stretch: true });
```

**Two buttons that fuse**

```html
<button class="btn-glass" data-glass="button" data-layer="2"
        data-stretch="true" data-merge-group="pair">A</button>
<button class="btn-glass" data-glass="button" data-layer="2"
        data-stretch="true" data-merge-group="pair">B</button>
```

**A confirm dialog**

```js
Liquos.dialog({ title: 'Delete?', message: 'This cannot be undone.',
                acceptText: 'Delete', cancelText: 'Cancel',
                onAccept: () => Liquos.toast('Deleted') });
```

**Checkbox that changes glass**

```html
<div class="lq-check" data-checked="false" role="checkbox" aria-checked="false"></div>
<script>
  Liquos.checkbox(document.querySelector('.lq-check'));
  Liquos.on('change', e => {
    if (e.type === 'checkbox') Liquos.setGlassTuning({ blur: e.value ? 0.9 : 0.4 });
  });
</script>
```

---

## 11. Known limits

- One `Liquos` instance per page (the engine is a singleton).
- Merge groups hold at most 3 surfaces.
- Layer-5 overlay glass is drawn in a second GL context, so it refracts the composited scene,
  not other overlay surfaces.
- The dialog markup is a single sheet; open another after it closes.

---

MIT licensed. Built for the web, tuned for phones.
