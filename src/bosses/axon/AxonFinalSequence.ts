import * as THREE from 'three';
import type { CameraRayInput } from '../../anchors/AnchorInteractionSystem';
import { computeViewForward } from '../../anchors/AnchorInteractionSystem';
import type { EngineEventMap, TypedEventBus } from '../../core/TypedEventBus';
import type { RealityMode } from '../../reality/RealityTypes';
import type { Vec3Tuple } from '../../world/GreyboxLabLayout';
import type { GuardianCoreId } from '../BossTypes';
import { AXON_ABILITY_BALANCING } from './AxonConfig';

export type CoreOverloadState = 'UNAVAILABLE' | 'READY' | 'ACTIVATING' | 'COMPLETED';

export interface CoreOverloadRayPhysics {
  castWorldRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode,
  ): { distance: number; colliderHandle: number; hitPoint: Vec3Tuple } | null;
}

export interface CoreOverloadPrerequisites {
  readonly isPhaseFour: boolean;
  readonly hasAllThreeCores: boolean;
  readonly isAllSynchronized: boolean;
  readonly coreExposed: boolean;
  readonly axonHealth: number;
  readonly isPlaying: boolean;
  readonly playerAlive: boolean;
}

export interface CoreOverloadTriggerResult {
  readonly activated: boolean;
  readonly reason?: string;
}

/**
 * Manages the contextual final-encounter Core Overload terminal interaction &
 * deterministic completion sequence ending AETHERION's iteration cleanly once.
 */
export class AxonFinalSequence {
  readonly terminalId = 'axon-core-overload-terminal';
  readonly terminalPos: Vec3Tuple = { ...AXON_ABILITY_BALANCING.coreOverloadTerminalPosition };
  readonly group = new THREE.Group();

  private readonly physics: CoreOverloadRayPhysics;
  private readonly eventBus: TypedEventBus<EngineEventMap> | undefined;
  private readonly pedestalGeo: THREE.CylinderGeometry;
  private readonly pedestalMat: THREE.MeshStandardMaterial;
  private readonly beaconGeo: THREE.OctahedronGeometry;
  private readonly beaconMat: THREE.MeshStandardMaterial;
  private readonly beaconMesh: THREE.Mesh;
  private readonly ringGeo: THREE.TorusGeometry;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly ringMesh: THREE.Mesh;

  private currentState: CoreOverloadState = 'UNAVAILABLE';
  private activationElapsed = 0;
  private completionCommitted = false;
  private readyEmitted = false;
  private disposed = false;

  constructor(
    physics: CoreOverloadRayPhysics,
    eventBus?: TypedEventBus<EngineEventMap>,
  ) {
    this.physics = physics;
    this.eventBus = eventBus;
    this.group.name = 'aetherion-axon-final-terminal';

    this.pedestalGeo = new THREE.CylinderGeometry(0.55, 0.7, 1.0, 8);
    this.pedestalMat = new THREE.MeshStandardMaterial({
      color: 0x162230,
      roughness: 0.45,
      metalness: 0.65,
    });
    const pedestalMesh = new THREE.Mesh(this.pedestalGeo, this.pedestalMat);
    pedestalMesh.position.set(this.terminalPos.x, 0.5, this.terminalPos.z);

    this.beaconGeo = new THREE.OctahedronGeometry(0.32, 0);
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0x3b6680,
      emissive: 0x114466,
      emissiveIntensity: 0.5,
      roughness: 0.2,
      metalness: 0.3,
    });
    this.beaconMesh = new THREE.Mesh(this.beaconGeo, this.beaconMat);
    this.beaconMesh.position.set(this.terminalPos.x, this.terminalPos.y, this.terminalPos.z);

    this.ringGeo = new THREE.TorusGeometry(0.58, 0.035, 8, 28);
    this.ringGeo.rotateX(Math.PI * 0.5);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: 0xc2f2ff,
      transparent: true,
      opacity: 0.25,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);
    this.ringMesh.position.set(this.terminalPos.x, this.terminalPos.y - 0.15, this.terminalPos.z);

    this.group.add(pedestalMesh, this.beaconMesh, this.ringMesh);
    this.group.visible = false;
  }

  get state(): CoreOverloadState {
    return this.currentState;
  }

  get isReady(): boolean {
    return this.currentState === 'READY';
  }

  get isActivating(): boolean {
    return this.currentState === 'ACTIVATING';
  }

  get isCompleted(): boolean {
    return this.currentState === 'COMPLETED';
  }

  updateEligibility(prereq: CoreOverloadPrerequisites): void {
    if (this.disposed || this.currentState === 'ACTIVATING' || this.currentState === 'COMPLETED') {
      return;
    }

    const eligible =
      prereq.isPhaseFour &&
      prereq.hasAllThreeCores &&
      prereq.isAllSynchronized &&
      prereq.coreExposed &&
      prereq.axonHealth <= AXON_ABILITY_BALANCING.coreOverloadHealthThreshold &&
      prereq.playerAlive;

    if (!eligible) {
      if (this.currentState === 'READY') {
        this.currentState = 'UNAVAILABLE';
      }
      return;
    }

    if (this.currentState === 'UNAVAILABLE') {
      this.currentState = 'READY';
      if (!this.readyEmitted) {
        this.readyEmitted = true;
        this.eventBus?.emit('coreOverload:ready', {
          bossId: 'axon',
          terminalId: this.terminalId,
        });
        this.eventBus?.emit('story:finaleRequested', {
          trigger: 'axon:core_overload_ready',
          bossId: 'axon',
          phaseIndex: 4,
        });
        this.eventBus?.emit('audio:cue', { cue: 'axon:final_core_exposed' });
      }
    }
  }

  isPlayerTargetingTerminal(
    cameraPose: CameraRayInput,
    realityMode: RealityMode,
    isPlaying: boolean,
  ): boolean {
    if (!isPlaying || this.currentState !== 'READY') return false;

    const dx = this.terminalPos.x - cameraPose.position.x;
    const dy = this.terminalPos.y - cameraPose.position.y;
    const dz = this.terminalPos.z - cameraPose.position.z;
    const dist = Math.hypot(dx, dy, dz);
    if (dist > AXON_ABILITY_BALANCING.coreOverloadInteractRange || dist < 1e-4) {
      return false;
    }

    const fwd = computeViewForward(cameraPose.yaw, cameraPose.pitch);
    const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
    if (dot < 0.7) {
      return false;
    }

    // Verify unobstructed Rapier line-of-sight between player eye & Core Overload terminal
    const dir = { x: dx / dist, y: dy / dist, z: dz / dist };
    const hit = this.physics.castWorldRay(cameraPose.position, dir, dist - 0.35, realityMode);
    return hit === null;
  }

  getPrompt(cameraPose: CameraRayInput, realityMode: RealityMode, isPlaying: boolean): string | null {
    if (this.currentState === 'ACTIVATING') {
      return 'INITIATING CORE OVERLOAD...';
    }
    if (!this.isPlayerTargetingTerminal(cameraPose, realityMode, isPlaying)) {
      return null;
    }
    return '[E] INITIATE CORE OVERLOAD';
  }

  tryTrigger(
    cameraPose: CameraRayInput,
    realityMode: RealityMode,
    prereq: CoreOverloadPrerequisites,
  ): CoreOverloadTriggerResult {
    this.updateEligibility(prereq);
    if (this.currentState === 'COMPLETED' || this.completionCommitted) {
      return { activated: false, reason: 'CORE OVERLOAD ALREADY COMPLETED' };
    }
    if (this.currentState === 'ACTIVATING') {
      return { activated: false, reason: 'CORE OVERLOAD ALREADY IN PROGRESS' };
    }
    if (this.currentState !== 'READY') {
      return { activated: false, reason: 'CORE OVERLOAD PREREQUISITES INCOMPLETE' };
    }
    if (!this.isPlayerTargetingTerminal(cameraPose, realityMode, prereq.isPlaying)) {
      return { activated: false, reason: 'APPROACH AND TARGET CORE OVERLOAD TERMINAL' };
    }

    this.currentState = 'ACTIVATING';
    this.activationElapsed = 0;
    this.eventBus?.emit('coreOverload:activated', {
      bossId: 'axon',
      terminalId: this.terminalId,
    });
    this.eventBus?.emit('audio:cue', { cue: 'axon:core_overload' });
    this.eventBus?.emit('story:finaleRequested', {
      trigger: 'axon:core_overload_activated',
      bossId: 'axon',
      phaseIndex: 4,
    });
    return { activated: true };
  }

  update(
    deltaSeconds: number,
    isPlaying: boolean,
    collectedCores: readonly GuardianCoreId[],
    onCommittedCompletion: () => void,
  ): void {
    if (this.disposed || !isPlaying || deltaSeconds <= 0) return;

    this.beaconMesh.rotation.y += deltaSeconds * (this.currentState === 'READY' ? 2.6 : 1.0);
    this.ringMesh.rotation.z += deltaSeconds * (this.currentState === 'ACTIVATING' ? 5.0 : 1.4);

    if (this.currentState === 'READY') {
      this.beaconMat.color.setHex(0xd4f6ff);
      this.beaconMat.emissive.setHex(0x88e8ff);
      this.beaconMat.emissiveIntensity = 2.0;
      this.ringMat.opacity = 0.88;
    } else if (this.currentState === 'ACTIVATING') {
      this.activationElapsed += deltaSeconds;
      this.beaconMat.color.setHex(0xffffff);
      this.beaconMat.emissive.setHex(0xcff6ff);
      this.beaconMat.emissiveIntensity = 2.8;
      this.ringMat.opacity = 1.0;

      if (
        this.activationElapsed >= AXON_ABILITY_BALANCING.coreOverloadActivationDuration &&
        !this.completionCommitted
      ) {
        this.completionCommitted = true;
        this.currentState = 'COMPLETED';
        onCommittedCompletion();
        this.eventBus?.emit('coreOverload:completed', { bossId: 'axon' });
        this.eventBus?.emit('story:finaleRequested', {
          trigger: 'axon:finale_conclusion',
          bossId: 'axon',
          phaseIndex: 4,
        });
        this.eventBus?.emit('audio:cue', { cue: 'game:completed' });
        this.eventBus?.emit('game:completed', {
          bossId: 'axon',
          collectedCores,
          iterationComplete: true,
        });
      }
    } else if (this.currentState === 'COMPLETED') {
      this.beaconMat.emissiveIntensity = 0.25;
      this.ringMat.opacity = 0.2;
    } else {
      this.beaconMat.color.setHex(0x3b6680);
      this.beaconMat.emissive.setHex(0x114466);
      this.beaconMat.emissiveIntensity = 0.5;
      this.ringMat.opacity = 0.25;
    }
  }

  setTerminalVisible(visible: boolean): void {
    this.group.visible = visible;
  }

  reset(): void {
    this.currentState = 'UNAVAILABLE';
    this.activationElapsed = 0;
    this.completionCommitted = false;
    this.readyEmitted = false;
    this.beaconMat.color.setHex(0x3b6680);
    this.beaconMat.emissive.setHex(0x114466);
    this.beaconMat.emissiveIntensity = 0.5;
    this.ringMat.opacity = 0.25;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.group.clear();
    this.pedestalGeo.dispose();
    this.pedestalMat.dispose();
    this.beaconGeo.dispose();
    this.beaconMat.dispose();
    this.ringGeo.dispose();
    this.ringMat.dispose();
  }
}
