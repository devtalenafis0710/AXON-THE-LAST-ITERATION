import * as THREE from 'three';
import type { PlayerJumpState } from '../player/PlayerController';
import type { RealityMode } from '../reality/RealityTypes';
import type { WeaponId } from '../weapons/WeaponTypes';

export interface ViewmodelUpdateState {
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
  readonly isDashing: boolean;
  readonly realityMode: RealityMode;
  readonly visible: boolean;
  readonly reducedMotion?: boolean;
  readonly chargeRatio?: number;
  readonly jumpState?: PlayerJumpState;
  readonly landingCompression?: number;
  readonly isHealing?: boolean;
  readonly healProgress?: number;
  readonly activeWeaponId?: WeaponId;
  readonly aimAlpha?: number;
  readonly isReloading?: boolean;
  readonly reloadProgress?: number;
  readonly switchOffset?: number;
  readonly isCrouched?: boolean;
}

interface WeaponPlacementPose {
  readonly hipPos: readonly [number, number, number];
  readonly hipRot: readonly [number, number, number];
  readonly adsPos: readonly [number, number, number];
  readonly adsRot: readonly [number, number, number];
}

const P01_POSE: WeaponPlacementPose = {
  hipPos: [0.27, -0.24, -0.52],
  hipRot: [0.02, -0.075, 0.012],
  // Aligns P-01 top micro reflex dot (local y = +0.088) directly with screen center
  adsPos: [0.0, -0.088, -0.43],
  adsRot: [0.0, 0.0, 0.0],
};

const AK47_POSE: WeaponPlacementPose = {
  hipPos: [0.29, -0.255, -0.55],
  hipRot: [0.022, -0.082, 0.015],
  // Aligns AK-47 optical scope axis (local y = +0.118) directly with screen center
  adsPos: [0.0, -0.118, -0.35],
  adsRot: [0.0, 0.0, 0.0],
};

/**
 * NK-07's first-person dual-weapon viewmodel rendered in a dedicated depth-cleared
 * camera-relative scene (`near = 0.015`, `far = 6`) so neither weapon nor optic
 * ever clips walls, near planes, or world physics/raycasts.
 *
 * Supports:
 * - `aether-p01`: Starting precision kinetic-pulse handgun (compact ceramic/steel rig + reflex sight)
 * - `aether-ak47`: SENTINEL-unlocked fictional AK-47-inspired automatic rifle with curved magazine
 *   silhouette and top-mounted cylindrical optical sight
 * - Smooth damped motion across idle, walk, sprint, crouch, aim (ADS), fire, reload,
 *   equip/holster, jump, airborne, landing, Vitality Recovery, Phase Dash, and Reality Shift.
 */
export class RendererDeviceViewmodel {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  private readonly rootGroup = new THREE.Group();
  private readonly devicePivot = new THREE.Group();
  private readonly p01Group = new THREE.Group();
  private readonly ak47Group = new THREE.Group();

  private readonly p01Magazine = new THREE.Group();
  private readonly ak47Magazine = new THREE.Group();
  private readonly energyCore: THREE.Mesh;
  private readonly p01MuzzleFlash: THREE.Mesh;
  private readonly ak47MuzzleFlash: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly chamberMat: THREE.MeshStandardMaterial;
  private readonly channelMat: THREE.MeshStandardMaterial;
  private readonly indicatorMat: THREE.MeshStandardMaterial;
  private readonly reflexDotMat: THREE.MeshBasicMaterial;
  private readonly scopeReticleMat: THREE.MeshBasicMaterial;
  private readonly muzzleFlashMat: THREE.MeshBasicMaterial;

  private activeWeaponId: WeaponId = 'aether-p01';
  private bobPhase = 0;
  private coreAngle = 0;
  private recoilOffset = 0;
  private recoilPitch = 0;
  private recoilRoll = 0;
  private muzzleFlashRemaining = 0;
  private realityTwitchRemaining = 0;
  private jumpImpulse = 0;
  private lastReality: RealityMode = 'RENDERED';

  // Damped spring state for organic transitions without abrupt snapping
  private smoothedPosX = 0;
  private smoothedPosY = 0;
  private smoothedPosZ = 0;
  private smoothedPitch = 0;
  private smoothedYaw = 0;
  private smoothedRoll = 0;

  private visible = true;
  private disposed = false;

  constructor(aspect = 16 / 9) {
    // Tight near plane (0.015) prevents ADS scope/stock clipping while preserving depth precision
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.015, 6);

    const hemiLight = new THREE.HemisphereLight(0xeef5fc, 0x4d5966, 1.2);
    this.scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf6f9fd, 1.7);
    keyLight.position.set(1.4, 2.4, 1.6);
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xc2d5e8, 0.72);
    fillLight.position.set(-1.2, 0.6, 0.8);
    this.scene.add(fillLight);

    // Calibrated industrial sci-fi weapon material families
    const ceramicHousingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdbe3ec, roughness: 0.36, metalness: 0.14 }),
    );
    const brushedSteelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8f9ba8, roughness: 0.3, metalness: 0.8 }),
    );
    const gunmetalMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x353f49, roughness: 0.36, metalness: 0.78 }),
    );
    const darkGripMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x222a32, roughness: 0.84, metalness: 0.12 }),
    );
    const laminateWoodMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8c5934, roughness: 0.58, metalness: 0.12 }),
    );
    const brassAccentMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xb5955a, roughness: 0.34, metalness: 0.74 }),
    );
    const opticLensMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9cdcf2,
        emissive: 0x1a6885,
        emissiveIntensity: 0.28,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    this.chamberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xaad2e6,
        emissive: 0x2b8db8,
        emissiveIntensity: 0.28,
        roughness: 0.14,
        metalness: 0.1,
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );
    this.channelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x9ce4f5,
        emissive: 0x3baad4,
        emissiveIntensity: 0.62,
        roughness: 0.24,
        metalness: 0.15,
      }),
    );
    this.indicatorMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf2c672,
        emissive: 0xd69630,
        emissiveIntensity: 0.58,
        roughness: 0.3,
        metalness: 0.18,
      }),
    );
    this.reflexDotMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x62f2ff,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
      }),
    );
    this.scopeReticleMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x72f4ff,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
      }),
    );
    this.muzzleFlashMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xd8f5ff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );

    this.rootGroup.position.set(...P01_POSE.hipPos);
    this.rootGroup.rotation.set(...P01_POSE.hipRot);
    this.rootGroup.add(this.devicePivot);
    this.scene.add(this.rootGroup);

    // =========================================================================
    // 1. AETHER P-01 — Compact Starting Handgun Rig
    // =========================================================================
    this.p01Group.name = 'viewmodel-aether-p01';

    // Ceramic upper slide
    const slideGeo = this.trackGeo(new THREE.BoxGeometry(0.068, 0.064, 0.34));
    const slide = new THREE.Mesh(slideGeo, ceramicHousingMat);
    slide.position.set(0, 0.024, -0.02);
    this.p01Group.add(slide);

    // Brushed steel lower receiver & under-barrel rail
    const frameGeo = this.trackGeo(new THREE.BoxGeometry(0.062, 0.044, 0.31));
    const frame = new THREE.Mesh(frameGeo, brushedSteelMat);
    frame.position.set(0, -0.022, -0.01);
    this.p01Group.add(frame);

    // Ergonomic polymer pistol grip
    const gripGeo = this.trackGeo(new THREE.BoxGeometry(0.056, 0.145, 0.082));
    const grip = new THREE.Mesh(gripGeo, darkGripMat);
    grip.position.set(0, -0.095, 0.088);
    grip.rotation.x = 0.24;
    this.p01Group.add(grip);

    // Detachable handgun energy cell magazine (animates during reload)
    this.p01Magazine.name = 'p01-magazine';
    const p01MagGeo = this.trackGeo(new THREE.BoxGeometry(0.046, 0.125, 0.062));
    const p01Mag = new THREE.Mesh(p01MagGeo, gunmetalMat);
    p01Mag.position.set(0, -0.105, 0.09);
    p01Mag.rotation.x = 0.24;
    this.p01Magazine.add(p01Mag);
    const p01MagBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.052, 0.018, 0.072));
    const p01MagBase = new THREE.Mesh(p01MagBaseGeo, brassAccentMat);
    p01MagBase.position.set(0, -0.165, 0.104);
    p01MagBase.rotation.x = 0.24;
    this.p01Magazine.add(p01MagBase);
    this.p01Group.add(this.p01Magazine);

    // Compact optical chamber + stabilized RENDERER capacitor core
    const chamberGeo = this.trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.12, 12));
    const chamber = new THREE.Mesh(chamberGeo, this.chamberMat);
    chamber.rotation.x = Math.PI * 0.5;
    chamber.position.set(0, 0.044, -0.045);
    this.p01Group.add(chamber);

    const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.015, 0));
    this.energyCore = new THREE.Mesh(coreGeo, this.channelMat);
    this.energyCore.position.set(0, 0.044, -0.045);
    this.p01Group.add(this.energyCore);

    // Subtle diagnostic strips & rear status readout
    const sideStripGeo = this.trackGeo(new THREE.BoxGeometry(0.005, 0.009, 0.2));
    for (const sx of [-0.036, 0.036]) {
      const strip = new THREE.Mesh(sideStripGeo, this.channelMat);
      strip.position.set(sx, 0.016, -0.035);
      this.p01Group.add(strip);
    }

    const indGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.009, 0.022));
    const rearInd = new THREE.Mesh(indGeo, this.indicatorMat);
    rearInd.position.set(0, 0.058, 0.12);
    this.p01Group.add(rearInd);

    // Micro reflex sight frame centered at y = +0.088 for clean ADS alignment
    const sightBaseGeo = this.trackGeo(new THREE.BoxGeometry(0.044, 0.012, 0.062));
    const sightBase = new THREE.Mesh(sightBaseGeo, gunmetalMat);
    sightBase.position.set(0, 0.062, 0.04);
    this.p01Group.add(sightBase);

    const sightPostGeo = this.trackGeo(new THREE.BoxGeometry(0.006, 0.042, 0.014));
    for (const sx of [-0.02, 0.02]) {
      const post = new THREE.Mesh(sightPostGeo, gunmetalMat);
      post.position.set(sx, 0.088, 0.04);
      this.p01Group.add(post);
    }
    const sightTopGeo = this.trackGeo(new THREE.BoxGeometry(0.046, 0.006, 0.014));
    const sightTop = new THREE.Mesh(sightTopGeo, gunmetalMat);
    sightTop.position.set(0, 0.109, 0.04);
    this.p01Group.add(sightTop);

    const reflexDotGeo = this.trackGeo(new THREE.SphereGeometry(0.0028, 8, 6));
    const reflexDot = new THREE.Mesh(reflexDotGeo, this.reflexDotMat);
    reflexDot.position.set(0, 0.088, 0.04);
    this.p01Group.add(reflexDot);

    // Precision front muzzle collar & compact flash
    const p01BarrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.07, 10));
    p01BarrelGeo.rotateX(Math.PI * 0.5);
    const p01Barrel = new THREE.Mesh(p01BarrelGeo, gunmetalMat);
    p01Barrel.position.set(0, 0.022, -0.205);
    this.p01Group.add(p01Barrel);

    const p01FlashGeo = this.trackGeo(new THREE.SphereGeometry(0.032, 10, 8));
    this.p01MuzzleFlash = new THREE.Mesh(p01FlashGeo, this.muzzleFlashMat);
    this.p01MuzzleFlash.position.set(0, 0.022, -0.255);
    this.p01MuzzleFlash.visible = false;
    this.p01Group.add(this.p01MuzzleFlash);

    this.devicePivot.add(this.p01Group);

    // =========================================================================
    // 2. AETHER AK-47 — Fictional AK-47-Inspired Automatic Rifle + Optical Sight
    // =========================================================================
    this.ak47Group.name = 'viewmodel-aether-ak47';

    // Gunmetal stamped receiver body
    const akReceiverGeo = this.trackGeo(new THREE.BoxGeometry(0.064, 0.082, 0.32));
    const akReceiver = new THREE.Mesh(akReceiverGeo, gunmetalMat);
    akReceiver.position.set(0, 0.005, -0.02);
    this.ak47Group.add(akReceiver);

    // Top ribbed ceramic-steel dust cover
    const dustCoverGeo = this.trackGeo(new THREE.BoxGeometry(0.056, 0.028, 0.26));
    const dustCover = new THREE.Mesh(dustCoverGeo, brushedSteelMat);
    dustCover.position.set(0, 0.054, 0.0);
    this.ak47Group.add(dustCover);

    // Sloped laminate-wood / composite rear buttstock (kept cleanly ahead of camera near plane)
    const stockGeo = this.trackGeo(new THREE.BoxGeometry(0.052, 0.082, 0.19));
    const stock = new THREE.Mesh(stockGeo, laminateWoodMat);
    stock.position.set(0, -0.022, 0.215);
    stock.rotation.x = 0.11;
    this.ak47Group.add(stock);

    // Pistol grip
    const akGripGeo = this.trackGeo(new THREE.BoxGeometry(0.048, 0.125, 0.068));
    const akGrip = new THREE.Mesh(akGripGeo, darkGripMat);
    akGrip.position.set(0, -0.088, 0.088);
    akGrip.rotation.x = 0.28;
    this.ak47Group.add(akGrip);

    // Signature warm-tone lower handguard + upper gas-tube shroud
    const lowerHandguardGeo = this.trackGeo(new THREE.BoxGeometry(0.062, 0.052, 0.22));
    const lowerHandguard = new THREE.Mesh(lowerHandguardGeo, laminateWoodMat);
    lowerHandguard.position.set(0, -0.006, -0.285);
    this.ak47Group.add(lowerHandguard);

    const upperHandguardGeo = this.trackGeo(new THREE.CylinderGeometry(0.022, 0.022, 0.19, 10));
    upperHandguardGeo.rotateX(Math.PI * 0.5);
    const upperHandguard = new THREE.Mesh(upperHandguardGeo, laminateWoodMat);
    upperHandguard.position.set(0, 0.036, -0.275);
    this.ak47Group.add(upperHandguard);

    // Exposed steel gas tube & front gas block
    const gasBlockGeo = this.trackGeo(new THREE.BoxGeometry(0.036, 0.054, 0.046));
    const gasBlock = new THREE.Mesh(gasBlockGeo, gunmetalMat);
    gasBlock.position.set(0, 0.022, -0.415);
    this.ak47Group.add(gasBlock);

    // Extended rifle barrel + slanted compensator + hooded AK front sight post
    const akBarrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.013, 0.015, 0.34, 10));
    akBarrelGeo.rotateX(Math.PI * 0.5);
    const akBarrel = new THREE.Mesh(akBarrelGeo, gunmetalMat);
    akBarrel.position.set(0, 0.006, -0.52);
    this.ak47Group.add(akBarrel);

    const frontSightPostGeo = this.trackGeo(new THREE.BoxGeometry(0.026, 0.052, 0.022));
    const frontSightPost = new THREE.Mesh(frontSightPostGeo, gunmetalMat);
    frontSightPost.position.set(0, 0.038, -0.645);
    this.ak47Group.add(frontSightPost);

    // Subtle AETHERION diagnostic side indicator strip on receiver
    const akStripGeo = this.trackGeo(new THREE.BoxGeometry(0.005, 0.008, 0.18));
    for (const sx of [-0.034, 0.034]) {
      const strip = new THREE.Mesh(akStripGeo, this.channelMat);
      strip.position.set(sx, 0.024, -0.02);
      this.ak47Group.add(strip);
    }

    // Recognizable curved detachable AK-style magazine (animates smoothly on reload)
    this.ak47Magazine.name = 'ak47-curved-magazine';
    const magUpperGeo = this.trackGeo(new THREE.BoxGeometry(0.046, 0.125, 0.068));
    const magUpper = new THREE.Mesh(magUpperGeo, gunmetalMat);
    magUpper.position.set(0, -0.088, -0.095);
    magUpper.rotation.x = -0.14;
    this.ak47Magazine.add(magUpper);

    const magLowerGeo = this.trackGeo(new THREE.BoxGeometry(0.044, 0.115, 0.064));
    const magLower = new THREE.Mesh(magLowerGeo, gunmetalMat);
    magLower.position.set(0, -0.19, -0.128);
    magLower.rotation.x = -0.38;
    this.ak47Magazine.add(magLower);

    const magFloorplateGeo = this.trackGeo(new THREE.BoxGeometry(0.048, 0.015, 0.068));
    const magFloorplate = new THREE.Mesh(magFloorplateGeo, brassAccentMat);
    magFloorplate.position.set(0, -0.244, -0.152);
    magFloorplate.rotation.x = -0.38;
    this.ak47Magazine.add(magFloorplate);
    this.ak47Group.add(this.ak47Magazine);

    // Top-mounted AETHERION optical scope centered at y = +0.118 for ADS alignment
    const scopeMountGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.034, 0.14));
    const scopeMount = new THREE.Mesh(scopeMountGeo, brushedSteelMat);
    scopeMount.position.set(0, 0.082, -0.01);
    this.ak47Group.add(scopeMount);

    const scopeTubeGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.21, 16));
    scopeTubeGeo.rotateX(Math.PI * 0.5);
    const scopeTube = new THREE.Mesh(scopeTubeGeo, gunmetalMat);
    scopeTube.position.set(0, 0.118, -0.015);
    this.ak47Group.add(scopeTube);

    // Objective front bell & rear ocular collar
    const objectiveBellGeo = this.trackGeo(new THREE.CylinderGeometry(0.031, 0.025, 0.055, 16));
    objectiveBellGeo.rotateX(Math.PI * 0.5);
    const objectiveBell = new THREE.Mesh(objectiveBellGeo, gunmetalMat);
    objectiveBell.position.set(0, 0.118, -0.14);
    this.ak47Group.add(objectiveBell);

    const ocularRingGeo = this.trackGeo(new THREE.TorusGeometry(0.027, 0.005, 8, 20));
    const ocularRing = new THREE.Mesh(ocularRingGeo, brassAccentMat);
    ocularRing.position.set(0, 0.118, 0.09);
    this.ak47Group.add(ocularRing);

    // Translucent scope glass lens + fine optical reticle inside ocular
    const lensGeo = this.trackGeo(new THREE.CircleGeometry(0.024, 16));
    const rearLens = new THREE.Mesh(lensGeo, opticLensMat);
    rearLens.position.set(0, 0.118, 0.091);
    this.ak47Group.add(rearLens);

    const reticleHGeo = this.trackGeo(new THREE.BoxGeometry(0.032, 0.0014, 0.001));
    const reticleVGeo = this.trackGeo(new THREE.BoxGeometry(0.0014, 0.032, 0.001));
    const reticleH = new THREE.Mesh(reticleHGeo, this.scopeReticleMat);
    reticleH.position.set(0, 0.118, 0.092);
    const reticleV = new THREE.Mesh(reticleVGeo, this.scopeReticleMat);
    reticleV.position.set(0, 0.118, 0.092);
    this.ak47Group.add(reticleH, reticleV);

    // Rifle muzzle flash
    const akFlashGeo = this.trackGeo(new THREE.SphereGeometry(0.044, 10, 8));
    this.ak47MuzzleFlash = new THREE.Mesh(akFlashGeo, this.muzzleFlashMat);
    this.ak47MuzzleFlash.position.set(0, 0.006, -0.71);
    this.ak47MuzzleFlash.visible = false;
    this.ak47Group.add(this.ak47MuzzleFlash);

    this.ak47Group.visible = false;
    this.devicePivot.add(this.ak47Group);
  }

  get isVisible(): boolean {
    return this.visible;
  }

  get currentWeaponId(): WeaponId {
    return this.activeWeaponId;
  }

  setActiveWeapon(weaponId: WeaponId): void {
    if (this.activeWeaponId === weaponId) return;
    this.activeWeaponId = weaponId;
    this.p01Group.visible = weaponId === 'aether-p01';
    this.ak47Group.visible = weaponId === 'aether-ak47';
    this.p01MuzzleFlash.visible = false;
    this.ak47MuzzleFlash.visible = false;
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Backward-compatible Energy Pulse recoil trigger (delegates to weapon recoil). */
  triggerPulseRecoil(): void {
    this.triggerWeaponRecoil(0.052, 0.072, this.activeWeaponId);
  }

  /** Weapon-specific crisp mechanical recoil impulse & restrained muzzle flash. */
  triggerWeaponRecoil(kick = 0.052, pitch = 0.072, weaponId: WeaponId = this.activeWeaponId): void {
    if (this.disposed) return;
    this.setActiveWeapon(weaponId);
    this.recoilOffset = Math.min(0.095, this.recoilOffset * 0.35 + kick);
    this.recoilPitch = Math.min(0.125, this.recoilPitch * 0.35 + pitch);
    this.recoilRoll = (weaponId === 'aether-ak47' ? -0.022 : -0.014);
    this.muzzleFlashRemaining = weaponId === 'aether-ak47' ? 0.048 : 0.062;
    const activeFlash =
      weaponId === 'aether-ak47' ? this.ak47MuzzleFlash : this.p01MuzzleFlash;
    this.p01MuzzleFlash.visible = weaponId === 'aether-p01';
    this.ak47MuzzleFlash.visible = weaponId === 'aether-ak47';
    activeFlash.visible = true;
    this.muzzleFlashMat.opacity = 0.72;
  }

  /** Trigger subtle vertical inertia response on grounded/coyote jump takeoff. */
  triggerJumpTakeoff(): void {
    if (this.disposed) return;
    this.jumpImpulse = 1.0;
  }

  reset(): void {
    this.recoilOffset = 0;
    this.recoilPitch = 0;
    this.recoilRoll = 0;
    this.muzzleFlashRemaining = 0;
    this.realityTwitchRemaining = 0;
    this.jumpImpulse = 0;
    this.smoothedPosX = 0;
    this.smoothedPosY = 0;
    this.smoothedPosZ = 0;
    this.smoothedPitch = 0;
    this.smoothedYaw = 0;
    this.smoothedRoll = 0;
    this.p01MuzzleFlash.visible = false;
    this.ak47MuzzleFlash.visible = false;
    this.muzzleFlashMat.opacity = 0;
    this.p01Magazine.position.set(0, 0, 0);
    this.ak47Magazine.position.set(0, 0, 0);
    this.ak47Magazine.rotation.set(0, 0, 0);
    this.setActiveWeapon('aether-p01');
    this.rootGroup.position.set(...P01_POSE.hipPos);
    this.rootGroup.rotation.set(...P01_POSE.hipRot);
    this.devicePivot.position.set(0, 0, 0);
    this.devicePivot.rotation.set(0, 0, 0);
  }

  update(deltaSeconds: number, state: ViewmodelUpdateState): void {
    if (this.disposed) return;
    this.visible = state.visible;
    this.rootGroup.visible = state.visible;
    if (!state.visible) return;

    const weaponId = state.activeWeaponId ?? this.activeWeaponId;
    this.setActiveWeapon(weaponId);

    const dt = Math.min(0.05, Math.max(0, deltaSeconds));
    if (dt === 0) return;

    if (state.realityMode !== this.lastReality) {
      this.lastReality = state.realityMode;
      this.realityTwitchRemaining = 0.16;
    }

    const isDiagnostic = state.realityMode === 'DIAGNOSTIC';
    const isHealing = state.isHealing ?? false;
    const healProgress = Math.max(0, Math.min(1, state.healProgress ?? 0));
    const charge = Math.max(0.3, Math.min(1, state.chargeRatio ?? 1));
    const motionScale = state.reducedMotion ? 0.18 : 1.0;
    const aimAlpha = Math.max(0, Math.min(1, state.aimAlpha ?? 0));
    const isReloading = state.isReloading ?? false;
    const reloadProgress = Math.max(0, Math.min(1, state.reloadProgress ?? 0));
    const switchOffset = Math.max(0, Math.min(1, state.switchOffset ?? 0));
    const isCrouched = state.isCrouched ?? false;

    // Interpolate base hip -> optical ADS alignment cleanly on rootGroup
    const pose = weaponId === 'aether-ak47' ? AK47_POSE : P01_POSE;
    this.rootGroup.position.set(
      lerp(pose.hipPos[0], pose.adsPos[0], aimAlpha),
      lerp(pose.hipPos[1], pose.adsPos[1], aimAlpha),
      lerp(pose.hipPos[2], pose.adsPos[2], aimAlpha),
    );
    this.rootGroup.rotation.set(
      lerp(pose.hipRot[0], pose.adsRot[0], aimAlpha),
      lerp(pose.hipRot[1], pose.adsRot[1], aimAlpha),
      lerp(pose.hipRot[2], pose.adsRot[2], aimAlpha),
    );

    // Restrained clinical emitters: neutral in Rendered, cyan in Diagnostic, emerald when healing
    if (isHealing) {
      const healGlow = 0.55 + healProgress * 0.45;
      this.indicatorMat.color.setHex(0x88f0cc);
      this.indicatorMat.emissive.setHex(0x46c99b);
      this.indicatorMat.emissiveIntensity = healGlow;
      this.channelMat.color.setHex(0x9ff0d6);
      this.channelMat.emissive.setHex(0x3ec496);
      this.channelMat.emissiveIntensity = 0.65 + healProgress * 0.4;
      this.chamberMat.emissive.setHex(0x2fa87d);
      this.chamberMat.emissiveIntensity = 0.45 + healProgress * 0.3;
    } else {
      this.indicatorMat.color.setHex(0xf2c672);
      this.indicatorMat.emissive.setHex(0xd69630);
      this.indicatorMat.emissiveIntensity = (isDiagnostic ? 1.15 : 0.48) * charge;
      this.channelMat.color.setHex(isDiagnostic ? 0x8ef4ff : 0xa5d8eb);
      this.channelMat.emissive.setHex(isDiagnostic ? 0x3ec8ea : 0x368eb0);
      this.channelMat.emissiveIntensity = (isDiagnostic ? 1.25 : 0.52) * charge;
      this.chamberMat.emissive.setHex(isDiagnostic ? 0x26b6e0 : 0x2a7696);
      this.chamberMat.emissiveIntensity = (isDiagnostic ? 0.65 : 0.24) * charge;
    }

    const coreRate =
      (state.isDashing
        ? 4.2
        : isHealing
          ? 2.2
          : isDiagnostic
            ? 1.5
            : 0.45) * (state.reducedMotion ? 0.25 : 1);
    this.coreAngle += coreRate * dt;
    this.energyCore.rotation.y = this.coreAngle;
    this.energyCore.rotation.x = Math.sin(this.coreAngle * 0.6) * 0.14 * motionScale;

    // Grounded walk/sprint/crouch gait dampened strongly during optical ADS
    const jumpState = state.jumpState ?? 'GROUNDED';
    const groundedGait = jumpState === 'GROUNDED' || jumpState === 'LANDING';
    const adsDampen = 1 - aimAlpha * 0.84;
    const crouchBobScale = isCrouched ? 0.65 : 1.0;
    const bobRate = state.isSprinting
      ? 10.2
      : state.isMoving
        ? isCrouched
          ? 5.2
          : 7.2
        : 1.4;
    const bobAmpX =
      (groundedGait ? (state.isSprinting ? 0.009 : state.isMoving ? 0.0052 : 0.001) : 0.0012) *
      motionScale *
      adsDampen *
      crouchBobScale;
    const bobAmpY =
      (groundedGait ? (state.isSprinting ? 0.0075 : state.isMoving ? 0.0042 : 0.0012) : 0.0012) *
      motionScale *
      adsDampen *
      crouchBobScale;
    this.bobPhase += bobRate * dt;

    const swayX = Math.cos(this.bobPhase * 0.5) * bobAmpX;
    const swayY = Math.abs(Math.sin(this.bobPhase * 0.5)) * bobAmpY;

    // Jump takeoff inertia, airborne poise, and weighted landing compression
    this.jumpImpulse *= Math.exp(-9.5 * dt);
    const landingComp = Math.max(0, Math.min(1, state.landingCompression ?? 0));

    let airOffsetY = 0;
    let airPitch = 0;
    if (jumpState === 'ASCENDING') {
      airOffsetY = -0.02 * motionScale * adsDampen;
      airPitch = -0.042 * motionScale * adsDampen;
    } else if (jumpState === 'AIRBORNE') {
      airOffsetY = 0.011 * motionScale * adsDampen;
      airPitch = 0.022 * motionScale * adsDampen;
    }
    airOffsetY -= this.jumpImpulse * 0.016 * motionScale * adsDampen;
    airOffsetY -= landingComp * 0.028 * motionScale * adsDampen;
    airPitch -= landingComp * 0.048 * motionScale * adsDampen;

    // Tactical crouch weapon posture (disabled when centered in ADS)
    const crouchWeight = isCrouched ? 1 - aimAlpha : 0;
    const crouchOffsetX = -0.012 * crouchWeight * motionScale;
    const crouchOffsetY = -0.018 * crouchWeight * motionScale;
    const crouchRoll = 0.055 * crouchWeight * motionScale;

    // Sprint low-ready carry angle (more distinct on rifle)
    const sprintWeight = state.isSprinting && groundedGait && !isReloading ? 1 - aimAlpha : 0;
    const sprintOffsetY = (weaponId === 'aether-ak47' ? -0.028 : -0.018) * sprintWeight * motionScale;
    const sprintYaw = (weaponId === 'aether-ak47' ? 0.24 : 0.14) * sprintWeight * motionScale;
    const sprintPitch = (weaponId === 'aether-ak47' ? -0.085 : -0.06) * sprintWeight * motionScale;

    // Reload ergonomic tilt + magazine drop/reseat cycle
    let reloadOffsetX = 0;
    let reloadOffsetY = 0;
    let reloadPitch = 0;
    let reloadRoll = 0;
    let magDrop = 0;
    if (isReloading) {
      const envelope = Math.sin(reloadProgress * Math.PI);
      reloadOffsetX = -0.03 * envelope;
      reloadOffsetY = -0.048 * envelope;
      reloadPitch = 0.26 * envelope;
      reloadRoll = (weaponId === 'aether-ak47' ? 0.34 : 0.28) * envelope;

      if (reloadProgress < 0.2) {
        magDrop = reloadProgress / 0.2;
      } else if (reloadProgress < 0.65) {
        magDrop = 1.0;
      } else if (reloadProgress < 0.88) {
        magDrop = 1 - (reloadProgress - 0.65) / 0.23;
      } else {
        magDrop = 0;
      }
    }
    this.p01Magazine.position.set(0, -magDrop * 0.14, magDrop * 0.03);
    this.ak47Magazine.position.set(0, -magDrop * 0.16, -magDrop * 0.04);
    this.ak47Magazine.rotation.set(-magDrop * 0.25, 0, 0);

    // Holster / Equip vertical drop & pitch
    const switchDropY = -0.26 * switchOffset;
    const switchPitch = -0.58 * switchOffset;

    // Vitality Recovery slight inward stabilization tuck
    const healOffsetX = (isHealing ? -0.042 : 0) * motionScale;
    const healOffsetY = (isHealing ? -0.024 : 0) * motionScale;
    const healYaw = (isHealing ? 0.16 : 0) * motionScale;
    const healRoll = (isHealing ? 0.11 : 0) * motionScale;

    // Phase Dash tuck
    const dashPullZ = (state.isDashing ? 0.038 : 0) * motionScale;
    const dashRoll = (state.isDashing ? -0.095 : 0) * motionScale;

    // Reality Shift mechanical micro-calibration tilt
    let twitchRoll = 0;
    if (this.realityTwitchRemaining > 0) {
      this.realityTwitchRemaining = Math.max(0, this.realityTwitchRemaining - dt);
      twitchRoll = Math.sin((this.realityTwitchRemaining / 0.16) * Math.PI) * 0.08 * motionScale;
    }

    // Recoil spring decay (tighter recovery during ADS)
    const recoilDecay = Math.exp(-(weaponId === 'aether-ak47' ? 22 : 18) * dt);
    this.recoilOffset *= recoilDecay;
    this.recoilPitch *= recoilDecay;
    this.recoilRoll *= recoilDecay;

    const adsRecoilScale = 1 - aimAlpha * 0.42;
    if (this.muzzleFlashRemaining > 0) {
      this.muzzleFlashRemaining = Math.max(0, this.muzzleFlashRemaining - dt);
      const maxFlash = weaponId === 'aether-ak47' ? 0.048 : 0.062;
      const t = Math.max(0, Math.min(1, this.muzzleFlashRemaining / maxFlash));
      this.muzzleFlashMat.opacity = t * 0.72;
      const activeFlash =
        weaponId === 'aether-ak47' ? this.ak47MuzzleFlash : this.p01MuzzleFlash;
      activeFlash.scale.setScalar(0.7 + (1 - t) * 0.4);
      if (this.muzzleFlashRemaining <= 0) {
        this.p01MuzzleFlash.visible = false;
        this.ak47MuzzleFlash.visible = false;
      }
    }

    // Damped spring smoothing toward target pose
    const alpha = 1 - Math.exp(-16 * dt);
    const targetX = swayX + healOffsetX + crouchOffsetX + reloadOffsetX;
    const targetY =
      -swayY + airOffsetY + healOffsetY + crouchOffsetY + sprintOffsetY + reloadOffsetY + switchDropY;
    const targetZ = this.recoilOffset * adsRecoilScale + dashPullZ;
    const targetPitch =
      this.recoilPitch * adsRecoilScale + airPitch + sprintPitch + reloadPitch + switchPitch;
    const targetYaw = healYaw + sprintYaw;
    const targetRoll =
      dashRoll + twitchRoll + healRoll + crouchRoll + reloadRoll + this.recoilRoll * adsRecoilScale;

    this.smoothedPosX += (targetX - this.smoothedPosX) * alpha;
    this.smoothedPosY += (targetY - this.smoothedPosY) * alpha;
    this.smoothedPosZ += (targetZ - this.smoothedPosZ) * alpha;
    this.smoothedPitch += (targetPitch - this.smoothedPitch) * alpha;
    this.smoothedYaw += (targetYaw - this.smoothedYaw) * alpha;
    this.smoothedRoll += (targetRoll - this.smoothedRoll) * alpha;

    this.devicePivot.position.set(this.smoothedPosX, this.smoothedPosY, this.smoothedPosZ);
    this.devicePivot.rotation.set(this.smoothedPitch, this.smoothedYaw, this.smoothedRoll);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.scene.clear();
    for (const geo of this.geometries) geo.dispose();
    this.geometries.length = 0;
    for (const mat of this.materials) mat.dispose();
    this.materials.length = 0;
  }

  private trackGeo<T extends THREE.BufferGeometry>(geo: T): T {
    this.geometries.push(geo);
    return geo;
  }

  private trackMat<T extends THREE.Material>(mat: T): T {
    this.materials.push(mat);
    return mat;
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
