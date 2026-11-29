import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js character factory for AXON — Central Simulation Intelligence.
 * Unmistakable grand multi-ringed core spire supporting four distinct visual
 * configurations across all four phases:
 * 1. THE CREATOR: Symmetrical closed intelligence housing & calm cyan gyro-rings.
 * 2. THE ARCHITECT: Extended articulated architectural wings with amber trim.
 * 3. THE UNRENDERED: Fragmented skeletal core & violet dimensional rings.
 * 4. THE LAST ITERATION: White-blue exposed central intelligence core & 3 Guardian satellites.
 */
export class AxonVisualFactory {
  readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-axon-visual';
  }

  createAxonVisual(
    initialPos: Vec3Tuple,
    registry?: RealityRenderRegistry,
  ): BossVisualHandle {
    const root = new THREE.Group();
    root.name = 'axon-boss-root';
    root.position.set(initialPos.x, initialPos.y, initialPos.z);

    // 1. Central intelligence core sphere + white-blue crystalline shell
    const coreGeo = this.track(new THREE.OctahedronGeometry(0.82, 1));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x62e8ff,
        emissive: 0x20a6ff,
        emissiveIntensity: 1.5,
        roughness: 0.16,
        metalness: 0.25,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.name = 'axon-central-core';
    root.add(coreMesh);

    // 2. Central composite housing blades (open horizontally in Phase 3 & 4)
    const bladeGeo = this.track(new THREE.BoxGeometry(0.54, 2.35, 0.72));
    const compositeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x17202b,
        roughness: 0.48,
        metalness: 0.72,
      }),
    );
    const diagFrameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x081523,
        emissive: 0x124b6e,
        emissiveIntensity: 0.45,
        roughness: 0.5,
        metalness: 0.3,
      }),
    );
    const bladeEdgeGeo = this.track(new THREE.EdgesGeometry(bladeGeo, 15));
    const cyanLineMat = this.track(
      new THREE.LineBasicMaterial({ color: 0x4ae6ff, transparent: true, opacity: 0.9 }),
    );

    const wingRig = new THREE.Group();
    const wings: THREE.Mesh[] = [];
    const baseWingAngles = [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5];
    for (let i = 0; i < baseWingAngles.length; i++) {
      const blade = new THREE.Mesh(bladeGeo, compositeMat);
      blade.castShadow = true;
      const wire = new THREE.LineSegments(bladeEdgeGeo, cyanLineMat);
      blade.add(wire);
      wingRig.add(blade);
      wings.push(blade);

      registry?.register({
        id: `axon-wing-${i}`,
        object: blade,
        visibility: 'BOTH',
        diagnosticMaterial: diagFrameMat,
        diagnosticOutline: wire,
      });
    }
    root.add(wingRig);

    // 3. Layered concentric gyroscopic simulation rings (Cyan, Amber/Control, Violet)
    const outerRingGeo = this.track(new THREE.TorusGeometry(2.05, 0.06, 8, 32));
    const midRingGeo = this.track(new THREE.TorusGeometry(1.62, 0.05, 8, 28));
    const innerRingGeo = this.track(new THREE.TorusGeometry(1.22, 0.045, 8, 24));

    const outerRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x62e8ff,
        emissive: 0x1d88ff,
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.55,
      }),
    );
    const midRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffb338,
        emissive: 0xc96e00,
        emissiveIntensity: 0.55,
        roughness: 0.3,
        metalness: 0.5,
      }),
    );
    const innerRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xb455ff,
        emissive: 0x6b22c9,
        emissiveIntensity: 0.6,
        roughness: 0.3,
        metalness: 0.45,
      }),
    );

    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    const midRing = new THREE.Mesh(midRingGeo, midRingMat);
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    midRing.rotation.x = Math.PI * 0.32;
    innerRing.rotation.y = Math.PI * 0.4;
    root.add(outerRing, midRing, innerRing);

    // 4. Three Guardian Resonance Nodes (Access Cyan, Form Amber, Continuity Violet)
    const satGeo = this.track(new THREE.OctahedronGeometry(0.24, 0));
    const satColors = [0x46e6ff, 0xffae34, 0xb85cff] as const;
    const satellites: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const satMat = this.track(
        new THREE.MeshStandardMaterial({
          color: satColors[i]!,
          emissive: satColors[i]!,
          emissiveIntensity: 1.4,
          roughness: 0.2,
          metalness: 0.3,
        }),
      );
      const sat = new THREE.Mesh(satGeo, satMat);
      sat.visible = false;
      root.add(sat);
      satellites.push(sat);
    }

    // 5. Structural protection lattice shell
    const shellGeo = this.track(new THREE.IcosahedronGeometry(2.2, 0));
    const shellMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x5be6ff,
        wireframe: true,
        transparent: true,
        opacity: 0.3,
      }),
    );
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.visible = false;
    root.add(shellMesh);

    // 6. Diagnostic weak-point prism (+Z forward)
    const wpGeo = this.track(new THREE.OctahedronGeometry(0.5, 0));
    const wpMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5be8ff,
        emissive: 0x2fd8ff,
        emissiveIntensity: 1.5,
        roughness: 0.2,
        metalness: 0.15,
      }),
    );
    const wpMesh = new THREE.Mesh(wpGeo, wpMat);
    wpMesh.position.set(0, 0.15, 1.18);
    wpMesh.name = 'axon-weak-point';
    root.add(wpMesh);
    registry?.register({
      id: 'axon-weak-point',
      object: wpMesh,
      visibility: 'DIAGNOSTIC_ONLY',
    });

    this.group.add(root);
    root.visible = false;

    let hitFlashRemaining = 0;
    let defeatedAnimProgress = 0;
    let isDefeated = false;

    return {
      id: 'axon',
      syncTransform: (pos, yaw) => {
        if (this.disposed) return;
        root.position.set(pos.x, pos.y + (isDefeated ? -defeatedAnimProgress * 0.85 : 0), pos.z);
        root.rotation.y = yaw;
      },
      updateVisuals: (snapshot: BossVisualSnapshot, dt: number) => {
        if (this.disposed) return;

        if (snapshot.lifecycleState === 'INACTIVE') {
          root.visible = false;
          return;
        }
        root.visible = true;

        if (hitFlashRemaining > 0) {
          hitFlashRemaining = Math.max(0, hitFlashRemaining - dt);
        }

        if (isDefeated) {
          defeatedAnimProgress = Math.min(1, defeatedAnimProgress + dt * 0.9);
          wingRig.scale.setScalar(Math.max(0.35, 1 - defeatedAnimProgress * 0.55));
          outerRing.scale.setScalar(Math.max(0.4, 1 - defeatedAnimProgress * 0.5));
          coreMat.emissive.setHex(0x16384a);
          coreMat.emissiveIntensity = Math.max(0.08, 0.8 * (1 - defeatedAnimProgress));
          shellMesh.visible = false;
          for (const sat of satellites) sat.visible = false;
          return;
        }

        const t = snapshot.timeSeconds;
        const phase = snapshot.phaseIndex;
        const chargeExpand =
          snapshot.abilityPhaseState === 'WINDUP' ? 0.18 * snapshot.windupProgress : 0;

        // Distinct structural spread per canonical phase
        const baseRadius =
          phase === 1
            ? 1.05
            : phase === 2
              ? 1.52
              : phase === 3
                ? 1.72
                : 1.85;
        const radius = baseRadius + chargeExpand;

        wingRig.rotation.y += dt * (phase === 3 ? 1.1 : phase === 2 ? 0.45 : 0.65);
        for (let i = 0; i < wings.length; i++) {
          const ang = baseWingAngles[i]!;
          const wing = wings[i]!;
          const verticalShift = phase === 3 ? Math.sin(t * 2.1 + i * 1.4) * 0.35 : 0;
          wing.position.set(Math.cos(ang) * radius, verticalShift, Math.sin(ang) * radius);
          wing.rotation.y = -ang;
          wing.rotation.z = phase === 2 ? 0.25 : phase >= 3 ? 0.5 : 0.08;
        }

        outerRing.rotation.z += dt * (phase >= 3 ? 1.2 : 0.65);
        outerRing.rotation.x = Math.sin(t * 0.7) * 0.2;
        midRing.visible = phase >= 2;
        midRing.rotation.y -= dt * 0.95;
        innerRing.visible = phase >= 3;
        innerRing.rotation.x += dt * 1.3;

        // Guardian resonance satellites during Phase 4
        const syncCount = snapshot.coreSyncCount ?? 0;
        for (let i = 0; i < satellites.length; i++) {
          const sat = satellites[i]!;
          sat.visible = phase === 4 && (i < syncCount || snapshot.coreOverloadReady === true);
          if (sat.visible) {
            const satAng = t * 1.6 + (i * Math.PI * 2) / 3;
            sat.position.set(Math.cos(satAng) * 2.15, Math.sin(t * 2 + i) * 0.3, Math.sin(satAng) * 2.15);
            sat.rotation.y += dt * 2.0;
          }
        }

        // Core & ring color progression across canonical phases
        if (hitFlashRemaining > 0) {
          coreMat.emissive.setHex(0xffffff);
          coreMat.emissiveIntensity = 2.6;
        } else if (phase === 4) {
          coreMat.color.setHex(0xe8fbff);
          coreMat.emissive.setHex(snapshot.coreOverloadReady ? 0xc2f5ff : 0x76e0ff);
          coreMat.emissiveIntensity = snapshot.coreOverloadReady ? 2.4 : 1.7;
          outerRingMat.emissive.setHex(0x88efff);
        } else if (phase === 3) {
          const isDiag = snapshot.dimensionalState === 'DIAGNOSTIC_ALIGNED';
          coreMat.color.setHex(isDiag ? 0x66e8ff : 0xc270ff);
          coreMat.emissive.setHex(isDiag ? 0x269eff : 0x8932e8);
          coreMat.emissiveIntensity = 1.6;
          outerRingMat.emissive.setHex(0x9a4aff);
        } else if (phase === 2) {
          coreMat.color.setHex(0xffd078);
          coreMat.emissive.setHex(0xd87a10);
          coreMat.emissiveIntensity = 1.5;
          outerRingMat.emissive.setHex(0xff9f28);
        } else {
          coreMat.color.setHex(0x62e8ff);
          coreMat.emissive.setHex(0x20a6ff);
          coreMat.emissiveIntensity = 1.45;
          outerRingMat.emissive.setHex(0x1d88ff);
        }

        shellMesh.visible = snapshot.shieldActive || snapshot.dimensionalState === 'TRANSITIONING';
        if (shellMesh.visible) {
          shellMesh.rotation.y += dt * 0.5;
          shellMat.color.setHex(phase === 2 ? 0xffb338 : phase === 3 ? 0xb455ff : 0x5be6ff);
          shellMat.opacity = snapshot.dimensionalState === 'TRANSITIONING' ? 0.45 : 0.28;
        }
      },
      flashHit: (result: DamageResult) => {
        if (result.appliedDamage > 0) {
          hitFlashRemaining = 0.14;
        }
      },
      setDefeated: (defeated: boolean) => {
        isDefeated = defeated;
        if (defeated) {
          defeatedAnimProgress = 0;
        }
      },
      resetVisuals: () => {
        isDefeated = false;
        defeatedAnimProgress = 0;
        hitFlashRemaining = 0;
        wingRig.scale.setScalar(1);
        outerRing.scale.setScalar(1);
        shellMesh.visible = false;
        for (const sat of satellites) sat.visible = false;
        root.visible = false;
        root.position.set(initialPos.x, initialPos.y, initialPos.z);
      },
      dispose: () => {
        root.parent?.remove(root);
        root.clear();
      },
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.clear();
    for (const item of this.disposables) {
      item.dispose();
    }
    this.disposables.length = 0;
  }

  private track<T extends { dispose(): void }>(item: T): T {
    this.disposables.push(item);
    return item;
  }
}
