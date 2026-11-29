import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js guardian factory for PARADOX — Guardian of Continuity.
 * Precision machined titanium-slate prism assembly with brushed alloy gimbal
 * rings, restrained violet Continuity Core focal optics, smooth phase-aligned
 * shard choreography, and Diagnostic cyan edge lattices.
 */
export class ParadoxVisualFactory {
  readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-paradox-visual';
  }

  createParadoxVisual(
    initialPos: Vec3Tuple,
    registry?: RealityRenderRegistry,
  ): BossVisualHandle {
    const root = new THREE.Group();
    root.name = 'paradox-boss-root';
    root.position.set(initialPos.x, initialPos.y, initialPos.z);

    // 1. Central Continuity Core (restrained violet physics anomaly focal point)
    const coreGeo = this.track(new THREE.OctahedronGeometry(0.68, 1));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xb586eb,
        emissive: 0x7b42cc,
        emissiveIntensity: 1.05,
        roughness: 0.2,
        metalness: 0.24,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.name = 'paradox-continuity-core';
    root.add(coreMesh);

    // 2. Machined titanium-slate prism hull segments (6 articulated geometric plates)
    const shardGeo = this.track(new THREE.OctahedronGeometry(0.46, 0));
    const shardRenderedMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x626c80,
        roughness: 0.38,
        metalness: 0.68,
      }),
    );
    const shardDiagMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x091624,
        emissive: 0x18587a,
        emissiveIntensity: 0.48,
        roughness: 0.48,
        metalness: 0.25,
      }),
    );
    const shardEdgeGeo = this.track(new THREE.EdgesGeometry(shardGeo, 15));
    const cyanLineMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0x45e6ff,
        transparent: true,
        opacity: 0.85,
      }),
    );

    const fragmentRig = new THREE.Group();
    const shards: THREE.Mesh[] = [];
    const shardBaseOffsets: Vec3Tuple[] = [
      { x: -1.15, y: 0.48, z: 0.25 },
      { x: 1.15, y: 0.48, z: 0.25 },
      { x: -0.98, y: -0.55, z: -0.42 },
      { x: 0.98, y: -0.55, z: -0.42 },
      { x: 0, y: 1.12, z: -0.2 },
      { x: 0, y: -1.08, z: 0.22 },
    ];
    for (let i = 0; i < shardBaseOffsets.length; i++) {
      const off = shardBaseOffsets[i]!;
      const shard = new THREE.Mesh(shardGeo, shardRenderedMat);
      shard.position.set(off.x, off.y, off.z);
      shard.castShadow = true;

      const wire = new THREE.LineSegments(shardEdgeGeo, cyanLineMat);
      shard.add(wire);
      fragmentRig.add(shard);
      shards.push(shard);

      registry?.register({
        id: `paradox-fragment-${i}`,
        object: shard,
        visibility: 'BOTH',
        diagnosticMaterial: shardDiagMat,
        diagnosticOutline: wire,
      });
    }
    root.add(fragmentRig);

    // 3. Concentric brushed-alloy orthogonal gimbal rings
    const outerRingGeo = this.track(new THREE.TorusGeometry(1.48, 0.052, 8, 28));
    const innerRingGeo = this.track(new THREE.TorusGeometry(1.14, 0.042, 8, 24));
    const ringMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x8996ab,
        emissive: 0x3b4e78,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.72,
      }),
    );
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    const innerRing = new THREE.Mesh(innerRingGeo, ringMat);
    innerRing.rotation.x = Math.PI * 0.35;
    innerRing.rotation.y = Math.PI * 0.25;
    root.add(outerRing, innerRing);

    // 4. Translucent structural continuity lattice shell (active when shielded / transitioning)
    const shellGeo = this.track(new THREE.IcosahedronGeometry(1.62, 0));
    const shellMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0x9c72e8,
        wireframe: true,
        transparent: true,
        opacity: 0.26,
      }),
    );
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.visible = false;
    root.add(shellMesh);

    // 5. Diagnostic weak-point prism (+Z forward)
    const wpGeo = this.track(new THREE.OctahedronGeometry(0.46, 0));
    const wpMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x72dcf5,
        emissive: 0x3ab2d9,
        emissiveIntensity: 1.15,
        roughness: 0.22,
        metalness: 0.18,
      }),
    );
    const wpMesh = new THREE.Mesh(wpGeo, wpMat);
    wpMesh.position.set(0, 0.1, 0.98);
    wpMesh.name = 'paradox-weak-point';
    root.add(wpMesh);
    registry?.register({
      id: 'paradox-weak-point',
      object: wpMesh,
      visibility: 'DIAGNOSTIC_ONLY',
    });

    this.group.add(root);
    root.visible = false;

    let hitFlashRemaining = 0;
    let defeatedAnimProgress = 0;
    let isDefeated = false;
    let smoothedSpread = 1.0;

    return {
      id: 'paradox',
      syncTransform: (pos, yaw) => {
        if (this.disposed) return;
        root.position.set(pos.x, pos.y + (isDefeated ? -defeatedAnimProgress * 0.7 : 0), pos.z);
        root.rotation.y = yaw;
      },
      updateVisuals: (snapshot: BossVisualSnapshot, deltaSeconds: number) => {
        if (this.disposed) return;

        if (snapshot.lifecycleState === 'INACTIVE') {
          root.visible = false;
          return;
        }
        root.visible = true;
        if (deltaSeconds <= 0) return;

        const dt = Math.min(0.05, deltaSeconds);
        const damp = 1 - Math.exp(-6.5 * dt);

        if (hitFlashRemaining > 0) {
          hitFlashRemaining = Math.max(0, hitFlashRemaining - dt);
        }

        if (isDefeated) {
          defeatedAnimProgress = Math.min(1, defeatedAnimProgress + dt * 1.1);
          fragmentRig.scale.setScalar(Math.max(0.25, 1 - defeatedAnimProgress * 0.65));
          outerRing.scale.setScalar(Math.max(0.3, 1 - defeatedAnimProgress * 0.6));
          coreMat.emissiveIntensity = Math.max(0.08, 1.0 * (1 - defeatedAnimProgress));
          shellMesh.visible = false;
          return;
        }

        const t = snapshot.timeSeconds;
        const dimState = snapshot.dimensionalState ?? 'RENDERED_ALIGNED';

        // Damped structural spread reflecting alignment & windup states
        const baseSpread =
          snapshot.lifecycleState === 'INTRODUCTION'
            ? 0.62
            : dimState === 'DIAGNOSTIC_ALIGNED'
              ? 1.14
              : dimState === 'CONVERGED'
                ? 0.92
                : 1.0;
        const chargeExpand =
          snapshot.abilityPhaseState === 'WINDUP' ? 0.2 * snapshot.windupProgress : 0;
        const staggerPulse = snapshot.lifecycleState === 'STAGGERED' ? 0.16 : 0;
        const targetSpread = baseSpread + chargeExpand + staggerPulse;
        smoothedSpread += (targetSpread - smoothedSpread) * damp;

        const rigRate =
          dimState === 'TRANSITIONING'
            ? 1.1
            : snapshot.lifecycleState === 'STAGGERED'
              ? 0.18
              : 0.38;
        fragmentRig.rotation.y += dt * rigRate;
        outerRing.rotation.z += dt * (dimState === 'TRANSITIONING' ? 1.45 : 0.42);
        outerRing.rotation.x = Math.sin(t * 0.75) * 0.22;
        innerRing.rotation.y -= dt * (dimState === 'TRANSITIONING' ? 1.65 : 0.56);

        for (let i = 0; i < shards.length; i++) {
          const shard = shards[i]!;
          const base = shardBaseOffsets[i]!;
          const bob = Math.sin(t * 1.4 + i * 1.1) * 0.055;
          shard.position.set(
            base.x * smoothedSpread,
            base.y * smoothedSpread + bob,
            base.z * smoothedSpread,
          );
          shard.rotation.y += dt * 0.35;
        }

        // Restrained focal color telemetry for dimensional state
        if (hitFlashRemaining > 0) {
          coreMat.emissive.setHex(0xffffff);
          coreMat.emissiveIntensity = 2.2;
        } else if (dimState === 'CONVERGED') {
          coreMat.emissive.setHex(0xc9a0f5);
          coreMat.emissiveIntensity = 1.55;
          ringMat.emissive.setHex(0x8e5ce0);
        } else if (dimState === 'DIAGNOSTIC_ALIGNED') {
          coreMat.emissive.setHex(0x5288d9);
          coreMat.emissiveIntensity = 1.2;
          ringMat.emissive.setHex(0x3ea8c9);
        } else if (dimState === 'TRANSITIONING') {
          coreMat.emissive.setHex(0x8858d6);
          coreMat.emissiveIntensity = 0.95;
          ringMat.emissive.setHex(0x7c4fc7);
        } else {
          coreMat.emissive.setHex(0x7b42cc);
          coreMat.emissiveIntensity = 1.05;
          ringMat.emissive.setHex(0x3b4e78);
        }

        shellMesh.visible = snapshot.shieldActive || dimState === 'TRANSITIONING';
        if (shellMesh.visible) {
          shellMesh.rotation.y -= dt * 0.35;
          shellMat.color.setHex(dimState === 'TRANSITIONING' ? 0x66c9e8 : 0x9c72e8);
          shellMat.opacity = dimState === 'TRANSITIONING' ? 0.36 : 0.24;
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
        smoothedSpread = 1.0;
        fragmentRig.scale.setScalar(1);
        outerRing.scale.setScalar(1);
        shellMesh.visible = false;
        root.visible = false;
        root.position.set(initialPos.x, initialPos.y, initialPos.z);
        for (let i = 0; i < shards.length; i++) {
          const off = shardBaseOffsets[i]!;
          shards[i]!.position.set(off.x, off.y, off.z);
        }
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
