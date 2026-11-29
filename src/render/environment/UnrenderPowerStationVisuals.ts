import * as THREE from 'three';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { UnrenderPowerStationDefinition, UnrenderSnapshot } from '../../reality/UnrenderTypes';

interface PowerStationVisualEntry {
  readonly id: string;
  readonly root: THREE.Group;
  readonly ringMat: THREE.MeshStandardMaterial;
  readonly barMat: THREE.MeshStandardMaterial;
  readonly fillBar: THREE.Mesh;
  pulseTimer: number;
}

/**
 * Physically grounded industrial energy charging kiosks for AETHERION Reality
 * Energy Terminals. Built with matte slate alloy framing, brushed titanium rails,
 * clear glass gauge window, and cobalt-cyan capacitor status bar (zero neon glare).
 */
export class UnrenderPowerStationVisuals {
  readonly group = new THREE.Group();

  private readonly entries = new Map<string, PowerStationVisualEntry>();
  private readonly sharedGeometries: THREE.BufferGeometry[] = [];
  private readonly sharedMaterials: THREE.Material[] = [];

  constructor(
    definitions: readonly UnrenderPowerStationDefinition[],
    realityRegistry: RealityRenderRegistry,
  ) {
    this.group.name = 'aetherion-unrender-power-stations';

    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x3b4856,
      roughness: 0.48,
      metalness: 0.35,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x8ea0b2,
      roughness: 0.32,
      metalness: 0.74,
    });
    const plinthMat = new THREE.MeshStandardMaterial({
      color: 0x222830,
      roughness: 0.85,
      metalness: 0.12,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xc2e5f5,
      roughness: 0.12,
      metalness: 0.12,
      transparent: true,
      opacity: 0.38,
    });
    this.sharedMaterials.push(chassisMat, trimMat, plinthMat, glassMat);

    const plinthGeo = new THREE.BoxGeometry(0.86, 0.14, 0.58);
    const bodyGeo = new THREE.BoxGeometry(0.68, 1.54, 0.42);
    const capGeo = new THREE.BoxGeometry(0.74, 0.14, 0.48);
    const railGeo = new THREE.BoxGeometry(0.06, 1.48, 0.46);
    const recessGeo = new THREE.BoxGeometry(0.42, 0.62, 0.04);
    const glassGeo = new THREE.BoxGeometry(0.46, 0.66, 0.02);
    const fillBarGeo = new THREE.BoxGeometry(0.28, 0.5, 0.03);
    const ringGeo = new THREE.TorusGeometry(0.14, 0.026, 8, 20);
    this.sharedGeometries.push(
      plinthGeo,
      bodyGeo,
      capGeo,
      railGeo,
      recessGeo,
      glassGeo,
      fillBarGeo,
      ringGeo,
    );

    for (const def of definitions) {
      const root = new THREE.Group();
      root.name = `unrender-power-station-${def.id}`;
      root.position.set(def.position.x, def.position.y, def.position.z);
      root.rotation.y = def.facingYawRadians;

      const plinth = new THREE.Mesh(plinthGeo, plinthMat);
      plinth.position.y = 0.07;
      root.add(plinth);

      const body = new THREE.Mesh(bodyGeo, chassisMat);
      body.position.y = 0.91;
      body.castShadow = true;
      body.receiveShadow = true;
      root.add(body);

      const cap = new THREE.Mesh(capGeo, trimMat);
      cap.position.y = 1.74;
      root.add(cap);

      const leftRail = new THREE.Mesh(railGeo, trimMat);
      leftRail.position.set(-0.34, 0.91, 0);
      root.add(leftRail);

      const rightRail = new THREE.Mesh(railGeo, trimMat);
      rightRail.position.set(0.34, 0.91, 0);
      root.add(rightRail);

      const bayRecess = new THREE.Mesh(recessGeo, plinthMat);
      bayRecess.position.set(0, 1.18, 0.21);
      root.add(bayRecess);

      const barMat = new THREE.MeshStandardMaterial({
        color: 0x6cd0ff,
        emissive: 0x3596d4,
        emissiveIntensity: 0.56,
        roughness: 0.28,
        metalness: 0.2,
      });
      const ringMat = new THREE.MeshStandardMaterial({
        color: 0xa6e5ff,
        emissive: 0x4fb4f0,
        emissiveIntensity: 0.62,
        roughness: 0.24,
        metalness: 0.25,
      });
      this.sharedMaterials.push(barMat, ringMat);

      const fillBar = new THREE.Mesh(fillBarGeo, barMat);
      fillBar.position.set(0, 1.18, 0.22);
      root.add(fillBar);

      const glass = new THREE.Mesh(glassGeo, glassMat);
      glass.position.set(0, 1.18, 0.24);
      root.add(glass);

      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.set(0, 0.68, 0.23);
      root.add(ring);

      realityRegistry.register({
        id: `unrender-station-visual-${def.id}`,
        object: root,
        visibility: 'RENDERED_ONLY',
      });

      this.group.add(root);
      this.entries.set(def.id, {
        id: def.id,
        root,
        ringMat,
        barMat,
        fillBar,
        pulseTimer: 0,
      });
    }
  }

  /** Trigger visual pulse when terminal completes a recharge cycle. */
  triggerRechargePulse(stationId: string): void {
    const entry = this.entries.get(stationId);
    if (entry) {
      entry.pulseTimer = 0.75;
    }
  }

  update(dt: number, snapshot: UnrenderSnapshot, isBossActive: boolean): void {
    for (const entry of this.entries.values()) {
      if (entry.pulseTimer > 0) {
        entry.pulseTimer = Math.max(0, entry.pulseTimer - dt);
      }

      const boost = entry.pulseTimer > 0 ? (entry.pulseTimer / 0.75) * 0.45 : 0;
      const isThisRecharging =
        snapshot.isRecharging && snapshot.activeRechargeStationId === entry.id;

      const gaugeFill = isThisRecharging
        ? Math.max(0.15, snapshot.rechargeProgress)
        : Math.max(0.18, snapshot.normalizedEnergy);
      entry.fillBar.scale.y = gaugeFill;

      if (isBossActive) {
        entry.barMat.emissive.setHex(0xb8762d);
        entry.barMat.emissiveIntensity = 0.36;
        entry.ringMat.emissive.setHex(0xb8762d);
        entry.ringMat.emissiveIntensity = 0.38;
      } else if (isThisRecharging) {
        entry.barMat.emissive.setHex(0x63d6ff);
        entry.barMat.emissiveIntensity = 0.92;
        entry.ringMat.emissive.setHex(0x96e7ff);
        entry.ringMat.emissiveIntensity = 0.88;
      } else if (snapshot.energy >= snapshot.maxEnergy - 1e-4) {
        entry.barMat.emissive.setHex(0x4b7c9c);
        entry.barMat.emissiveIntensity = 0.34 + boost;
        entry.ringMat.emissive.setHex(0x6497b8);
        entry.ringMat.emissiveIntensity = 0.36 + boost;
      } else {
        entry.barMat.emissive.setHex(0x3ea8e8);
        entry.barMat.emissiveIntensity = 0.64 + boost;
        entry.ringMat.emissive.setHex(0x66c7ff);
        entry.ringMat.emissiveIntensity = 0.68 + boost;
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
