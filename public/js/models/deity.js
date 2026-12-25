import * as THREE from 'three';
import { surface } from '../core/surface.js';

export const DEITY_PARTS = ['deityFace', 'deityEyes', 'deityHands', 'deityHair', 'deityHat', 'deityHatGold', 'deityRobe', 'deityGold', 'deityTreasures'];

/** The seated God of Wealth, 2.7 m tall, facing +Z. options go to the material (used by the giant in the sky). */
export function createDeity(meshes, options = {}) {
  const group = new THREE.Group();
  const paint = surface({ detail: 2.4, ...options, key: options.key ?? 'deity' });
  const robe = surface({ detail: 2.4, ...options, cloth: true, key: options.key ?? 'deity' });
  for (const name of DEITY_PARTS) {
    const mesh = new THREE.Mesh(meshes[name], name === 'deityRobe' ? robe : paint);
    mesh.name = name;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
