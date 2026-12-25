import * as THREE from 'three';

const unzip = (body) => new Response(body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();

/** Reads the meshes written by tools/pack.mjs (gzipped files). onProgress gets a 0..1 share of the bytes. */
export async function loadMeshes(folder, names, onProgress = () => {}) {
  const list = await (await fetch(`${folder}/index.json`)).json();
  const wanted = names ?? Object.keys(list);
  const size = (i) => i.vertices * (16 + (i.light ? 4 : 0) + (i.uvLo ? 4 : 0)) + i.indices * (i.wide ? 4 : 2);
  const total = wanted.reduce((s, n) => s + size(list[n]), 0);
  let got = 0;
  return Object.fromEntries(await Promise.all(wanted.map(async (name) => {
    const response = await fetch(`${folder}/${name}.bin`);
    if (!response.ok) throw new Error(`讀不到模型 ${name}`);
    const buffer = await unzip(response.body);
    got += buffer.byteLength;
    onProgress(got / total);
    return [name, toGeometry(buffer, list[name])];
  })));
}

function toGeometry(buffer, { vertices: n, indices, wide, lo, hi, light, uvLo }) {
  let at = 0;
  const take = (Type, count) => { const a = new Type(buffer, at, count); at += a.byteLength; return a; };
  const a = take(Uint16Array, n * 4), b = take(Int8Array, n * 4), c = take(Uint8Array, n * 4);
  const d = light ? take(Uint8Array, n * 4) : null, t = uvLo ? take(Uint16Array, n * 2) : null;
  const index = take(wide ? Uint32Array : Uint16Array, indices);
  const position = new Float32Array(n * 3), surf = new Uint8Array(n * 4);
  for (let i = 0; i < n; i += 1) {
    for (let k = 0; k < 3; k += 1) position[i * 3 + k] = lo[k] + (a[i * 4 + k] / 65535) * (hi[k] - lo[k]);
    surf[i * 4] = a[i * 4 + 3] & 255;
    surf[i * 4 + 1] = c[i * 4 + 3];
    surf[i * 4 + 2] = a[i * 4 + 3] >> 8;
    surf[i * 4 + 3] = Math.max(0, b[i * 4 + 3]) * 2;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(b, 4, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(c, 4, true));
  geometry.setAttribute('surf', new THREE.BufferAttribute(surf, 4, true));
  if (d) geometry.setAttribute('light', new THREE.BufferAttribute(d, 4, true));
  if (t) {
    const uv = new Float32Array(n * 2);
    for (let i = 0; i < n * 2; i += 1) uv[i] = uvLo[i % 2] + t[i] / 512;
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  return geometry;
}
