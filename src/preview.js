import {
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  DoubleSide,
  Mesh,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import jscadModeling from '@jscad/modeling';

const { geom3, poly3 } = jscadModeling.geometries;

/**
 * Convert JSCAD geom3 polygon soup to a Three.js Mesh.
 * JSCAD polygons are convex; fan-triangulate from vertex 0.
 */
export function jscadToThreeMesh(geom) {
  const polygons = geom3.toPolygons(geom);
  const pos = [];
  const nor = [];

  for (let i = 0; i < polygons.length; i++) {
    const poly = polygons[i];
    const verts = poly.vertices;
    const n = poly.plane || poly3.plane(poly);
    for (let k = 1; k < verts.length - 1; k++) {
      const v0 = verts[0];
      const v1 = verts[k];
      const v2 = verts[k + 1];
      pos.push(v0[0], v0[1], v0[2], v1[0], v1[1], v1[2], v2[0], v2[1], v2[2]);
      nor.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return new Mesh(
    geo,
    new MeshStandardMaterial({
      color: 0xe8a020,
      metalness: 0.15,
      roughness: 0.6,
      side: DoubleSide,
    })
  );
}

/**
 * Initialize Three.js WebGL preview scene with manual orbit + pinch-zoom controls.
 */
export function createPreview(canvas, container) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor(0x141618, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(45, 1, 0.1, 2000);
  camera.up.set(0, 0, 1); // Z-up = printer orientation

  scene.add(new AmbientLight(0x303540, 1));
  const key = new DirectionalLight(0xfff4e0, 1.2);
  key.position.set(-80, -100, 120);
  scene.add(key);
  const fill = new DirectionalLight(0xc0d0ff, 0.4);
  fill.position.set(80, 60, -40);
  scene.add(fill);

  function resizeRenderer() {
    const w = container.clientWidth;
    const h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resizeRenderer);
  resizeRenderer();

  // Manual spherical orbit controls: theta = azimuth, phi = polar from Z
  let theta = Math.PI / 4;
  let phi = Math.PI / 3;
  let orbitRadius = 220;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let lastPinchDist = null;

  function updateCamera() {
    camera.position.set(
      orbitRadius * Math.sin(phi) * Math.sin(theta),
      orbitRadius * Math.sin(phi) * Math.cos(theta),
      orbitRadius * Math.cos(phi)
    );
    camera.lookAt(0, 0, 0);
  }

  function rotateDelta(dx, dy) {
    theta -= dx * 0.008;
    phi = Math.max(0.05, Math.min(Math.PI - 0.05, phi - dy * 0.008));
    updateCamera();
  }

  updateCamera();

  canvas.addEventListener('mousedown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
  });
  window.addEventListener('mouseup', () => {
    dragging = false;
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    rotateDelta(e.clientX - lastX, e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      orbitRadius = Math.max(40, Math.min(800, orbitRadius + e.deltaY * 0.4));
      updateCamera();
    },
    { passive: true }
  );

  canvas.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      if (e.touches.length === 1) {
        dragging = true;
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      } else if (e.touches.length === 2) {
        dragging = false;
        lastPinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    },
    { passive: false }
  );

  canvas.addEventListener(
    'touchmove',
    (e) => {
      e.preventDefault();
      if (e.touches.length === 1 && dragging) {
        rotateDelta(e.touches[0].clientX - lastX, e.touches[0].clientY - lastY);
        lastX = e.touches[0].clientX;
        lastY = e.touches[0].clientY;
      } else if (e.touches.length === 2 && lastPinchDist !== null) {
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        orbitRadius = Math.max(40, Math.min(800, orbitRadius - (d - lastPinchDist) * 0.8));
        lastPinchDist = d;
        updateCamera();
      }
    },
    { passive: false }
  );

  canvas.addEventListener('touchend', () => {
    dragging = false;
    lastPinchDist = null;
  });

  function renderLoop() {
    requestAnimationFrame(renderLoop);
    renderer.render(scene, camera);
  }
  renderLoop();

  let previewMesh = null;

  return {
    setGeometry(geom, totalLength) {
      if (previewMesh) {
        scene.remove(previewMesh);
        previewMesh.geometry.dispose();
      }
      previewMesh = jscadToThreeMesh(geom);
      previewMesh.position.set(0, 0, -totalLength / 2);
      scene.add(previewMesh);
    },
    setView(newTheta, newPhi, newRadius) {
      if (typeof newTheta === 'number') theta = newTheta;
      if (typeof newPhi === 'number') phi = newPhi;
      if (typeof newRadius === 'number') orbitRadius = newRadius;
      updateCamera();
      renderer.render(scene, camera);
    },
  };
}
