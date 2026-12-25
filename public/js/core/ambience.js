import * as THREE from 'three';

/** Reflections painted in code: rows of lamps and flames around a dark lacquered room, or a moonlit sky. */
function studio(kind) {
  const scene = new THREE.Scene();
  const add = (geometry, color, power, place) => {
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    place(mesh);
    scene.add(mesh);
  };
  const dome = (top, mid, low) => {
    const g = new THREE.SphereGeometry(20, 32, 24);
    const c = [], p = g.attributes.position, a = new THREE.Color();
    for (let i = 0; i < p.count; i += 1) {
      const h = p.getY(i) / 20;
      a.copy(mid).lerp(h > 0 ? top : low, Math.min(1, Math.abs(h) ** 0.7));
      c.push(a.r, a.g, a.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  };
  const col = (r, g, b) => new THREE.Color(r, g, b);
  if (kind === 'hall') {
    dome(col(0.05, 0.022, 0.016), col(0.13, 0.035, 0.016), col(0.075, 0.02, 0.01));
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2 + 0.26;
      add(new THREE.SphereGeometry(0.95, 16, 12), 0xff8a3a, 9, (m) => m.position.set(Math.sin(a) * 12, 6 + (i % 3) * 1.6, Math.cos(a) * 12));
      add(new THREE.BoxGeometry(0.7, 16, 0.5), 0x7a0d08, 0.5, (m) => { m.position.set(Math.sin(a + 0.26) * 14, 0, Math.cos(a + 0.26) * 14); m.lookAt(0, 0, 0); });
    }
    for (let i = 0; i < 22; i += 1) {
      const a = (i / 22) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.2, 10, 8), 0xffc070, 34, (m) => m.position.set(Math.sin(a) * 9, -2.6 + Math.sin(i * 2.4) * 0.8, Math.cos(a) * 9));
    }
    add(new THREE.PlaneGeometry(7, 5), 0xffdca6, 3.2, (m) => { m.position.set(-5, 11, 9); m.lookAt(0, 0, 0); });
    add(new THREE.PlaneGeometry(3, 9), 0x6fb2c4, 0.9, (m) => { m.position.set(13, 3, 6); m.lookAt(0, 0, 0); });
  } else {
    dome(col(0.02, 0.06, 0.11), col(0.17, 0.13, 0.12), col(0.42, 0.2, 0.07));
    add(new THREE.CircleGeometry(2.4, 32), 0xe9f3ff, 14, (m) => { m.position.set(-7, 12, 12); m.lookAt(0, 0, 0); });
    add(new THREE.CircleGeometry(3.6, 32), 0xffc873, 12, (m) => { m.position.set(4, 8, -16); m.lookAt(0, 0, 0); });
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      add(new THREE.SphereGeometry(0.55, 12, 8), 0xffa040, 12, (m) => m.position.set(Math.sin(a) * 13, -3 - (i % 3) * 2, Math.cos(a) * 13));
    }
    add(new THREE.PlaneGeometry(16, 2.4), 0xffe2b0, 2.4, (m) => { m.position.set(0, 3, 16); m.lookAt(0, 0, 0); });
  }
  return scene;
}

export function createAmbience(renderer) {
  const maker = new THREE.PMREMGenerator(renderer);
  const bake = (kind) => maker.fromScene(studio(kind), 0.012, 0.1, 60).texture;
  const out = { hall: bake('hall'), sky: bake('sky') };
  maker.dispose();
  return out;
}
