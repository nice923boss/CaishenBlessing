import * as THREE from 'three';
import { TAU, random } from './util.js';

const canvas = (w, h = w) => {
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  return [c, c.getContext('2d')];
};
const finish = (source, { srgb = false, repeat = true, anisotropy = 8 } = {}) => {
  const t = new THREE.CanvasTexture(source);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = anisotropy;
  return t;
};

/** Tiling value noise: r = fine, g = broad, b = blotches, a = speckle. */
export function noiseTexture(size = 256) {
  const rnd = random(7);
  const layer = (cells) => {
    const grid = Float32Array.from({ length: cells * cells }, rnd);
    return (x, y) => {
      const u = (x / size) * cells, v = (y / size) * cells, i = Math.floor(u), j = Math.floor(v);
      const s = (t) => t * t * (3 - 2 * t), fx = s(u - i), fy = s(v - j);
      const g = (a, b) => grid[(a % cells) + cells * (b % cells)];
      return (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy;
    };
  };
  const l = [4, 8, 16, 32, 64, 128].map(layer);
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
    const v = l.map((f) => f(x, y)), at = (x + y * size) * 4;
    data[at] = (v[3] * 0.4 + v[4] * 0.35 + v[5] * 0.25) * 255;
    data[at + 1] = (v[1] * 0.5 + v[2] * 0.3 + v[3] * 0.2) * 255;
    data[at + 2] = (v[0] * 0.6 + v[1] * 0.4) * 255;
    data[at + 3] = rnd() * 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Gold-thread brocade: coin medallions, clouds and a fret lattice. White on black. */
export function brocadeTexture(size = 512) {
  const [c, g] = canvas(size);
  g.fillStyle = '#000';
  g.fillRect(0, 0, size, size);
  g.strokeStyle = g.fillStyle = '#fff';
  g.lineCap = 'round';
  const medallion = (x, y, r) => {
    g.save();
    g.translate(x, y);
    g.lineWidth = r * 0.09;
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke();
    g.lineWidth = r * 0.05;
    g.beginPath(); g.arc(0, 0, r * 0.84, 0, TAU); g.stroke();
    g.lineWidth = r * 0.085;
    g.strokeRect(-r * 0.17, -r * 0.17, r * 0.34, r * 0.34);
    for (let i = 0; i < 4; i += 1) {
      g.rotate(TAU / 4);
      g.beginPath();
      for (let s = 0; s <= 26; s += 1) {
        const t = s / 26, a = -TAU / 4 + t * TAU * 1.25, q = r * (0.03 + 0.17 * t);
        g[s ? 'lineTo' : 'moveTo'](Math.cos(a) * q, -r * 0.52 + Math.sin(a) * q);
      }
      g.stroke();
      g.beginPath(); g.arc(r * 0.5, -r * 0.5, r * 0.07, 0, TAU); g.fill();
    }
    g.restore();
  };
  const cloud = (x, y, r, flip) => {
    g.save();
    g.translate(x, y);
    g.scale(flip, 1);
    g.lineWidth = r * 0.12;
    for (const [cx, cy, q, a0] of [[-0.5, 0.1, 0.42, 0], [0.42, -0.02, 0.5, Math.PI]]) {
      g.beginPath();
      for (let s = 0; s <= 30; s += 1) {
        const t = s / 30, a = a0 + t * TAU * 1.4 * (a0 ? 1 : -1), w = r * q * (0.12 + 0.88 * t);
        g[s ? 'lineTo' : 'moveTo'](cx * r + Math.cos(a) * w, cy * r + Math.sin(a) * w);
      }
      g.stroke();
    }
    g.beginPath(); g.moveTo(-r * 1.3, r * 0.55); g.quadraticCurveTo(0, r * 0.95, r * 1.25, r * 0.5); g.stroke();
    g.restore();
  };
  const h = size / 2;
  for (const [x, y] of [[0, 0], [size, 0], [0, size], [size, size], [h, h]]) medallion(x, y, size * 0.17);
  cloud(h, size * 0.05, size * 0.1, 1); cloud(h, size * 1.05, size * 0.1, 1);
  cloud(size * 0.04, h, size * 0.1, -1); cloud(size * 1.04, h, size * 0.1, -1);
  return finish(c, { anisotropy: 4 });
}
