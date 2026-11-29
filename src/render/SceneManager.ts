import * as THREE from 'three';
import type { AnchorVisualDriver } from '../anchors/AnchorActionExecutor';
import type { RealityMode } from '../reality/RealityTypes';
import type { GreyboxLabLayout } from '../world/GreyboxLabLayout';
import {
  buildAetherionFacility,
  type BuiltFacility,
  type FacilityBuildStats,
} from './environment/AetherionFacilityBuilder';

const BASE_FOV = 75;
const TRANSITION_FOV_PULSE_DURATION = 0.18;
const DASH_FOV_EXPANSION = 7.0;

/**
 * Owns the Three.js Scene, PerspectiveCamera, calibrated sci-fi lighting rig,
 * atmospheric fog, Dual-Reality material/lighting switching, and GPU disposal.
 */
export class SceneManager {
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;

  private facility: BuiltFacility | null = null;
  private readonly lightTargets: THREE.Object3D[] = [];
  private hemiLight!: THREE.HemisphereLight;
  private dirLight!: THREE.DirectionalLight;
  private spotMain!: THREE.SpotLight;
  private spotRamp!: THREE.SpotLight;
  private corridorLight!: THREE.PointLight;
  private doorwayAmber!: THREE.PointLight;

  private readonly renderedBg = new THREE.Color(0x080f18);
  private readonly diagnosticBg = new THREE.Color(0x030811);
  private transitionPulseRemaining = 0;
  private dashFovOffset = 0;
  private dashFovActive = false;
  private disposed = false;

  constructor(aspect = 16 / 9) {
    this.scene = new THREE.Scene();
    this.scene.background = this.renderedBg.clone();
    this.scene.fog = new THREE.FogExp2(0x080f18, 0.024);

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, aspect, 0.1, 160);
    this.camera.rotation.order = 'YXZ';

    this.setupLighting();
  }

  get facilityStats(): FacilityBuildStats | null {
    return this.facility?.stats ?? null;
  }

  getAnchorVisualDriver(): AnchorVisualDriver {
    if (!this.facility) {
      throw new Error('Facility must be built before accessing AnchorVisualDriver');
    }
    return this.facility.anchorVisualDriver;
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Build the detailed AETHERION research facility aligned to the layout colliders. */
  buildGreyboxLab(layout: GreyboxLabLayout): void {
    if (this.disposed) return;
    if (this.facility) {
      this.scene.remove(this.facility.root);
      this.facility.dispose();
      this.facility = null;
    }

    const built = buildAetherionFacility(layout);
    this.facility = built;
    this.scene.add(built.root);
  }

  /** Switch facility materials, visibility, fog, and lighting for the target RealityMode. */
  applyRealityMode(mode: RealityMode, triggerPulse = true): void {
    if (this.disposed) return;

    this.facility?.applyRealityMode(mode);

    const isDiagnostic = mode === 'DIAGNOSTIC';
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(isDiagnostic ? this.diagnosticBg : this.renderedBg);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(isDiagnostic ? this.diagnosticBg : this.renderedBg);
      this.scene.fog.density = isDiagnostic ? 0.017 : 0.024;
    }

    if (isDiagnostic) {
      this.hemiLight.color.setHex(0x49c6ff);
      this.hemiLight.groundColor.setHex(0x06101c);
      this.hemiLight.intensity = 0.42;
      this.dirLight.intensity = 0.48;
      this.spotMain.intensity = 10;
      this.spotRamp.intensity = 10;
      this.corridorLight.intensity = 5.0;
      this.doorwayAmber.intensity = 3.0;
    } else {
      this.hemiLight.color.setHex(0x88b5da);
      this.hemiLight.groundColor.setHex(0x101822);
      this.hemiLight.intensity = 0.58;
      this.dirLight.intensity = 1.15;
      this.spotMain.intensity = 28;
      this.spotRamp.intensity = 24;
      this.corridorLight.intensity = 8.5;
      this.doorwayAmber.intensity = 5.5;
    }

    if (triggerPulse) {
      this.transitionPulseRemaining = TRANSITION_FOV_PULSE_DURATION;
    }
  }

  /** Toggle smooth temporary FOV expansion for Phase Dash without altering camera rotation. */
  setDashFovActive(active: boolean): void {
    this.dashFovActive = active;
  }

  /** Advance subtle animated facility details and reality/dash FOV effects. */
  update(deltaSeconds: number): void {
    if (this.disposed) return;
    this.facility?.update(deltaSeconds);

    let realityFovOffset = 0;
    if (this.transitionPulseRemaining > 0) {
      this.transitionPulseRemaining = Math.max(0, this.transitionPulseRemaining - deltaSeconds);
      const t = this.transitionPulseRemaining / TRANSITION_FOV_PULSE_DURATION;
      realityFovOffset = Math.sin(t * Math.PI) * 1.6;
    }

    const targetDashFov = this.dashFovActive ? DASH_FOV_EXPANSION : 0;
    const rate = this.dashFovActive ? 28 : 14;
    this.dashFovOffset += (targetDashFov - this.dashFovOffset) * (1 - Math.exp(-rate * deltaSeconds));
    if (!this.dashFovActive && Math.abs(this.dashFovOffset) < 0.01) {
      this.dashFovOffset = 0;
    }

    const targetFov = BASE_FOV + realityFovOffset + this.dashFovOffset;
    if (Math.abs(this.camera.fov - targetFov) > 0.005) {
      this.camera.fov = targetFov;
      this.camera.updateProjectionMatrix();
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.facility) {
      this.scene.remove(this.facility.root);
      this.facility.dispose();
      this.facility = null;
    }

    for (const target of this.lightTargets) {
      this.scene.remove(target);
    }
    this.lightTargets.length = 0;

    this.scene.clear();
  }

  private setupLighting(): void {
    this.hemiLight = new THREE.HemisphereLight(0x88b5da, 0x101822, 0.58);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xe4f3ff, 1.15);
    this.dirLight.position.set(12, 22, 14);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 70;
    this.dirLight.shadow.camera.left = -22;
    this.dirLight.shadow.camera.right = 22;
    this.dirLight.shadow.camera.top = 22;
    this.dirLight.shadow.camera.bottom = -22;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.02;
    this.scene.add(this.dirLight);

    this.spotMain = this.addSpotLight(
      0x88e2ff,
      28,
      26,
      Math.PI / 4,
      0.65,
      1.5,
      new THREE.Vector3(2.5, 5.7, 1.5),
      new THREE.Vector3(2.5, 0.8, -2.5),
    );

    this.spotRamp = this.addSpotLight(
      0x6cd6ff,
      24,
      24,
      Math.PI / 4,
      0.6,
      1.5,
      new THREE.Vector3(-8.0, 5.6, -7.0),
      new THREE.Vector3(-8.0, 1.2, -10.5),
    );

    this.corridorLight = new THREE.PointLight(0x45c8ff, 8.5, 18, 1.5);
    this.corridorLight.position.set(8.1, 4.1, -4.0);
    this.scene.add(this.corridorLight);

    this.doorwayAmber = new THREE.PointLight(0xffa630, 5.5, 11, 1.7);
    this.doorwayAmber.position.set(8.0, 2.8, 4.0);
    this.scene.add(this.doorwayAmber);
  }

  private addSpotLight(
    color: number,
    intensity: number,
    distance: number,
    angle: number,
    penumbra: number,
    decay: number,
    position: THREE.Vector3,
    targetPosition: THREE.Vector3,
  ): THREE.SpotLight {
    const spot = new THREE.SpotLight(color, intensity, distance, angle, penumbra, decay);
    spot.position.copy(position);
    spot.target.position.copy(targetPosition);
    this.lightTargets.push(spot.target);
    this.scene.add(spot);
    this.scene.add(spot.target);
    return spot;
  }
}
