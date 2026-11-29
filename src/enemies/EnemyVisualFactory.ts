import * as THREE from 'three';
import type { DamageResult } from '../combat/CombatTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { EnemyClassId, EnemyVisualHandle, EnemyVisualStateSnapshot } from './EnemyTypes';

interface EnemySharedAssets {
  fragmentBodyGeo: THREE.OctahedronGeometry;
  fragmentRingGeo: THREE.TorusGeometry;
  wardenTorsoGeo: THREE.BoxGeometry;
  wardenShoulderGeo: THREE.BoxGeometry;
  wardenShieldGeo: THREE.CylinderGeometry;
  stalkerCoreGeo: THREE.OctahedronGeometry;
  stalkerWingGeo: THREE.TetrahedronGeometry;
  weakPointGeo: THREE.OctahedronGeometry;
  wireMatCyan: THREE.LineBasicMaterial;
  wireMatViolet: THREE.LineBasicMaterial;
  weakPointMat: THREE.MeshStandardMaterial;
}

/**
 * Shared procedural Three.js factory generating grounded industrial mechanical
 * silhouettes for FRAGMENTS, WARDENS, and GLITCH STALKERS with damped state-aware
 * articulation, restrained status optics, and clean GPU disposal.
 */
export class EnemyVisualFactory {
  readonly group = new THREE.Group();

  private readonly assets: EnemySharedAssets;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-enemies';

    this.assets = {
      fragmentBodyGeo: this.track(new THREE.OctahedronGeometry(0.42, 0)),
      fragmentRingGeo: this.track(new THREE.TorusGeometry(0.54, 0.045, 6, 18)),
      wardenTorsoGeo: this.track(new THREE.BoxGeometry(1.12, 1.48, 0.96)),
      wardenShoulderGeo: this.track(new THREE.BoxGeometry(0.32, 0.72, 0.72)),
      wardenShieldGeo: this.track(new THREE.CylinderGeometry(1.18, 1.18, 2.05, 16, 1, true)),
      stalkerCoreGeo: this.track(new THREE.OctahedronGeometry(0.46, 0)),
      stalkerWingGeo: this.track(new THREE.TetrahedronGeometry(0.32, 0)),
      weakPointGeo: this.track(new THREE.OctahedronGeometry(0.22, 0)),
      wireMatCyan: this.track(
        new THREE.LineBasicMaterial({ color: 0x4ae6ff, transparent: true, opacity: 0.82 }),
      ),
      wireMatViolet: this.track(
        new THREE.LineBasicMaterial({ color: 0xb978ff, transparent: true, opacity: 0.85 }),
      ),
      weakPointMat: this.track(
        new THREE.MeshStandardMaterial({
          color: 0xf0be5c,
          emissive: 0xd98e26,
          emissiveIntensity: 1.15,
          roughness: 0.25,
          metalness: 0.2,
        }),
      ),
    };
  }

  createVisual(id: string, classId: EnemyClassId, initialPos: Vec3Tuple): EnemyVisualHandle {
    const root = new THREE.Group();
    root.name = id;
    root.position.set(initialPos.x, initialPos.y, initialPos.z);

    // Physically plausible ceramic/alloy armor hulls rather than dark neon blocks
    const chassisMat = this.track(
      new THREE.MeshStandardMaterial({
        color: classId === 'WARDEN' ? 0x56626f : classId === 'GLITCH_STALKER' ? 0x495066 : 0xcad3dc,
        roughness: classId === 'FRAGMENT' ? 0.42 : 0.5,
        metalness: classId === 'FRAGMENT' ? 0.24 : 0.62,
        transparent: classId === 'GLITCH_STALKER',
        opacity: 1,
      }),
    );

    const frameMat = this.track(
      new THREE.MeshStandardMaterial({
        color: classId === 'WARDEN' ? 0x3b444f : 0x6f7d8b,
        roughness: 0.4,
        metalness: 0.72,
        transparent: classId === 'GLITCH_STALKER',
        opacity: 1,
      }),
    );

    const coreColor = classId === 'WARDEN' ? 0xe59c3c : classId === 'GLITCH_STALKER' ? 0x9c72e8 : 0x52b8d8;
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: coreColor,
        emissive: coreColor,
        emissiveIntensity: 0.78,
        roughness: 0.28,
        metalness: 0.18,
        transparent: classId === 'GLITCH_STALKER',
        opacity: 1,
      }),
    );

    let mainMesh: THREE.Mesh;
    let rotatingSegment: THREE.Object3D | null = null;
    let secondarySegment: THREE.Object3D | null = null;
    let leftShoulderMesh: THREE.Mesh | null = null;
    let rightShoulderMesh: THREE.Mesh | null = null;
    let shieldMesh: THREE.Mesh | null = null;
    let weakPointMesh: THREE.Mesh | null = null;
    let diagnosticOutline: THREE.LineSegments | null = null;
    const stalkerWings: THREE.Mesh[] = [];

    if (classId === 'FRAGMENT') {
      mainMesh = new THREE.Mesh(this.assets.fragmentBodyGeo, chassisMat);
      mainMesh.castShadow = true;
      root.add(mainMesh);

      const edgesGeo = this.track(new THREE.EdgesGeometry(this.assets.fragmentBodyGeo));
      diagnosticOutline = new THREE.LineSegments(edgesGeo, this.assets.wireMatCyan);
      diagnosticOutline.visible = false;
      mainMesh.add(diagnosticOutline);

      const ringMesh = new THREE.Mesh(this.assets.fragmentRingGeo, frameMat);
      ringMesh.rotation.x = Math.PI * 0.5;
      root.add(ringMesh);
      rotatingSegment = ringMesh;

      const innerRing = new THREE.Mesh(this.assets.fragmentRingGeo, coreMat);
      innerRing.scale.setScalar(0.72);
      innerRing.rotation.y = Math.PI * 0.25;
      root.add(innerRing);
      secondarySegment = innerRing;

      weakPointMesh = new THREE.Mesh(this.assets.weakPointGeo, this.assets.weakPointMat);
      weakPointMesh.position.set(0, 0, 0.42);
      weakPointMesh.visible = false;
      root.add(weakPointMesh);
    } else if (classId === 'WARDEN') {
      mainMesh = new THREE.Mesh(this.assets.wardenTorsoGeo, chassisMat);
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;
      root.add(mainMesh);

      const leftShoulder = new THREE.Mesh(this.assets.wardenShoulderGeo, frameMat);
      leftShoulder.position.set(-0.74, 0.32, 0);
      mainMesh.add(leftShoulder);
      leftShoulderMesh = leftShoulder;

      const rightShoulder = new THREE.Mesh(this.assets.wardenShoulderGeo, frameMat);
      rightShoulder.position.set(0.74, 0.32, 0);
      mainMesh.add(rightShoulder);
      rightShoulderMesh = rightShoulder;

      const visor = new THREE.Mesh(this.assets.weakPointGeo, coreMat);
      visor.position.set(0, 0.48, 0.48);
      visor.scale.set(1.8, 0.42, 0.35);
      mainMesh.add(visor);

      const edgesGeo = this.track(new THREE.EdgesGeometry(this.assets.wardenTorsoGeo));
      diagnosticOutline = new THREE.LineSegments(edgesGeo, this.assets.wireMatCyan);
      diagnosticOutline.visible = false;
      mainMesh.add(diagnosticOutline);

      const shieldMat = this.track(
        new THREE.MeshStandardMaterial({
          color: 0xe3a84f,
          emissive: 0xc2771d,
          emissiveIntensity: 0.42,
          transparent: true,
          opacity: 0.24,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      shieldMesh = new THREE.Mesh(this.assets.wardenShieldGeo, shieldMat);
      root.add(shieldMesh);

      weakPointMesh = new THREE.Mesh(this.assets.weakPointGeo, this.assets.weakPointMat);
      weakPointMesh.position.set(0, 0.25, 0.58);
      weakPointMesh.visible = false;
      root.add(weakPointMesh);
    } else {
      mainMesh = new THREE.Mesh(this.assets.stalkerCoreGeo, chassisMat);
      mainMesh.scale.set(1.0, 1.52, 0.84);
      mainMesh.castShadow = true;
      root.add(mainMesh);

      const edgesGeo = this.track(new THREE.EdgesGeometry(this.assets.stalkerCoreGeo));
      diagnosticOutline = new THREE.LineSegments(edgesGeo, this.assets.wireMatViolet);
      diagnosticOutline.visible = false;
      mainMesh.add(diagnosticOutline);

      const shardGroup = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const wing = new THREE.Mesh(this.assets.stalkerWingGeo, frameMat);
        const angle = (i * Math.PI * 2) / 3;
        wing.position.set(Math.cos(angle) * 0.62, (i - 1) * 0.24, Math.sin(angle) * 0.62);
        shardGroup.add(wing);
        stalkerWings.push(wing);
      }
      root.add(shardGroup);
      rotatingSegment = shardGroup;

      const sensorEye = new THREE.Mesh(this.assets.weakPointGeo, coreMat);
      sensorEye.position.set(0, 0.14, 0.36);
      sensorEye.scale.setScalar(0.58);
      mainMesh.add(sensorEye);

      weakPointMesh = new THREE.Mesh(this.assets.weakPointGeo, this.assets.weakPointMat);
      weakPointMesh.position.set(0, 0.22, 0.44);
      weakPointMesh.visible = false;
      root.add(weakPointMesh);
    }

    this.group.add(root);
    let flashRemaining = 0;
    let smoothedPitch = 0;
    let smoothedRoll = 0;
    let smoothedY = 0;
    let smoothedFlare = 0;
    let smoothedSpread = 0.62;

    return {
      id,
      classId,
      syncTransform(position: Vec3Tuple, yaw: number): void {
        root.position.set(position.x, position.y, position.z);
        root.rotation.y = yaw;
      },

      updateVisuals(snapshot: EnemyVisualStateSnapshot, deltaSeconds: number): void {
        if (snapshot.state === 'DEAD') {
          root.visible = false;
          return;
        }
        root.visible = true;
        if (deltaSeconds <= 0) return;

        const dt = Math.min(0.05, deltaSeconds);
        const damp = 1 - Math.exp(-10 * dt);
        const isDiag = snapshot.activeReality === 'DIAGNOSTIC';

        if (diagnosticOutline) {
          diagnosticOutline.visible = isDiag;
        }
        if (weakPointMesh) {
          weakPointMesh.visible = isDiag;
          weakPointMesh.rotation.y += dt * 1.4;
        }
        if (shieldMesh) {
          shieldMesh.visible = snapshot.shieldActive;
          const shieldMat = shieldMesh.material as THREE.MeshStandardMaterial;
          shieldMat.opacity = isDiag ? 0.38 : 0.22;
          shieldMesh.rotation.y += dt * 0.24;
        }

        // Weighted vertical poise per enemy archetype (minimal bob on heavy Wardens)
        const bobAmp = classId === 'WARDEN' ? 0.022 : classId === 'GLITCH_STALKER' ? 0.055 : 0.06;
        const bobFreq = classId === 'WARDEN' ? 2.4 : classId === 'GLITCH_STALKER' ? 3.0 : 2.1;
        const recoveryDip = snapshot.state === 'RECOVERY' ? -0.09 : snapshot.state === 'STAGGER' ? -0.11 : 0;
        const targetY = Math.sin(snapshot.timeSeconds * bobFreq) * bobAmp + recoveryDip;
        smoothedY += (targetY - smoothedY) * damp;
        mainMesh.position.y = smoothedY;

        // Deliberate forward lean / telegraph pullback / attack lunge with damped inertia
        const targetPitch =
          snapshot.state === 'CHASE'
            ? 0.11
            : snapshot.state === 'ATTACK'
              ? 0.2
              : snapshot.state === 'TELEGRAPH' || snapshot.isCharging
                ? -0.14 * (0.35 + snapshot.chargeProgress * 0.65)
                : snapshot.state === 'RECOVERY'
                  ? 0.06
                  : 0;
        smoothedPitch += (targetPitch - smoothedPitch) * damp;
        mainMesh.rotation.x = smoothedPitch;

        const targetRoll =
          snapshot.state === 'STAGGER'
            ? Math.sin(snapshot.timeSeconds * 11) * 0.12
            : classId === 'WARDEN' && snapshot.velocitySpeed > 0.2
              ? Math.sin(snapshot.timeSeconds * 4.2) * 0.035
              : 0;
        smoothedRoll += (targetRoll - smoothedRoll) * damp;
        mainMesh.rotation.z = smoothedRoll;

        // Warden heavy shoulder hydraulics brace outward during telegraph/attack
        if (leftShoulderMesh && rightShoulderMesh) {
          const targetFlare =
            snapshot.state === 'TELEGRAPH' || snapshot.isCharging
              ? 0.13 * (0.3 + snapshot.chargeProgress * 0.7)
              : snapshot.state === 'ATTACK'
                ? 0.16
                : 0;
          smoothedFlare += (targetFlare - smoothedFlare) * damp;
          leftShoulderMesh.position.x = -0.74 - smoothedFlare;
          rightShoulderMesh.position.x = 0.74 + smoothedFlare;
          leftShoulderMesh.rotation.z = smoothedFlare * 0.75;
          rightShoulderMesh.rotation.z = -smoothedFlare * 0.75;
        }

        // Measured purposeful mechanical ring articulation (stops continuous uniform fast spin)
        if (rotatingSegment) {
          const rotSpeed =
            snapshot.state === 'TELEGRAPH' || snapshot.isCharging
              ? 2.8
              : snapshot.state === 'ATTACK'
                ? 3.6
                : snapshot.state === 'DETECT'
                  ? 1.6
                  : snapshot.state === 'RECOVERY'
                    ? 0.18
                    : 0.42;
          rotatingSegment.rotation.y += dt * rotSpeed;
          const targetScale =
            snapshot.state === 'TELEGRAPH' || snapshot.isCharging
              ? 1 + snapshot.chargeProgress * 0.14
              : snapshot.state === 'RECOVERY'
                ? 0.92
                : 1.0;
          const curScale = rotatingSegment.scale.x + (targetScale - rotatingSegment.scale.x) * damp;
          rotatingSegment.scale.setScalar(curScale);
        }

        if (secondarySegment) {
          const secSpeed = snapshot.isCharging ? 2.4 : snapshot.state === 'ATTACK' ? 3.2 : 0.55;
          secondarySegment.rotation.z += dt * secSpeed;
        }

        // Smooth Glitch Stalker assembly/disassembly spread (eliminates erratic jitter flicker)
        if (classId === 'GLITCH_STALKER') {
          const phaseMatches = snapshot.phase === snapshot.activeReality;
          const baseOpacity = phaseMatches ? 0.96 : 0.26;
          const finalOpacity = snapshot.isDimensionalTransitioning
            ? Math.min(baseOpacity, snapshot.transitionAlpha)
            : baseOpacity;
          chassisMat.opacity = finalOpacity;
          frameMat.opacity = finalOpacity;
          coreMat.opacity = finalOpacity;
          chassisMat.wireframe = isDiag && !phaseMatches;
          coreMat.color.setHex(snapshot.phase === 'DIAGNOSTIC' ? 0x56cfe8 : 0x9c72e8);
          coreMat.emissive.setHex(snapshot.phase === 'DIAGNOSTIC' ? 0x3ba8c9 : 0x7c50c7);

          const targetSpread =
            snapshot.isDimensionalTransitioning || !phaseMatches
              ? 0.88
              : snapshot.state === 'TELEGRAPH' || snapshot.isCharging
                ? 0.52
                : 0.62;
          smoothedSpread += (targetSpread - smoothedSpread) * damp;
          for (let i = 0; i < stalkerWings.length; i++) {
            const angle = (i * Math.PI * 2) / 3;
            stalkerWings[i]!.position.set(
              Math.cos(angle) * smoothedSpread,
              (i - 1) * 0.24,
              Math.sin(angle) * smoothedSpread,
            );
          }
          mainMesh.position.x = 0;
        } else {
          mainMesh.position.x = 0;
          chassisMat.wireframe = isDiag && classId === 'FRAGMENT';
        }
        root.userData.visualState = snapshot.state;

        if (flashRemaining > 0) {
          flashRemaining = Math.max(0, flashRemaining - dt);
          coreMat.emissiveIntensity = 2.1;
        } else if (snapshot.isCharging) {
          coreMat.emissiveIntensity = 1.0 + snapshot.chargeProgress * 1.45;
        } else {
          coreMat.emissiveIntensity = snapshot.state === 'DETECT' ? 1.25 : 0.78;
        }
      },

      flashHit(_result: DamageResult): void {
        flashRemaining = 0.12;
      },

      setDead(dead: boolean): void {
        root.visible = !dead;
      },

      resetVisuals(): void {
        flashRemaining = 0;
        smoothedPitch = 0;
        smoothedRoll = 0;
        smoothedY = 0;
        smoothedFlare = 0;
        smoothedSpread = 0.62;
        root.visible = true;
        root.position.set(initialPos.x, initialPos.y, initialPos.z);
        mainMesh.position.set(0, 0, 0);
        mainMesh.rotation.set(0, 0, 0);
        chassisMat.opacity = 1;
        chassisMat.wireframe = false;
        frameMat.opacity = 1;
        coreMat.opacity = 1;
        coreMat.emissiveIntensity = 0.78;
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
