import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLYPHS } from '../glyphs.js';

/** Gives a geometry the paint attributes read by surface(). paint: array or (x, y, z) => array. */
export function painted(geometry, paint, matrix = null) {
  const g = geometry.clone();
  for (const name of Object.keys(g.attributes)) if (!['position', 'normal'].includes(name)) g.deleteAttribute(name);
  const p = g.attributes.position, n = p.count, color = new Uint8Array(n * 4), surf = new Uint8Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    const [r, gr, b, metal, rough, glow = 0, ao = 1] = typeof paint === 'function' ? paint(p.getX(i), p.getY(i), p.getZ(i)) : paint;
    color.set([r, gr, b].map((v) => Math.round(Math.sqrt(Math.min(1, Math.max(0, v))) * 255)), i * 4);
    color[i * 4 + 3] = 255;
    surf.set([metal, rough, Math.min(1, glow / 4), ao].map((v) => Math.round(v * 255)), i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 4, true));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
  if (!g.index) g.setIndex([...Array(n).keys()]);
  return matrix ? g.applyMatrix4(matrix) : g;
}
export const join = (list) => mergeGeometries(list, false);

const scratch = new THREE.Object3D();
export function place(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  scratch.position.set(x, y, z);
  scratch.rotation.set(rx, ry, rz, 'YXZ');
  if (Array.isArray(s)) scratch.scale.set(...s); else scratch.scale.setScalar(s);
  scratch.updateMatrix();
  return scratch.matrix.clone();
}
export const lathe = (points, segments, start = 0, length = Math.PI * 2) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), segments, start, length);

/** Outlines of one character, one em tall, centred. */
export function glyphShapes(ch) {
  const ring = (flat) => Array.from({ length: flat.length / 2 }, (_, i) => new THREE.Vector2((flat[i * 2] - 500) / 1000, (flat[i * 2 + 1] - 380) / 1000));
  return GLYPHS[ch].map(([rim, ...holes]) => {
    const shape = new THREE.Shape(ring(rim));
    shape.holes = holes.map((h) => new THREE.Path(ring(h)));
    return shape;
  });
}
export const glyphSolid = (ch, depth = 0.16, bevel = 0.016) => new THREE.ExtrudeGeometry(glyphShapes(ch), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, -depth / 2);
