import jscadModeling from '@jscad/modeling';

const { booleans, hulls, primitives } = jscadModeling;
const { union } = booleans;
const { hull } = hulls;
const { circle } = primitives;

/**
 * Clean geometric single-stroke technical font on a 14-unit cap-height grid
 * (Y in [0, 14]). Purpose-built for FDM 3D-printed debossing:
 * - Open counters (0, O, D, 6, 8, 9) stay legible even at 3.0 mm cap height
 * - Minimal segments per glyph keep JSCAD CSG fast and STL triangle counts low
 * - Every segment is expanded as a strictly convex 2D capsule (hull of circles),
 *   preventing self-intersections at any font size or stroke width
 */
export const CAP_UNITS = 14;
export const CHAR_GAP_UNITS = 1.6;

export const GLYPHS = {
  ' ': { w: 5.2, strokes: [] },
  '.': { w: 4.0, strokes: [[[2.0, 0.9]]] },
  '-': { w: 7.0, strokes: [[[1.2, 7.0], [5.8, 7.0]]] },
  '"': {
    w: 7.4,
    strokes: [
      [[1.6, 14], [1.6, 9.6]],
      [[5.8, 14], [5.8, 9.6]],
    ],
  },
  'I': {
    w: 6.0,
    strokes: [
      [[1.2, 14], [4.8, 14]],
      [[3.0, 14], [3.0, 0]],
      [[1.2, 0], [4.8, 0]],
    ],
  },
  'D': {
    w: 9.5,
    strokes: [
      [[1.0, 0], [1.0, 14], [5.5, 14], [8.0, 11.5], [8.5, 7.0], [8.0, 2.5], [5.5, 0], [1.0, 0]],
    ],
  },
  'O': {
    w: 10.0,
    strokes: [
      [[3.0, 14], [7.0, 14], [9.0, 11.5], [9.0, 2.5], [7.0, 0], [3.0, 0], [1.0, 2.5], [1.0, 11.5], [3.0, 14]],
    ],
  },
  '0': {
    w: 9.2,
    strokes: [
      [[3.0, 14], [6.2, 14], [8.2, 11.5], [8.2, 2.5], [6.2, 0], [3.0, 0], [1.0, 2.5], [1.0, 11.5], [3.0, 14]],
    ],
  },
  '1': {
    w: 7.5,
    strokes: [
      [[1.8, 11.5], [4.2, 14], [4.2, 0]],
      [[1.5, 0], [6.5, 0]],
    ],
  },
  '2': {
    w: 9.5,
    strokes: [
      [[1.2, 11.2], [2.8, 13.8], [6.5, 13.8], [8.3, 11.5], [8.3, 9.0], [1.2, 0], [8.5, 0]],
    ],
  },
  '3': {
    w: 9.5,
    strokes: [
      [[1.2, 11.5], [3.0, 14], [6.5, 14], [8.3, 11.8], [8.3, 9.2], [6.0, 7.3], [3.8, 7.3]],
      [[6.0, 7.3], [8.5, 5.2], [8.5, 2.2], [6.5, 0], [2.8, 0], [1.2, 2.2]],
    ],
  },
  '4': {
    w: 9.5,
    strokes: [
      [[7.0, 0], [7.0, 14], [1.0, 4.5], [8.8, 4.5]],
    ],
  },
  '5': {
    w: 9.5,
    strokes: [
      [[8.2, 14], [1.8, 14], [1.5, 7.8], [3.5, 8.8], [6.5, 8.8], [8.5, 6.5], [8.5, 2.5], [6.5, 0], [3.0, 0], [1.2, 2.2]],
    ],
  },
  '6': {
    w: 9.5,
    strokes: [
      [[7.8, 12.2], [6.0, 14], [3.2, 14], [1.2, 11.2], [1.2, 2.5], [3.2, 0], [6.5, 0], [8.5, 2.2], [8.5, 5.8], [6.5, 7.8], [3.0, 7.8], [1.2, 5.5]],
    ],
  },
  '7': {
    w: 9.5,
    strokes: [
      [[1.0, 14], [8.5, 14], [3.5, 0]],
    ],
  },
  '8': {
    w: 9.5,
    strokes: [
      [
        [3.2, 7.3], [1.5, 9.2], [1.5, 11.8], [3.2, 14], [6.3, 14], [8.0, 11.8], [8.0, 9.2], [6.3, 7.3],
        [3.2, 7.3], [1.2, 5.2], [1.2, 2.2], [3.2, 0], [6.3, 0], [8.3, 2.2], [8.3, 5.2], [6.3, 7.3],
      ],
    ],
  },
  '9': {
    w: 9.5,
    strokes: [
      [[8.3, 8.5], [6.5, 6.5], [3.0, 6.5], [1.2, 8.5], [1.2, 11.8], [3.2, 14], [6.5, 14], [8.3, 11.5], [8.3, 2.5], [6.3, 0], [3.0, 0], [1.5, 1.8]],
    ],
  },
};

/**
 * Total width of a string divided by capHeight (dimensionless ratio).
 * Multiply by capHeight (mm) to get arc width in mm.
 */
export function measureLineRatio(text) {
  let units = 0;
  for (let i = 0; i < text.length; i++) {
    const g = GLYPHS[text[i]] || GLYPHS[' '];
    units += g.w;
    if (i > 0) units += CHAR_GAP_UNITS;
  }
  return units / CAP_UNITS;
}

/**
 * Widest single character width ratio (w / CAP_UNITS) in a string.
 */
export function maxCharWidthRatio(text) {
  let maxW = 0;
  for (let i = 0; i < text.length; i++) {
    const g = GLYPHS[text[i]];
    if (g && g.strokes.length > 0 && g.w > maxW) maxW = g.w;
  }
  return maxW / CAP_UNITS;
}

/**
 * Build a strictly valid 2D geom2 for a single glyph centered at X = width / 2,
 * baseline at Y = 0, cap top at Y = capHeight.
 */
export function buildGlyph2D(ch, capHeight, strokeRadius) {
  const glyph = GLYPHS[ch];
  if (!glyph || glyph.strokes.length === 0) return null;

  const scale = capHeight / CAP_UNITS;
  const parts = [];

  for (let s = 0; s < glyph.strokes.length; s++) {
    const poly = glyph.strokes[s];
    if (poly.length === 1) {
      const [x, y] = poly[0];
      parts.push(
        circle({
          center: [x * scale, y * scale],
          radius: strokeRadius * 1.25,
          segments: 8,
        })
      );
    } else {
      for (let i = 0; i < poly.length - 1; i++) {
        const p0 = [poly[i][0] * scale, poly[i][1] * scale];
        const p1 = [poly[i + 1][0] * scale, poly[i + 1][1] * scale];
        parts.push(
          hull(
            circle({ center: p0, radius: strokeRadius, segments: 6 }),
            circle({ center: p1, radius: strokeRadius, segments: 6 })
          )
        );
      }
    }
  }

  return parts.length === 1 ? parts[0] : union(parts);
}
