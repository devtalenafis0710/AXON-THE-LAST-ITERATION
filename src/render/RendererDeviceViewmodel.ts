import * as THREE from 'three';
import type { RealityMode } from '../reality/RealityTypes';

export interface ViewmodelUpdateState {
  readonly isMoving: boolean;
  readonly isSprinting: boolean;
  readonly isDashing: boolean;
  readonly realityMode: RealityMode;
  readonly visible: boolean;
}

/**
 * NK-07's first-person RENDERER energy manipulation device rendered in a
 * dedicated depth-cleared camera-relative scene so it never clips walls or
 * interferes with Rapier physics / world raycasts.
 */
export class RendererDeviceViewmodel {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;

  private readonly rootGroup = new THREE.Group();
  private readonly devicePivot = new THREE.Group();
  private readonly energyCore: THREE.Mesh;
  private readonly emitterRing: THREE.Mesh;
  private readonly muzzleFlash: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly chamberMat: THREE.MeshStandardMaterial;
  private readonly channelMat: THREE.MeshStandardMaterial;
  private readonly amberMat: THREE.MeshStandardMaterial;
  private readonly muzzleFlashMat: THREE.MeshBasicMaterial;

  private bobPhase = 0;
  private coreSpin = 0;
  private recoilOffset = 0;
  private recoilPitch = 0;
  private muzzleFlashRemaining = 0;
  private realityTwitchRemaining = 0;
  private lastReality: RealityMode = 'RENDERED';
  private visible = true;
  private disposed = false;

  constructor(aspect = 16 / 9) {
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.05, 5);

    const keyLight = new THREE.DirectionalLight(0xdff4ff, 1.45);
    keyLight.position.set(1.5, 2.2, 1.8);
    this.scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x42d6ff, 1.2, 4);
    rimLight.position.set(-0.6, 0.4, 0.2);
    this.scene.add(rimLight);

    const ambient = new THREE.AmbientLight(0x789bb8, 0.75);
    this.scene.add(ambient);

    const housingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161f29, roughness: 0.45, metalness: 0.7 }),
    );
    const panelMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x263547, roughness: 0.52, metalness: 0.5 }),
    );
    this.chamberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x2299cc,
        emissive: 0x18aaff,
        emissiveIntensity: 0.65,
        roughness: 0.2,
        metalness: 0.1,
        transparent: true,
        opacity: 0.52,
      }),
    );
    this.channelMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x70ecff,
        emissive: 0x2fd0ff,
        emissiveIntensity: 1.55,
        roughness: 0.2,
        metalness: 0.1,
      }),
    );
    this.amberMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffc045,
        emissive: 0xff9818,
        emissiveIntensity: 1.3,
        roughness: 0.25,
        metalness: 0.15,
      }),
    );
    this.muzzleFlashMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x8cf4ff,
        transparent: true,
        opacity: 0,
      }),
    );

    // Lower-right camera-relative rest placement (leaves center crosshair clear)
    this.rootGroup.position.set(0.32, -0.27, -0.56);
    this.rootGroup.rotation.set(0.03, -0.09, 0.02);
    this.rootGroup.add(this.devicePivot);
    this.scene.add(this.rootGroup);

    // 1. Main dark metallic housing
    const bodyGeo = this.trackGeo(new THREE.BoxGeometry(0.11, 0.12, 0.44));
    const body = new THREE.Mesh(bodyGeo, housingMat);
    this.devicePivot.add(body);

    // 2. Angled wrist-brace / structural grip
    const gripGeo = this.trackGeo(new THREE.BoxGeometry(0.085, 0.13, 0.11));
    const grip = new THREE.Mesh(gripGeo, housingMat);
    grip.position.set(0, -0.09, 0.11);
    grip.rotation.x = 0.25;
    this.devicePivot.add(grip);

    // 3. Mechanical side shroud panels
    const panelGeo = this.trackGeo(new THREE.BoxGeometry(0.024, 0.085, 0.34));
    for (const sx of [-0.064, 0.064]) {
      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.position.set(sx, 0.005, -0.02);
      this.devicePivot.add(panel);
    }

    // Top mechanical bridge rails flanking the open cyan energy chamber
    const railGeo = this.trackGeo(new THREE.BoxGeometry(0.022, 0.028, 0.38));
    for (const sx of [-0.042, 0.042]) {
      const rail = new THREE.Mesh(railGeo, panelMat);
      rail.position.set(sx, 0.072, -0.03);
      this.devicePivot.add(rail);
    }

    // 4. Open cyan energy chamber + rotating core
    const chamberGeo = this.trackGeo(new THREE.CylinderGeometry(0.034, 0.034, 0.18, 12));
    const chamber = new THREE.Mesh(chamberGeo, this.chamberMat);
    chamber.rotation.x = Math.PI / 2;
    chamber.position.set(0, 0.045, -0.03);
    this.devicePivot.add(chamber);

    const coreGeo = this.trackGeo(new THREE.OctahedronGeometry(0.026, 0));
    this.energyCore = new THREE.Mesh(coreGeo, this.channelMat);
    this.energyCore.position.set(0, 0.045, -0.03);
    this.devicePivot.add(this.energyCore);

    // 5. Emissive cyan energy channels along side shrouds
    const channelGeo = this.trackGeo(new THREE.BoxGeometry(0.008, 0.014, 0.3));
    for (const sx of [-0.077, 0.077]) {
      const channel = new THREE.Mesh(channelGeo, this.channelMat);
      channel.position.set(sx, 0.01, -0.03);
      this.devicePivot.add(channel);
    }

    // 6. Amber diagnostic indicator strips on top-rear & side
    const indGeo = this.trackGeo(new THREE.BoxGeometry(0.04, 0.012, 0.035));
    const rearInd = new THREE.Mesh(indGeo, this.amberMat);
    rearInd.position.set(0, 0.068, 0.14);
    this.devicePivot.add(rearInd);

    const sideIndGeo = this.trackGeo(new THREE.BoxGeometry(0.008, 0.016, 0.045));
    const sideInd = new THREE.Mesh(sideIndGeo, this.amberMat);
    sideInd.position.set(-0.078, 0.035, 0.09);
    this.devicePivot.add(sideInd);

    // 7. Front energy emitter ring & focusing prongs
    const emitterGeo = this.trackGeo(new THREE.TorusGeometry(0.042, 0.009, 8, 20));
    this.emitterRing = new THREE.Mesh(emitterGeo, this.channelMat);
    this.emitterRing.position.set(0, 0.02, -0.245);
    this.devicePivot.add(this.emitterRing);

    const prongGeo = this.trackGeo(new THREE.BoxGeometry(0.014, 0.014, 0.07));
    for (const [px, py] of [
      [-0.042, 0.02],
      [0.042, 0.02],
      [0, 0.062],
    ] as const) {
      const prong = new THREE.Mesh(prongGeo, panelMat);
      prong.position.set(px, py, -0.24);
      this.devicePivot.add(prong);
    }

    // 8. Emitter pulse flash (hidden unless triggered)
    const flashGeo = this.trackGeo(new THREE.SphereGeometry(0.055, 10, 8));
    this.muzzleFlash = new THREE.Mesh(flashGeo, this.muzzleFlashMat);
    this.muzzleFlash.position.set(0, 0.02, -0.27);
    this.muzzleFlash.visible = false;
    this.devicePivot.add(this.muzzleFlash);
  }

  get isVisible(): boolean {
    return this.visible;
  }

  setAspect(width: number, height: number): void {
    this.camera.aspect = width / Math.max(1, height);
    this.camera.updateProjectionMatrix();
  }

  /** Trigger recoil kick and brief emitter flash when firing Energy Pulse. */
  triggerPulseRecoil(): void {
    if (this.disposed) return;
    this.recoilOffset = 0.065;
    this.recoilPitch = 0.095;
    this.muzzleFlashRemaining = 0.075;
    this.muzzleFlash.visible = true;
    this.muzzleFlashMat.opacity = 0.9;
  }

  reset(): void {
    this.recoilOffset = 0;
    this.recoilPitch = 0;
    this.muzzleFlashRemaining = 0;
    this.realityTwitchRemaining = 0;
    this.muzzleFlash.visible = false;
    this.muzzleFlashMat.opacity = 0;
    this.devicePivot.position.set(0, 0, 0);
    this.devicePivot.rotation.set(0, 0, 0);
  }

  update(deltaSeconds: number, state: ViewmodelUpdateState): void {
    if (this.disposed) return;
    this.visible = state.visible;
    this.rootGroup.visible = state.visible;
    if (!state.visible) return;

    const dt = Math.min(0.05, Math.max(0, deltaSeconds));

    if (state.realityMode !== this.lastReality) {
      this.lastReality = state.realityMode;
      this.realityTwitchRemaining = 0.16;
    }

    const isDiagnostic = state.realityMode === 'DIAGNOSTIC';
    this.amberMat.emissiveIntensity = isDiagnostic ? 2.1 : 1.25;
    this.channelMat.emissiveIntensity = isDiagnostic ? 1.95 : 1.5;
    this.chamberMat.emissiveIntensity = isDiagnostic ? 1.0 : 0.65;

    // Animated core spin (speeds up subtly on dash or diagnostic mode)
    const coreSpeed = state.isDashing ? 9.5 : isDiagnostic ? 3.2 : 1.8;
    this.coreSpin += coreSpeed * dt;
    this.energyCore.rotation.y = this.coreSpin;
    this.energyCore.rotation.z = Math.sin(this.coreSpin * 0.7) * 0.35;
    this.emitterRing.rotation.z -= coreSpeed * 0.5 * dt;

    // Movement & sprint sway
    const bobRate = state.isSprinting ? 11.5 : state.isMoving ? 7.8 : 1.8;
    const bobAmpX = state.isSprinting ? 0.015 : state.isMoving ? 0.0085 : 0.0018;
    const bobAmpY = state.isSprinting ? 0.012 : state.isMoving ? 0.0065 : 0.0022;
    this.bobPhase += bobRate * dt;

    const swayX = Math.cos(this.bobPhase * 0.5) * bobAmpX;
    const swayY = Math.abs(Math.sin(this.bobPhase * 0.5)) * bobAmpY;

    // Dash tilt & pull-back
    const dashPullZ = state.isDashing ? 0.045 : 0;
    const dashRoll = state.isDashing ? -0.14 : 0;

    // Reality switch micro-calibration tilt
    let twitchRoll = 0;
    if (this.realityTwitchRemaining > 0) {
      this.realityTwitchRemaining = Math.max(0, this.realityTwitchRemaining - dt);
      twitchRoll = Math.sin((this.realityTwitchRemaining / 0.16) * Math.PI) * 0.12;
    }

    // Recoil spring decay
    const decay = Math.exp(-16 * dt);
    this.recoilOffset *= decay;
    this.recoilPitch *= decay;

    if (this.muzzleFlashRemaining > 0) {
      this.muzzleFlashRemaining = Math.max(0, this.muzzleFlashRemaining - dt);
      const t = this.muzzleFlashRemaining / 0.075;
      this.muzzleFlashMat.opacity = t * 0.9;
      this.muzzleFlash.scale.setScalar(0.75 + (1 - t) * 0.65);
      if (this.muzzleFlashRemaining <= 0) {
        this.muzzleFlash.visible = false;
      }
    }

    this.devicePivot.position.set(swayX, -swayY, this.recoilOffset + dashPullZ);
    this.devicePivot.rotation.set(this.recoilPitch, 0, dashRoll + twitchRoll);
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
