import * as THREE from 'three';
import type { RealityMode } from '../reality/RealityTypes';
import {
  AMMO_SUPPLY_STATION_DEFINITIONS,
  SENTINEL_ARMORY_DISPLAY_DEFINITION,
} from './WeaponConfig';
import type { AmmoSupplyStationDefinition, ArmoryRewardDefinition } from './WeaponTypes';

interface StationVisualHandle {
  readonly id: string;
  readonly root: THREE.Group;
  readonly ledMesh: THREE.Mesh;
}

/**
 * Physically grounded industrial AETHERION Munition Supply Crates (visible
 * solidly in Rendered Mode, dimmed schematic outline in Diagnostic Mode) and
 * SENTINEL's post-encounter Security Armory Display pedestal showcasing AETHER AK-47.
 */
export class AmmoSupplyVisuals {
  readonly group = new THREE.Group();

  private readonly stationHandles: StationVisualHandle[] = [];
  private readonly armoryRoot = new THREE.Group();
  private readonly armoryRifleRig = new THREE.Group();
  private readonly armoryBeacon: THREE.Mesh;

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly readyLedMat: THREE.MeshStandardMaterial;
  private readonly cooldownLedMat: THREE.MeshStandardMaterial;
  private readonly lockedLedMat: THREE.MeshStandardMaterial;
  private readonly armoryBeaconMat: THREE.MeshStandardMaterial;

  private elapsed = 0;
  private disposed = false;

  constructor(
    stations: readonly AmmoSupplyStationDefinition[] = AMMO_SUPPLY_STATION_DEFINITIONS,
    armoryDef: ArmoryRewardDefinition = SENTINEL_ARMORY_DISPLAY_DEFINITION,
  ) {
    this.group.name = 'aetherion-ammo-supply-and-armory';

    const chassisMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x475563, roughness: 0.48, metalness: 0.56 }),
    );
    const ceramicLidMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd9e1e8, roughness: 0.4, metalness: 0.14 }),
    );
    const brassBandMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc29a53, roughness: 0.36, metalness: 0.72 }),
    );
    const rifleReceiverMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x323b44, roughness: 0.38, metalness: 0.76 }),
    );
    const rifleHandguardMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x8d5a34, roughness: 0.62, metalness: 0.16 }),
    );

    this.readyLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf4c45c,
        emissive: 0xd99226,
        emissiveIntensity: 0.9,
        roughness: 0.25,
      }),
    );
    this.cooldownLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x708090,
        emissive: 0x3b4856,
        emissiveIntensity: 0.2,
        roughness: 0.5,
      }),
    );
    this.lockedLedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xc86058,
        emissive: 0x99352e,
        emissiveIntensity: 0.45,
        roughness: 0.35,
      }),
    );
    this.armoryBeaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7be6ff,
        emissive: 0x30b8e6,
        emissiveIntensity: 1.1,
        roughness: 0.2,
      }),
    );

    // Shared geometries for supply crates
    const baseGeo = this.trackGeo(new THREE.BoxGeometry(0.92, 0.72, 0.56));
    const lidGeo = this.trackGeo(new THREE.BoxGeometry(0.96, 0.14, 0.6));
    const bandGeo = this.trackGeo(new THREE.BoxGeometry(0.98, 0.06, 0.62));
    const ledGeo = this.trackGeo(new THREE.BoxGeometry(0.32, 0.06, 0.04));

    for (const def of stations) {
      const root = new THREE.Group();
      root.name = `ammo-station-${def.id}`;
      root.position.set(def.position.x, def.position.y, def.position.z);
      root.rotation.y = def.facingYawRad;

      const base = new THREE.Mesh(baseGeo, chassisMat);
      base.position.y = 0.36;
      base.castShadow = true;
      base.receiveShadow = true;
      root.add(base);

      const lid = new THREE.Mesh(lidGeo, ceramicLidMat);
      lid.position.y = 0.78;
      lid.castShadow = true;
      root.add(lid);

      const band = new THREE.Mesh(bandGeo, brassBandMat);
      band.position.y = 0.52;
      root.add(band);

      const ledMesh = new THREE.Mesh(ledGeo, this.readyLedMat);
      ledMesh.position.set(0, 0.78, 0.31);
      root.add(ledMesh);

      this.group.add(root);
      this.stationHandles.push({ id: def.id, root, ledMesh });
    }

    // Build SENTINEL's Security Armory Display pedestal showcasing AETHER AK-47
    this.armoryRoot.name = armoryDef.id;
    this.armoryRoot.position.set(armoryDef.position.x, armoryDef.position.y, armoryDef.position.z);
    this.armoryRoot.rotation.y = armoryDef.facingYawRad;

    const pedestalGeo = this.trackGeo(new THREE.BoxGeometry(1.25, 0.92, 0.64));
    const pedestal = new THREE.Mesh(pedestalGeo, chassisMat);
    pedestal.position.y = 0.46;
    pedestal.castShadow = true;
    pedestal.receiveShadow = true;
    this.armoryRoot.add(pedestal);

    const deckGeo = this.trackGeo(new THREE.BoxGeometry(1.3, 0.08, 0.68));
    const deck = new THREE.Mesh(deckGeo, ceramicLidMat);
    deck.position.y = 0.96;
    this.armoryRoot.add(deck);

    const beaconGeo = this.trackGeo(new THREE.BoxGeometry(0.96, 0.05, 0.06));
    this.armoryBeacon = new THREE.Mesh(beaconGeo, this.lockedLedMat);
    this.armoryBeacon.position.set(0, 0.84, 0.33);
    this.armoryRoot.add(this.armoryBeacon);

    // Stylized resting AK-47 silhouette above pedestal (visible when unlocked & unclaimed)
    const receiverGeo = this.trackGeo(new THREE.BoxGeometry(0.42, 0.09, 0.065));
    const receiver = new THREE.Mesh(receiverGeo, rifleReceiverMat);
    this.armoryRifleRig.add(receiver);

    const handguardGeo = this.trackGeo(new THREE.BoxGeometry(0.24, 0.075, 0.06));
    const handguard = new THREE.Mesh(handguardGeo, rifleHandguardMat);
    handguard.position.set(0.28, 0.0, 0);
    this.armoryRifleRig.add(handguard);

    const barrelGeo = this.trackGeo(new THREE.CylinderGeometry(0.015, 0.015, 0.32, 8));
    barrelGeo.rotateZ(Math.PI * 0.5);
    const barrel = new THREE.Mesh(barrelGeo, rifleReceiverMat);
    barrel.position.set(0.48, 0.01, 0);
    this.armoryRifleRig.add(barrel);

    const stockGeo = this.trackGeo(new THREE.BoxGeometry(0.26, 0.09, 0.055));
    const stock = new THREE.Mesh(stockGeo, rifleHandguardMat);
    stock.position.set(-0.31, -0.025, 0);
    stock.rotation.z = 0.12;
    this.armoryRifleRig.add(stock);

    const magGeo = this.trackGeo(new THREE.BoxGeometry(0.065, 0.21, 0.048));
    const mag = new THREE.Mesh(magGeo, rifleReceiverMat);
    mag.position.set(0.08, -0.13, 0);
    mag.rotation.z = -0.24;
    this.armoryRifleRig.add(mag);

    const opticGeo = this.trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.18, 10));
    opticGeo.rotateZ(Math.PI * 0.5);
    const optic = new THREE.Mesh(opticGeo, brassBandMat);
    optic.position.set(-0.02, 0.085, 0);
    this.armoryRifleRig.add(optic);

    this.armoryRifleRig.position.set(0, 1.24, 0);
    this.armoryRifleRig.visible = false;
    this.armoryRoot.add(this.armoryRifleRig);
    this.group.add(this.armoryRoot);
  }

  update(
    deltaSeconds: number,
    currentReality: RealityMode,
    isBossActive: boolean,
    armoryAvailable: boolean,
    getStationCooldown: (stationId: string) => number,
  ): void {
    if (this.disposed) return;
    if (deltaSeconds > 0) {
      this.elapsed += deltaSeconds;
    }

    const renderedMode = currentReality === 'RENDERED';
    for (const handle of this.stationHandles) {
      // Supply stations are physical Rendered-Mode fixtures (hidden/inactive in Diagnostic).
      handle.root.visible = renderedMode;
      const cd = getStationCooldown(handle.id);
      if (isBossActive) {
        handle.ledMesh.material = this.lockedLedMat;
      } else if (cd > 0) {
        handle.ledMesh.material = this.cooldownLedMat;
      } else {
        handle.ledMesh.material = this.readyLedMat;
      }
    }

    this.armoryRifleRig.visible = armoryAvailable;
    this.armoryBeacon.material = armoryAvailable ? this.armoryBeaconMat : this.lockedLedMat;
    if (armoryAvailable && deltaSeconds > 0) {
      this.armoryRifleRig.position.y = 1.24 + Math.sin(this.elapsed * 2.4) * 0.035;
      this.armoryRifleRig.rotation.y = Math.sin(this.elapsed * 0.9) * 0.14;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.clear();
    for (const geo of this.geometries) {
      geo.dispose();
    }
    this.geometries.length = 0;
    for (const mat of this.materials) {
      mat.dispose();
    }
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
