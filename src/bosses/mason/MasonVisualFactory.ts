import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js character factory for MASON — Guardian of Form.
 * Heavy brutalist foundry construct built from cast industrial steel, weathered
 * ceramic-concrete armor shutters with functional amber framing, pneumatic limbs,
 * and indexed counterweight blocks.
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

    // 1. Heavy cast industrial steel & concrete monolith torso
    const torsoGeo = this.track(new THREE.BoxGeometry(1.72, 2.25, 1.48));
    const torsoMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5c6066,
        roughness: 0.6,
        metalness: 0.56,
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

    // 2. Massive pneumatic flanking monolith columns
    const limbGeo = this.track(new THREE.BoxGeometry(0.68, 2.65, 0.88));
    const limbMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7a756e,
        roughness: 0.68,
        metalness: 0.36,
      }),
    );
    const limbLeft = new THREE.Mesh(limbGeo, limbMat);
    limbLeft.position.set(-1.38, -0.1, 0);
    const limbRight = new THREE.Mesh(limbGeo, limbMat);
    limbRight.position.set(1.38, -0.1, 0);
    root.add(limbLeft, limbRight);

    // 3. Central Foundry Core cube (+Z forward)
    const coreGeo = this.track(new THREE.BoxGeometry(0.76, 0.76, 0.76));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7ad6eb,
        emissive: 0x3098bd,
        emissiveIntensity: 0.95,
        roughness: 0.24,
        metalness: 0.2,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.set(0, 0.15, 0.82);
    root.add(coreMesh);

    // 4. Heavy Armored Hydraulic Split Shutters (painted industrial ochre-steel, not translucent neon)
    const armorGeo = this.track(new THREE.BoxGeometry(0.95, 1.85, 0.24));
    const armorMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xb8843b,
        emissive: 0x6e430c,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0.94,
        roughness: 0.46,
        metalness: 0.52,
      }),
    );
    const armorLeft = new THREE.Mesh(armorGeo, armorMat);
    const armorRight = new THREE.Mesh(armorGeo, armorMat);
    armorLeft.position.set(-0.52, 0.05, 1.04);
    armorRight.position.set(0.52, 0.05, 1.04);
    root.add(armorLeft, armorRight);

    // 5. Overhead counterweight stabilizer blocks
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
    let crownAngle = 0;
    let smoothedTorsoY = 0;
    let smoothedLimbRaise = 0;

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
        if (deltaSeconds <= 0) return;

        const dt = Math.min(0.05, deltaSeconds);
        const damp = 1 - Math.exp(-7 * dt);
        const isDiag = snapshot.activeReality === 'DIAGNOSTIC';
        torsoWire.visible = isDiag;

        // Heavy vertical pneumatic weight & stagger settle (no cumulative root Y drift!)
        const targetTorsoY =
          snapshot.lifecycleState === 'STAGGERED'
            ? -0.2
            : Math.sin(snapshot.timeSeconds * 1.1) * 0.05;
        smoothedTorsoY += (targetTorsoY - smoothedTorsoY) * damp;
        torsoMesh.position.y = smoothedTorsoY;
        torsoMesh.rotation.z =
          snapshot.lifecycleState === 'STAGGERED'
            ? Math.sin(snapshot.timeSeconds * 10) * 0.07
            : 0;

        // Pneumatic monolith shoulders heave upward during attack windup and slam down on execute
        const targetLimbRaise =
          snapshot.abilityPhaseState === 'WINDUP'
            ? 0.34 * snapshot.windupProgress
            : snapshot.abilityPhaseState === 'EXECUTING'
              ? -0.22
              : 0;
        smoothedLimbRaise += (targetLimbRaise - smoothedLimbRaise) * damp;
        limbLeft.position.y = -0.1 + smoothedLimbRaise + Math.sin(snapshot.timeSeconds * 1.1 + 0.6) * 0.05;
        limbRight.position.y = -0.1 + smoothedLimbRaise + Math.sin(snapshot.timeSeconds * 1.1 - 0.6) * 0.05;

        // Hydraulic armor shutters close tightly when protected, retract cleanly when core is exposed
        const targetOpen = snapshot.shieldActive ? 0.54 : 1.55;
        const shutterAlpha = 1 - Math.exp(-6.5 * dt);
        armorLeft.position.x += (-targetOpen - armorLeft.position.x) * shutterAlpha;
        armorRight.position.x += (targetOpen - armorRight.position.x) * shutterAlpha;
        armorMat.opacity = snapshot.shieldActive ? (isDiag ? 0.55 : 0.95) : 0.3;

        // Deliberate weighted counterweight rotation (faster during reconstruction/windup, calm at rest)
        const orbitSpeed =
          snapshot.lifecycleState === 'PHASE_TRANSITION'
            ? 1.4
            : snapshot.abilityPhaseState === 'WINDUP'
              ? 1.25
              : 0.25;
        crownAngle += dt * orbitSpeed;
        for (let i = 0; i < crownBlocks.length; i++) {
          const a = (i * Math.PI) / 2 + crownAngle;
          crownBlocks[i]!.position.set(
            Math.cos(a) * 1.45,
            1.85 + Math.sin(a * 2) * 0.06,
            Math.sin(a) * 1.45,
          );
          crownBlocks[i]!.rotation.y = -a;
        }

        coreMesh.rotation.y += dt * 0.55;

        if (flashTimer > 0) {
          flashTimer = Math.max(0, flashTimer - dt);
          coreMat.color.setHex(0xffffff);
          coreMat.emissive.setHex(0xa8ecff);
          coreMat.emissiveIntensity = 2.4;
        } else if (snapshot.abilityPhaseState === 'WINDUP') {
          coreMat.color.setHex(0xeba844);
          coreMat.emissive.setHex(0xd47618);
          coreMat.emissiveIntensity = 1.15 + snapshot.windupProgress * 1.45;
        } else if (!snapshot.shieldActive) {
          coreMat.color.setHex(isDiag ? 0xf2cb6c : 0x85e4f7);
          coreMat.emissive.setHex(isDiag ? 0xd98f24 : 0x3baed4);
          coreMat.emissiveIntensity = 1.55;
        } else {
          coreMat.color.setHex(0x5b95b0);
          coreMat.emissive.setHex(0x285b75);
          coreMat.emissiveIntensity = 0.68;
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
        crownAngle = 0;
        smoothedTorsoY = 0;
        smoothedLimbRaise = 0;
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
