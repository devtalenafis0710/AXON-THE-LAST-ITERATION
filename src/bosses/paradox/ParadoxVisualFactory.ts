import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js guardian factory for PARADOX — Guardian of Continuity.
 * Constructs a floating fragmented polyhedral assembly with detached crystal shards,
 * orthogonal gyroscopic dimensional rings, a luminous central violet Continuity Core,
 * cyan Diagnostic edge lattices, and a translucent phase containment shell — visually
 * unmistakable from SENTINEL, MASON, and regular Glitch Stalkers.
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

    // 1. Central violet Continuity Core (signature identifier vs echoes)
    const coreGeo = this.track(new THREE.OctahedronGeometry(0.68, 1));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xc574ff,
        emissive: 0x8f33ff,
        emissiveIntensity: 1.65,
        roughness: 0.16,
        metalness: 0.2,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.name = 'paradox-continuity-core';
    root.add(coreMesh);

    // 2. Fragmented orbiting prism hull segments (6 detached geometric shards)
    const shardGeo = this.track(new THREE.OctahedronGeometry(0.46, 0));
    const shardRenderedMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x201833,
        emissive: 0x3b1866,
        emissiveIntensity: 0.45,
        roughness: 0.42,
        metalness: 0.65,
      }),
    );
    const shardDiagMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x091624,
        emissive: 0x18587a,
        emissiveIntensity: 0.5,
        roughness: 0.48,
        metalness: 0.25,
      }),
    );
    const shardEdgeGeo = this.track(new THREE.EdgesGeometry(shardGeo, 15));
    const cyanLineMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0x45e6ff,
        transparent: true,
        opacity: 0.88,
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

    // 3. Concentric orthogonal gyroscopic dimensional rings
    const outerRingGeo = this.track(new THREE.TorusGeometry(1.48, 0.055, 8, 28));
    const innerRingGeo = this.track(new THREE.TorusGeometry(1.14, 0.045, 8, 24));
    const ringMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x62e6ff,
        emissive: 0x268cff,
        emissiveIntensity: 0.95,
        roughness: 0.25,
        metalness: 0.5,
      }),
    );
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    const innerRing = new THREE.Mesh(innerRingGeo, ringMat);
    innerRing.rotation.x = Math.PI * 0.35;
    innerRing.rotation.y = Math.PI * 0.25;
    root.add(outerRing, innerRing);

    // 4. Translucent structural continuity lattice shell (active when protected / stabilizing)
    const shellGeo = this.track(new THREE.IcosahedronGeometry(1.62, 0));
    const shellMat = this.track(
      new THREE.MeshBasicMaterial({
        color: 0xb455ff,
        wireframe: true,
        transparent: true,
        opacity: 0.34,
      }),
    );
    const shellMesh = new THREE.Mesh(shellGeo, shellMat);
    shellMesh.visible = false;
    root.add(shellMesh);

    // 5. Diagnostic weak-point prism (+Z forward)
    const wpGeo = this.track(new THREE.OctahedronGeometry(0.46, 0));
    const wpMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x58eaff,
        emissive: 0x2fd8ff,
        emissiveIntensity: 1.4,
        roughness: 0.2,
        metalness: 0.15,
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

    return {
      id: 'paradox',
      syncTransform: (pos, yaw) => {
        if (this.disposed) return;
        root.position.set(pos.x, pos.y + (isDefeated ? -defeatedAnimProgress * 0.7 : 0), pos.z);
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
          defeatedAnimProgress = Math.min(1, defeatedAnimProgress + dt * 1.1);
          fragmentRig.scale.setScalar(Math.max(0.25, 1 - defeatedAnimProgress * 0.65));
          outerRing.scale.setScalar(Math.max(0.3, 1 - defeatedAnimProgress * 0.6));
          coreMat.emissiveIntensity = Math.max(0.08, 1.5 * (1 - defeatedAnimProgress));
          shellMesh.visible = false;
          return;
        }

        const t = snapshot.timeSeconds;
        const dimState = snapshot.dimensionalState ?? 'RENDERED_ALIGNED';

        // Gentle orbital rotation & breathing spread
        const introAssemble = snapshot.lifecycleState === 'INTRODUCTION' ? 0.55 : 1.0;
        const chargeExpand =
          snapshot.abilityPhaseState === 'WINDUP' ? 0.22 * snapshot.windupProgress : 0;
        const staggerPulse = snapshot.lifecycleState === 'STAGGERED' ? 0.18 : 0;
        const spreadFactor = introAssemble + chargeExpand + staggerPulse;

        fragmentRig.rotation.y += dt * (snapshot.lifecycleState === 'STAGGERED' ? 0.35 : 0.95);
        outerRing.rotation.z += dt * (dimState === 'TRANSITIONING' ? 2.4 : 0.85);
        outerRing.rotation.x = Math.sin(t * 1.1) * 0.28;
        innerRing.rotation.y -= dt * (dimState === 'TRANSITIONING' ? 2.6 : 1.15);

        for (let i = 0; i < shards.length; i++) {
          const shard = shards[i]!;
          const base = shardBaseOffsets[i]!;
          const bob = Math.sin(t * 2.2 + i * 1.1) * 0.1;
          shard.position.set(
            base.x * spreadFactor,
            base.y * spreadFactor + bob,
            base.z * spreadFactor,
          );
          shard.rotation.y += dt * 1.2;
          shard.rotation.x += dt * 0.7;
        }

        // Color communication of dimensional continuity state (avoid rapid flashing)
        if (hitFlashRemaining > 0) {
          coreMat.emissive.setHex(0xffffff);
          coreMat.emissiveIntensity = 2.6;
        } else if (dimState === 'CONVERGED') {
          coreMat.emissive.setHex(0xdfb8ff);
          coreMat.emissiveIntensity = 2.2;
          ringMat.emissive.setHex(0xc96eff);
        } else if (dimState === 'DIAGNOSTIC_ALIGNED') {
          coreMat.emissive.setHex(0x6e44ff);
          coreMat.emissiveIntensity = 1.6;
          ringMat.emissive.setHex(0x45e6ff);
        } else if (dimState === 'TRANSITIONING') {
          coreMat.emissive.setHex(0x9a55ff);
          coreMat.emissiveIntensity = 1.2;
          ringMat.emissive.setHex(0xb455ff);
        } else {
          // RENDERED_ALIGNED
          coreMat.emissive.setHex(0x8f33ff);
          coreMat.emissiveIntensity = 1.5;
          ringMat.emissive.setHex(0x2890ff);
        }

        shellMesh.visible = snapshot.shieldActive || dimState === 'TRANSITIONING';
        if (shellMesh.visible) {
          shellMesh.rotation.y -= dt * 0.7;
          shellMat.color.setHex(dimState === 'TRANSITIONING' ? 0x62e6ff : 0xb455ff);
          shellMat.opacity = dimState === 'TRANSITIONING' ? 0.48 : 0.3;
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
