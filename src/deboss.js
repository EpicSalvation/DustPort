import jscadModeling from '@jscad/modeling';
import {
  buildGlyph2D,
  CAP_UNITS,
  CHAR_GAP_UNITS,
  GLYPHS,
  maxCharWidthRatio,
  measureLineRatio,
} from './font.js';

const { extrusions, transforms } = jscadModeling;
const { extrudeLinear } = extrusions;
const { rotateX, rotateZ, translate } = transforms;

export const MIN_CAP_HEIGHT = 3.0; // mm — smallest legible FDM deboss height
export const MAX_CAP_HEIGHT = 6.5; // mm — clean visual ceiling on large collars
export const MIN_STACKED_CAP_HEIGHT = 3.4; // mm — below this, split to opposite sides
export const MAX_STACKED_CAP_HEIGHT = 5.0; // mm
export const MIN_DEBOSS_DEPTH = 0.25; // mm — minimum useful engraving depth
export const MAX_DEBOSS_DEPTH = 0.80; // mm — crisp, support-free FDM recess
export const DEBOSS_WALL_RATIO = 0.35; // never cut more than 35% of wall thickness
export const FRONT_CENTER_ANGLE = Math.PI / 4; // faces default preview camera (+X, +Y)

const CUTTER_OVERSHOOT = 2.0; // mm past outerR to prevent coplanar CSG faces
const VISUAL_HEIGHT_FACTOR = 1.18; // capHeight + 2 * strokeRadius
const STACKED_TOTAL_FACTOR = 2.72; // 2 * visualH + inter-line gap
const STACKED_ROW_OFFSET_FACTOR = 0.77; // distance from collar mid-Z to each stacked row center
const MAX_FRONT_ARC_RAD = Math.PI * 0.85; // ~153 deg max wrap on front face
const MAX_OPPOSITE_ARC_RAD = Math.PI * 0.75; // ~135 deg each side (>= 45 deg clearance)

export const MM_PER_INCH = 25.4;

/**
 * Format a true millimetre diameter to 1 decimal place (e.g. "32.0", "63.5").
 */
export function formatDiameterMM(mm) {
  return mm.toFixed(1);
}

/**
 * Format a diameter in the requested display unit:
 * - "mm": 1 decimal place (e.g. "57.5", "63.5")
 * - "in": 2 decimal places with inch mark (e.g. '2.26"', '2.50"')
 */
export function formatDiameter(mm, unit = 'mm') {
  if (unit === 'in') {
    return `${(mm / MM_PER_INCH).toFixed(2)}"`;
  }
  return formatDiameterMM(mm);
}

function formatMeasure(mm, unit = 'mm') {
  if (unit === 'in') {
    return `${(mm / MM_PER_INCH).toFixed(2)} in`;
  }
  return `${mm.toFixed(1)} mm`;
}

/**
 * Stroke radius (half of line width) scaled proportionally to cap height,
 * floored at 0.28 mm (~0.56 mm stroke width) for FDM 0.4 mm nozzle legibility.
 */
export function computeStrokeRadius(capHeight) {
  return Math.max(0.28, capHeight * 0.085);
}

/**
 * Compute chord sagitta across a single character of width `charWidth` on a
 * cylinder of radius `outerR`.
 */
function charSagitta(outerR, charWidth) {
  const halfW = charWidth / 2;
  if (halfW >= outerR) return outerR;
  return outerR - Math.sqrt(outerR * outerR - halfW * halfW);
}

/**
 * Maximum cap height allowed by per-character radial curvature so a tangent-plane
 * character never cuts deeper than the remaining-wall safety limit or leaves shallow edges.
 */
function maxCapHeightForCurvature(outerR, innerR, depth, charWidthRatio) {
  const wall = outerR - innerR;
  const minRemainingWall = Math.max(0.45, wall * 0.5);
  const maxSagittaForDepth = depth * 0.4;
  const maxSagittaForWall = Math.max(0, (wall - depth - minRemainingWall) * 2);
  const maxSagitta = Math.min(maxSagittaForDepth, maxSagittaForWall);
  if (maxSagitta <= 0 || charWidthRatio <= 0) return 0;

  // sagitta = R - sqrt(R^2 - (w/2)^2)  =>  w = 2 * sqrt(2*R*s - s^2)
  const s = Math.min(maxSagitta, outerR * 0.5);
  const maxCharW = 2 * Math.sqrt(Math.max(0, 2 * outerR * s - s * s));
  return maxCharW / charWidthRatio;
}

/**
 * Plan debossed diameter labels for one collar (either Collar A or Collar B).
 * Always degrades gracefully: shrinks text to fit narrow/short collars, splits
 * stacked ID+OD to opposite sides on short collars, or skips with an actionable
 * UI note when the collar cannot fit legible, structurally safe text.
 */
export function planCollarLabels({
  endLabel,
  outerR,
  innerR,
  collarLen,
  zStart,
  debossID,
  debossOD,
  unit = 'mm',
  centerAngle = FRONT_CENTER_ANGLE,
}) {
  const lines = [];
  if (debossID) lines.push(`ID ${formatDiameter(innerR * 2, unit)}`);
  if (debossOD) lines.push(`OD ${formatDiameter(outerR * 2, unit)}`);

  if (lines.length === 0) {
    return { status: 'none', layout: 'none', placements: [], note: null };
  }

  const wall = outerR - innerR;
  const depth = Math.min(MAX_DEBOSS_DEPTH, wall * DEBOSS_WALL_RATIO);
  if (depth < MIN_DEBOSS_DEPTH) {
    return {
      status: 'skipped',
      layout: 'none',
      placements: [],
      note: `${endLabel}: skipped labels (wall ${formatMeasure(wall, unit)} is too thin to deboss safely).`,
    };
  }

  const vMargin = Math.max(1.2, collarLen * 0.12);
  const usableH = collarLen - 2 * vMargin;
  const zMid = zStart + collarLen / 2;

  const maxLineRatio = Math.max(...lines.map(measureLineRatio));
  const maxCharRatio = Math.max(...lines.map(maxCharWidthRatio));
  const maxCapCurv = maxCapHeightForCurvature(outerR, innerR, depth, maxCharRatio);

  // Single label (ID only OR OD only)
  if (lines.length === 1) {
    const capFromH = Math.min(MAX_CAP_HEIGHT, usableH / VISUAL_HEIGHT_FACTOR);
    const capFromArc = (MAX_FRONT_ARC_RAD * outerR) / maxLineRatio;
    const capHeight = Math.min(capFromH, capFromArc, maxCapCurv);

    if (capHeight < MIN_CAP_HEIGHT) {
      const reason =
        capFromH < MIN_CAP_HEIGHT
          ? `collar length (${formatMeasure(collarLen, unit)}) is too short`
          : `diameter (${formatMeasure(outerR * 2, unit)}) is too narrow`;
      return {
        status: 'skipped',
        layout: 'none',
        placements: [],
        note: `${endLabel}: skipped label (${reason} for legible text).`,
      };
    }

    const strokeRadius = computeStrokeRadius(capHeight);
    return {
      status: 'ok',
      layout: 'single',
      capHeight,
      depth,
      strokeRadius,
      placements: [
        { text: lines[0], zCenter: zMid, centerAngle, capHeight, depth, strokeRadius },
      ],
      note: null,
    };
  }

  // Two labels (both ID and OD): prefer stacked on front face so both are visible together
  const stackedFromH = Math.min(MAX_STACKED_CAP_HEIGHT, usableH / STACKED_TOTAL_FACTOR);
  const stackedFromArc = (MAX_FRONT_ARC_RAD * outerR) / maxLineRatio;
  const stackedCapH = Math.min(stackedFromH, stackedFromArc, maxCapCurv);

  if (stackedCapH >= MIN_STACKED_CAP_HEIGHT) {
    const strokeRadius = computeStrokeRadius(stackedCapH);
    const rowOffset = stackedCapH * STACKED_ROW_OFFSET_FACTOR;
    return {
      status: 'ok',
      layout: 'stacked',
      capHeight: stackedCapH,
      depth,
      strokeRadius,
      placements: [
        { text: lines[0], zCenter: zMid + rowOffset, centerAngle, capHeight: stackedCapH, depth, strokeRadius },
        { text: lines[1], zCenter: zMid - rowOffset, centerAngle, capHeight: stackedCapH, depth, strokeRadius },
      ],
      note: null,
    };
  }

  // Short collar fallback: place ID and OD on opposite sides (180 deg apart) at full height
  const oppFromH = Math.min(MAX_CAP_HEIGHT, usableH / VISUAL_HEIGHT_FACTOR);
  const oppFromArc = (MAX_OPPOSITE_ARC_RAD * outerR) / maxLineRatio;
  const oppCapH = Math.min(oppFromH, oppFromArc, maxCapCurv);

  if (oppCapH >= MIN_CAP_HEIGHT) {
    const strokeRadius = computeStrokeRadius(oppCapH);
    return {
      status: 'adjusted',
      layout: 'opposite',
      capHeight: oppCapH,
      depth,
      strokeRadius,
      placements: [
        { text: lines[0], zCenter: zMid, centerAngle, capHeight: oppCapH, depth, strokeRadius },
        { text: lines[1], zCenter: zMid, centerAngle: centerAngle + Math.PI, capHeight: oppCapH, depth, strokeRadius },
      ],
      note: `${endLabel}: collar too short to stack ID/OD; placed on opposite sides.`,
    };
  }

  const reason =
    oppFromH < MIN_CAP_HEIGHT
      ? `collar length (${formatMeasure(collarLen, unit)}) is too short`
      : `diameter (${formatMeasure(outerR * 2, unit)}) is too narrow`;
  return {
    status: 'skipped',
    layout: 'none',
    placements: [],
    note: `${endLabel}: skipped labels (${reason} for legible text).`,
  };
}

/**
 * Build oriented 3D cutter solids for a planned collar label set.
 * Each glyph is extruded along its local radial axis and placed on the
 * cylinder's tangent plane at `centerAngle + uMid / outerR`, reading
 * left-to-right with +Z up when viewed from outside the adapter.
 */
export function buildCollarCutters(plan, outerR) {
  if (!plan || !plan.placements || plan.placements.length === 0) return [];

  const cutters = [];

  for (let p = 0; p < plan.placements.length; p++) {
    const { text, zCenter, centerAngle, capHeight, depth, strokeRadius } = plan.placements[p];
    const scale = capHeight / CAP_UNITS;
    const gap = CHAR_GAP_UNITS * scale;

    const widths = [];
    let totalW = 0;
    for (let i = 0; i < text.length; i++) {
      const w = (GLYPHS[text[i]] || GLYPHS[' ']).w * scale;
      widths.push(w);
      totalW += w;
    }
    if (text.length > 1) totalW += (text.length - 1) * gap;

    let cursor = -totalW / 2;
    const zBase = zCenter - capHeight / 2;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const w = widths[i];
      const uMid = cursor + w / 2;
      cursor += w + gap;

      const glyph2d = buildGlyph2D(ch, capHeight, strokeRadius);
      if (!glyph2d) continue;

      const centered2d = translate([-w / 2, 0, 0], glyph2d);
      const angle = centerAngle + uMid / outerR;
      const sagitta = charSagitta(outerR, w);
      const cutDepth = depth + sagitta * 0.5;

      // Local coordinates before rotation:
      //   X = horizontal right, Y = vertical up, Z = outward radial [outerR - cutDepth, outerR + overshoot]
      // rotateX(+PI/2) then rotateZ(angle + PI/2) maps:
      //   local +X -> (-sin(angle), cos(angle), 0)  [tangent right]
      //   local +Y -> (0, 0, 1)                     [+Z up]
      //   local +Z -> (cos(angle), sin(angle), 0)   [outward radial]
      let solid = extrudeLinear({ height: cutDepth + CUTTER_OVERSHOOT }, centered2d);
      solid = translate([0, 0, outerR - cutDepth], solid);
      solid = rotateX(Math.PI / 2, solid);
      solid = rotateZ(angle + Math.PI / 2, solid);
      solid = translate([0, 0, zBase], solid);

      cutters.push(solid);
    }
  }

  return cutters;
}
