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
  alertRingGeo: THREE.RingGeometry;
  wireMatCyan: THREE.LineBasicMaterial;
  wireMatViolet: THREE.LineBasicMaterial;
  weakPointMat: THREE.MeshStandardMaterial;
  weakPointHiddenMat: THREE.MeshBasicMaterial;
}

/**
 * Shared procedural Three.js factory generating distinct mechanical silhouettes
 * for FRAGMENTS, WARDENS, and GLITCH STALKERS with reusable geometry/materials
 * and clean disposal hooks.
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
      fragmentRingGeo: this.track(new THREE.TorusGeometry(0.54, 0.055, 6, 18)),
      wardenTorsoGeo: this.track(new THREE.BoxGeometry(1.12, 1.48, 0.96)),
      wardenShoulderGeo: this.track(new THREE.BoxGeometry(0.32, 0.72, 0.72)),
      wardenShieldGeo: this.track(new THREE.CylinderGeometry(1.18, 1.18, 2.05, 16, 1, true)),
      stalkerCoreGeo: this.track(new THREE.OctahedronGeometry(0.46, 0)),
      stalkerWingGeo: this.track(new THREE.TetrahedronGeometry(0.34, 0)),
      weakPointGeo: this.track(new THREE.OctahedronGeometry(0.22, 0)),
      alertRingGeo: this.track(new THREE.RingGeometry(0.55, 0.68, 20)),
      wireMatCyan: this.track(
        new THREE.LineBasicMaterial({ color: 0x4ae6ff, transparent: true, opacity: 0.8 }),
      ),
      wireMatViolet: this.track(
        new THREE.LineBasicMaterial({ color: 0xb978ff, transparent: true, opacity: 0.85 }),
      ),
      weakPointMat: this.track(
        new THREE.MeshStandardMaterial({
          color: 0xffb830,
          emissive: 0xff8c1a,
          emissiveIntensity: 1.9,
          roughness: 0.2,
          metalness: 0.15,
        }),
      ),
      weakPointHiddenMat: this.track(
        new THREE.MeshBasicMaterial({ visible: false }),
      ),
    };
  }

  createVisual(id: string, classId: EnemyClassId, initialPos: Vec3Tuple): EnemyVisualHandle {
    const root = new THREE.Group();
    root.name = id;
    root.position.set(initialPos.x, initialPos.y, initialPos.z);

    const chassisMat = this.track(
      new THREE.MeshStandardMaterial({
        color: classId === 'WARDEN' ? 0x263241 : classId === 'GLITCH_STALKER' ? 0x1d1d35 : 0x202c3a,
        roughness: 0.45,
        metalness: 0.62,
        transparent: classId === 'GLITCH_STALKER',
        opacity: 1,
      }),
    );

    const coreColor = classId === 'WARDEN' ? 0xff9f2f : classId === 'GLITCH_STALKER' ? 0xb468ff : 0x4ce6ff;
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: coreColor,
        emissive: coreColor,
        emissiveIntensity: 1.25,
        roughness: 0.25,
        metalness: 0.1,
        transparent: classId === 'GLITCH_STALKER',
        opacity: 1,
      }),
    );

    let mainMesh: THREE.Mesh;
    let rotatingSegment: THREE.Object3D | null = null;
    let shieldMesh: THREE.Mesh | null = null;
    let weakPointMesh: THREE.Mesh | null = null;
    let diagnosticOutline: THREE.LineSegments | null = null;

    if (classId === 'FRAGMENT') {
      mainMesh = new THREE.Mesh(this.assets.fragmentBodyGeo, chassisMat);
      mainMesh.castShadow = true;
      root.add(mainMesh);

      const edgesGeo = this.track(new THREE.EdgesGeometry(this.assets.fragmentBodyGeo));
      diagnosticOutline = new THREE.LineSegments(edgesGeo, this.assets.wireMatCyan);
      diagnosticOutline.visible = false;
      mainMesh.add(diagnosticOutline);

      const ringMesh = new THREE.Mesh(this.assets.fragmentRingGeo, coreMat);
      ringMesh.rotation.x = Math.PI * 0.5;
      root.add(ringMesh);
      rotatingSegment = ringMesh;

      weakPointMesh = new THREE.Mesh(this.assets.weakPointGeo, this.assets.weakPointMat);
      weakPointMesh.position.set(0, 0, 0.42);
      weakPointMesh.visible = false;
      root.add(weakPointMesh);
    } else if (classId === 'WARDEN') {
      mainMesh = new THREE.Mesh(this.assets.wardenTorsoGeo, chassisMat);
      mainMesh.castShadow = true;
      mainMesh.receiveShadow = true;
      root.add(mainMesh);

      const leftShoulder = new THREE.Mesh(this.assets.wardenShoulderGeo, chassisMat);
      leftShoulder.position.set(-0.74, 0.32, 0);
      mainMesh.add(leftShoulder);

      const rightShoulder = new THREE.Mesh(this.assets.wardenShoulderGeo, chassisMat);
      rightShoulder.position.set(0.74, 0.32, 0);
      mainMesh.add(rightShoulder);

      const visor = new THREE.Mesh(this.assets.weakPointGeo, coreMat);
      visor.position.set(0, 0.48, 0.48);
      visor.scale.set(1.8, 0.45, 0.4);
      mainMesh.add(visor);

      const edgesGeo = this.track(new THREE.EdgesGeometry(this.assets.wardenTorsoGeo));
      diagnosticOutline = new THREE.LineSegments(edgesGeo, this.assets.wireMatCyan);
      diagnosticOutline.visible = false;
      mainMesh.add(diagnosticOutline);

      const shieldMat = this.track(
        new THREE.MeshStandardMaterial({
          color: 0xffb338,
          emissive: 0xff7b00,
          emissiveIntensity: 0.72,
          transparent: true,
          opacity: 0.34,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      shieldMesh = new THREE.Mesh(this.assets.wardenShieldGeo, shieldMat);
      shieldMesh.position.set(0, 0, 0);
      root.add(shieldMesh);

      weakPointMesh = new THREE.Mesh(this.assets.weakPointGeo, this.assets.weakPointMat);
      weakPointMesh.position.set(0, 0.25, 0.58);
      weakPointMesh.visible = false;
      root.add(weakPointMesh);
    } else {
      mainMesh = new THREE.Mesh(this.assets.stalkerCoreGeo, chassisMat);
      mainMesh.scale.set(1.0, 1.55, 0.85);
      mainMesh.castShadow = true;
      root.add(mainMesh);

      const edgesGeo = this.track(new THREE.EdgesGeometry(this.assets.stalkerCoreGeo));
      diagnosticOutline = new THREE.LineSegments(edgesGeo, this.assets.wireMatViolet);
      diagnosticOutline.visible = false;
      mainMesh.add(diagnosticOutline);

      const shardGroup = new THREE.Group();
      for (let i = 0; i < 3; i++) {
        const wing = new THREE.Mesh(this.assets.stalkerWingGeo, coreMat);
        const angle = (i * Math.PI * 2) / 3;
        wing.position.set(Math.cos(angle) * 0.62, (i - 1) * 0.25, Math.sin(angle) * 0.62);
        shardGroup.add(wing);
      }
      root.add(shardGroup);
      rotatingSegment = shardGroup;

      weakPointMesh = new THREE.Mesh(this.assets.weakPointGeo, this.assets.weakPointMat);
      weakPointMesh.position.set(0, 0.22, 0.44);
      weakPointMesh.visible = false;
      root.add(weakPointMesh);
    }

    this.group.add(root);
    let flashRemaining = 0;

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

        const isDiag = snapshot.activeReality === 'DIAGNOSTIC';
        if (diagnosticOutline) {
          diagnosticOutline.visible = isDiag;
        }
        if (weakPointMesh) {
          weakPointMesh.visible = isDiag;
          weakPointMesh.rotation.y += deltaSeconds * 3.0;
        }
        if (shieldMesh) {
          shieldMesh.visible = snapshot.shieldActive;
          const shieldMat = shieldMesh.material as THREE.MeshStandardMaterial;
          shieldMat.opacity = isDiag ? 0.48 : 0.3;
          shieldMesh.rotation.y += deltaSeconds * 0.7;
        }

        // Hover/stride offset cleanly without mutating physics center
        const bobAmp = classId === 'WARDEN' ? 0.04 : 0.1;
        const bobFreq = classId === 'WARDEN' ? 3.5 : classId === 'GLITCH_STALKER' ? 5.2 : 2.8;
        const moveBoost = snapshot.velocitySpeed > 0.2 ? 1.5 : 1.0;
        mainMesh.position.y = Math.sin(snapshot.timeSeconds * bobFreq * moveBoost) * bobAmp;

        if (snapshot.state === 'STAGGER') {
          mainMesh.rotation.z = Math.sin(snapshot.timeSeconds * 24) * 0.18;
        } else {
          mainMesh.rotation.z = 0;
        }

        if (rotatingSegment) {
          const rotSpeed = snapshot.isCharging ? 6.5 : snapshot.state === 'DETECT' ? 3.4 : 1.5;
          rotatingSegment.rotation.y += deltaSeconds * rotSpeed;
        }

        // Handle reality-phase translucency cleanly for Glitch Stalkers
        if (classId === 'GLITCH_STALKER') {
          const phaseMatches = snapshot.phase === snapshot.activeReality;
          const baseOpacity = phaseMatches ? 0.96 : 0.24;
          const finalOpacity = snapshot.isDimensionalTransitioning
            ? Math.min(baseOpacity, snapshot.transitionAlpha)
            : baseOpacity;
          chassisMat.opacity = finalOpacity;
          coreMat.opacity = finalOpacity;
          chassisMat.wireframe = isDiag && !phaseMatches;
          coreMat.color.setHex(snapshot.phase === 'DIAGNOSTIC' ? 0x45e6ff : 0xb468ff);
          coreMat.emissive.setHex(snapshot.phase === 'DIAGNOSTIC' ? 0x45e6ff : 0xb468ff);
        } else {
          chassisMat.wireframe = isDiag && classId === 'FRAGMENT';
        }

        if (flashRemaining > 0) {
          flashRemaining = Math.max(0, flashRemaining - deltaSeconds);
          coreMat.emissiveIntensity = 3.2;
        } else if (snapshot.isCharging) {
          coreMat.emissiveIntensity = 1.6 + snapshot.chargeProgress * 2.4;
        } else {
          coreMat.emissiveIntensity = snapshot.state === 'DETECT' ? 2.1 : 1.25;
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
        root.visible = true;
        root.position.set(initialPos.x, initialPos.y, initialPos.z);
        mainMesh.position.y = 0;
        mainMesh.rotation.set(0, 0, 0);
        chassisMat.opacity = 1;
        chassisMat.wireframe = false;
        coreMat.opacity = 1;
        coreMat.emissiveIntensity = 1.25;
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
