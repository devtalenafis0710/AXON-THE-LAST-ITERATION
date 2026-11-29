import * as THREE from 'three';
import type { RealityMode } from '../reality/RealityTypes';
import {
  CAUSALITY_EMERGENCY_STATION_DEF,
  CAUSALITY_PISTON_POSITIONS,
  CAUSALITY_POWER_TERMINAL_DEF,
  CAUSALITY_SHUTTLE_POSITIONS,
} from './CausalityConfig';
import type { CausalitySnapshot, CausalityVisualDriver } from './CausalityTypes';

/**
 * Physical and Diagnostic Three.js visuals for **THE CAUSALITY PROTOCOL** inside Structural
 * Foundry: Rendered-Mode power distribution console, Diagnostic fractured/repaired circuit link,
 * fault beacon strip, operational/isolated power conduits, and maintenance emergency beacons.
 */
export class CausalityVisualController implements CausalityVisualDriver {
  readonly group = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly terminalRoot = new THREE.Group();
  private readonly terminalScreenMat: THREE.MeshStandardMaterial;
  private readonly terminalRingMat: THREE.MeshStandardMaterial;
  private readonly faultSparkMat: THREE.MeshStandardMaterial;
  private readonly conduitBusMat: THREE.MeshStandardMaterial;
  private readonly backupBusMat: THREE.MeshStandardMaterial;
  private readonly mainGateBeaconMat: THREE.MeshStandardMaterial;
  private readonly maintBeaconMat: THREE.MeshStandardMaterial;

  private readonly fracturedGapLeft: THREE.Mesh;
  private readonly fracturedGapRight: THREE.Mesh;
  private readonly repairedBridgeMesh: THREE.Mesh;
  private readonly shuttleGroup = new THREE.Group();
  private readonly pistonGroup = new THREE.Group();
  private disposed = false;

  constructor() {
    this.group.name = 'aetherion-causality-protocol';

    const housingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdfe6ee, roughness: 0.4, metalness: 0.22 }),
    );
    const frameMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x455260, roughness: 0.44, metalness: 0.65 }),
    );
    const copperMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc27a3d, roughness: 0.35, metalness: 0.78 }),
    );
    this.terminalScreenMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xf4b942, emissive: 0xc87d1a, emissiveIntensity: 0.78 }),
    );
    this.terminalRingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xffe082, emissive: 0xe69524, emissiveIntensity: 0.8 }),
    );
    this.faultSparkMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xff6b52, emissive: 0xe03d24, emissiveIntensity: 0.92 }),
    );
    this.conduitBusMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b4856, emissive: 0x1a2630, emissiveIntensity: 0.28 }),
    );
    this.backupBusMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x2c3f4a, emissive: 0x1a2d36, emissiveIntensity: 0.25 }),
    );
    this.mainGateBeaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe05244, emissive: 0xc93528, emissiveIntensity: 0.85 }),
    );
    this.maintBeaconMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4d5966, emissive: 0x242e38, emissiveIntensity: 0.25 }),
    );

    // 1. Power Distribution Terminal Console (Rendered Mode)
    this.terminalRoot.name = CAUSALITY_POWER_TERMINAL_DEF.id;
    this.terminalRoot.position.set(
      CAUSALITY_POWER_TERMINAL_DEF.position.x,
      CAUSALITY_POWER_TERMINAL_DEF.position.y,
      CAUSALITY_POWER_TERMINAL_DEF.position.z,
    );
    this.terminalRoot.rotation.y = CAUSALITY_POWER_TERMINAL_DEF.facingYawRad;
    const ped = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.92, 1.08, 0.56)), frameMat);
    ped.position.y = 0.54;
    const cowl = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.0, 0.42, 0.46)), housingMat);
    cowl.position.set(0, 1.24, -0.02);
    cowl.rotation.x = -0.32;
    const scr = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.72, 0.24)), this.terminalScreenMat);
    scr.position.set(0, 1.29, 0.22);
    scr.rotation.x = -0.32;
    const breakerRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.16, 0.03, 8, 18)),
      this.terminalRingMat,
    );
    breakerRing.position.set(0, 0.72, 0.29);
    this.terminalRoot.add(ped, cowl, scr, breakerRing);
    this.group.add(this.terminalRoot);

    // 2. Structural Fault Circuit Pylon & Fractured Busbars (x: 13.2, z: -55.2)
    const faultRoot = new THREE.Group();
    faultRoot.position.set(13.2, 0, -55.2);
    const pylon = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.6, 2.2, 0.6)), frameMat);
    pylon.position.y = 1.1;
    const stubGeo = this.trackGeo(new THREE.BoxGeometry(0.55, 0.2, 0.2));
    this.fracturedGapLeft = new THREE.Mesh(stubGeo, this.faultSparkMat);
    this.fracturedGapLeft.position.set(-0.62, 2.25, 0);
    this.fracturedGapRight = new THREE.Mesh(stubGeo, this.faultSparkMat);
    this.fracturedGapRight.position.set(0.62, 2.25, 0);
    this.repairedBridgeMesh = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.85, 0.24, 0.28)),
      copperMat,
    );
    this.repairedBridgeMesh.position.set(0, 2.25, 0);
    this.repairedBridgeMesh.visible = false;
    faultRoot.add(pylon, this.fracturedGapLeft, this.fracturedGapRight, this.repairedBridgeMesh);
    this.group.add(faultRoot);

    // 3. Conduit Trunk Lines (Main Route north along ramp vs Backup Route to Maintenance)
    const mainConduit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(11.0, 0.14, 0.24)),
      this.conduitBusMat,
    );
    mainConduit.position.set(13.5, 0.08, -60.2);
    const backupConduit = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.24, 0.14, 5.8)),
      this.backupBusMat,
    );
    backupConduit.position.set(21.5, 0.08, -63.4);
    this.group.add(mainConduit, backupConduit);

    // 4. Kinematic Transfer Shuttle Visual Rig (tracks CausalityController position)
    this.shuttleGroup.position.set(
      CAUSALITY_SHUTTLE_POSITIONS.disengaged.x,
      CAUSALITY_SHUTTLE_POSITIONS.disengaged.y,
      CAUSALITY_SHUTTLE_POSITIONS.disengaged.z,
    );
    const shuttleCore = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.1, 0.78, 1.6)),
      frameMat,
    );
    const shuttleTrim = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(2.18, 0.18, 1.66)),
      this.conduitBusMat,
    );
    shuttleTrim.position.y = -0.28;
    this.shuttleGroup.add(shuttleCore, shuttleTrim);
    this.group.add(this.shuttleGroup);

    // 5. Kinematic Backup Piston Rig
    this.pistonGroup.position.set(
      CAUSALITY_PISTON_POSITIONS.stowed.x,
      CAUSALITY_PISTON_POSITIONS.stowed.y,
      CAUSALITY_PISTON_POSITIONS.stowed.z,
    );
    const pistonCore = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.46, 0.56, 1.2, 12)),
      frameMat,
    );
    const pistonCollar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.58, 0.58, 0.2, 12)),
      this.backupBusMat,
    );
    pistonCollar.position.y = 0.42;
    this.pistonGroup.add(pistonCore, pistonCollar);
    this.group.add(this.pistonGroup);

    // 6. Status Beacons above Main Route Gate & Maintenance Hatch
    const beaconGeo = this.trackGeo(new THREE.BoxGeometry(1.4, 0.2, 0.24));
    const mainBeacon = new THREE.Mesh(beaconGeo, this.mainGateBeaconMat);
    mainBeacon.position.set(19.2, 3.85, -58.2);
    const maintBeacon = new THREE.Mesh(beaconGeo, this.maintBeaconMat);
    maintBeacon.position.set(21.5, 4.0, -62.2);
    const emergRing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(1.1, 0.12, 1.1)),
      this.backupBusMat,
    );
    emergRing.position.set(
      CAUSALITY_EMERGENCY_STATION_DEF.position.x,
      0.06,
      CAUSALITY_EMERGENCY_STATION_DEF.position.z,
    );
    this.group.add(mainBeacon, maintBeacon, emergRing);
  }

  syncState(snapshot: CausalitySnapshot, currentReality: RealityMode): void {
    if (this.disposed) return;

    this.terminalRoot.visible = currentReality === 'RENDERED';

    const repaired = snapshot.circuitCondition === 'REPAIRED';
    this.repairedBridgeMesh.visible = repaired;
    this.fracturedGapLeft.visible = !repaired;
    this.fracturedGapRight.visible = !repaired;

    this.shuttleGroup.position.set(
      snapshot.shuttlePosition.x,
      snapshot.shuttlePosition.y,
      snapshot.shuttlePosition.z,
    );
    this.pistonGroup.position.set(
      snapshot.backupPistonPosition.x,
      snapshot.backupPistonPosition.y,
      snapshot.backupPistonPosition.z,
    );

    if (snapshot.gridCondition === 'MAIN_RESTORED') {
      this.terminalScreenMat.emissive.setHex(0x28b88c);
      this.terminalRingMat.emissive.setHex(0x47e8b6);
      this.conduitBusMat.emissive.setHex(0x2e9de0);
      this.mainGateBeaconMat.emissive.setHex(0x3ad99c);
    } else if (snapshot.gridCondition === 'ISOLATED_BACKUP') {
      this.terminalScreenMat.emissive.setHex(0xd9483b);
      this.terminalRingMat.emissive.setHex(0xff6b57);
      this.conduitBusMat.emissive.setHex(0x9e2c22);
      this.mainGateBeaconMat.emissive.setHex(0xd93829);
    } else {
      this.terminalScreenMat.emissive.setHex(repaired ? 0x35a4e8 : 0xc87d1a);
      this.terminalRingMat.emissive.setHex(repaired ? 0x5fd0ff : 0xe69524);
      this.conduitBusMat.emissive.setHex(0x1a2630);
      this.mainGateBeaconMat.emissive.setHex(0xc93528);
    }

    if (snapshot.backupPowerState === 'ACTIVE') {
      this.backupBusMat.emissive.setHex(0x38b6ff);
      this.maintBeaconMat.emissive.setHex(0x52d49a);
    } else {
      this.backupBusMat.emissive.setHex(0x1a2d36);
      this.maintBeaconMat.emissive.setHex(0x242e38);
    }
  }

  setObjectPosition(objectId: string, position: { x: number; y: number; z: number }): void {
    if (objectId === 'causality-main-shuttle') {
      this.shuttleGroup.position.set(position.x, position.y, position.z);
    } else if (objectId === 'causality-backup-piston') {
      this.pistonGroup.position.set(position.x, position.y, position.z);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.clear();
    for (const g of this.geometries) g.dispose();
    this.geometries.length = 0;
    for (const m of this.materials) m.dispose();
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
