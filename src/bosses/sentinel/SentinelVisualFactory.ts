import * as THREE from 'three';
import type { DamageResult } from '../../combat/CombatTypes';
import type { RealityRenderRegistry } from '../../reality/RealityRenderRegistry';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { BossVisualHandle, BossVisualSnapshot } from '../BossTypes';

/**
 * Procedural Three.js model for SENTINEL — Guardian of Access.
 * Features a hovering octagonal security monolith, central cyan energy core,
 * counter-rotating mechanical ring assemblies, four orbiting structural shield
 * plates with amber indicators, Diagnostic cyan wireframes, and full GPU disposal.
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

    // 1. Dark metallic octagonal outer pylon housing
    const hullGeo = this.track(new THREE.CylinderGeometry(1.05, 0.82, 2.75, 8));
    const hullMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x1b2735,
        roughness: 0.42,
        metalness: 0.68,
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

    // 2. Central glowing cyan Energy Core / Weak Point (+Z forward aperture)
    const coreGeo = this.track(new THREE.OctahedronGeometry(0.54, 1));
    const coreMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x5aeaff,
        emissive: 0x2cc8ff,
        emissiveIntensity: 1.5,
        roughness: 0.18,
        metalness: 0.15,
      }),
    );
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.set(0, 0, 0.88);
    root.add(coreMesh);

    // 3. Dual counter-rotating mechanical stabilizer rings
    const ringGeoOuter = this.track(new THREE.TorusGeometry(1.48, 0.08, 8, 28));
    const ringGeoInner = this.track(new THREE.TorusGeometry(1.24, 0.055, 8, 24));
    const ringMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0x2f4358,
        emissive: 0x164a70,
        emissiveIntensity: 0.45,
        roughness: 0.38,
        metalness: 0.72,
      }),
    );
    const outerRing = new THREE.Mesh(ringGeoOuter, ringMat);
    const innerRing = new THREE.Mesh(ringGeoInner, ringMat);
    innerRing.rotation.x = Math.PI * 0.35;
    root.add(outerRing);
    root.add(innerRing);

    // 4. Rotating Structural Shield Assembly (4 curved/angled barrier plates + amber field trim)
    const shieldAssembly = new THREE.Group();
    const plateGeo = this.track(new THREE.BoxGeometry(1.18, 2.2, 0.14));
    const plateMat = this.track(
      new THREE.MeshStandardMaterial({
        color: 0xffb338,
        emissive: 0xff7b00,
        emissiveIntensity: 0.75,
        transparent: true,
        opacity: 0.44,
        roughness: 0.22,
        metalness: 0.25,
        depthWrite: false,
      }),
    );
    const plateWireGeo = this.track(new THREE.EdgesGeometry(plateGeo));
    const plateAmberLineMat = this.track(
      new THREE.LineBasicMaterial({
        color: 0xffbe42,
        transparent: true,
        opacity: 0.9,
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

        const isDiag = snapshot.activeReality === 'DIAGNOSTIC';
        hullWire.visible = isDiag;

        // Hover bob & staggered shudder
        if (snapshot.lifecycleState === 'STAGGERED') {
          hullMesh.rotation.z = Math.sin(snapshot.timeSeconds * 22) * 0.14;
          hullMesh.position.y = -0.18;
        } else {
          hullMesh.rotation.z = 0;
          hullMesh.position.y = Math.sin(snapshot.timeSeconds * 2.1) * 0.12;
        }

        // Rotate rings
        const ringSpeed =
          snapshot.lifecycleState === 'PHASE_TRANSITION'
            ? 4.2
            : snapshot.abilityPhaseState === 'WINDUP'
              ? 3.1
              : 1.0 + snapshot.phaseIndex * 0.35;
        outerRing.rotation.z += deltaSeconds * ringSpeed;
        outerRing.rotation.x += deltaSeconds * 0.45 * ringSpeed;
        innerRing.rotation.y -= deltaSeconds * 1.4 * ringSpeed;

        // Shield visibility strictly synchronized with ShieldComponent & lifecycle
        shieldAssembly.visible = snapshot.shieldActive;
        if (snapshot.shieldActive) {
          shieldAssembly.rotation.y += deltaSeconds * (0.9 + snapshot.phaseIndex * 0.35);
          plateMat.opacity = isDiag ? 0.56 : 0.4;
          plateAmberLineMat.color.setHex(isDiag ? 0x4ce6ff : 0xffbe42);
        }

        // Central core color & emissive feedback per state
        if (flashTimer > 0) {
          flashTimer = Math.max(0, flashTimer - deltaSeconds);
          coreMat.color.setHex(0xffffff);
          coreMat.emissive.setHex(0x88f4ff);
          coreMat.emissiveIntensity = 3.6;
        } else if (snapshot.lifecycleState === 'PHASE_TRANSITION') {
          coreMat.color.setHex(0xffc44d);
          coreMat.emissive.setHex(0xff8c1a);
          coreMat.emissiveIntensity = 2.6;
        } else if (snapshot.abilityPhaseState === 'WINDUP') {
          coreMat.color.setHex(snapshot.activeAbilityId === 'sentinel-shockwave' ? 0xffa726 : 0x62ecff);
          coreMat.emissive.setHex(snapshot.activeAbilityId === 'sentinel-shockwave' ? 0xff7b00 : 0x33d6ff);
          coreMat.emissiveIntensity = 1.7 + snapshot.windupProgress * 2.5;
        } else if (!snapshot.shieldActive) {
          coreMat.color.setHex(isDiag ? 0xffd166 : 0x6ef2ff);
          coreMat.emissive.setHex(isDiag ? 0xff9f1c : 0x2cc8ff);
          coreMat.emissiveIntensity = 2.1;
        } else {
          coreMat.color.setHex(0x3ab4d8);
          coreMat.emissive.setHex(0x1678a8);
          coreMat.emissiveIntensity = 1.05;
        }

        coreMesh.rotation.y += deltaSeconds * 1.8;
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
