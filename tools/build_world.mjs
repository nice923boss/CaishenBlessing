// Builds the temple and bakes the light of every lantern into it (direct light, then two bounces), on all processor cores.
// Run again after changing tools/world/* or public/js/world/layout.js:  node tools/build_world.mjs [--draft]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import * as THREE from 'three';
import { MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { MeshBVH } from 'three-mesh-bvh';
import { DEITY } from '../public/js/world/layout.js';
import { packMesh, unpackMesh } from './pack.mjs';
import { Kit, at, tessellate } from './world/kit.mjs';
import { buildCourt } from './world/court.mjs';
import { buildHall } from './world/hall.mjs';
import { LAMPS, MOON, skyLight } from './world/lamps.mjs';

const path = (p) => fileURLToPath(new URL(p, import.meta.url));
const BLOCK = 256;
if (isMainThread) await main(); else work();

function sculpture(name, share) {
  const info = JSON.parse(readFileSync(path('../public/models/index.json')))[name];
  const mesh = unpackMesh(gunzipSync(readFileSync(path(`../public/models/${name}.bin`))), info);
  const [index] = MeshoptSimplifier.simplify(mesh.index, mesh.position, 3, Math.floor((mesh.index.length * share) / 3) * 3, 0.02);
  const [remap, kept] = MeshoptSimplifier.compactMesh(index);
  const keep = (from) => { const to = new Float32Array(kept * 3); for (let i = 0; i < remap.length; i += 1) if (remap[i] !== 0xffffffff) to.set(from.subarray(i * 3, i * 3 + 3), remap[i] * 3); return to; };
  return { position: keep(mesh.position), normal: keep(mesh.normal), color: keep(mesh.color), surf: keep(mesh.surf), index };
}

async function main() {
  const started = performance.now(), clock = () => `${((performance.now() - started) / 1000).toFixed(1)}s`;
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const kit = new Kit();
  buildHall(kit);
  buildCourt(kit, sculpture('lion', 0.4));
  const areas = [...kit.areas].map(([name, area]) => [name, tessellate(area)]);
  const statue = new Kit().area('statue'); // only casts shadows and colour
  for (const [name, share] of [['throne', 0.1], ['deityRobe', 0.1], ['deityGold', 0.05], ['deityHat', 0.1], ['deityFace', 0.1]]) statue.raw(sculpture(name, share), at(0, DEITY.y, DEITY.z, 0, 0, 0, DEITY.scale));
  const all = [...areas, ['statue', statue.areas.get('statue')]];

  const vertices = all.reduce((s, [, a]) => s + a.position.length / 3, 0), corners = all.reduce((s, [, a]) => s + a.index.length, 0);
  const share = (Type, n) => new Type(new SharedArrayBuffer(n * Type.BYTES_PER_ELEMENT));
  const data = { position: share(Float32Array, vertices * 3), normal: share(Float32Array, vertices * 3), color: share(Float32Array, vertices * 3), index: share(Uint32Array, corners),
    direct: share(Float32Array, vertices * 3), bounce: share(Float32Array, vertices * 3), out: share(Float32Array, vertices * 3), ao: share(Float32Array, vertices), next: share(Int32Array, 1) };
  let v = 0, i = 0;
  const ranges = {};
  for (const [name, a] of all) {
    ranges[name] = v;
    for (const key of ['position', 'normal', 'color']) data[key].set(a[key], v * 3);
    for (const k of a.index) data.index[i++] = k + v;
    v += a.position.length / 3;
  }
  console.log(`${clock()} built: ${vertices} vertices, ${corners / 3} triangles`);
  const bvh = MeshBVH.serialize(new MeshBVH(geometryOf(data), { indirect: true, useSharedArrayBuffer: true }), { cloneBuffers: false });
  const draft = process.argv.includes('--draft');
  const threads = Math.max(1, availableParallelism() - 4);
  const crew = Array.from({ length: threads }, () => new Worker(new URL(import.meta.url), { workerData: { data, bvh: { roots: bvh.roots, indirectBuffer: bvh.indirectBuffer }, vertices } }));
  const pass = async (job) => {
    data.next[0] = 0;
    await Promise.all(crew.map((w) => new Promise((done, fail) => { w.once('message', done); w.once('error', fail); w.postMessage(job); })));
    console.log(`${clock()} ${job.kind} done`);
  };
  const near = neighbours(data.index, vertices);
  const settle = () => { mend(data, near); for (let n = 0; n < 2; n += 1) soften(data.bounce, near); };
  const emit = () => { for (let k = 0; k < vertices * 3; k += 1) data.out[k] = (data.direct[k] + data.bounce[k]) * data.color[k]; };
  await pass({ kind: 'direct', rays: draft ? 3 : 8 }); emit();
  await pass({ kind: 'bounce', rays: draft ? 24 : 80 }); settle(); emit();
  if (!draft) { await pass({ kind: 'bounce', rays: 220 }); settle(); }
  crew.forEach((w) => w.terminate());

  const folder = path('../public/world/');
  rmSync(folder, { recursive: true, force: true }); mkdirSync(folder, { recursive: true });
  const list = {};
  let size = 0, peak = 0;
  for (const [name, a] of areas) {
    const from = ranges[name], n = a.position.length / 3;
    const light = Float32Array.from({ length: n * 3 }, (_, k) => data.direct[from * 3 + k] + data.bounce[from * 3 + k]);
    for (const l of light) peak = Math.max(peak, l);
    const slim = reduce({ ...a, light, ao: data.ao.subarray(from, from + n) });
    const { info, bytes } = packMesh(slim);
    writeFileSync(`${folder}${name}.bin`, gzipSync(bytes, { level: 9 }));
    list[name] = info; size += bytes.length;
    console.log(name.padEnd(10), `${n} -> ${info.vertices} vertices`.padEnd(28), `${a.index.length / 3} -> ${info.indices / 3} triangles`.padEnd(32), `light ${(light.reduce((s, l) => s + l, 0) / light.length).toFixed(2)}`);
  }
  writeFileSync(`${folder}index.json`, JSON.stringify(list));
  console.log(`${clock()} ${(size / 1e6).toFixed(1)} MB, brightest ${peak.toFixed(1)}`);
}

/** Drops triangles that carry neither shape nor a change of light, and orders the rest for the graphics card. */
function reduce({ position, normal, color, surf, light, ao, index }) {
  const n = position.length / 3, width = 10, extra = new Float32Array(n * width);
  for (let v = 0; v < n; v += 1) for (let c = 0; c < 3; c += 1) {
    extra[v * width + c] = normal[v * 3 + c]; extra[v * width + 3 + c] = Math.sqrt(color[v * 3 + c]); extra[v * width + 6 + c] = Math.sqrt(light[v * 3 + c]);
    extra[v * width + 9] = ao[v];
  }
  const [index2] = MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(index), Float32Array.from(position), 3, extra, width, [0.02, 0.02, 0.02, 0.05, 0.05, 0.05, 0.1, 0.1, 0.1, 0.04], null, 0, 0.004, ['ErrorAbsolute']);
  const [order, count] = MeshoptEncoder.reorderMesh(index2, true, true);
  const keep = (from, w) => { const to = new Float32Array(count * w); for (let v = 0; v < n; v += 1) if (order[v] !== 0xffffffff) for (let c = 0; c < w; c += 1) to[order[v] * w + c] = from[v * w + c]; return to; };
  return { position: keep(position, 3), normal: keep(normal, 3), color: keep(color, 3), surf: keep(surf, 3), light: keep(light, 3), ao: keep(ao, 1), index: index2 };
}

function geometryOf(data) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(data.position, 3));
  g.setIndex(new THREE.BufferAttribute(data.index, 1));
  return g;
}

function neighbours(index, count) {
  const start = new Uint32Array(count + 1), list = new Uint32Array(index.length * 2);
  for (const i of index) start[i + 1] += 2;
  for (let i = 0; i < count; i += 1) start[i + 1] += start[i];
  const fill = start.slice();
  for (let t = 0; t < index.length; t += 3) for (let k = 0; k < 3; k += 1) { const a = index[t + k]; list[fill[a]++] = index[t + ((k + 1) % 3)]; list[fill[a]++] = index[t + ((k + 2) % 3)]; }
  return { start, list };
}
/** Vertices buried in other pieces (ao < 0) take the light of their open neighbours. */
function mend({ bounce, direct, ao }, { start, list }) {
  for (let round = 0; round < 6; round += 1) {
    const found = [];
    for (let v = 0; v < ao.length; v += 1) {
      if (ao[v] >= 0) continue;
      const sum = [0, 0, 0, 0, 0, 0, 0]; let n = 0;
      for (let k = start[v]; k < start[v + 1]; k += 1) { const u = list[k]; if (ao[u] < 0) continue; n += 1; for (let c = 0; c < 3; c += 1) { sum[c] += bounce[u * 3 + c]; sum[c + 3] += direct[u * 3 + c]; } sum[6] += ao[u]; }
      if (n) found.push([v, sum.map((s) => s / n)]);
    }
    for (const [v, s] of found) { bounce.set(s.slice(0, 3), v * 3); direct.set(s.slice(3, 6), v * 3); ao[v] = s[6]; }
    if (!found.length) break;
  }
  for (let v = 0; v < ao.length; v += 1) if (ao[v] < 0) ao[v] = 0.1;
}
function soften(values, { start, list }) {
  const from = values.slice();
  for (let v = 0; v < start.length - 1; v += 1) {
    const n = start[v + 1] - start[v];
    if (!n) continue;
    for (let c = 0; c < 3; c += 1) { let s = 0; for (let k = start[v]; k < start[v + 1]; k += 1) s += from[list[k] * 3 + c]; values[v * 3 + c] = from[v * 3 + c] * 0.4 + (s / n) * 0.6; }
  }
}

function work() {
  const { data, bvh: { roots, indirectBuffer }, vertices } = workerData;
  const bvh = MeshBVH.deserialize({ roots, indirectBuffer, index: null, version: 1 }, geometryOf(data), { setIndex: false });
  const { position: P, normal: N, index: I, direct, bounce, out, ao, next } = data;
  const ray = new THREE.Ray(), away = 0.012;
  const lamps = LAMPS.map((l) => ({ ...l, aim: l.aim && new THREE.Vector3(...l.aim).normalize().toArray() }));
  const moon = new THREE.Vector3(...MOON.to).normalize();
  const random = (() => { let s = 1; return { seed: (v) => { s = (v * 2654435761) >>> 0 || 1; }, next: () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; } }; })();
  const blocked = (far) => { const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); return hit !== null && hit !== undefined && hit.distance < far; };

  function shine(v, sharp) {
    const p = P.subarray(v * 3, v * 3 + 3), n = N.subarray(v * 3, v * 3 + 3), sum = [0, 0, 0];
    random.seed(v + 1);
    for (const l of lamps) {
      const d = [l.at[0] - p[0], l.at[1] - p[1], l.at[2] - p[2]], dd = d[0] ** 2 + d[1] ** 2 + d[2] ** 2, dist = Math.sqrt(dd) || 1e-6;
      const facing = (n[0] * d[0] + n[1] * d[1] + n[2] * d[2]) / dist, wrap = Math.min(0.6, l.radius / dist); // a large lamp still reaches past the edge
      const cos = (facing + wrap * 0.5) / (1 + wrap * 0.5);
      if (cos <= 0) continue;
      let power = cos / (dd + l.radius ** 2);
      if (l.facing) power *= Math.max(0, -(l.facing[0] * d[0] + l.facing[1] * d[1] + l.facing[2] * d[2]) / dist);
      if (l.aim) { const a = -(l.aim[0] * d[0] + l.aim[1] * d[1] + l.aim[2] * d[2]) / dist; power *= THREE.MathUtils.smoothstep(a, 0.3, 0.85); }
      const level = power * Math.max(...l.rgb);
      if (level < 0.004) continue;
      const shots = level > 0.06 ? sharp : 2;
      let open = 0;
      for (let s = 0; s < shots; s += 1) {
        const a = Math.acos(1 - 2 * ((s + random.next()) / shots)), b = random.next() * Math.PI * 2, r = l.radius * 0.6;
        const x = d[0] + r * Math.sin(a) * Math.cos(b), y = d[1] + r * Math.cos(a), z = d[2] + r * Math.sin(a) * Math.sin(b), far = Math.hypot(x, y, z);
        ray.origin.set(p[0] + n[0] * away, p[1] + n[1] * away, p[2] + n[2] * away); ray.direction.set(x / far, y / far, z / far);
        if (!blocked(far - (l.skip ?? 0.06))) open += 1;
      }
      for (let c = 0; c < 3; c += 1) sum[c] += (l.rgb[c] * power * open) / shots;
    }
    const cos = n[0] * moon.x + n[1] * moon.y + n[2] * moon.z;
    if (cos > 0) {
      ray.origin.set(p[0] + n[0] * away, p[1] + n[1] * away, p[2] + n[2] * away); ray.direction.copy(moon);
      if (!blocked(200)) for (let c = 0; c < 3; c += 1) sum[c] += MOON.rgb[c] * cos;
    }
    direct.set(sum, v * 3);
  }

  function gather(v, rays) {
    const nx = N[v * 3], ny = N[v * 3 + 1], nz = N[v * 3 + 2], px = P[v * 3] + nx * away, py = P[v * 3 + 1] + ny * away, pz = P[v * 3 + 2] + nz * away;
    const sign = nz >= 0 ? 1 : -1, a = -1 / (sign + nz), b = nx * ny * a; // orthonormal basis around the normal
    const tx = 1 + sign * nx * nx * a, ty = sign * b, tz = -sign * nx, bx = b, by = sign + ny * ny * a, bz = -ny;
    random.seed(v + 77);
    const turn = random.next(), slide = random.next();
    let inside = 0, open = 0; const sum = [0, 0, 0];
    for (let i = 0; i < rays; i += 1) {
      const u = ((i + slide) / rays) % 1, w = (i * 0.61803398875 + turn) % 1, r = Math.sqrt(u), f = w * Math.PI * 2, x = r * Math.cos(f), y = r * Math.sin(f), z = Math.sqrt(1 - u);
      const dx = tx * x + bx * y + nx * z, dy = ty * x + by * y + ny * z, dz = tz * x + bz * y + nz * z;
      ray.origin.set(px, py, pz); ray.direction.set(dx, dy, dz);
      const hit = bvh.raycastFirst(ray, THREE.DoubleSide);
      if (!hit) { const s = skyLight(dy); sum[0] += s[0]; sum[1] += s[1]; sum[2] += s[2]; open += 1; continue; }
      const t = hit.faceIndex * 3, A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3;
      const e1x = P[B] - P[A], e1y = P[B + 1] - P[A + 1], e1z = P[B + 2] - P[A + 2], e2x = P[C] - P[A], e2y = P[C + 1] - P[A + 1], e2z = P[C + 2] - P[A + 2];
      const gx = e1y * e2z - e1z * e2y, gy = e1z * e2x - e1x * e2z, gz = e1x * e2y - e1y * e2x;
      if (gx * dx + gy * dy + gz * dz > 0) { if (hit.distance < 0.6) inside += 1; continue; }
      open += Math.min(1, hit.distance / 0.9);
      const qx = hit.point.x - P[A], qy = hit.point.y - P[A + 1], qz = hit.point.z - P[A + 2], d11 = e1x * e1x + e1y * e1y + e1z * e1z, d12 = e1x * e2x + e1y * e2y + e1z * e2z, d22 = e2x * e2x + e2y * e2y + e2z * e2z;
      const q1 = qx * e1x + qy * e1y + qz * e1z, q2 = qx * e2x + qy * e2y + qz * e2z, den = d11 * d22 - d12 * d12 || 1, s1 = (d22 * q1 - d12 * q2) / den, s2 = (d11 * q2 - d12 * q1) / den, s0 = 1 - s1 - s2;
      for (let c = 0; c < 3; c += 1) sum[c] += Math.max(0, out[A + c] * s0 + out[B + c] * s1 + out[C + c] * s2);
    }
    for (let c = 0; c < 3; c += 1) bounce[v * 3 + c] = sum[c] / rays;
    ao[v] = inside > rays * 0.3 ? -1 : open / rays;
  }

  parentPort.on('message', ({ kind, rays }) => {
    for (;;) {
      const from = Atomics.add(next, 0, BLOCK);
      if (from >= vertices) break;
      for (let v = from; v < Math.min(vertices, from + BLOCK); v += 1) if (kind === 'direct') shine(v, rays); else gather(v, rays);
    }
    parentPort.postMessage('done');
  });
}
