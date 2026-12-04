import test from 'node:test';
import assert from 'node:assert/strict';
import jscadModeling from '@jscad/modeling';
import stlSerializer from '@jscad/stl-serializer';
import { buildAdapterGeometry, buildAdapterWithLabels, computeEndRadii } from '../src/geometry.js';
import { formatDiameter, formatDiameterMM, planCollarLabels } from '../src/deboss.js';
import { buildGlyph2D, GLYPHS } from '../src/font.js';

const { geometries, measurements, extrusions } = jscadModeling;
const { geom2, geom3 } = geometries;
const { measureArea, measureBoundingBox, measureVolume } = measurements;
const { extrudeLinear } = extrusions;
const { serialize } = stlSerializer;

function toStlBuffer(geom) {
  const parts = serialize({ binary: true }, geom);
  return Buffer.concat(parts.map((p) => (Buffer.isBuffer(p) ? p : Buffer.from(p.buffer || p))));
}

test('all font glyphs produce valid, watertight 2D and 3D geometry', () => {
  for (const ch of Object.keys(GLYPHS)) {
    const g2 = buildGlyph2D(ch, 5.0, 0.38);
    if (ch === ' ') {
      assert.equal(g2, null);
      continue;
    }
    assert.ok(g2, `glyph ${ch} should produce geom2`);
    assert.doesNotThrow(() => geom2.validate(g2), `glyph ${ch} should pass geom2.validate`);
    const area = measureArea(g2);
    assert.ok(area > 0, `glyph ${ch} should have positive area`);
    const g3 = extrudeLinear({ height: 2.0 }, g2);
    const vol = measureVolume(g3);
    assert.ok(Math.abs(vol - area * 2.0) < 0.01, `glyph ${ch} extrusion volume mismatch`);
  }
});

test('both label checkboxes off reproduces byte-identical unlabeled STL', () => {
  const rA = computeEndRadii(63.5, 'internal', 3);
  const rB = computeEndRadii(101.6, 'internal', 3);
  const baseline = buildAdapterGeometry(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64);
  const withOff = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64, {
    debossID: false,
    debossOD: false,
  });

  assert.deepEqual(withOff.notes, []);
  assert.equal(withOff.plans.a.status, 'none');
  assert.equal(withOff.plans.b.status, 'none');
  assert.ok(toStlBuffer(baseline).equals(toStlBuffer(withOff.geom)), 'STL bytes must match exactly');
});

test('Internal/Internal adapter with ID and OD labels recesses surface without protruding', () => {
  const rA = computeEndRadii(63.5, 'internal', 3); // ID 57.5, OD 63.5
  const rB = computeEndRadii(101.6, 'internal', 3); // ID 95.6, OD 101.6
  const base = buildAdapterGeometry(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64);
  const res = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64, {
    debossID: true,
    debossOD: true,
  });

  assert.equal(res.plans.a.layout, 'stacked');
  assert.equal(res.plans.b.layout, 'stacked');
  assert.deepEqual(
    res.plans.a.placements.map((p) => p.text),
    ['ID 57.5', 'OD 63.5']
  );
  assert.deepEqual(
    res.plans.b.placements.map((p) => p.text),
    ['ID 95.6', 'OD 101.6']
  );
  assert.deepEqual(res.notes, []);

  // Debossed = recessed = strictly smaller solid volume, identical outer bounding box
  const baseVol = measureVolume(base);
  const debVol = measureVolume(res.geom);
  assert.ok(debVol < baseVol - 20, `expected recessed volume < base (${debVol} vs ${baseVol})`);

  const baseBox = measureBoundingBox(base);
  const debBox = measureBoundingBox(res.geom);
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(debBox[0][i] - baseBox[0][i]) < 0.05);
    assert.ok(Math.abs(debBox[1][i] - baseBox[1][i]) < 0.05);
  }
  assert.ok(geom3.toPolygons(res.geom).length > geom3.toPolygons(base).length);
});

test('mixed Internal/External adapter computes true ID/OD per end in mm to 1 decimal place', () => {
  const rA = computeEndRadii(32.0, 'internal', 2.5); // outer=32.0, inner=27.0
  const rB = computeEndRadii(50.8, 'external', 2.5); // inner=50.8, outer=55.8
  const base = buildAdapterGeometry(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 16, 35, 48);
  const res = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 16, 35, 48, {
    debossID: true,
    debossOD: true,
  });

  assert.deepEqual(
    res.plans.a.placements.map((p) => p.text),
    ['ID 27.0', 'OD 32.0']
  );
  assert.deepEqual(
    res.plans.b.placements.map((p) => p.text),
    ['ID 50.8', 'OD 55.8']
  );
  assert.ok(measureVolume(res.geom) < measureVolume(base) - 10);
});

test('independent ID-only and OD-only checkboxes engrave only the selected value', () => {
  const rA = computeEndRadii(40.0, 'external', 3); // ID 40.0, OD 46.0
  const rB = computeEndRadii(63.5, 'internal', 3); // ID 57.5, OD 63.5

  const idOnly = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 30, 48, {
    debossID: true,
    debossOD: false,
  });
  assert.deepEqual(idOnly.plans.a.placements.map((p) => p.text), ['ID 40.0']);
  assert.deepEqual(idOnly.plans.b.placements.map((p) => p.text), ['ID 57.5']);

  const odOnly = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 30, 48, {
    debossID: false,
    debossOD: true,
  });
  assert.deepEqual(odOnly.plans.a.placements.map((p) => p.text), ['OD 46.0']);
  assert.deepEqual(odOnly.plans.b.placements.map((p) => p.text), ['OD 63.5']);
});

test('graceful degradation: short collar splits ID/OD to opposite sides', () => {
  const plan = planCollarLabels({
    endLabel: 'Machine port',
    outerR: 31.75,
    innerR: 28.75,
    collarLen: 8,
    zStart: 0,
    debossID: true,
    debossOD: true,
  });
  assert.equal(plan.status, 'adjusted');
  assert.equal(plan.layout, 'opposite');
  assert.equal(plan.placements.length, 2);
  assert.ok(Math.abs(plan.placements[1].centerAngle - plan.placements[0].centerAngle - Math.PI) < 1e-6);
  assert.match(plan.note, /opposite sides/i);
});

test('graceful degradation: ultra-short collar, narrow tube, and thin wall skip cleanly with notes', () => {
  // Ultra-short collar
  const shortPlan = planCollarLabels({
    endLabel: 'Machine port',
    outerR: 30,
    innerR: 27,
    collarLen: 3,
    zStart: 0,
    debossID: true,
    debossOD: false,
  });
  assert.equal(shortPlan.status, 'skipped');
  assert.match(shortPlan.note, /too short/i);

  // Paper-thin wall
  const thinPlan = planCollarLabels({
    endLabel: 'Hose end',
    outerR: 30,
    innerR: 29.5,
    collarLen: 15,
    zStart: 55,
    debossID: true,
    debossOD: true,
  });
  assert.equal(thinPlan.status, 'skipped');
  assert.match(thinPlan.note, /too thin/i);

  // Narrow diameter shrinks text to fit circumference cleanly
  const shrunkPlan = planCollarLabels({
    endLabel: 'Machine port',
    outerR: 7,
    innerR: 5,
    collarLen: 15,
    zStart: 0,
    debossID: true,
    debossOD: false,
  });
  assert.equal(shrunkPlan.status, 'ok');
  assert.ok(shrunkPlan.capHeight >= 3.0 && shrunkPlan.capHeight < 5.5);

  // Ultra-narrow diameter skips cleanly with a note
  const narrowPlan = planCollarLabels({
    endLabel: 'Machine port',
    outerR: 3.5,
    innerR: 2,
    collarLen: 15,
    zStart: 0,
    debossID: true,
    debossOD: false,
  });
  assert.equal(narrowPlan.status, 'skipped');
  assert.match(narrowPlan.note, /too narrow/i);

  // When both collars skip, geometry stays untouched
  const rA = computeEndRadii(60, 'internal', 0.5);
  const rB = computeEndRadii(80, 'internal', 0.5);
  const base = buildAdapterGeometry(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 30, 32);
  const skipped = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 30, 32, {
    debossID: true,
    debossOD: true,
  });
  assert.equal(skipped.notes.length, 2);
  assert.ok(toStlBuffer(base).equals(toStlBuffer(skipped.geom)));
});

test('formatDiameterMM always formats to 1 decimal place', () => {
  assert.equal(formatDiameterMM(32), '32.0');
  assert.equal(formatDiameterMM(63.5), '63.5');
  assert.equal(formatDiameterMM(2.5 * 25.4), '63.5');
  assert.equal(formatDiameterMM(4 * 25.4), '101.6');
});

test('formatDiameter formats in mm or inches according to selected unit', () => {
  assert.equal(formatDiameter(63.5), '63.5');
  assert.equal(formatDiameter(63.5, 'mm'), '63.5');
  assert.equal(formatDiameter(101.6, 'mm'), '101.6');

  assert.equal(formatDiameter(63.5, 'in'), '2.50"');
  assert.equal(formatDiameter(101.6, 'in'), '4.00"');
  assert.equal(formatDiameter(57.5, 'in'), '2.26"');
  assert.equal(formatDiameter(95.6, 'in'), '3.76"');
  assert.equal(formatDiameter(1.25 * 25.4, 'in'), '1.25"');
});

test('inch mode engraves diameters in inches and differs from mm mode on the same geometry', () => {
  const rA = computeEndRadii(63.5, 'internal', 3); // 2.50" OD, 2.26" ID
  const rB = computeEndRadii(101.6, 'internal', 3); // 4.00" OD, 3.76" ID
  const base = buildAdapterGeometry(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64);

  const resMM = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64, {
    debossID: true,
    debossOD: true,
    unit: 'mm',
  });
  const resIN = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64, {
    debossID: true,
    debossOD: true,
    unit: 'in',
  });

  assert.deepEqual(
    resMM.plans.a.placements.map((p) => p.text),
    ['ID 57.5', 'OD 63.5']
  );
  assert.deepEqual(
    resMM.plans.b.placements.map((p) => p.text),
    ['ID 95.6', 'OD 101.6']
  );

  assert.equal(resIN.plans.a.layout, 'stacked');
  assert.equal(resIN.plans.b.layout, 'stacked');
  assert.deepEqual(
    resIN.plans.a.placements.map((p) => p.text),
    ['ID 2.26"', 'OD 2.50"']
  );
  assert.deepEqual(
    resIN.plans.b.placements.map((p) => p.text),
    ['ID 3.76"', 'OD 4.00"']
  );
  assert.deepEqual(resIN.notes, []);

  // Debossed inch geometry is recessed without protruding and differs from mm geometry
  const baseVol = measureVolume(base);
  const inVol = measureVolume(resIN.geom);
  assert.ok(inVol < baseVol - 20, `expected recessed volume < base (${inVol} vs ${baseVol})`);

  const baseBox = measureBoundingBox(base);
  const inBox = measureBoundingBox(resIN.geom);
  for (let i = 0; i < 3; i++) {
    assert.ok(Math.abs(inBox[0][i] - baseBox[0][i]) < 0.05);
    assert.ok(Math.abs(inBox[1][i] - baseBox[1][i]) < 0.05);
  }
  assert.ok(!toStlBuffer(resMM.geom).equals(toStlBuffer(resIN.geom)), 'mm and in labeled STLs must differ');

  // Unlabeled geometry stays byte-identical regardless of unit mode
  const offIN = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 40, 64, {
    debossID: false,
    debossOD: false,
    unit: 'in',
  });
  assert.ok(toStlBuffer(base).equals(toStlBuffer(offIN.geom)), 'unlabeled STL must stay byte-identical in inch mode');
});

test('inch mode supports mixed Internal/External, independent ID/OD checkboxes, and unit-aware degradation notes', () => {
  const rA = computeEndRadii(1.25 * 25.4, 'internal', 0.125 * 25.4); // 1.25" OD, 1.00" ID
  const rB = computeEndRadii(2.0 * 25.4, 'external', 0.125 * 25.4);  // 2.00" ID, 2.25" OD

  const idOnly = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 30, 48, {
    debossID: true,
    debossOD: false,
    unit: 'in',
  });
  assert.deepEqual(idOnly.plans.a.placements.map((p) => p.text), ['ID 1.00"']);
  assert.deepEqual(idOnly.plans.b.placements.map((p) => p.text), ['ID 2.00"']);

  const odOnly = buildAdapterWithLabels(rA.outerR, rA.innerR, rB.outerR, rB.innerR, 15, 30, 48, {
    debossID: false,
    debossOD: true,
    unit: 'in',
  });
  assert.deepEqual(odOnly.plans.a.placements.map((p) => p.text), ['OD 1.25"']);
  assert.deepEqual(odOnly.plans.b.placements.map((p) => p.text), ['OD 2.25"']);

  // Short collar splits ID/OD to opposite sides while preserving inch labels
  const oppPlan = planCollarLabels({
    endLabel: 'Machine port',
    outerR: 31.75,
    innerR: 28.575,
    collarLen: 8,
    zStart: 0,
    debossID: true,
    debossOD: true,
    unit: 'in',
  });
  assert.equal(oppPlan.layout, 'opposite');
  assert.deepEqual(
    oppPlan.placements.map((p) => p.text),
    ['ID 2.25"', 'OD 2.50"']
  );

  // Skip notes report measurements in inches when unit is 'in'
  const shortPlan = planCollarLabels({
    endLabel: 'Machine port',
    outerR: 30,
    innerR: 27,
    collarLen: 3,
    zStart: 0,
    debossID: true,
    debossOD: false,
    unit: 'in',
  });
  assert.equal(shortPlan.status, 'skipped');
  assert.match(shortPlan.note, /0\.12 in/);

  const thinPlan = planCollarLabels({
    endLabel: 'Hose end',
    outerR: 30,
    innerR: 29.5,
    collarLen: 15,
    zStart: 55,
    debossID: true,
    debossOD: true,
    unit: 'in',
  });
  assert.equal(thinPlan.status, 'skipped');
  assert.match(thinPlan.note, /0\.02 in/);
});
