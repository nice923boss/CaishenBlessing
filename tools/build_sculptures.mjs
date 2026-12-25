// Runs the sculpting code ahead of time and stores the triangles, so phones do not have to.
// Run again after changing public/js/models/sculptures.js:  node tools/build_sculptures.mjs [name ...]
import { mkdirSync, readFileSync, existsSync, writeFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { MeshoptSimplifier } from 'meshoptimizer';
import { blend, sculpt } from '../public/js/core/sdf.js';
import { SCULPTURES } from '../public/js/models/sculptures.js';
import { packMesh } from './pack.mjs';

const OUT = fileURLToPath(new URL('../public/models/', import.meta.url));
const TARGET = { // share of the triangles kept; the error limit usually stops it earlier
  deityFace: 0.3, deityRobe: 0.3, deityGold: 0.4, deityHatGold: 0.5, throne: 0.2, lion: 0.2, cloudA: 0.12, cloudB: 0.12, cloudC: 0.12, dragonHead: 0.5,
};

const shapeOf = (spec) => blend(spec.parts.map(([f, , k = 0]) => [f, k]));
/** Pieces of the statue shade each other: the hat darkens the hair, the beard darkens the robe. */
const NEIGHBOURS = ['deityRobe', 'deityFace', 'deityHair', 'deityHat', 'throne'];
const within = (spec) => {
  const f = shapeOf(spec), { lo, hi } = spec;
  return (x, y, z) => {
    const away = Math.hypot(Math.max(lo[0] - x, 0, x - hi[0]), Math.max(lo[1] - y, 0, y - hi[1]), Math.max(lo[2] - z, 0, z - hi[2]));
    return away > 0.05 ? away + 0.02 : f(x, y, z);
  };
};

function occlusion(name, spec, position, normal) {
  const shapes = [within(spec), ...(name.startsWith('deity') || name === 'throne' ? NEIGHBOURS.filter((n) => n !== name).map((n) => within(SCULPTURES[n]())) : [])];
  const size = Math.max(...[0, 1, 2].map((k) => spec.hi[k] - spec.lo[k]));
  const steps = [0.008, 0.022, 0.05, 0.11].map((s) => s * Math.max(1, size / 2.2));
  const ao = new Float32Array(position.length / 3);
  for (let i = 0; i < ao.length; i += 1) {
    const [x, y, z] = position.subarray(i * 3, i * 3 + 3), [nx, ny, nz] = normal.subarray(i * 3, i * 3 + 3);
    let open = 1;
    for (const h of steps) {
      let d = h;
      for (const f of shapes) d = Math.min(d, f(x + nx * h, y + ny * h, z + nz * h));
      open -= 0.27 * Math.max(0, 1 - Math.max(0, d) / h);
    }
    ao[i] = Math.max(0.06, open);
  }
  return ao;
}

function pack(name) {
  const spec = SCULPTURES[name]();
  const mesh = sculpt(spec);
  const count = mesh.position.length / 3;
  const extra = new Float32Array(count * 6); // keep silhouettes, shading and paint borders
  for (let i = 0; i < count; i += 1) for (let k = 0; k < 3; k += 1) {
    extra[i * 6 + k] = mesh.normal[i * 3 + k];
    extra[i * 6 + 3 + k] = mesh.color[i * 3 + k];
  }
  const goal = Math.floor((mesh.index.length / 3) * (TARGET[name] ?? 0.4)) * 3;
  const [index] = MeshoptSimplifier.simplifyWithAttributes(mesh.index, mesh.position, 3, extra, 6, [0.35, 0.35, 0.35, 0.6, 0.6, 0.6], null, goal, 0.0035, []);
  const [remap, kept] = MeshoptSimplifier.compactMesh(index);
  const keep = (from) => {
    const to = new Float32Array(kept * 3);
    for (let i = 0; i < count; i += 1) if (remap[i] !== 0xffffffff) to.set(from.subarray(i * 3, i * 3 + 3), remap[i] * 3);
    return to;
  };
  const position = keep(mesh.position), normal = keep(mesh.normal);
  return { name, ...packMesh({ position, normal, color: keep(mesh.color), surf: keep(mesh.surf), ao: occlusion(name, spec, position, normal), index }), before: mesh.index.length / 3 };
}

if (isMainThread) {
  mkdirSync(OUT, { recursive: true });
  const listPath = `${OUT}index.json`;
  const old = existsSync(listPath) ? JSON.parse(readFileSync(listPath, 'utf8')) : {};
  const wanted = process.argv.slice(2);
  const queue = Object.keys(SCULPTURES).filter((n) => !wanted.length || wanted.includes(n));
  const list = Object.fromEntries(Object.entries(old).filter(([n]) => n in SCULPTURES));
  const total = queue.length;
  await Promise.all(Array.from({ length: Math.min(total, availableParallelism() - 1) }, () => new Promise((done, fail) => {
    const worker = new Worker(fileURLToPath(import.meta.url));
    const next = () => (queue.length ? worker.postMessage(queue.shift()) : worker.terminate().then(done));
    worker.on('error', fail);
    worker.on('message', ({ name, info, bytes, before, ms }) => {
      writeFileSync(`${OUT}${name}.bin`, gzipSync(bytes, { level: 9 }));
      list[name] = info;
      console.log(`${name.padEnd(15)} ${(before / 1000).toFixed(0)}k -> ${(info.indices / 3000).toFixed(0)}k triangles, ${(bytes.length / 1024).toFixed(0)} KB, ${(ms / 1000).toFixed(1)} s`);
      next();
    });
    next();
  })));
  writeFileSync(listPath, `${JSON.stringify(Object.fromEntries(Object.keys(SCULPTURES).map((n) => [n, list[n]])))}\n`);
  console.log(`total ${(Object.keys(list).reduce((s, n) => s + statSync(`${OUT}${n}.bin`).size, 0) / 1048576).toFixed(1)} MB`);
} else {
  await MeshoptSimplifier.ready;
  parentPort.on('message', (name) => { const t = performance.now(); parentPort.postMessage({ ...pack(name), ms: performance.now() - t }); });
}
