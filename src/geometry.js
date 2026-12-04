import jscadModeling from '@jscad/modeling';
import { buildCollarCutters, planCollarLabels } from './deboss.js';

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

/**
 * Build adapter geometry with optional debossed ID/OD diameter labels on both collars.
 * When both debossID and debossOD are false (default), delegates directly to
 * buildAdapterGeometry so unlabeled output is guaranteed byte-identical.
 */
export function buildAdapterWithLabels(
  outerA,
  innerA,
  outerB,
  innerB,
  collarLen,
  taperLen,
  segs,
  { debossID = false, debossOD = false, unit = 'mm' } = {}
) {
  if (!debossID && !debossOD) {
    const geom = buildAdapterGeometry(outerA, innerA, outerB, innerB, collarLen, taperLen, segs);
    return {
      geom,
      plans: {
        a: { status: 'none', layout: 'none', placements: [], note: null },
        b: { status: 'none', layout: 'none', placements: [], note: null },
      },
      notes: [],
    };
  }

  const planA = planCollarLabels({
    endLabel: 'Machine port',
    outerR: outerA,
    innerR: innerA,
    collarLen,
    zStart: 0,
    debossID,
    debossOD,
    unit,
  });

  const planB = planCollarLabels({
    endLabel: 'Hose end',
    outerR: outerB,
    innerR: innerB,
    collarLen,
    zStart: collarLen + taperLen,
    debossID,
    debossOD,
    unit,
  });

  const notes = [planA.note, planB.note].filter(Boolean);
  const cuttersA = buildCollarCutters(planA, outerA);
  const cuttersB = buildCollarCutters(planB, outerB);

  // If both collars were skipped, return the exact unlabeled geometry
  if (cuttersA.length === 0 && cuttersB.length === 0) {
    const geom = buildAdapterGeometry(outerA, innerA, outerB, innerB, collarLen, taperLen, segs);
    return { geom, plans: { a: planA, b: planB }, notes };
  }

  const EPS = 0.02;

  function ce(height, r1, r2) {
    return cylinderElliptic({
      height,
      startRadius: [r1, r1],
      endRadius: [r2, r2],
      segments: segs,
    });
  }

  let collarAShell = translate([0, 0, collarLen / 2], ce(collarLen, outerA, outerA));
  const taperShell = translate([0, 0, collarLen + taperLen / 2], ce(taperLen, outerA, outerB));
  let collarBShell = translate([0, 0, collarLen + taperLen + collarLen / 2], ce(collarLen, outerB, outerB));

  // Subtract each collar's cutters from its own cylinder before assembly:
  // faster CSG and prevents cutters from ever clipping the adjacent taper.
  if (cuttersA.length > 0) collarAShell = subtract(collarAShell, ...cuttersA);
  if (cuttersB.length > 0) collarBShell = subtract(collarBShell, ...cuttersB);

  const shell = union(collarAShell, taperShell, collarBShell);
  const bore = union(
    translate([0, 0, collarLen / 2], ce(collarLen + EPS, innerA, innerA)),
    translate([0, 0, collarLen + taperLen / 2], ce(taperLen + EPS, innerA, innerB)),
    translate([0, 0, collarLen + taperLen + collarLen / 2], ce(collarLen + EPS, innerB, innerB))
  );

  return {
    geom: subtract(shell, bore),
    plans: { a: planA, b: planB },
    notes,
  };
}
