import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js character factory for MASON — Guardian of Form.
 * Distinct heavy brutalist monolithic construct (tiered trapezoidal chassis,
 * massive dual vertical monolith shoulder limbs, interlocking amber structural armor
 * slabs, cyan geometric core, and orbital satellite monolith blocks) — visually
 * unmistakable from SENTINEL.
 */
export class MasonVisualFactory {
  readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-mason-visual';
  }

  createMasonVisual(
    initialPos: Vec3Tuple,
    registry?: RealityRenderRegistry,
  ): BossVisualHandle {
    const root = new THREE.Group();
    root.name = 'mason-boss-root';
    root.position.set(initialPos.x, initialPos.y, initialPos.z);

    // 1. Central heavy composite monolith torso (broad, cubic architectural core)
    const torsoGeo = this.track(new THREE.BoxGeometry(1.72, 2.25, 1.48));
    const torsoMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1a222d,
        roughness: 0.56,
        metalness: 0.58,
      }),
    );
    const diagTorsoMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x091624,
        emissive: 0x0e3958,
        emissiveIntensity: 0.42,
        roughness: 0.52,
        metalness: 0.25,
      }),
    );
    const torsoMesh = new THREE.Mesh(torsoGeo, torsoMat);
    torsoMesh.castShadow = true;
    root.add(torsoMesh);

    const torsoEdgesGeo = this.track(new THREE.EdgesGeometry(torsoGeo, 15));
    const diagWireMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0x45e6ff,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const torsoWire = new THREE.LineSegments(torsoEdgesGeo, diagWireMat);
    torsoMesh.add(torsoWire);
    registry?.register({
      id: 'mason-torso',
      object: torsoMesh,
      visibility: 'BOTH',
      diagnosticMaterial: diagTorsoMat,
      diagnosticOutline: torsoWire,
    });

    // 2. Massive segmented lateral monolith limbs (architectural columns flaking torso)
    const limbGeo = this.track(new THREE.BoxGeometry(0.68, 2.65, 0.88));
    const limbLeft = new THREE.Mesh(limbGeo, torsoMat);
    limbLeft.position.set(-1.38, -0.1, 0);
    const limbRight = new THREE.Mesh(limbGeo, torsoMat);
    limbRight.position.set(1.38, -0.1, 0);
    root.add(limbLeft, limbRight);

    // 3. Central glowing cyan Core & Diagnostic joint cube (+Z forward)
    const coreGeo = this.track(new THREE.BoxGeometry(0.76, 0.76, 0.76));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5aeaff,
        emissive: 0x2cc8ff,
        emissiveIntensity: 1.5,
        roughness: 0.2,
        metalness: 0.15,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.set(0, 0.15, 0.82);
    root.add(coreMesh);

    // 4. Interlocking Amber Structural Armor Slabs (front split shutters + orbital keystone blocks)
    const armorGeo = this.track(new THREE.BoxGeometry(0.95, 1.85, 0.24));
    const armorMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffa828,
        emissive: 0xd96b00,
        emissiveIntensity: 0.65,
        transparent: true,
        opacity: 0.78,
        roughness: 0.3,
        metalness: 0.45,
      }),
    );
    const armorLeft = new THREE.Mesh(armorGeo, armorMat);
    const armorRight = new THREE.Mesh(armorGeo, armorMat);
    armorLeft.position.set(-0.52, 0.05, 1.04);
    armorRight.position.set(0.52, 0.05, 1.04);
    root.add(armorLeft, armorRight);

    // 5. Overhead floating architectural frame halo
    const crownGeo = this.track(new THREE.BoxGeometry(0.44, 0.44, 0.44));
    const crownBlocks: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const blk = new THREE.Mesh(crownGeo, torsoMat);
      const a = (i * Math.PI) / 2;
      blk.position.set(Math.cos(a) * 1.4, 1.85, Math.sin(a) * 1.4);
      root.add(blk);
      crownBlocks.push(blk);
    }

    this.group.add(root);
    let flashTimer = 0;

    return {
      id: 'mason',
      syncTransform(position: Vec3Tuple, yaw: number): void {
        root.position.set(position.x, position.y, position.z);
        root.rotation.y = yaw;
      },

      updateVisuals(snapshot: BossVisualSnapshot, deltaSeconds: number): void {
        if (
          snapshot.lifecycleState === 'INACTIVE' ||
          snapshot.lifecycleState === 'DEFEATED' ||
          snapshot.lifecycleState === 'COMPLETED'
        ) {
          root.visible = false;
          return;
        }
        root.visible = true;

        const isDiag = snapshot.activeReality === 'DIAGNOSTIC';
        torsoWire.visible = isDiag;

        // Heavy vertical pneumatic settle & staggered tremble
        if (snapshot.lifecycleState === 'STAGGERED') {
          torsoMesh.rotation.z = Math.sin(snapshot.timeSeconds * 18) * 0.1;
          root.position.y += -0.15;
        } else {
          torsoMesh.rotation.z = 0;
          const hover = Math.sin(snapshot.timeSeconds * 1.4) * 0.08;
          torsoMesh.position.y = hover;
          limbLeft.position.y = -0.1 + Math.sin(snapshot.timeSeconds * 1.4 + 0.8) * 0.14;
          limbRight.position.y = -0.1 + Math.sin(snapshot.timeSeconds * 1.4 - 0.8) * 0.14;
        }

        // Armor doors close tightly while protected, retract wide apart when core is exposed!
        const targetOpen = snapshot.shieldActive ? 0.54 : 1.55;
        const speed = 6.0 * Math.max(0.01, deltaSeconds);
        armorLeft.position.x += (-targetOpen - armorLeft.position.x) * Math.min(1, speed);
        armorRight.position.x += (targetOpen - armorRight.position.x) * Math.min(1, speed);
        armorMat.opacity = snapshot.shieldActive ? (isDiag ? 0.62 : 0.84) : 0.25;

        // Orbiting crown blocks animate faster during reconstruction / windup
        const orbitSpeed =
          snapshot.lifecycleState === 'PHASE_TRANSITION'
            ? 2.6
            : snapshot.abilityPhaseState === 'WINDUP'
              ? 2.2
              : 0.7;
        for (let i = 0; i < crownBlocks.length; i++) {
          const a = (i * Math.PI) / 2 + snapshot.timeSeconds * orbitSpeed;
          crownBlocks[i]!.position.set(Math.cos(a) * 1.45, 1.85 + Math.sin(a * 2) * 0.12, Math.sin(a) * 1.45);
          crownBlocks[i]!.rotation.y = -a;
        }

        coreMesh.rotation.y += deltaSeconds * 1.2;
        coreMesh.rotation.x += deltaSeconds * 0.8;

        if (flashTimer > 0) {
          flashTimer = Math.max(0, flashTimer - deltaSeconds);
          coreMat.color.setHex(0xffffff);
          coreMat.emissive.setHex(0x8ff5ff);
          coreMat.emissiveIntensity = 3.5;
        } else if (snapshot.abilityPhaseState === 'WINDUP') {
          coreMat.color.setHex(0xffb338);
          coreMat.emissive.setHex(0xff7b00);
          coreMat.emissiveIntensity = 1.6 + snapshot.windupProgress * 2.4;
        } else if (!snapshot.shieldActive) {
          coreMat.color.setHex(isDiag ? 0xffd166 : 0x62f2ff);
          coreMat.emissive.setHex(isDiag ? 0xff9f1c : 0x2cc8ff);
          coreMat.emissiveIntensity = 2.2;
        } else {
          coreMat.color.setHex(0x3a92b8);
          coreMat.emissive.setHex(0x165578);
          coreMat.emissiveIntensity = 0.95;
        }
      },

      flashHit(_result: DamageResult): void {
        flashTimer = 0.14;
      },

      setDefeated(defeated: boolean): void {
        root.visible = !defeated;
      },

      resetVisuals(): void {
        flashTimer = 0;
        root.visible = false;
        torsoMesh.position.y = 0;
        torsoMesh.rotation.set(0, 0, 0);
        armorLeft.position.set(-0.54, 0.05, 1.04);
        armorRight.position.set(0.54, 0.05, 1.04);
      },

      dispose: (): void => {
        this.group.remove(root);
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

  private track<T extends { dispose(): void }>(asset: T): T {
    this.disposables.push(asset);
    return asset;
  }
}
