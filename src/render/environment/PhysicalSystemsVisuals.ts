import * as THREE from 'three';
import type { RealityMode } from '../../reality/RealityTypes';
import { PHYSICAL_TERMINAL_DEFINITIONS } from '../../world/PhysicalSystemsManager';
import type { PhysicalTerminalDefinition } from '../../world/PhysicalSystemsTypes';

interface TerminalVisualHandle {
  readonly id: string;
  readonly root: THREE.Group;
  readonly screenMesh: THREE.Mesh;
  readonly indicatorMesh: THREE.Mesh;
}

/**
 * Physically grounded industrial Rendered-Mode Control Terminals across all
 * five AETHERION sectors. Solid and brightly legible in Rendered Mode;
 * hidden/de-emphasized in Diagnostic Mode to visually reinforce that physical
 * hardware switches require Rendered reality.
 */
export class PhysicalSystemsVisuals {
  readonly group = new THREE.Group();

  private readonly handles: TerminalVisualHandle[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly standbyScreenMat: THREE.MeshStandardMaterial;
  private readonly activeScreenMat: THREE.MeshStandardMaterial;
  private readonly standbyLedMat: THREE.MeshStandardMaterial;
  private readonly activeLedMat: THREE.MeshStandardMaterial;
  private disposed = false;

  constructor(
    definitions: readonly PhysicalTerminalDefinition[] = PHYSICAL_TERMINAL_DEFINITIONS,
  ) {
    this.group.name = 'aetherion-physical-control-terminals';

    const pedestalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5663, roughness: 0.46, metalness: 0.58 }),
    );
    const housingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e9f0, roughness: 0.38, metalness: 0.14 }),
    );
    const trimMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2a333d, roughness: 0.56, metalness: 0.45 }),
    );

    this.standbyScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe8b95a,
        emissive: 0xc98a22,
        emissiveIntensity: 0.72,
        roughness: 0.25,
      }),
    );
    this.activeScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x74e5c8,
        emissive: 0x2ca889,
        emissiveIntensity: 0.85,
        roughness: 0.22,
      }),
    );
    this.standbyLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4c564,
        emissive: 0xd69324,
        emissiveIntensity: 0.95,
      }),
    );
    this.activeLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7ef2d4,
        emissive: 0x35be9a,
        emissiveIntensity: 1.0,
      }),
    );

    const baseGeo = this.trackGeo(new THREE.BoxGeometry(0.76, 1.05, 0.48));
    const consoleTopGeo = this.trackGeo(new THREE.BoxGeometry(0.84, 0.36, 0.42));
    const bezelGeo = this.trackGeo(new THREE.BoxGeometry(0.68, 0.26, 0.04));
    const screenGeo = this.trackGeo(new THREE.PlaneGeometry(0.6, 0.2));
    const ledGeo = this.trackGeo(new THREE.BoxGeometry(0.54, 0.045, 0.04));

    for (const def of definitions) {
      const root = new THREE.Group();
      root.name = `physical-terminal-${def.id}`;
      root.position.set(def.position.x, def.position.y, def.position.z);
      root.rotation.y = def.facingYawRad;

      const base = new THREE.Mesh(baseGeo, pedestalMat);
      base.position.y = 0.525;
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const top = new THREE.Mesh(consoleTopGeo, housingMat);
      top.position.set(0, 1.18, -0.02);
      top.rotation.x = -0.35;
      top.castShadow = true;
      root.add(top);

      const bezel = new THREE.Mesh(bezelGeo, trimMat);
      bezel.position.set(0, 1.24, 0.16);
      bezel.rotation.x = -0.35;
      root.add(bezel);

      const screenMesh = new THREE.Mesh(screenGeo, this.standbyScreenMat);
      screenMesh.position.set(0, 1.25, 0.184);
      screenMesh.rotation.x = -0.35;
      root.add(screenMesh);

      const indicatorMesh = new THREE.Mesh(ledGeo, this.standbyLedMat);
      indicatorMesh.position.set(0, 0.94, 0.25);
      root.add(indicatorMesh);

      this.group.add(root);
      this.handles.push({ id: def.id, root, screenMesh, indicatorMesh });
    }
  }

  update(currentReality: RealityMode, isActivated: (terminalId: string) => boolean): void {
    if (this.disposed) return;
    const inRendered = currentReality === 'RENDERED';
    for (const handle of this.handles) {
      handle.root.visible = inRendered;
      const active = isActivated(handle.id);
      handle.screenMesh.material = active ? this.activeScreenMat : this.standbyScreenMat;
      handle.indicatorMesh.material = active ? this.activeLedMat : this.standbyLedMat;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.clear();
    for (const geo of this.geometries) geo.dispose();
    this.geometries.length = 0;
    for (const mat of this.materials) mat.dispose();
    this.materials.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }
}
