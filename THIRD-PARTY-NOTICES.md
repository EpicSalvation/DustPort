# Third-Party Notices

`index.html` is a single self-contained file with three third-party JavaScript
libraries compiled inline via esbuild (`build.mjs`). All three are MIT licensed,
whose terms require that the copyright notice and permission notice be retained
in copies and substantial portions of the software.

The esbuild bundle banner in `build.mjs` retains attribution notices for all
three bundled libraries, and this file records their exact pinned versions and
full MIT license text.

Licenses verified against the npm registry and upstream repositories on
2026-11-30.

---

## Three.js

- Used for: WebGL preview, manual orbit and pinch-zoom controls
- Version bundled: **0.128.0 (r128)**
- Upstream: https://github.com/mrdoob/three.js
- License: **MIT** (`SPDX-License-Identifier: MIT`)
- Notice: `Copyright 2010-2021 Three.js Authors`

## @jscad/modeling

- Used for: CSG geometry kernel (cylinderElliptic, union, subtract, extrudeLinear, hull, transforms)
- Version bundled: **2.13.0**
- Upstream: https://github.com/jscad/OpenJSCAD.org (`packages/modeling`)
- License: **MIT**
- Upstream notice: `Copyright (c) 2017-2024 JSCAD Organization`

## @jscad/stl-serializer

- Used for: binary STL export
- Version bundled: **2.1.23**
- Upstream: https://github.com/jscad/OpenJSCAD.org (`packages/io/stl-serializer`)
- License: **MIT**
- Upstream notice: `Copyright (c) 2017-2024 JSCAD Organization`

---

## Web fonts (not bundled)

`index.html` loads **Share Tech Mono** and **Barlow Condensed** from Google Fonts
at runtime via a CSS `@import`. These are not redistributed in this repository.
Both are served by Google Fonts under the SIL Open Font License 1.1. Confirm the
current terms at https://fonts.google.com before redistributing copies of the
font files themselves.

## MIT License terms

All three bundled libraries are distributed under the MIT License, reproduced
once here as it applies to each of them, with their respective copyright holders
named above:

```
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

This file documents **third-party** terms only. It does not set a license for
DustPort itself — see the licensing section in [`README.md`](README.md).
