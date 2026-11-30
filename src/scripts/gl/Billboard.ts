import * as THREE from 'three';
import { groundAt } from './landscape';
import { site } from '../../site';

/**
 * The Site of the Day certificate, standing on the hillside to the right of the entrance view: a printed poster on a
 * small timber sign. Hovering lifts its glow; clicking opens the award page (World.click). It is part of the
 * exterior set, so it leaves with the castle when the camera goes inside.
 */

const W = 0.64, H = 0.94, LEG = 0.34;
const AWARD = site.awards[0];

export class Billboard {
  group = new THREE.Group();
  /** the clickable poster */
  panel: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>;
  materials: THREE.MeshStandardMaterial[] = [];
  href = AWARD?.href ?? '';
  hovered = false;
  private glow = 0;

  constructor(tall: boolean, cam: THREE.Vector3) {
    // right of the path, in the entrance frame; a portrait screen stands it further in
    const x = tall ? 1.0 : 1.7, z = tall ? 4.3 : 3.3;
    const y = groundAt(x, z);
    this.group.position.set(x, y, z);
    this.group.rotation.y = Math.atan2(cam.x - x, cam.z - z) - 0.18; // faces the entrance camera, a touch inward
    this.group.scale.setScalar(tall ? 1.15 : 0.82);

    const wood = new THREE.MeshStandardMaterial({ color: '#2b2118', roughness: 0.9 });
    const tex = new THREE.TextureLoader().load('/media/awards/orpetron/sotd-poster.webp');
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const print = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.22 });
    this.materials.push(wood, print);

    const top = LEG + H + 0.06;
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.05, top + 0.1, 0.05), wood);
      post.position.set(sx * (W / 2 + 0.03), (top - 0.1) / 2, -0.03);
      post.castShadow = true;
      this.group.add(post);
    }
    const frame = new THREE.Mesh(new THREE.BoxGeometry(W + 0.08, H + 0.08, 0.04), wood);
    frame.position.set(0, LEG + H / 2, -0.01);
    frame.castShadow = true;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, 0.04, 0.1), wood);
    cap.position.set(0, top, -0.01);
    this.group.add(frame, cap);

    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(W, H), print);
    this.panel.position.set(0, LEG + H / 2, 0.015);
    this.panel.name = 'sotd_billboard';
    this.group.add(this.panel);
  }

  update(dt: number) {
    this.glow += ((this.hovered ? 1 : 0) - this.glow) * Math.min(1, dt * 8);
    this.panel.material.emissiveIntensity = 0.22 + 0.4 * this.glow;
    this.panel.scale.setScalar(1 + 0.03 * this.glow);
  }
}
