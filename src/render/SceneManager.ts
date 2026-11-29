import * as THREE from 'three';
import type { AnchorVisualDriver } from '../anchors/AnchorActionExecutor';
import type { RealityMode } from '../reality/RealityTypes';
import type { GraphicsSettingsSnapshot } from '../ui/UITypes';
import type { GreyboxLabLayout, Vec3Tuple } from '../world/GreyboxLabLayout';
import type { WorldLayoutBundle } from '../world/WorldLayout';
import type { WorldRegionId } from '../world/WorldTypes';
import {
  buildAetherionFacility,
  type BuiltFacility,
  type FacilityBuildStats,
} from './environment/AetherionFacilityBuilder';
import type { TrainingTargetVisualHandle } from './environment/CombatTargetsVisualBuilder';
import {
  SECTOR_ACCENT_LIGHT_SPECS,
  getSectorLightingProfile,
} from './environment/EnvironmentLightingRegistry';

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
  private combatSectorLight!: THREE.PointLight;
  private guardianChamberLight!: THREE.PointLight;
  private masonChamberLight!: THREE.PointLight;
  private paradoxChamberLight!: THREE.PointLight;
  private axonChamberLight!: THREE.PointLight;
  private readonly sectorAccentLights: Array<{
    light: THREE.PointLight;
    renderedColorHex: number;
    diagnosticColorHex: number;
    renderedIntensity: number;
    diagnosticIntensity: number;
  }> = [];

  private activeRegionId: WorldRegionId = 'research-sector';
  private activeRealityMode: RealityMode = 'RENDERED';
  private readonly renderedBg = new THREE.Color(0x222e3a);
  private baseFov = BASE_FOV;
  private aimFovDelta = 0;
  private fogDensityScale = 1.0;
  private reducedMotion = false;
  private transitionPulseRemaining = 0;
  private dashFovOffset = 0;
  private dashFovActive = false;
  private shadowAnchorX = 0;
  private shadowAnchorZ = 0;
  private disposed = false;

  constructor(aspect = 16 / 9) {
    this.scene = new THREE.Scene();
    this.scene.background = this.renderedBg.clone();
    this.scene.fog = new THREE.FogExp2(0x222e3a, 0.008);

    this.camera = new THREE.PerspectiveCamera(BASE_FOV, aspect, 0.1, 260);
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

  getCombatTargetVisualHandles(): Map<string, TrainingTargetVisualHandle> {
    if (!this.facility) {
      throw new Error('Facility must be built before accessing combat target visual handles');
    }
    return this.facility.combatTargetVisuals;
  }

  getRealityRegistry() {
    if (!this.facility) {
      throw new Error('Facility must be built before accessing RealityRenderRegistry');
    }
    return this.facility.realityRegistry;
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Apply validated graphics settings (FOV, shadow casting, shadow map size, atmosphere density). */
  applyGraphicsSettings(settings: GraphicsSettingsSnapshot): void {
    if (this.disposed) return;
    this.baseFov = Math.max(60, Math.min(100, settings.fov));
    this.camera.fov = this.baseFov + this.dashFovOffset;
    this.camera.updateProjectionMatrix();

    this.dirLight.castShadow = settings.shadowsEnabled;
    if (
      this.dirLight.shadow.mapSize.x !== settings.shadowMapSize ||
      this.dirLight.shadow.mapSize.y !== settings.shadowMapSize
    ) {
      this.dirLight.shadow.mapSize.set(settings.shadowMapSize, settings.shadowMapSize);
      if (this.dirLight.shadow.map) {
        this.dirLight.shadow.map.dispose();
        this.dirLight.shadow.map = null;
      }
      this.dirLight.shadow.needsUpdate = true;
    }

    this.fogDensityScale =
      settings.effectsQuality === 'LOW' ? 0.85 : settings.effectsQuality === 'MEDIUM' ? 0.95 : 1.0;
    this.applyRegionLightingProfile(this.activeRegionId, this.activeRealityMode);
  }

  /** Suppress rapid FOV pulses and animated facility drift under Reduced Motion accessibility mode. */
  setReducedMotion(reduced: boolean): void {
    this.reducedMotion = reduced;
    if (reduced) {
      this.transitionPulseRemaining = 0;
      this.dashFovOffset = 0;
      if (Math.abs(this.camera.fov - this.baseFov) > 0.005) {
        this.camera.fov = this.baseFov;
        this.camera.updateProjectionMatrix();
      }
    }
  }

  getReducedMotion(): boolean {
    return this.reducedMotion;
  }

  getBaseFov(): number {
    return this.baseFov;
  }

  /** Build the detailed AETHERION research facility aligned to the layout colliders. */
  buildGreyboxLab(layout: GreyboxLabLayout, worldBundle?: WorldLayoutBundle): void {
    if (this.disposed) return;
    if (this.facility) {
      this.scene.remove(this.facility.root);
      this.facility.dispose();
      this.facility = null;
    }

    const built = buildAetherionFacility(layout, worldBundle);
    this.facility = built;
    this.scene.add(built.root);
  }

  /** Apply calibrated lighting & atmosphere adjustments for the currently occupied sector. */
  applyRegionLightingProfile(regionId: WorldRegionId, mode: RealityMode = this.activeRealityMode): void {
    if (this.disposed) return;
    this.activeRegionId = regionId;
    this.activeRealityMode = mode;
    const profile = getSectorLightingProfile(regionId);
    const isDiagnostic = mode === 'DIAGNOSTIC';

    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(isDiagnostic ? profile.diagnosticBgHex : profile.renderedBgHex);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(isDiagnostic ? profile.diagnosticBgHex : profile.renderedBgHex);
      this.scene.fog.density =
        (isDiagnostic ? profile.diagnosticFogDensity : profile.renderedFogDensity) *
        this.fogDensityScale;
    }
    if (!isDiagnostic) {
      this.hemiLight.color.setHex(profile.renderedHemiSkyHex);
      this.hemiLight.groundColor.setHex(profile.renderedHemiGroundHex);
      this.dirLight.color.setHex(profile.renderedDirColorHex);
    }
  }

  /** Switch facility materials, visibility, fog, and lighting for the target RealityMode. */
  applyRealityMode(mode: RealityMode, triggerPulse = true): void {
    if (this.disposed) return;
    this.activeRealityMode = mode;

    this.facility?.applyRealityMode(mode);

    const profile = getSectorLightingProfile(this.activeRegionId);
    const isDiagnostic = mode === 'DIAGNOSTIC';
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(isDiagnostic ? profile.diagnosticBgHex : profile.renderedBgHex);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(isDiagnostic ? profile.diagnosticBgHex : profile.renderedBgHex);
      this.scene.fog.density =
        (isDiagnostic ? profile.diagnosticFogDensity : profile.renderedFogDensity) *
        this.fogDensityScale;
    }

    if (isDiagnostic) {
      this.hemiLight.color.setHex(0x49c6ff);
      this.hemiLight.groundColor.setHex(0x06101c);
      this.hemiLight.intensity = 0.42;
      this.dirLight.color.setHex(0x7ad8ff);
      this.dirLight.intensity = 0.48;
      this.spotMain.color.setHex(0x49c6ff);
      this.spotMain.intensity = 10;
      this.spotRamp.color.setHex(0x49c6ff);
      this.spotRamp.intensity = 10;
      this.corridorLight.color.setHex(0x45c8ff);
      this.corridorLight.intensity = 5.0;
      this.doorwayAmber.intensity = 3.0;
      this.combatSectorLight.color.setHex(0x45c8ff);
      this.combatSectorLight.intensity = 6.5;
      this.guardianChamberLight.color.setHex(0x45c8ff);
      this.guardianChamberLight.intensity = 9.0;
      this.masonChamberLight.color.setHex(0x45c8ff);
      this.masonChamberLight.intensity = 9.0;
      this.paradoxChamberLight.color.setHex(0x62d4ff);
      this.paradoxChamberLight.intensity = 10.0;
      this.axonChamberLight.color.setHex(0x72e2ff);
      this.axonChamberLight.intensity = 12.0;
      for (const accent of this.sectorAccentLights) {
        accent.light.color.setHex(accent.diagnosticColorHex);
        accent.light.intensity = accent.diagnosticIntensity;
      }
    } else {
      this.hemiLight.color.setHex(profile.renderedHemiSkyHex);
      this.hemiLight.groundColor.setHex(profile.renderedHemiGroundHex);
      this.hemiLight.intensity = 1.25;
      this.dirLight.color.setHex(profile.renderedDirColorHex);
      this.dirLight.intensity = 1.95;
      this.spotMain.color.setHex(0xf4f8fc);
      this.spotMain.intensity = 32;
      this.spotRamp.color.setHex(0xf0f5fb);
      this.spotRamp.intensity = 28;
      this.corridorLight.color.setHex(0xf2f6fa);
      this.corridorLight.intensity = 14.0;
      this.doorwayAmber.intensity = 5.5;
      this.combatSectorLight.color.setHex(0xf2f7fc);
      this.combatSectorLight.intensity = 20.0;
      this.guardianChamberLight.color.setHex(0xedf4fc);
      this.guardianChamberLight.intensity = 26.0;
      this.masonChamberLight.color.setHex(0xffe0b5);
      this.masonChamberLight.intensity = 26.0;
      this.paradoxChamberLight.color.setHex(0xe0d8f8);
      this.paradoxChamberLight.intensity = 24.0;
      this.axonChamberLight.color.setHex(0xf0f6fc);
      this.axonChamberLight.intensity = 30.0;
      for (const accent of this.sectorAccentLights) {
        accent.light.color.setHex(accent.renderedColorHex);
        accent.light.intensity = accent.renderedIntensity;
      }
    }

    if (triggerPulse && !this.reducedMotion) {
      this.transitionPulseRemaining = TRANSITION_FOV_PULSE_DURATION;
    }
  }

  /** Toggle smooth temporary FOV expansion for Phase Dash without altering camera rotation. */
  setDashFovActive(active: boolean): void {
    this.dashFovActive = active;
  }

  /** Apply smooth optical ADS FOV delta (negative degrees when aiming down sights). */
  setAimFovDelta(deltaDegrees: number): void {
    this.aimFovDelta = Math.max(-35, Math.min(0, deltaDegrees));
  }

  /**
   * Anchor the directional shadow frustum to a texel-snapped world grid around NK-07
   * so dynamic directional shadows render cleanly across all five campaign sectors
   * (z in [-181, +42]) without shadow swimming.
   */
  updateShadowAnchor(worldPos: Vec3Tuple): void {
    if (this.disposed) return;
    const snapX = Math.round(worldPos.x * 0.5) * 2;
    const snapZ = Math.round(worldPos.z * 0.5) * 2;
    if (snapX === this.shadowAnchorX && snapZ === this.shadowAnchorZ) {
      return;
    }
    this.shadowAnchorX = snapX;
    this.shadowAnchorZ = snapZ;
    this.dirLight.target.position.set(snapX, 0, snapZ);
    this.dirLight.position.set(snapX + 12, 22, snapZ + 14);
    this.dirLight.target.updateMatrixWorld();
  }

  /** Return current directional light shadow anchor coordinates (for diagnostics/tests). */
  getShadowAnchor(): { readonly x: number; readonly z: number } {
    return { x: this.shadowAnchorX, z: this.shadowAnchorZ };
  }

  /** Advance subtle animated facility details and reality/dash/aim FOV effects. */
  update(deltaSeconds: number): void {
    if (this.disposed) return;
    if (deltaSeconds <= 0) return;
    this.facility?.update(this.reducedMotion ? deltaSeconds * 0.15 : deltaSeconds);

    let realityFovOffset = 0;
    if (!this.reducedMotion && this.transitionPulseRemaining > 0) {
      this.transitionPulseRemaining = Math.max(0, this.transitionPulseRemaining - deltaSeconds);
      const t = this.transitionPulseRemaining / TRANSITION_FOV_PULSE_DURATION;
      realityFovOffset = Math.sin(t * Math.PI) * 1.6;
    }

    const targetDashFov = !this.reducedMotion && this.dashFovActive ? DASH_FOV_EXPANSION : 0;
    const rate = this.dashFovActive ? 28 : 14;
    this.dashFovOffset += (targetDashFov - this.dashFovOffset) * (1 - Math.exp(-rate * deltaSeconds));
    if ((!this.dashFovActive || this.reducedMotion) && Math.abs(this.dashFovOffset) < 0.01) {
      this.dashFovOffset = 0;
    }

    const targetFov = Math.max(
      40,
      this.baseFov + this.aimFovDelta + realityFovOffset + this.dashFovOffset,
    );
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
    this.hemiLight = new THREE.HemisphereLight(0xf0f5fa, 0x627280, 1.25);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xf7f9fc, 1.95);
    this.dirLight.position.set(12, 22, 14);
    this.dirLight.target.position.set(0, 0, 0);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 85;
    this.dirLight.shadow.camera.left = -26;
    this.dirLight.shadow.camera.right = 26;
    this.dirLight.shadow.camera.top = 26;
    this.dirLight.shadow.camera.bottom = -26;
    this.dirLight.shadow.bias = -0.0004;
    this.dirLight.shadow.normalBias = 0.02;
    this.lightTargets.push(this.dirLight.target);
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    this.spotMain = this.addSpotLight(
      0xf4f8fc,
      32,
      30,
      Math.PI / 3.6,
      0.7,
      1.35,
      new THREE.Vector3(2.5, 5.7, 1.5),
      new THREE.Vector3(2.5, 0.8, -2.5),
    );

    this.spotRamp = this.addSpotLight(
      0xf0f5fb,
      28,
      28,
      Math.PI / 3.6,
      0.65,
      1.35,
      new THREE.Vector3(-8.0, 5.6, -7.0),
      new THREE.Vector3(-8.0, 1.2, -10.5),
    );

    this.corridorLight = new THREE.PointLight(0xf2f6fa, 14.0, 22, 1.35);
    this.corridorLight.position.set(8.1, 4.1, -4.0);
    this.scene.add(this.corridorLight);

    this.doorwayAmber = new THREE.PointLight(0xffd28a, 5.5, 11, 1.6);
    this.doorwayAmber.position.set(8.0, 2.8, 4.0);
    this.scene.add(this.doorwayAmber);

    this.combatSectorLight = new THREE.PointLight(0xf2f7fc, 20.0, 28, 1.25);
    this.combatSectorLight.position.set(13.2, 4.6, -15.6);
    this.scene.add(this.combatSectorLight);

    this.guardianChamberLight = new THREE.PointLight(0xedf4fc, 26.0, 48, 1.15);
    this.guardianChamberLight.position.set(0, 5.4, -40.0);
    this.scene.add(this.guardianChamberLight);

    this.masonChamberLight = new THREE.PointLight(0xffe0b5, 26.0, 48, 1.15);
    this.masonChamberLight.position.set(0, 5.4, -78.0);
    this.scene.add(this.masonChamberLight);

    this.paradoxChamberLight = new THREE.PointLight(0xe0d8f8, 24.0, 50, 1.15);
    this.paradoxChamberLight.position.set(0, 5.6, -117.0);
    this.scene.add(this.paradoxChamberLight);

    this.axonChamberLight = new THREE.PointLight(0xf0f6fc, 30.0, 60, 1.05);
    this.axonChamberLight.position.set(0, 6.2, -161.0);
    this.scene.add(this.axonChamberLight);

    for (const spec of SECTOR_ACCENT_LIGHT_SPECS) {
      const pointLight = new THREE.PointLight(
        spec.renderedColorHex,
        spec.renderedIntensity,
        spec.distance,
        spec.decay,
      );
      pointLight.position.set(spec.position.x, spec.position.y, spec.position.z);
      this.scene.add(pointLight);
      this.sectorAccentLights.push({
        light: pointLight,
        renderedColorHex: spec.renderedColorHex,
        diagnosticColorHex: spec.diagnosticColorHex,
        renderedIntensity: spec.renderedIntensity,
        diagnosticIntensity: spec.diagnosticIntensity,
      });
    }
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
