import jscadModeling from '@jscad/modeling';

const { cylinderElliptic } = jscadModeling.primitives;
const { subtract, union } = jscadModeling.booleans;
const { translate } = jscadModeling.transforms;

/**
 * Derive adapter inner/outer radii at one end (all values in mm).
 * - Internal: adapter slides into port (outer = port bore)
 * - External: port slides into adapter (inner = port outer diameter)
 */
export function computeEndRadii(diameter, fit, wall) {
  const r = diameter / 2;
  return fit === 'internal'
    ? { outerR: r, innerR: r - wall }
    : { outerR: r + wall, innerR: r };
}

/**
 * Build three-section hollow frustum:
 * Collar A (straight) + Taper (frustum) + Collar B (straight).
 * All dimensions in mm.
 */
export function buildAdapterGeometry(outerA, innerA, outerB, innerB, collarLen, taperLen, segs) {
  const EPS = 0.02; // bore slightly longer than shell so boolean cuts clean end faces

  function ce(height, r1, r2) {
    return cylinderElliptic({
      height,
      startRadius: [r1, r1],
      endRadius: [r2, r2],
      segments: segs,
    });
  }

  const shell = union(
    translate([0, 0, collarLen / 2], ce(collarLen, outerA, outerA)),
    translate([0, 0, collarLen + taperLen / 2], ce(taperLen, outerA, outerB)),
    translate([0, 0, collarLen + taperLen + collarLen / 2], ce(collarLen, outerB, outerB))
  );

  const bore = union(
    translate([0, 0, collarLen / 2], ce(collarLen + EPS, innerA, innerA)),
    translate([0, 0, collarLen + taperLen / 2], ce(taperLen + EPS, innerA, innerB)),
    translate([0, 0, collarLen + taperLen + collarLen / 2], ce(collarLen + EPS, innerB, innerB))
  );

  return subtract(shell, bore);
}
