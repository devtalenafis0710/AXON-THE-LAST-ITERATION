import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js model for SENTINEL — Guardian of Access.
 * Features a heavy satin-ceramic and brushed-steel octagonal security monolith,
 * stabilized central optic core, damped mechanical rings, articulating armor shield
 * shutters, Diagnostic cyan wireframes, and full GPU disposal.
 */
export class SentinelVisualFactory {
  readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-sentinel-visual';
  }

  createSentinelVisual(
    initialPos: Vec3Tuple,
    registry?: RealityRenderRegistry,
  ): BossVisualHandle {
    const root = new THREE.Group();
    root.name = 'sentinel-boss-root';
    root.position.set(initialPos.x, initialPos.y, initialPos.z);

    // 1. Satin white-ceramic & steel octagonal monolith chassis
    const hullGeo = this.track(new THREE.CylinderGeometry(1.05, 0.82, 2.75, 8));
    const hullMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xc8d2dc,
        roughness: 0.42,
        metalness: 0.24,
      }),
    );
    const diagHullMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0b1c2c,
        emissive: 0x0e3f60,
        emissiveIntensity: 0.45,
        roughness: 0.5,
        metalness: 0.3,
      }),
    );
    const hullMesh = new THREE.Mesh(hullGeo, hullMat);
    hullMesh.castShadow = true;
    root.add(hullMesh);

    const hullEdgesGeo = this.track(new THREE.EdgesGeometry(hullGeo, 15));
    const diagWireMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0x45e6ff,
        transparent: true,
        opacity: 0.85,
      }),
    );
    const hullWire = new THREE.LineSegments(hullEdgesGeo, diagWireMat);
    hullMesh.add(hullWire);
    registry?.register({
      id: 'sentinel-hull',
      object: hullMesh,
      visibility: 'BOTH',
      diagnosticMaterial: diagHullMat,
      diagnosticOutline: hullWire,
    });

    // 2. Central Energy Core / Weak Point (+Z forward aperture)
    const coreGeo = this.track(new THREE.OctahedronGeometry(0.54, 1));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x7fd8f0,
        emissive: 0x359ec4,
        emissiveIntensity: 0.95,
        roughness: 0.22,
        metalness: 0.18,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.set(0, 0, 0.88);
    root.add(coreMesh);

    // 3. Brushed stainless-steel stabilizer rings (grounded industrial alloy, not glowing neon)
    const ringGeoOuter = this.track(new THREE.TorusGeometry(1.48, 0.075, 8, 28));
    const ringGeoInner = this.track(new THREE.TorusGeometry(1.24, 0.055, 8, 24));
    const ringMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5c6a78,
        roughness: 0.34,
        metalness: 0.78,
      }),
    );
    const outerRing = new THREE.Mesh(ringGeoOuter, ringMat);
    const innerRing = new THREE.Mesh(ringGeoInner, ringMat);
    innerRing.rotation.x = Math.PI * 0.35;
    root.add(outerRing);
    root.add(innerRing);

    // 4. Articulating Structural Shield Assembly (4 dark-steel & safety-amber barrier plates)
    const shieldAssembly = new THREE.Group();
    const plateGeo = this.track(new THREE.BoxGeometry(1.18, 2.2, 0.14));
    const plateMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xd99b3c,
        emissive: 0xa66516,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.36,
        roughness: 0.28,
        metalness: 0.32,
        depthWrite: false,
      }),
    );
    const plateWireGeo = this.track(new THREE.EdgesGeometry(plateGeo));
    const plateAmberLineMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0xe6a83e,
        transparent: true,
        opacity: 0.82,
      }),
    );

    const shieldPlates: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const plate = new THREE.Mesh(plateGeo, plateMat);
      plate.position.set(Math.sin(angle) * 1.62, 0, Math.cos(angle) * 1.62);
      plate.rotation.y = angle;
      plate.add(new THREE.LineSegments(plateWireGeo, plateAmberLineMat));
      shieldAssembly.add(plate);
      shieldPlates.push(plate);
    }
    root.add(shieldAssembly);

    this.group.add(root);
    let flashTimer = 0;
    let smoothedY = 0;
    let smoothedPitch = 0;
    let smoothedShieldRadius = 1.62;

    return {
      id: 'sentinel',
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
        const damp = 1 - Math.exp(-8 * dt);
        const isDiag = snapshot.activeReality === 'DIAGNOSTIC';
        hullWire.visible = isDiag;

        // Weighted hover poise, telegraph brace tilt, and heavy stagger drop
        const targetY =
          snapshot.lifecycleState === 'STAGGERED'
            ? -0.22
            : Math.sin(snapshot.timeSeconds * 1.45) * 0.065;
        smoothedY += (targetY - smoothedY) * damp;
        hullMesh.position.y = smoothedY;

        const targetPitch =
          snapshot.abilityPhaseState === 'WINDUP'
            ? -0.09 * snapshot.windupProgress
            : snapshot.abilityPhaseState === 'EXECUTING'
              ? 0.1
              : 0;
        smoothedPitch += (targetPitch - smoothedPitch) * damp;
        hullMesh.rotation.x = smoothedPitch;
        hullMesh.rotation.z =
          snapshot.lifecycleState === 'STAGGERED'
            ? Math.sin(snapshot.timeSeconds * 12) * 0.08
            : 0;

        // State-reactive stabilizer ring articulation (calm at rest, braced during windup)
        const ringSpeed =
          snapshot.lifecycleState === 'PHASE_TRANSITION'
            ? 1.9
            : snapshot.abilityPhaseState === 'WINDUP'
              ? 1.65
              : 0.34 + snapshot.phaseIndex * 0.12;
        outerRing.rotation.z += dt * ringSpeed;
        innerRing.rotation.y -= dt * ringSpeed * 0.85;

        // Shield assembly expands smoothly when active & tracks phase pressure
        shieldAssembly.visible = snapshot.shieldActive;
        if (snapshot.shieldActive) {
          shieldAssembly.rotation.y += dt * (0.28 + snapshot.phaseIndex * 0.1);
          const targetRadius = snapshot.abilityPhaseState === 'WINDUP' ? 1.82 : 1.62;
          smoothedShieldRadius += (targetRadius - smoothedShieldRadius) * damp;
          for (let i = 0; i < shieldPlates.length; i++) {
            const angle = (i * Math.PI) / 2;
            shieldPlates[i]!.position.set(
              Math.sin(angle) * smoothedShieldRadius,
              0,
              Math.cos(angle) * smoothedShieldRadius,
            );
          }
          plateMat.opacity = isDiag ? 0.48 : 0.32;
          plateAmberLineMat.color.setHex(isDiag ? 0x4ce6ff : 0xe6a83e);
        }

        // Purposeful central optic telemetry state
        if (flashTimer > 0) {
          flashTimer = Math.max(0, flashTimer - dt);
          coreMat.color.setHex(0xffffff);
          coreMat.emissive.setHex(0xa8ecff);
          coreMat.emissiveIntensity = 2.4;
        } else if (snapshot.lifecycleState === 'PHASE_TRANSITION') {
          coreMat.color.setHex(0xefc062);
          coreMat.emissive.setHex(0xd48420);
          coreMat.emissiveIntensity = 1.65;
        } else if (snapshot.abilityPhaseState === 'WINDUP') {
          coreMat.color.setHex(snapshot.activeAbilityId === 'sentinel-shockwave' ? 0xeba844 : 0x82dff5);
          coreMat.emissive.setHex(snapshot.activeAbilityId === 'sentinel-shockwave' ? 0xd47618 : 0x3bb4de);
          coreMat.emissiveIntensity = 1.1 + snapshot.windupProgress * 1.4;
        } else if (!snapshot.shieldActive) {
          coreMat.color.setHex(isDiag ? 0xf2cb6c : 0x8be4f8);
          coreMat.emissive.setHex(isDiag ? 0xd98f24 : 0x3eaed4);
          coreMat.emissiveIntensity = 1.45;
        } else {
          coreMat.color.setHex(0x69b0c9);
          coreMat.emissive.setHex(0x2d7896);
          coreMat.emissiveIntensity = 0.72;
        }

        coreMesh.rotation.y += dt * 0.65;
      },

      flashHit(_result: DamageResult): void {
        flashTimer = 0.14;
      },

      setDefeated(defeated: boolean): void {
        root.visible = !defeated;
      },

      resetVisuals(): void {
        flashTimer = 0;
        smoothedY = 0;
        smoothedPitch = 0;
        smoothedShieldRadius = 1.62;
        root.visible = false;
        hullMesh.position.y = 0;
        hullMesh.rotation.set(0, 0, 0);
        shieldAssembly.visible = true;
        shieldAssembly.rotation.set(0, 0, 0);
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
