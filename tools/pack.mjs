// Vertex format shared by the baked sculptures and the baked temple. Reader: public/js/core/load.js
//   Uint16 x4  position, then metalness | glow << 8     Int8 x4  normal, ambient occlusion
//   Uint8  x4  colour (square root), roughness          Uint8 x4 baked light (square root of rgb / 8), only with `light`
//   Uint16 x2  uv in 1/512 steps from uvLo, only with `uv`
const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);

export function packMesh({ position, normal, color, surf, ao, light, uv, index }) {
  const count = position.length / 3;
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i += 1) { lo[i % 3] = Math.min(lo[i % 3], position[i]); hi[i % 3] = Math.max(hi[i % 3], position[i]); }
  const a = new Uint16Array(count * 4), b = new Int8Array(count * 4), c = new Uint8Array(count * 4);
  const d = light ? new Uint8Array(count * 4) : null, t = uv ? new Uint16Array(count * 2) : null;
  const uvLo = [0, 0];
  if (uv) for (let i = 0; i < uv.length; i += 1) uvLo[i % 2] = Math.min(uvLo[i % 2], Math.floor(uv[i]));
  for (let i = 0; i < count; i += 1) {
    for (let k = 0; k < 3; k += 1) {
      a[i * 4 + k] = Math.round(((position[i * 3 + k] - lo[k]) / (hi[k] - lo[k] || 1)) * 65535);
      b[i * 4 + k] = Math.round(normal[i * 3 + k] * 127);
      c[i * 4 + k] = byte(Math.sqrt(color[i * 3 + k]));
      if (d) d[i * 4 + k] = byte(Math.sqrt(light[i * 3 + k] / 8));
    }
    a[i * 4 + 3] = byte(surf[i * 3]) | (byte(surf[i * 3 + 2] / 4) << 8);
    b[i * 4 + 3] = Math.round((ao ? ao[i] : 1) * 127);
    c[i * 4 + 3] = byte(surf[i * 3 + 1]);
    if (t) { t[i * 2] = Math.round((uv[i * 2] - uvLo[0]) * 512); t[i * 2 + 1] = Math.round((uv[i * 2 + 1] - uvLo[1]) * 512); }
  }
  const wide = count > 65535;
  const parts = [a, b, c, d, t, wide ? new Uint32Array(index) : new Uint16Array(index)].filter(Boolean);
  return {
    info: { vertices: count, indices: index.length, wide, lo, hi, ...(light ? { light: true } : {}), ...(uv ? { uvLo } : {}) },
    bytes: Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.byteLength))),
  };
}

/** Reads one packed mesh back: plain arrays in the shape packMesh takes, without light and uv. */
export function unpackMesh(bytes, { vertices: n, indices, wide, lo, hi }) {
  const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), tail = indices * (wide ? 4 : 2);
  const a = new Uint16Array(buffer, 0, n * 4), b = new Int8Array(buffer, n * 8, n * 4), c = new Uint8Array(buffer, n * 12, n * 4);
  const index = new (wide ? Uint32Array : Uint16Array)(buffer.slice(buffer.byteLength - tail));
  const make = (f) => Float32Array.from({ length: n * 3 }, (_, i) => f(Math.floor(i / 3) * 4, i % 3));
  return {
    position: make((i, k) => lo[k] + (a[i + k] / 65535) * (hi[k] - lo[k])),
    normal: make((i, k) => b[i + k] / 127),
    color: make((i, k) => (c[i + k] / 255) ** 2),
    surf: make((i, k) => [(a[i + 3] & 255) / 255, c[i + 3] / 255, ((a[i + 3] >> 8) / 255) * 4][k]),
    index: Uint32Array.from(index),
  };
}
