import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js character factory for AXON — Central Simulation Intelligence.
 * Monumental white-ceramic and brushed-titanium core spire supporting four distinct
 * damped architectural configurations across all four phases:
 * 1. THE CREATOR: Closed monumental ceramic spire with measured steel gyro-ring.
 * 2. THE ARCHITECT: Extended articulated wings with brass-gold structural precision.
 * 3. THE UNRENDERED: Suspended separated lattice with violet-cyan dimensional focus.
 * 4. THE LAST ITERATION: Fully opened central intelligence core with 3 Guardian satellites
 *    and the Tri-Core Convergence Halo.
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

    // 1. Central intelligence core prism
    const coreGeo = this.track(new THREE.OctahedronGeometry(0.82, 1));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xc2ecfa,
        emissive: 0x3ba6d4,
        emissiveIntensity: 1.05,
        roughness: 0.18,
        metalness: 0.25,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.name = 'axon-central-core';
    root.add(coreMesh);

    // 2. Monumental satin white-ceramic composite housing blades
    const bladeGeo = this.track(new THREE.BoxGeometry(0.54, 2.35, 0.72));
    const compositeMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd8e0e8,
        roughness: 0.36,
        metalness: 0.22,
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

    // 3. Concentric brushed-steel, mechanical-brass, and titanium simulation rings
    const outerRingGeo = this.track(new THREE.TorusGeometry(2.05, 0.058, 8, 32));
    const midRingGeo = this.track(new THREE.TorusGeometry(1.62, 0.048, 8, 28));
    const innerRingGeo = this.track(new THREE.TorusGeometry(1.22, 0.042, 8, 24));

    const outerRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7d8b99,
        emissive: 0x265e80,
        emissiveIntensity: 0.35,
        roughness: 0.28,
        metalness: 0.78,
      }),
    );
    const midRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xba9654,
        emissive: 0x6b4b14,
        emissiveIntensity: 0.25,
        roughness: 0.32,
        metalness: 0.74,
      }),
    );
    const innerRingMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7f759c,
        emissive: 0x48317a,
        emissiveIntensity: 0.32,
        roughness: 0.32,
        metalness: 0.66,
      }),
    );

    const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
    const midRing = new THREE.Mesh(midRingGeo, midRingMat);
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    midRing.rotation.x = Math.PI * 0.32;
    innerRing.rotation.y = Math.PI * 0.4;
    root.add(outerRing, midRing, innerRing);

    // 4. Three Guardian Resonance Nodes (Access, Form, Continuity)
    const satGeo = this.track(new THREE.OctahedronGeometry(0.24, 0));
    const satColors = [0x6fd4ed, 0xdfa348, 0xa87de6] as const;
    const satellites: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const satMat = this.track(
        new THREE.MeshStandardMaterial({
          color: satColors[i]!,
          emissive: satColors[i]!,
          emissiveIntensity: 0.95,
          roughness: 0.24,
          metalness: 0.32,
        }),
      );
      const sat = new THREE.Mesh(satGeo, satMat);
      sat.visible = false;
      root.add(sat);
      satellites.push(sat);
    }

    // 4b. Phase 4 Tri-Core Convergence Halo (manifests exclusively in THE LAST ITERATION)
    const convergenceHaloGeo = this.track(new THREE.TorusGeometry(2.45, 0.042, 8, 36));
    const convergenceHaloMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xdec082,
        emissive: 0x62c5e0,
        emissiveIntensity: 1.05,
        roughness: 0.22,
        metalness: 0.55,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const convergenceHalo = new THREE.Mesh(convergenceHaloGeo, convergenceHaloMat);
    convergenceHalo.name = 'axon-convergence-halo';
    convergenceHalo.rotation.x = Math.PI * 0.5;
    convergenceHalo.visible = false;
    root.add(convergenceHalo);

    // 5. Structural protection lattice shell
    const shellGeo = this.track(new THREE.IcosahedronGeometry(2.2, 0));
    const shellMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x7acde6,
        wireframe: true,
        transparent: true,
        opacity: 0.24,
      }),
    );
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.visible = false;
    root.add(shellMesh);

    // 6. Diagnostic weak-point prism (+Z forward)
    const wpGeo = this.track(new THREE.OctahedronGeometry(0.5, 0));
    const wpMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7adcf2,
        emissive: 0x3cb2d9,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        metalness: 0.18,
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
    let smoothedRadius = 1.05;
    let smoothedTilt = 0.08;

    return {
      id: 'axon',
      syncTransform: (pos, yaw) => {
        if (this.disposed) return;
        root.position.set(pos.x, pos.y + (isDefeated ? -defeatedAnimProgress * 0.85 : 0), pos.z);
        root.rotation.y = yaw;
      },
      updateVisuals: (snapshot: BossVisualSnapshot, deltaSeconds: number) => {
        if (this.disposed) return;

        if (snapshot.lifecycleState === 'INACTIVE') {
          root.visible = false;
          return;
        }
        root.visible = true;

        const phase = snapshot.phaseIndex;
        root.userData.visualPhase = phase;
        convergenceHalo.visible = !isDefeated && phase === 4;

        if (deltaSeconds <= 0) return;

        const dt = Math.min(0.05, deltaSeconds);
        const damp = 1 - Math.exp(-5.5 * dt);

        if (hitFlashRemaining > 0) {
          hitFlashRemaining = Math.max(0, hitFlashRemaining - dt);
        }

        if (isDefeated) {
          defeatedAnimProgress = Math.min(1, defeatedAnimProgress + dt * 0.9);
          wingRig.scale.setScalar(Math.max(0.35, 1 - defeatedAnimProgress * 0.55));
          outerRing.scale.setScalar(Math.max(0.4, 1 - defeatedAnimProgress * 0.5));
          coreMat.emissive.setHex(0x1e4054);
          coreMat.emissiveIntensity = Math.max(0.08, 0.7 * (1 - defeatedAnimProgress));
          shellMesh.visible = false;
          convergenceHalo.visible = false;
          for (const sat of satellites) sat.visible = false;
          return;
        }

        const t = snapshot.timeSeconds;
        const chargeExpand =
          snapshot.abilityPhaseState === 'WINDUP' ? 0.2 * snapshot.windupProgress : 0;
        const coreScale =
          snapshot.abilityPhaseState === 'WINDUP'
            ? 1 + 0.14 * snapshot.windupProgress
            : snapshot.abilityPhaseState === 'EXECUTING'
              ? 1.12
              : 1.0 + Math.sin(t * 1.6) * 0.025;
        coreMesh.scale.setScalar(coreScale);

        // Smooth damped architectural phase reconfiguration
        const targetBaseRadius =
          phase === 1
            ? 1.05
            : phase === 2
              ? 1.52
              : phase === 3
                ? 1.72
                : 1.88;
        smoothedRadius += (targetBaseRadius + chargeExpand - smoothedRadius) * damp;

        const targetTilt = phase === 2 ? 0.24 : phase >= 3 ? 0.48 : 0.08;
        smoothedTilt += (targetTilt - smoothedTilt) * damp;

        wingRig.rotation.y += dt * (phase === 3 ? 0.48 : phase === 2 ? 0.26 : 0.3);
        for (let i = 0; i < wings.length; i++) {
          const ang = baseWingAngles[i]!;
          const wing = wings[i]!;
          const verticalShift = phase === 3 ? Math.sin(t * 1.4 + i * 1.4) * 0.24 : 0;
          wing.position.set(
            Math.cos(ang) * smoothedRadius,
            verticalShift,
            Math.sin(ang) * smoothedRadius,
          );
          wing.rotation.y = -ang;
          wing.rotation.z = smoothedTilt;
        }

        outerRing.rotation.z += dt * (phase >= 3 ? 0.55 : 0.3);
        outerRing.rotation.x = Math.sin(t * 0.5) * 0.16;
        midRing.visible = phase >= 2;
        midRing.rotation.y -= dt * 0.42;
        innerRing.visible = phase >= 3;
        innerRing.rotation.x += dt * 0.58;

        // Guardian resonance satellites & Phase 4 Convergence Halo
        const syncCount = snapshot.coreSyncCount ?? 0;
        if (convergenceHalo.visible) {
          convergenceHalo.rotation.z += dt * (snapshot.coreOverloadReady ? 0.95 : 0.45);
          convergenceHalo.scale.setScalar(
            1 + Math.sin(t * 2.0) * 0.035 + (snapshot.coreOverloadReady ? 0.08 : 0),
          );
          convergenceHaloMat.emissiveIntensity = snapshot.coreOverloadReady ? 1.55 : 1.05;
        }
        for (let i = 0; i < satellites.length; i++) {
          const sat = satellites[i]!;
          sat.visible = phase === 4 && (i < syncCount || snapshot.coreOverloadReady === true);
          if (sat.visible) {
            const satAng = t * 0.85 + (i * Math.PI * 2) / 3;
            sat.position.set(
              Math.cos(satAng) * 2.15,
              Math.sin(t * 1.3 + i) * 0.2,
              Math.sin(satAng) * 2.15,
            );
            sat.rotation.y += dt * 0.9;
          }
        }

        // Refined, restrained core & ring color progression across canonical phases
        if (hitFlashRemaining > 0) {
          coreMat.emissive.setHex(0xffffff);
          coreMat.emissiveIntensity = 2.2;
        } else if (phase === 4) {
          coreMat.color.setHex(0xeef8fc);
          coreMat.emissive.setHex(snapshot.coreOverloadReady ? 0xaeeafa : 0x6ec9e6);
          coreMat.emissiveIntensity = snapshot.coreOverloadReady ? 1.75 : 1.25;
          outerRingMat.emissive.setHex(0x52a8cc);
        } else if (phase === 3) {
          const isDiag = snapshot.dimensionalState === 'DIAGNOSTIC_ALIGNED';
          coreMat.color.setHex(isDiag ? 0x86def2 : 0xb586eb);
          coreMat.emissive.setHex(isDiag ? 0x3b96c4 : 0x7a42cc);
          coreMat.emissiveIntensity = 1.15;
          outerRingMat.emissive.setHex(0x6e4aa8);
        } else if (phase === 2) {
          coreMat.color.setHex(0xebd094);
          coreMat.emissive.setHex(0xbd7c24);
          coreMat.emissiveIntensity = 1.1;
          outerRingMat.emissive.setHex(0x9e6c28);
        } else {
          coreMat.color.setHex(0xc2ecfa);
          coreMat.emissive.setHex(0x3ba6d4);
          coreMat.emissiveIntensity = 1.0;
          outerRingMat.emissive.setHex(0x265e80);
        }

        shellMesh.visible = snapshot.shieldActive || snapshot.dimensionalState === 'TRANSITIONING';
        if (shellMesh.visible) {
          shellMesh.rotation.y += dt * 0.25;
          shellMat.color.setHex(phase === 2 ? 0xd9a048 : phase === 3 ? 0x9c72e8 : 0x7acde6);
          shellMat.opacity = snapshot.dimensionalState === 'TRANSITIONING' ? 0.34 : 0.22;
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
        smoothedRadius = 1.05;
        smoothedTilt = 0.08;
        wingRig.scale.setScalar(1);
        outerRing.scale.setScalar(1);
        shellMesh.visible = false;
        convergenceHalo.visible = false;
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
