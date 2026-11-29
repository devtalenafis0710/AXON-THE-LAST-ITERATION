import * as THREE from 'three';
import type { RecoveryStationDefinition } from '../../healing/HealingTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';

interface StationVisualEntry {
  readonly id: string;
  readonly root: THREE.Group;
  readonly indicatorMat: THREE.MeshStandardMaterial;
  readonly screenMat: THREE.MeshStandardMaterial;
  pulseTimer: number;
}

/**
 * Physically grounded industrial medical recovery kiosk visuals for AETHERION
 * Recovery Stations. Uses matte white ceramic housing, dark rubber plinth,
 * brushed stainless framing, translucent glass display bezel, and restrained
 * clinical emerald/white status lighting (no neon glare).
 */
export class RecoveryStationVisuals {
  readonly group = new THREE.Group();

  private readonly entries = new Map<string, StationVisualEntry>();
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];

  constructor(
    definitions: readonly RecoveryStationDefinition[],
    realityRegistry: RealityRenderRegistry,
  ) {
    this.group.name = 'aetherion-recovery-stations';

    const ceramicMat = new THREE.MeshStandardMaterial({
      color: 0xd9e1e8,
      roughness: 0.42,
      metalness: 0.12,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x7e8a96,
      roughness: 0.34,
      metalness: 0.72,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x2d343b,
      roughness: 0.88,
      metalness: 0.08,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xcfe4f0,
      roughness: 0.14,
      metalness: 0.1,
      transparent: true,
      opacity: 0.42,
    });
    this.sharedMaterials.push(ceramicMat, steelMat, rubberMat, glassMat);

    const plinthGeo = new THREE.BoxGeometry(0.84, 0.14, 0.56);
    const bodyGeo = new THREE.BoxGeometry(0.72, 1.56, 0.42);
    const hoodGeo = new THREE.BoxGeometry(0.76, 0.16, 0.48);
    const sideRailGeo = new THREE.BoxGeometry(0.06, 1.48, 0.46);
    const screenGeo = new THREE.BoxGeometry(0.46, 0.44, 0.03);
    const glassGeo = new THREE.BoxGeometry(0.5, 0.48, 0.02);
    const crossHGeo = new THREE.BoxGeometry(0.18, 0.05, 0.02);
    const crossVGeo = new THREE.BoxGeometry(0.05, 0.18, 0.02);
    const handleGeo = new THREE.BoxGeometry(0.32, 0.06, 0.08);
    this.sharedGeometries.push(
      plinthGeo,
      bodyGeo,
      hoodGeo,
      sideRailGeo,
      screenGeo,
      glassGeo,
      crossHGeo,
      crossVGeo,
      handleGeo,
    );

    for (const def of definitions) {
      const root = new THREE.Group();
      root.name = `recovery-station-${def.id}`;
      root.position.set(def.position.x, def.position.y, def.position.z);
      root.rotation.y = def.facingYawRad;

      const plinth = new THREE.Mesh(plinthGeo, rubberMat);
      plinth.position.y = 0.07;
      root.add(plinth);

      const body = new THREE.Mesh(bodyGeo, ceramicMat);
      body.position.y = 0.92;
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      const hood = new THREE.Mesh(hoodGeo, steelMat);
      hood.position.y = 1.76;
      root.add(hood);

      const railLeft = new THREE.Mesh(sideRailGeo, steelMat);
      railLeft.position.set(-0.36, 0.92, 0);
      root.add(railLeft);

      const railRight = new THREE.Mesh(sideRailGeo, steelMat);
      railRight.position.set(0.36, 0.92, 0);
      root.add(railRight);

      const screenMat = new THREE.MeshStandardMaterial({
        color: 0x20323c,
        emissive: 0x3ba88b,
        emissiveIntensity: 0.42,
        roughness: 0.25,
        metalness: 0.15,
      });
      const indicatorMat = new THREE.MeshStandardMaterial({
        color: 0xedf6f4,
        emissive: 0x54d4ad,
        emissiveIntensity: 0.62,
        roughness: 0.3,
        metalness: 0.1,
      });
      this.sharedMaterials.push(screenMat, indicatorMat);

      const screen = new THREE.Mesh(screenGeo, screenMat);
      screen.position.set(0, 1.32, 0.215);
      root.add(screen);

      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(0, 1.32, 0.235);
      root.add(glass);

      const crossH = new THREE.Mesh(crossHGeo, indicatorMat);
      crossH.position.set(0, 1.32, 0.236);
      root.add(crossH);

      const crossV = new THREE.Mesh(crossVGeo, indicatorMat);
      crossV.position.set(0, 1.32, 0.236);
      root.add(crossV);

      const dockHandle = new THREE.Mesh(handleGeo, steelMat);
      dockHandle.position.set(0, 0.88, 0.23);
      root.add(dockHandle);

      realityRegistry.register({
        id: `recovery-station-visual-${def.id}`,
        object: root,
        visibility: 'BOTH',
      });

      this.group.add(root);
      this.entries.set(def.id, {
        id: def.id,
        root,
        indicatorMat,
        screenMat,
        pulseTimer: 0,
      });
    }
  }

  /** Trigger a brief clinical confirmation pulse when a station refills charges. */
  triggerRefillFeedback(stationId: string): void {
    const entry = this.entries.get(stationId);
    if (entry) {
      entry.pulseTimer = 0.65;
    }
  }

  /** Update subtle clinical status coloration without noisy constant flashing. */
  update(dt: number, chargesFull: boolean, isBossActive: boolean): void {
    for (const entry of this.entries.values()) {
      if (entry.pulseTimer > 0) {
        entry.pulseTimer = Math.max(0, entry.pulseTimer - dt);
      }

      const boost = entry.pulseTimer > 0 ? (entry.pulseTimer / 0.65) * 0.45 : 0;
      if (isBossActive) {
        entry.indicatorMat.emissive.setHex(0xc98a3b);
        entry.indicatorMat.emissiveIntensity = 0.42;
        entry.screenMat.emissive.setHex(0x6b4b22);
        entry.screenMat.emissiveIntensity = 0.25;
      } else if (chargesFull) {
        entry.indicatorMat.emissive.setHex(0x8aa8b8);
        entry.indicatorMat.emissiveIntensity = 0.35 + boost;
        entry.screenMat.emissive.setHex(0x3a5464);
        entry.screenMat.emissiveIntensity = 0.25 + boost * 0.4;
      } else {
        entry.indicatorMat.emissive.setHex(0x54d4ad);
        entry.indicatorMat.emissiveIntensity = 0.58 + boost;
        entry.screenMat.emissive.setHex(0x2f8a74);
        entry.screenMat.emissiveIntensity = 0.36 + boost * 0.4;
      }
    }
  }

  dispose(): void {
    for (const geo of this.sharedGeometries) {
      geo.dispose();
    }
    for (const mat of this.sharedMaterials) {
      mat.dispose();
    }
    this.sharedGeometries.length = 0;
    this.sharedMaterials.length = 0;
    this.entries.clear();
  }
}
