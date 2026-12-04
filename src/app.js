import stlSerializer from '@jscad/stl-serializer';
import { MM_PER_INCH } from './deboss.js';
import { buildAdapterWithLabels, computeEndRadii } from './geometry.js';
import { createPreview } from './preview.js';

const { serialize } = stlSerializer;

// ── Font size controls ────────────────────────────────────────────────────────
(function initFontSize() {
  const MIN = 10;
  const MAX = 20;
  const root = document.documentElement;
  let size = parseInt(localStorage.getItem('fontSize'), 10) || 13;
  root.style.fontSize = size + 'px';

  function setSize(n) {
    size = n;
    root.style.fontSize = size + 'px';
    localStorage.setItem('fontSize', size);
  }

  document.getElementById('font-up').addEventListener('click', () => {
    if (size < MAX) setSize(size + 1);
  });
  document.getElementById('font-dn').addEventListener('click', () => {
    if (size > MIN) setSize(size - 1);
  });
})();

// ── Main App ──────────────────────────────────────────────────────────────────
const statusEl = document.getElementById('status');
const btnGen = document.getElementById('btn-gen');
const btnDl = document.getElementById('btn-dl');
const spinner = document.getElementById('spinner');
const emptyEl = document.getElementById('empty-state');
const hintEl = document.getElementById('preview-hint');
const labelNoteEl = document.getElementById('label-note');
const labelHintEl = document.getElementById('label-hint');

const canvas = document.getElementById('preview-canvas');
const previewArea = document.querySelector('.preview-area');
const preview = createPreview(canvas, previewArea);

// Expose test hook for preview camera positioning in automated visual checks
window.__dustportPreview = preview;

// ── Unit system ───────────────────────────────────────────────────────────────
// Geometry always in mm. Toggle controls displayed input values and debossed label units.

function currentUnit() {
  return document.querySelector('input[name="units"]:checked').value;
}

function roundTo(v, d) {
  return parseFloat(v.toFixed(d));
}

const FIELD_CFG = {
  'diam-a': { mmStep: 0.1, inStep: 0.0625, mmMin: 0.2, inMin: 0.01, mmMax: 300, inMax: 12 },
  'diam-b': { mmStep: 0.1, inStep: 0.0625, mmMin: 0.2, inMin: 0.01, mmMax: 300, inMax: 12 },
  'wall':   { mmStep: 0.1, inStep: 0.005,  mmMin: 0.5, inMin: 0.02, mmMax: 25,  inMax: 1  },
  'collar': { mmStep: 0.5, inStep: 0.0625, mmMin: 1,   inMin: 0.05, mmMax: 150, inMax: 6  },
  'taper':  { mmStep: 0.5, inStep: 0.0625, mmMin: 1,   inMin: 0.05, mmMax: 500, inMax: 20 },
};

function switchUnits(oldUnit, newUnit) {
  const toInch = newUnit === 'in';
  const dec = toInch ? 4 : 2;
  const ids = Object.keys(FIELD_CFG);
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    const el = document.getElementById(id);
    const cfg = FIELD_CFG[id];
    const asMM = oldUnit === 'in' ? parseFloat(el.value) * MM_PER_INCH : parseFloat(el.value);
    el.value = roundTo(toInch ? asMM / MM_PER_INCH : asMM, dec);
    el.step = toInch ? cfg.inStep : cfg.mmStep;
    el.min = toInch ? cfg.inMin : cfg.mmMin;
    el.max = toInch ? cfg.inMax : cfg.mmMax;
  }
  const labels = document.querySelectorAll('.unit-label');
  for (let j = 0; j < labels.length; j++) {
    labels[j].textContent = newUnit;
  }
  updateLabelHint(newUnit);
}

function updateLabelHint(unit) {
  labelHintEl.innerHTML =
    unit === 'in'
      ? 'Recesses each end&rsquo;s diameter in inches (e.g. <strong>ID 2.26&quot;</strong>, <strong>OD 2.50&quot;</strong>) into its collar, matching the selected unit.'
      : 'Recesses each end&rsquo;s diameter in mm (e.g. <strong>ID 57.5</strong>, <strong>OD 63.5</strong>) into its collar, matching the selected unit.';
}

const savedUnit = localStorage.getItem('unit') || 'mm';
document.getElementById('unit-' + savedUnit).checked = true;
if (savedUnit !== 'mm') switchUnits('mm', savedUnit);
let prevUnit = savedUnit;
const unitRadios = document.querySelectorAll('input[name="units"]');
for (let ur = 0; ur < unitRadios.length; ur++) {
  unitRadios[ur].addEventListener('change', () => {
    const nu = currentUnit();
    switchUnits(prevUnit, nu);
    prevUnit = nu;
    localStorage.setItem('unit', nu);
  });
}

// ── UI helpers ────────────────────────────────────────────────────────────────
function setStatus(msg, cls) {
  statusEl.textContent = msg;
  statusEl.className = 'status-bar ' + (cls || '');
}

function setLabelNotes(notes) {
  if (!notes || notes.length === 0) {
    labelNoteEl.textContent = '';
    labelNoteEl.hidden = true;
  } else {
    labelNoteEl.textContent = notes.join('\n');
    labelNoteEl.hidden = false;
  }
}

function getInputsMM() {
  const unit = currentUnit();
  const k = unit === 'in' ? MM_PER_INCH : 1;
  return {
    diamA: parseFloat(document.getElementById('diam-a').value) * k,
    fitA: document.querySelector('input[name="fit-a"]:checked').value,
    diamB: parseFloat(document.getElementById('diam-b').value) * k,
    fitB: document.querySelector('input[name="fit-b"]:checked').value,
    wall: parseFloat(document.getElementById('wall').value) * k,
    collar: parseFloat(document.getElementById('collar').value) * k,
    taper: parseFloat(document.getElementById('taper').value) * k,
    segments: parseInt(document.getElementById('segments').value, 10),
    debossID: document.getElementById('deboss-id').checked,
    debossOD: document.getElementById('deboss-od').checked,
    dA_d: parseFloat(document.getElementById('diam-a').value),
    dB_d: parseFloat(document.getElementById('diam-b').value),
    unit,
  };
}

function validate(p) {
  const rA = computeEndRadii(p.diamA, p.fitA, p.wall);
  const rB = computeEndRadii(p.diamB, p.fitB, p.wall);
  if (rA.innerR <= 0) return 'Wall too thick for machine port diameter.';
  if (rB.innerR <= 0) return 'Wall too thick for hose end diameter.';
  if (p.collar < 1) return 'Collar must be >= 1 mm.';
  if (p.taper < 1) return 'Taper must be >= 1 mm.';
  return null;
}

// ── Generate ──────────────────────────────────────────────────────────────────
let currentGeom = null;

btnGen.addEventListener('click', () => {
  const p = getInputsMM();
  const err = validate(p);
  if (err) {
    setStatus(err, 'error');
    return;
  }

  spinner.style.display = 'flex';
  setStatus('Building geometry\u2026');
  setLabelNotes([]);
  btnDl.disabled = true;

  // One-frame yield so the spinner paints before CSG blocks the thread
  setTimeout(() => {
    try {
      const rA = computeEndRadii(p.diamA, p.fitA, p.wall);
      const rB = computeEndRadii(p.diamB, p.fitB, p.wall);

      const result = buildAdapterWithLabels(
        rA.outerR,
        rA.innerR,
        rB.outerR,
        rB.innerR,
        p.collar,
        p.taper,
        p.segments,
        { debossID: p.debossID, debossOD: p.debossOD, unit: p.unit }
      );
      currentGeom = result.geom;
      setLabelNotes(result.notes);

      preview.setGeometry(currentGeom, p.collar * 2 + p.taper);

      emptyEl.style.display = 'none';
      hintEl.classList.add('visible');
      btnDl.disabled = false;

      const u = p.unit;
      const totL = roundTo(
        u === 'in' ? (p.collar * 2 + p.taper) / MM_PER_INCH : p.collar * 2 + p.taper,
        u === 'in' ? 3 : 1
      );
      setStatus(
        '\u00d8' + p.dA_d + u + ' (' + p.fitA + ') \u2192 \u00d8' + p.dB_d + u + ' (' + p.fitB + '), L=' + totL + u,
        'ok'
      );
    } catch (e) {
      setStatus('Error: ' + e.message, 'error');
      console.error(e);
    }
    spinner.style.display = 'none';
  }, 20);
});

// ── Download STL ──────────────────────────────────────────────────────────────
btnDl.addEventListener('click', () => {
  if (!currentGeom) return;
  try {
    setStatus('Serializing STL\u2026');
    const bytes = serialize({ binary: true }, currentGeom);
    const blob = new Blob(bytes, { type: 'application/octet-stream' });
    const url = URL.createObjectURL(blob);
    const p = getInputsMM();
    const adapterFor = document
      .getElementById('adapter-for')
      .value.trim()
      .replace(/\s+/g, '_')
      .replace(/[^a-zA-Z0-9_]/g, '')
      .toLowerCase();
    const prefix = adapterFor ? adapterFor + '_' : '';
    const name =
      prefix +
      'adapter_' +
      p.dA_d +
      p.unit +
      '_' +
      p.fitA +
      '_to_' +
      p.dB_d +
      p.unit +
      '_' +
      p.fitB +
      '.stl';
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatus('Downloaded: ' + name, 'ok');
  } catch (e) {
    setStatus('Download error: ' + e.message, 'error');
  }
});

// ── Fit-type hint text ────────────────────────────────────────────────────────
function updateHint(end) {
  const fit = document.querySelector('input[name="fit-' + end + '"]:checked').value;
  const hint = document.getElementById('hint-' + end);
  const noun = end === 'a' ? 'port' : 'hose';
  hint.innerHTML =
    fit === 'internal'
      ? 'Adapter slides <strong>inside</strong> the ' +
        noun +
        ' &mdash; the diameter above is the ' +
        noun +
        '&rsquo;s inner bore.'
      : 'Adapter fits <strong>over</strong> the ' +
        noun +
        ' &mdash; the diameter above is the ' +
        noun +
        '&rsquo;s outer wall.';
}

const fitRadios = document.querySelectorAll('input[name="fit-a"], input[name="fit-b"]');
for (let fr = 0; fr < fitRadios.length; fr++) {
  fitRadios[fr].addEventListener('change', function () {
    updateHint(this.name.slice(-1)); // 'a' or 'b'
  });
}

// Ready
setStatus('Ready. Set port diameters and click Generate.');
btnGen.disabled = false;
