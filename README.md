# DustPort — Dust Port Adapter Generator

A single-file, browser-based generator for 3D-printable dust collection adapters.
Enter the two port diameters and a fit mode for each end, optionally deboss the
inner/outer diameters onto each collar, preview the solid in 3D, and export
a binary STL ready to slice.

Open `index.html` in a browser to use it immediately — no server or runtime
build step required.

## How it works

- Each end has a **diameter** and a **fit mode**:
  - **Internal** — the adapter nose slides *inside* the port, so the adapter's outer wall is sized to the port bore.
  - **External** — the port slides *into* the adapter, so the adapter's inner wall is sized to the port's outer diameter.
- The solid is three sections: collar A (straight) + taper (frustum) + collar B (straight).
- All geometry is computed in millimetres. STL is a unitless format and slicers
  universally interpret it as mm. The mm/in toggle converts the displayed input
  values and sets the unit used for debossed diameter labels — it does not
  change the adapter's physical dimensions.

### Optional debossed diameter labels

Under **Diameter labels**, two independent checkboxes (both off by default) let
you engrave each collar's dimensions directly into the printed part:

- **Deboss internal diameter (ID)** — recesses each end's inner bore diameter
  (e.g. `ID 57.5` in mm mode, `ID 2.26"` in inch mode) into its collar.
- **Deboss external diameter (OD)** — recesses each end's outer wall diameter
  (e.g. `OD 63.5` in mm mode, `OD 2.50"` in inch mode) into its collar.

Details:

- Labels are always recessed (debossed) into the outer collar surface so they
  never protrude past the outer diameter or interfere with internal slip fits.
- Values match whichever unit is selected by the page's `mm`/`in` toggle:
  millimetres to 1 decimal place (`32.0`, `63.5`) when `mm` is selected, or
  inches to 2 decimal places with an inch mark (`1.25"`, `2.50"`) when `in` is
  selected. Switching the toggle and regenerating updates the engraved labels.
- Text is generated with a lightweight geometric single-stroke font (`src/font.js`)
  whose strokes are expanded into convex 2D capsules, extruded per glyph onto
  tangent planes around each collar with sagitta compensation (`src/deboss.js`),
  and CSG-subtracted per collar (`src/geometry.js`).
- Short, narrow, or thin-walled collars degrade gracefully: text shrinks to fit
  the circumference, stacked `ID`/`OD` labels split onto opposite sides (180°
  apart) when a collar is too short to stack both legibly, and collars that are
  too short, narrow, or thin-walled to engrave safely skip labeling with an
  explanatory note in the UI.
- With both checkboxes off, the output is byte-identical to the unlabeled
  baseline geometry.

## Building from source

`index.html` is a self-contained single-file bundle generated from `src/` with
`esbuild`:

```bash
npm install
npm run build   # bundles src/ into index.html
npm test        # runs unit tests against the geometry and deboss modules
```

Source layout:

- `src/template.html` — HTML layout and controls
- `src/styles.css` — styling
- `src/app.js` — UI wiring, unit conversion, validation, and STL download
- `src/geometry.js` — JSCAD adapter geometry and per-collar deboss assembly
- `src/deboss.js` — collar label layout planning, graceful degradation, and 3D glyph cutters
- `src/font.js` — geometric single-stroke technical font for FDM-legible debossing
- `src/preview.js` — Three.js r128 WebGL preview with manual orbit and pinch-zoom controls
- `build.mjs` — esbuild pipeline that inlines CSS and minified JS into `index.html`

## Bundled libraries

All libraries are compiled inline with esbuild, so there are no external script
loads to fail:

| Library | Version | Role |
|---|---|---|
| `@jscad/modeling` | `2.13.0` | CSG geometry kernel (cylinderElliptic, union, subtract, extrudeLinear, hull, transforms) |
| `@jscad/stl-serializer` | `2.1.23` | Binary STL export |
| `three` | `0.128.0` (r128) | WebGL preview with manual orbit and pinch-zoom controls |

See [`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md) for their licenses.

## Offline use

Geometry, preview, and STL export all run fully client-side, and no scripts are
fetched at runtime — so the tool works offline.

One caveat, worth stating because the file's own header comment overstates it:
`index.html` contains a CSS `@import` for **Google Fonts**
(`fonts.googleapis.com`, for *Share Tech Mono* and *Barlow Condensed*). That is
the only external request the file makes. With no network the fonts fall back to
generic monospace / sans-serif and the layout still works, but the request is
attempted. To make the file genuinely self-contained, inline or drop that
`@import`.

## Privacy

No analytics, no telemetry, and no network calls at runtime. `localStorage` is
used only for two UI preferences (`fontSize` and `unit`). Nothing is uploaded;
STL files are generated in the browser and saved locally.

## Provenance

This repository began as a **rescue**. The tool originally existed only as a
deployed single file on the web host and on the owner's laptop, with no version
control. The initial commit captured that deployed file verbatim as a baseline:

- Source: `https://thestarvingmartian.com/DustPort/`
- Retrieved: 2026-11-30
- `Last-Modified` reported by host: 2026-06-15
- Size: 979,073 bytes
- SHA-256: `9c4fed2275c11d2bebfe08bb00bab2986dfd174b2686542a3f9ec9bb4b414f3e`

The modular source (`src/`) and esbuild pipeline (`build.mjs`) were later
recreated from that baseline and verified to produce byte-for-byte identical
binary STL output when label options are off, restoring a reproducible build
workflow for ongoing maintenance and feature work.

## License

DustPort is released under the **MIT License** — see [`LICENSE`](LICENSE).

This was approved by the board on 2026-11-30, following the portfolio licensing
review (THE-6). MIT matches the small single-file web-tool tier in that review,
and every bundled dependency is already MIT, so nothing narrows the choice.

The copyright holder (`Troy Dontigney`) follows the existing convention in
`Clarity/NOTICE` and `Lattice/LICENSE`. THE-6 raised holder identity — personal
name vs. `The Starving Martian` — as a separate open board question that depends
on whether the company is a registered entity or a trading name; it is unsettled
across the portfolio, and changing it here is a one-line edit.

The MIT grant covers DustPort's own code. The bundled third-party libraries
remain under their own MIT terms, recorded in
[`THIRD-PARTY-NOTICES.md`](THIRD-PARTY-NOTICES.md).
