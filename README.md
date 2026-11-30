# DustPort — Dust Port Adapter Generator

A single-file, browser-based generator for 3D-printable dust collection adapters.
Enter the two port diameters and a fit mode for each end, preview the solid in 3D,
and export a binary STL ready to slice.

Open `index.html` in a browser. There is no build step and no server.

## How it works

- Each end has a **diameter** and a **fit mode**:
  - **Internal** — the adapter nose slides *inside* the port, so the adapter's outer wall is sized to the port bore.
  - **External** — the port slides *into* the adapter, so the adapter's inner wall is sized to the port's outer diameter.
- The solid is three sections: collar A (straight) + taper (frustum) + collar B (straight).
- All geometry is computed in millimetres. STL is a unitless format and slicers
  universally interpret it as mm. The mm/in toggle converts the **displayed input
  values only** — it does not change the exported geometry.

## Bundled libraries

All libraries are compiled inline with esbuild, so there are no external script
loads to fail:

| Library | Role |
|---|---|
| `@jscad/modeling` | CSG geometry kernel (cylinder, union, subtract, translate) |
| `@jscad/stl-serializer` | Binary STL export |
| Three.js r128 | WebGL preview with manual orbit and pinch-zoom controls |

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

This repository is a **rescue**. The tool existed only as a deployed file on the
web host and on the owner's laptop, with no version control. The initial commit
is the deployed file captured verbatim:

- Source: `https://thestarvingmartian.com/DustPort/`
- Retrieved: 2026-11-30
- `Last-Modified` reported by host: 2026-06-15
- Size: 979,073 bytes
- SHA-256: `9c4fed2275c11d2bebfe08bb00bab2986dfd174b2686542a3f9ec9bb4b414f3e`

The initial commit is byte-identical to what was live, so it is a true baseline.
No original source or build configuration was recovered — the esbuild inputs that
produced the inline bundle are **not** in this repository, so the bundle cannot
currently be rebuilt or the libraries updated from source. Recovering or
recreating that build setup is the main follow-up.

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
