import * as THREE from 'three';
import type { EngineEventMap, TypedEventBus } from '../core/TypedEventBus';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { BossId, GuardianCoreId } from './BossTypes';

export interface AvailableGuardianCore {
  readonly coreId: GuardianCoreId;
  readonly displayName: string;
  readonly bossId: BossId;
  readonly position: Vec3Tuple;
}

const CORE_PICKUP_RANGE = 3.4;
export const CENTRAL_CORE_GATEWAY_ID = 'paradox-exit-gate';
export const CANONICAL_GUARDIAN_CORE_IDS: readonly GuardianCoreId[] = [
  'sentinel-core',
  'mason-core',
  'paradox-core',
];

/**
 * Reusable Guardian Core reward subsystem supporting sentinel-core, mason-core,
 * and paradox-core collection with single-collect guards, E-interaction targeting,
 * Three.js visual pedestal feedback, three-core central authorization, and
 * reality-persistent runtime state.
 */
export class GuardianCoreManager {
  readonly group = new THREE.Group();

  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly collectedCores = new Set<GuardianCoreId>();
  private availableCore: AvailableGuardianCore | null = null;
  private centralCoreAuthorized = false;

  private readonly coreGeo: THREE.OctahedronGeometry;
  private readonly haloGeo: THREE.TorusGeometry;
  private readonly coreMat: THREE.MeshStandardMaterial;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly coreMesh: THREE.Mesh;
  private readonly haloMesh: THREE.Mesh;
  private elapsedTime = 0;
  private disposed = false;

  constructor(eventBus?: TypedEventBus<EngineEventMap>) {
    this.eventBus = eventBus;
    this.group.name = 'aetherion-guardian-cores';

    this.coreGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.haloGeo = new THREE.TorusGeometry(0.68, 0.04, 8, 28);
    this.haloGeo.rotateX(Math.PI * 0.5);

    this.coreMat = new THREE.MeshStandardMaterial({
      color: 0x70f3ff,
      emissive: 0x2fd3ff,
      emissiveIntensity: 2.0,
      roughness: 0.15,
      metalness: 0.25,
    });
    this.haloMat = new THREE.MeshBasicMaterial({
      color: 0x68f0ff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });

    this.coreMesh = new THREE.Mesh(this.coreGeo, this.coreMat);
    this.haloMesh = new THREE.Mesh(this.haloGeo, this.haloMat);
    this.coreMesh.visible = false;
    this.haloMesh.visible = false;
    this.group.add(this.coreMesh);
    this.group.add(this.haloMesh);
  }

  get currentAvailableCore(): AvailableGuardianCore | null {
    return this.availableCore;
  }

  hasCore(coreId: GuardianCoreId): boolean {
    return this.collectedCores.has(coreId);
  }

  getCollectedCores(): readonly GuardianCoreId[] {
    return Array.from(this.collectedCores);
  }

  get isCentralCoreAuthorized(): boolean {
    return this.centralCoreAuthorized && this.hasAllThreeGuardianCores();
  }

  hasAllThreeGuardianCores(): boolean {
    return (
      this.collectedCores.has('sentinel-core') &&
      this.collectedCores.has('mason-core') &&
      this.collectedCores.has('paradox-core')
    );
  }

  evaluateCentralCoreAuthorization(gatewayId = CENTRAL_CORE_GATEWAY_ID): boolean {
    if (!this.hasAllThreeGuardianCores()) {
      this.centralCoreAuthorized = false;
      return false;
    }
    if (!this.centralCoreAuthorized) {
      this.centralCoreAuthorized = true;
      const coreIds = CANONICAL_GUARDIAN_CORE_IDS;
      this.eventBus?.emit('guardianCore:allCollected', { coreIds });
      this.eventBus?.emit('progression:centralCoreAuthorized', { coreIds, gatewayId });
      this.eventBus?.emit('audio:cue', { cue: 'progression:central_core_authorized' });
    }
    return true;
  }

  makeCoreAvailable(core: AvailableGuardianCore): boolean {
    if (this.disposed || this.collectedCores.has(core.coreId)) {
      return false;
    }
    if (this.availableCore?.coreId === core.coreId) {
      return false;
    }

    this.availableCore = core;
    this.coreMesh.position.set(core.position.x, core.position.y, core.position.z);
    this.haloMesh.position.set(core.position.x, core.position.y - 0.1, core.position.z);
    this.coreMesh.visible = true;
    this.haloMesh.visible = true;

    this.eventBus?.emit('guardianCore:available', {
      coreId: core.coreId,
      bossId: core.bossId,
      displayName: core.displayName,
      position: { ...core.position },
    });
    return true;
  }

  isPlayerWithinPickupRange(playerBodyPos: Vec3Tuple): boolean {
    if (!this.availableCore) return false;
    const dx = this.availableCore.position.x - playerBodyPos.x;
    const dy = this.availableCore.position.y - (playerBodyPos.y + 0.5);
    const dz = this.availableCore.position.z - playerBodyPos.z;
    return Math.hypot(dx, dy, dz) <= CORE_PICKUP_RANGE;
  }

  getPickupPrompt(playerBodyPos: Vec3Tuple): string | null {
    if (!this.availableCore) return null;
    return this.isPlayerWithinPickupRange(playerBodyPos)
      ? `[E] COLLECT ${this.availableCore.displayName}`
      : null;
  }

  tryCollect(playerBodyPos: Vec3Tuple, isPlaying = true): GuardianCoreId | null {
    if (!isPlaying || !this.availableCore) return null;
    if (!this.isPlayerWithinPickupRange(playerBodyPos)) return null;

    const core = this.availableCore;
    if (this.collectedCores.has(core.coreId)) {
      this.clearAvailableCore();
      return null;
    }

    this.collectedCores.add(core.coreId);
    this.clearAvailableCore();

    this.eventBus?.emit('guardianCore:collected', {
      coreId: core.coreId,
      bossId: core.bossId,
      displayName: core.displayName,
    });
    this.eventBus?.emit('audio:cue', { cue: 'guardianCore:collected' });
    this.evaluateCentralCoreAuthorization();
    return core.coreId;
  }

  updateVisuals(deltaSeconds: number): void {
    if (this.disposed || !this.availableCore || deltaSeconds <= 0) return;
    this.elapsedTime += deltaSeconds;
    this.coreMesh.rotation.y += deltaSeconds * 1.9;
    this.haloMesh.rotation.z += deltaSeconds * 1.3;
    this.coreMesh.position.y =
      this.availableCore.position.y + Math.sin(this.elapsedTime * 4.0) * 0.1;
  }

  clearAvailableCore(): void {
    this.availableCore = null;
    this.coreMesh.visible = false;
    this.haloMesh.visible = false;
  }

  restoreFromCheckpoint(collectedCoreIds: readonly GuardianCoreId[]): void {
    this.clearAvailableCore();
    this.collectedCores.clear();
    for (const id of collectedCoreIds) {
      this.collectedCores.add(id);
    }
    this.centralCoreAuthorized = this.hasAllThreeGuardianCores();
  }

  resetAll(): void {
    this.clearAvailableCore();
    this.collectedCores.clear();
    this.centralCoreAuthorized = false;
    this.elapsedTime = 0;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.resetAll();
    this.group.clear();
    this.coreGeo.dispose();
    this.haloGeo.dispose();
    this.coreMat.dispose();
    this.haloMat.dispose();
  }
}
