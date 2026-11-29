import type RAPIER_NS from '@dimforge/rapier3d-compat';
import type { RealityCollisionMode, RealityMode } from '../reality/RealityTypes';
import type { GreyboxLabLayout, LabBoxDefinition, Vec3Tuple } from '../world/GreyboxLabLayout';

type RapierModule = typeof RAPIER_NS;
let RAPIER!: RapierModule;
let rapierLoadPromise: Promise<RapierModule> | null = null;

async function ensureRapierLoaded(): Promise<RapierModule> {
  if (RAPIER) return RAPIER;
  if (!rapierLoadPromise) {
    rapierLoadPromise = import('@dimforge/rapier3d-compat').then(async (mod) => {
      const api = mod.default;
      await api.init();
      RAPIER = api;
      return api;
    });
  }
  return rapierLoadPromise;
}

const GROUP_PLAYER = 0x0001;
const GROUP_ALWAYS = 0x0002;
const GROUP_RENDERED_ONLY = 0x0004;
const GROUP_DIAGNOSTIC_ONLY = 0x0008;
const GROUP_INACTIVE_ANCHOR = 0x0010;
const GROUP_COMBAT_TARGET = 0x0020;
const GROUP_ENEMY_BODY = 0x0040;

const IDENTITY_ROTATION = { x: 0, y: 0, z: 0, w: 1 };

function packCollisionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}

function getRealityFilterMask(mode: RealityMode): number {
  return mode === 'RENDERED'
    ? GROUP_ALWAYS | GROUP_RENDERED_ONLY | GROUP_COMBAT_TARGET
    : GROUP_ALWAYS | GROUP_DIAGNOSTIC_ONLY | GROUP_COMBAT_TARGET;
}

function getColliderMembership(mode: RealityCollisionMode, activated: boolean): number {
  switch (mode) {
    case 'ALWAYS':
      return GROUP_ALWAYS;
    case 'RENDERED_ONLY':
      return GROUP_RENDERED_ONLY;
    case 'DIAGNOSTIC_ONLY':
      return GROUP_DIAGNOSTIC_ONLY;
    case 'ANCHOR_ACTIVATED':
      return activated ? GROUP_ALWAYS : GROUP_INACTIVE_ANCHOR;
  }
}

export interface PhysicsPlayerConfig {
  readonly capsuleRadius: number;
  readonly capsuleHalfHeight: number;
  readonly crouchCapsuleHalfHeight: number;
  readonly eyeOffsetFromCenter: number;
  readonly crouchEyeOffsetFromCenter: number;
  readonly characterOffset: number;
  readonly autostepMaxHeight: number;
  readonly autostepMinWidth: number;
  readonly snapToGroundDistance: number;
  readonly maxSlopeClimbAngleDeg: number;
  readonly minSlopeSlideAngleDeg: number;
}

export const DEFAULT_PHYSICS_PLAYER_CONFIG: PhysicsPlayerConfig = {
  capsuleRadius: 0.35,
  capsuleHalfHeight: 0.55, // Standing total height = 2 * 0.55 + 2 * 0.35 = 1.80 m
  crouchCapsuleHalfHeight: 0.22, // Crouched total height = 2 * 0.22 + 2 * 0.35 = 1.14 m (63.3% standing)
  eyeOffsetFromCenter: 0.7, // Standing center 0.90 m + 0.70 m = 1.60 m eye height
  crouchEyeOffsetFromCenter: 0.34, // Crouched center 0.57 m + 0.34 m = 0.91 m eye height
  characterOffset: 0.02,
  autostepMaxHeight: 0.35,
  autostepMinWidth: 0.25,
  snapToGroundDistance: 0.25,
  maxSlopeClimbAngleDeg: 45,
  minSlopeSlideAngleDeg: 50,
};

export interface CharacterMoveResult {
  readonly position: Vec3Tuple;
  readonly correctedDelta: Vec3Tuple;
  readonly grounded: boolean;
  readonly hitCeiling?: boolean;
}

export interface CharacterPhysicsDriver {
  movePlayer(desiredTranslation: Vec3Tuple): CharacterMoveResult;
  getPlayerPosition(): Vec3Tuple;
  setPlayerPosition(position: Vec3Tuple): void;
  setPlayerCrouched?(crouched: boolean): boolean;
  canPlayerStand?(): boolean;
  getActiveCapsuleHalfHeight?(): number;
  getActiveEyeOffsetFromCenter?(): number;
  readonly config: PhysicsPlayerConfig;
}

export interface RaycastHit {
  readonly distance: number;
  readonly colliderHandle: number;
  readonly hitPoint: Vec3Tuple;
}

export interface KinematicMoveResult {
  readonly moved: boolean;
  readonly position: Vec3Tuple;
  readonly blockedReason?: string;
}

interface TrackedRealityCollider {
  readonly collider: RAPIER_NS.Collider;
  readonly mode: RealityCollisionMode;
  readonly halfExtents: Vec3Tuple;
  activated: boolean;
  unlocked: boolean;
}

interface TrackedKinematicBox {
  readonly id: string;
  readonly body: RAPIER_NS.RigidBody;
  readonly collider: RAPIER_NS.Collider;
  readonly halfExtents: Vec3Tuple;
  readonly rotation: { x: number; y: number; z: number; w: number };
}

/**
 * Isolated Rapier 3D physics subsystem owning world initialization,
 * static & kinematic environment colliders, reality-masked raycasts/overlap queries,
 * and the player's KinematicCharacterController. Intentionally decoupled from Three.js.
 */
export class PhysicsWorld implements CharacterPhysicsDriver {
  readonly config: PhysicsPlayerConfig;

  private world: RAPIER_NS.World | null = null;
  private characterController: RAPIER_NS.KinematicCharacterController | null = null;
  private playerBody: RAPIER_NS.RigidBody | null = null;
  private playerCollider: RAPIER_NS.Collider | null = null;
  private playerQueryShape: RAPIER_NS.Capsule | null = null;
  private standingQueryShape: RAPIER_NS.Capsule | null = null;
  private crouchedQueryShape: RAPIER_NS.Capsule | null = null;
  private crouchStandProbeShape: RAPIER_NS.Capsule | null = null;
  private scratchRay: RAPIER_NS.Ray | null = null;
  private colliderTransformsDirty = false;
  private readonly realityColliders = new Map<string, TrackedRealityCollider>();
  private readonly kinematicBoxes = new Map<string, TrackedKinematicBox>();

  private activeReality: RealityMode = 'RENDERED';
  private playerCrouched = false;
  private initialized = false;
  private disposed = false;

  constructor(config: Partial<PhysicsPlayerConfig> = {}) {
    this.config = { ...DEFAULT_PHYSICS_PLAYER_CONFIG, ...config };
  }

  get isInitialized(): boolean {
    return this.initialized && !this.disposed;
  }

  get currentReality(): RealityMode {
    return this.activeReality;
  }

  /** Asynchronously initialize Rapier WASM and instantiate the physics world + player body. */
  async init(spawnPosition: Vec3Tuple = { x: 0, y: 0.9, z: 0 }): Promise<void> {
    if (this.initialized) return;
    if (this.disposed) {
      throw new Error('Cannot initialize a disposed PhysicsWorld');
    }

    await ensureRapierLoaded();

    const world = new RAPIER.World({ x: 0, y: -20, z: 0 });
    const controller = world.createCharacterController(this.config.characterOffset);

    controller.enableAutostep(
      this.config.autostepMaxHeight,
      this.config.autostepMinWidth,
      false,
    );
    controller.enableSnapToGround(this.config.snapToGroundDistance);
    controller.setMaxSlopeClimbAngle((this.config.maxSlopeClimbAngleDeg * Math.PI) / 180);
    controller.setMinSlopeSlideAngle((this.config.minSlopeSlideAngleDeg * Math.PI) / 180);
    controller.setApplyImpulsesToDynamicBodies(false);

    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      spawnPosition.x,
      spawnPosition.y,
      spawnPosition.z,
    );
    const playerBody = world.createRigidBody(bodyDesc);

    const initialGroups = packCollisionGroups(
      GROUP_PLAYER,
      getRealityFilterMask(this.activeReality),
    );
    const colliderDesc = RAPIER.ColliderDesc.capsule(
      this.config.capsuleHalfHeight,
      this.config.capsuleRadius,
    ).setCollisionGroups(initialGroups);
    const playerCollider = world.createCollider(colliderDesc, playerBody);

    this.world = world;
    this.characterController = controller;
    this.playerBody = playerBody;
    this.playerCollider = playerCollider;
    this.standingQueryShape = new RAPIER.Capsule(
      this.config.capsuleHalfHeight,
      this.config.capsuleRadius,
    );
    this.crouchedQueryShape = new RAPIER.Capsule(
      this.config.crouchCapsuleHalfHeight,
      this.config.capsuleRadius,
    );
    this.crouchStandProbeShape = new RAPIER.Capsule(
      Math.max(0.05, this.config.capsuleHalfHeight - 0.02),
      Math.max(0.1, this.config.capsuleRadius - 0.03),
    );
    this.scratchRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 });
    this.playerQueryShape = this.standingQueryShape;
    this.playerCrouched = false;
    this.initialized = true;
  }

  /** Build static colliders for structural geometry and reality-aware demo/puzzle elements. */
  addStaticLayout(layout: GreyboxLabLayout): void {
    for (const box of layout.boxes) {
      this.addStaticBox(box, 'ALWAYS', true);
    }
    for (const realityBox of layout.realityBoxes) {
      this.addStaticBox(
        realityBox,
        realityBox.collisionMode,
        realityBox.activated ?? false,
      );
    }
    if (layout.kinematicBoxes) {
      for (const kbox of layout.kinematicBoxes) {
        this.addKinematicBox(kbox, 'ALWAYS', true);
      }
    }
    // Commit new static colliders into Rapier's BVH immediately for intersection/ray queries.
    this.requireWorld().step();
  }

  /** Add a single static cuboid collider with optional reality-dependent collision masking. */
  addStaticBox(
    box: LabBoxDefinition,
    collisionMode: RealityCollisionMode = 'ALWAYS',
    activated = true,
  ): RAPIER_NS.Collider {
    const world = this.requireWorld();
    const membership = getColliderMembership(collisionMode, activated);
    const halfExtents: Vec3Tuple = {
      x: box.size.x * 0.5,
      y: box.size.y * 0.5,
      z: box.size.z * 0.5,
    };
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      halfExtents.x,
      halfExtents.y,
      halfExtents.z,
    )
      .setTranslation(box.center.x, box.center.y, box.center.z)
      .setCollisionGroups(packCollisionGroups(membership, GROUP_PLAYER));

    if (box.rotation) {
      colliderDesc.setRotation(box.rotation);
    }

    const collider = world.createCollider(colliderDesc);
    this.realityColliders.set(box.id, {
      collider,
      mode: collisionMode,
      halfExtents,
      activated,
      unlocked: false,
    });
    return collider;
  }

  /**
   * Add a kinematic position-based cuboid collider for smooth TRANSLATE anchor actions.
   */
  addKinematicBox(
    box: LabBoxDefinition,
    collisionMode: RealityCollisionMode = 'ALWAYS',
    activated = true,
  ): RAPIER_NS.Collider {
    const world = this.requireWorld();
    const membership = getColliderMembership(collisionMode, activated);
    const bodyDesc = RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
      box.center.x,
      box.center.y,
      box.center.z,
    );
    const rotation = box.rotation ?? IDENTITY_ROTATION;
    bodyDesc.setRotation(rotation);

    const body = world.createRigidBody(bodyDesc);
    const halfExtents: Vec3Tuple = {
      x: box.size.x * 0.5,
      y: box.size.y * 0.5,
      z: box.size.z * 0.5,
    };
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      halfExtents.x,
      halfExtents.y,
      halfExtents.z,
    ).setCollisionGroups(packCollisionGroups(membership, GROUP_PLAYER));

    const collider = world.createCollider(colliderDesc, body);
    this.realityColliders.set(box.id, {
      collider,
      mode: collisionMode,
      halfExtents,
      activated,
      unlocked: false,
    });
    this.kinematicBoxes.set(box.id, {
      id: box.id,
      body,
      collider,
      halfExtents,
      rotation,
    });
    world.step();
    return collider;
  }

  /**
   * Safely move a kinematic box collider along an incremental translation step.
   * Rejects or pauses movement if moving to `targetPosition` would crush or embed the player
   * against surrounding geometry.
   */
  moveKinematicBoxSafely(boxId: string, targetPosition: Vec3Tuple): KinematicMoveResult {
    const world = this.requireWorld();
    const controller = this.requireController();
    const playerBody = this.requirePlayerBody();
    const playerCollider = this.requirePlayerCollider();
    const tracked = this.kinematicBoxes.get(boxId);
    if (!tracked) {
      throw new Error(`Unknown kinematic box collider: ${boxId}`);
    }

    const current = tracked.body.translation();
    const stepDelta: Vec3Tuple = {
      x: targetPosition.x - current.x,
      y: targetPosition.y - current.y,
      z: targetPosition.z - current.z,
    };
    const stepMag = Math.hypot(stepDelta.x, stepDelta.y, stepDelta.z);
    if (stepMag < 1e-6) {
      return { moved: true, position: { x: current.x, y: current.y, z: current.z } };
    }

    // Check if the kinematic box at `targetPosition` would overlap the player's capsule.
    const boxShape = new RAPIER.Cuboid(
      tracked.halfExtents.x,
      tracked.halfExtents.y,
      tracked.halfExtents.z,
    );
    let overlapsPlayer = false;
    world.intersectionsWithShape(
      targetPosition,
      tracked.rotation,
      boxShape,
      (hitCollider: RAPIER_NS.Collider) => {
        if (hitCollider.handle === playerCollider.handle) {
          overlapsPlayer = true;
          return false;
        }
        return true;
      },
      undefined,
      packCollisionGroups(GROUP_ALWAYS, GROUP_PLAYER),
      tracked.collider,
    );

    if (overlapsPlayer) {
      // Attempt to push the player cleanly along `stepDelta`; if blocked by surrounding walls, abort step.
      const activeGroups = packCollisionGroups(
        GROUP_PLAYER,
        getRealityFilterMask(this.activeReality),
      );
      controller.computeColliderMovement(playerCollider, stepDelta, undefined, activeGroups);
      const corrected = controller.computedMovement();
      const correctedMag = Math.hypot(corrected.x, corrected.y, corrected.z);

      if (correctedMag < stepMag * 0.85) {
        return {
          moved: false,
          position: { x: current.x, y: current.y, z: current.z },
          blockedReason: 'MOVEMENT BLOCKED — PLAYER OBSTRUCTION',
        };
      }

      const playerPos = playerBody.translation();
      playerBody.setNextKinematicTranslation({
        x: playerPos.x + corrected.x,
        y: playerPos.y + corrected.y,
        z: playerPos.z + corrected.z,
      });
    }

    tracked.body.setNextKinematicTranslation(targetPosition);
    world.step();

    const committed = tracked.body.translation();
    return {
      moved: true,
      position: { x: committed.x, y: committed.y, z: committed.z },
    };
  }

  /** Instantly snap a kinematic box collider back to a reset position. */
  setKinematicBoxPosition(boxId: string, position: Vec3Tuple): void {
    const world = this.requireWorld();
    const tracked = this.kinematicBoxes.get(boxId);
    if (!tracked) return;
    tracked.body.setTranslation(position, true);
    tracked.body.setNextKinematicTranslation(position);
    world.step();
  }

  /** Return current world translation of a registered kinematic box, or null if absent. */
  getKinematicBoxPosition(boxId: string): Vec3Tuple | null {
    const tracked = this.kinematicBoxes.get(boxId);
    if (!tracked) return null;
    const t = tracked.body.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  /**
   * Sweep-sample along [startPos -> endPos] to check if translating a cuboid structure
   * of `size` would overlap NK-07's capsule anywhere along the trajectory.
   */
  wouldBoxPathOverlapPlayer(
    startPos: Vec3Tuple,
    endPos: Vec3Tuple,
    size: Vec3Tuple,
    samples = 6,
  ): boolean {
    if (!this.world || !this.playerBody || !this.initialized || this.disposed) return false;
    const pPos = this.playerBody.translation();
    const pRad = this.config.capsuleRadius + 0.05;
    const pHalfY = this.getActiveCapsuleHalfHeight() + pRad;
    const hx = size.x * 0.5 + pRad;
    const hy = size.y * 0.5 + pHalfY;
    const hz = size.z * 0.5 + pRad;

    const steps = Math.max(2, samples);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const cx = startPos.x + (endPos.x - startPos.x) * t;
      const cy = startPos.y + (endPos.y - startPos.y) * t;
      const cz = startPos.z + (endPos.z - startPos.z) * t;

      if (
        Math.abs(pPos.x - cx) <= hx &&
        Math.abs(pPos.y - cy) <= hy &&
        Math.abs(pPos.z - cz) <= hz
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check via Rapier's native intersection query whether switching to `targetMode`
   * would embed the player character inside newly enabled solid geometry.
   */
  wouldEmbedInReality(targetMode: RealityMode): boolean {
    const world = this.requireWorld();
    const playerBody = this.requirePlayerBody();
    const playerCollider = this.requirePlayerCollider();
    const shape = this.playerQueryShape;
    if (!shape) {
      throw new Error('Player query shape unavailable');
    }

    const pos = playerBody.translation();
    // Query only the newly enabled reality-specific colliders (ALWAYS colliders are solid in both modes).
    const realitySpecificMask =
      targetMode === 'RENDERED' ? GROUP_RENDERED_ONLY : GROUP_DIAGNOSTIC_ONLY;
    const targetGroups = packCollisionGroups(GROUP_PLAYER, realitySpecificMask);
    const hit = world.intersectionWithShape(
      { x: pos.x, y: pos.y, z: pos.z },
      IDENTITY_ROTATION,
      shape,
      undefined,
      targetGroups,
      playerCollider,
    );

    return hit !== null;
  }

  /**
   * Check whether enabling/materializing a specific collider (`ANCHOR_ACTIVATED` or an
   * unlocked `unlockable_gate_barrier`) would overlap and embed the player character.
   */
  wouldColliderEmbedPlayer(colliderId: string): boolean {
    const world = this.requireWorld();
    const playerBody = this.requirePlayerBody();
    const playerCollider = this.requirePlayerCollider();
    const shape = this.playerQueryShape;
    const tracked = this.realityColliders.get(colliderId);
    if (!shape || !tracked) return false;

    const pos = playerBody.translation();

    // Rapier skips disabled colliders during intersectionsWithShape, so evaluate stored
    // barrier bounds directly whenever an unlocked gate collider is currently disabled.
    if (!tracked.collider.isEnabled()) {
      const kbox = this.kinematicBoxes.get(colliderId);
      const boxCenter = kbox ? kbox.body.translation() : tracked.collider.translation();
      const rot = kbox ? kbox.body.rotation() : tracked.collider.rotation();
      const { x: hx, y: hy, z: hz } = tracked.halfExtents;
      const hh = this.getActiveCapsuleHalfHeight();
      const radiusSq = this.config.capsuleRadius * this.config.capsuleRadius;

      if (Math.abs(rot.x) < 1e-4 && Math.abs(rot.y) < 1e-4 && Math.abs(rot.z) < 1e-4) {
        const dx = Math.max(0, Math.abs(pos.x - boxCenter.x) - hx);
        const dz = Math.max(0, Math.abs(pos.z - boxCenter.z) - hz);
        const capMinY = pos.y - hh;
        const capMaxY = pos.y + hh;
        const boxMinY = boxCenter.y - hy;
        const boxMaxY = boxCenter.y + hy;
        const dy = capMaxY < boxMinY ? boxMinY - capMaxY : capMinY > boxMaxY ? capMinY - boxMaxY : 0;
        return dx * dx + dy * dy + dz * dz <= radiusSq;
      }

      // Inverse unit quaternion conjugate (-x, -y, -z, w) transforms world offset into box local space
      const qx = -rot.x;
      const qy = -rot.y;
      const qz = -rot.z;
      const qw = rot.w;
      for (const s of [-1, -0.5, 0, 0.5, 1]) {
        const vx = pos.x - boxCenter.x;
        const vy = pos.y + s * hh - boxCenter.y;
        const vz = pos.z - boxCenter.z;
        const tx = 2 * (qy * vz - qz * vy);
        const ty = 2 * (qz * vx - qx * vz);
        const tz = 2 * (qx * vy - qy * vx);
        const lx = vx + qw * tx + (qy * tz - qz * ty);
        const ly = vy + qw * ty + (qz * tx - qx * tz);
        const lz = vz + qw * tz + (qx * ty - qy * tx);
        const dx = Math.max(0, Math.abs(lx) - hx);
        const dy = Math.max(0, Math.abs(ly) - hy);
        const dz = Math.max(0, Math.abs(lz) - hz);
        if (dx * dx + dy * dy + dz * dz <= radiusSq) return true;
      }
      return false;
    }

    let overlaps = false;
    world.intersectionsWithShape(
      { x: pos.x, y: pos.y, z: pos.z },
      IDENTITY_ROTATION,
      shape,
      (hitCollider: RAPIER_NS.Collider) => {
        if (hitCollider.handle === tracked.collider.handle) {
          overlaps = true;
          return false;
        }
        return true;
      },
      undefined,
      packCollisionGroups(GROUP_PLAYER, 0xffff),
      playerCollider,
    );

    return overlaps;
  }

  /** Update active reality collision filter mask on the player collider. */
  setActiveReality(mode: RealityMode): void {
    this.activeReality = mode;
    const playerCollider = this.requirePlayerCollider();
    playerCollider.setCollisionGroups(
      packCollisionGroups(GROUP_PLAYER, getRealityFilterMask(mode)),
    );
  }

  /**
   * Toggle solidification of an `ANCHOR_ACTIVATED` collider.
   * Hidden platforms remain non-solid until `activated` is set to `true`.
   */
  setAnchorColliderActivated(colliderId: string, activated: boolean): void {
    const tracked = this.realityColliders.get(colliderId);
    if (!tracked || tracked.mode !== 'ANCHOR_ACTIVATED') return;
    if (tracked.activated === activated) return;
    tracked.activated = activated;
    const membership = getColliderMembership(tracked.mode, activated);
    tracked.collider.setCollisionGroups(packCollisionGroups(membership, GROUP_PLAYER));
    this.requireWorld().step();
  }

  /** Return whether a tracked barrier collider is currently unlocked (non-blocking). */
  isColliderUnlocked(colliderId: string): boolean {
    const tracked = this.realityColliders.get(colliderId);
    if (!tracked) return false;
    return tracked.unlocked && !tracked.collider.isEnabled();
  }

  /** Enable or disable a barrier collider cleanly (used by UNLOCK anchor actions). */
  setColliderUnlocked(colliderId: string, unlocked: boolean): void {
    const tracked = this.realityColliders.get(colliderId);
    if (!tracked) return;
    if (tracked.unlocked === unlocked && tracked.collider.isEnabled() === !unlocked) {
      return;
    }
    tracked.unlocked = unlocked;
    tracked.collider.setEnabled(!unlocked);
    this.requireWorld().step();
  }

  /**
   * Cast a ray through Rapier's BVH filtered against the active reality's solid geometry.
   * Used for anchor line-of-sight verification so walls block interaction cleanly.
   */
  castRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode = this.activeReality,
  ): RaycastHit | null {
    return this.castFilteredRay(
      origin,
      direction,
      maxDistance,
      getRealityFilterMask(realityMode),
    );
  }

  /** Cast a world-only ray (walls, doors, reality barriers, static targets; excludes enemy colliders). */
  castWorldRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode = this.activeReality,
  ): RaycastHit | null {
    return this.castFilteredRay(
      origin,
      direction,
      maxDistance,
      getRealityFilterMask(realityMode),
    );
  }

  /** Cast a combat ray hitting walls, reality barriers, training targets, and active enemy colliders. */
  castCombatRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    realityMode: RealityMode = this.activeReality,
  ): RaycastHit | null {
    return this.castFilteredRay(
      origin,
      direction,
      maxDistance,
      getRealityFilterMask(realityMode) | GROUP_ENEMY_BODY,
    );
  }

  private castFilteredRay(
    origin: Vec3Tuple,
    direction: Vec3Tuple,
    maxDistance: number,
    filterMask: number,
  ): RaycastHit | null {
    const world = this.requireWorld();
    const playerCollider = this.requirePlayerCollider();
    const ray =
      this.scratchRay ??
      (this.scratchRay = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -1 }));
    ray.origin.x = origin.x;
    ray.origin.y = origin.y;
    ray.origin.z = origin.z;
    ray.dir.x = direction.x;
    ray.dir.y = direction.y;
    ray.dir.z = direction.z;
    const filterGroups = packCollisionGroups(GROUP_PLAYER, filterMask);

    const hit = world.castRay(
      ray,
      maxDistance,
      true,
      undefined,
      filterGroups,
      playerCollider,
    );

    if (!hit) return null;
    const distance = hit.timeOfImpact;
    return {
      distance,
      colliderHandle: hit.collider.handle,
      hitPoint: {
        x: origin.x + direction.x * distance,
        y: origin.y + direction.y * distance,
        z: origin.z + direction.z * distance,
      },
    };
  }

  /**
   * Add a static cuboid collider belonging to GROUP_COMBAT_TARGET (blocks player movement
   * and participates in Energy Pulse camera raycasts without interfering with Reality embeds).
   */
  addCombatCollider(center: Vec3Tuple, size: Vec3Tuple): number {
    const world = this.requireWorld();
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      size.x * 0.5,
      size.y * 0.5,
      size.z * 0.5,
    )
      .setTranslation(center.x, center.y, center.z)
      .setCollisionGroups(packCollisionGroups(GROUP_COMBAT_TARGET, GROUP_PLAYER));

    const collider = world.createCollider(colliderDesc);
    world.step();
    return collider.handle;
  }

  /**
   * Add a movable enemy hull/weak-point collider in GROUP_ENEMY_BODY so it does
   * not obstruct NK-07's character controller while participating in combat raycasts.
   */
  addEnemyCollider(center: Vec3Tuple, size: Vec3Tuple): number {
    const world = this.requireWorld();
    const colliderDesc = RAPIER.ColliderDesc.cuboid(
      size.x * 0.5,
      size.y * 0.5,
      size.z * 0.5,
    )
      .setTranslation(center.x, center.y, center.z)
      .setCollisionGroups(packCollisionGroups(GROUP_ENEMY_BODY, GROUP_PLAYER));

    const collider = world.createCollider(colliderDesc);
    world.step();
    return collider.handle;
  }

  /** Update a collider's world translation & Y rotation without immediately stepping the world. */
  setColliderTransformByHandle(handle: number, position: Vec3Tuple, yawRad?: number): void {
    const world = this.requireWorld();
    const collider = world.getCollider(handle);
    if (!collider) return;
    collider.setTranslation(position);
    if (yawRad !== undefined) {
      const half = yawRad * 0.5;
      collider.setRotation({ x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) });
    }
    this.colliderTransformsDirty = true;
  }

  /** Commit batched collider transforms into Rapier's BVH only when dirty. */
  commitColliderTransforms(): void {
    if (!this.colliderTransformsDirty) return;
    this.colliderTransformsDirty = false;
    const world = this.requireWorld();
    world.step();
  }

  /** Remove a collider cleanly when an enemy or transient target is disposed. */
  removeColliderByHandle(handle: number): void {
    if (!this.world || this.disposed) return;
    const collider = this.world.getCollider(handle);
    if (!collider) return;
    this.world.removeCollider(collider, false);
  }

  /**
   * Verify via Rapier intersection query whether an axis-aligned volume is free
   * of walls, reality barriers, active enemies, and optionally NK-07's capsule.
   */
  isBoxFreeInWorld(
    center: Vec3Tuple,
    size: Vec3Tuple,
    realityMode: RealityMode = this.activeReality,
    includePlayer = true,
    excludeHandles?: ReadonlySet<number>,
  ): boolean {
    const world = this.requireWorld();
    const halfExtents = {
      x: Math.max(0.1, size.x * 0.45),
      y: Math.max(0.1, size.y * 0.42),
      z: Math.max(0.1, size.z * 0.45),
    };
    const shape = new RAPIER.Cuboid(halfExtents.x, halfExtents.y, halfExtents.z);
    const mask =
      getRealityFilterMask(realityMode) |
      GROUP_ENEMY_BODY |
      (includePlayer ? GROUP_PLAYER : 0);

    let blocked = false;
    world.intersectionsWithShape(
      center,
      IDENTITY_ROTATION,
      shape,
      (hitCollider: RAPIER_NS.Collider) => {
        if (excludeHandles?.has(hitCollider.handle)) {
          return true;
        }
        blocked = true;
        return false;
      },
      undefined,
      packCollisionGroups(GROUP_PLAYER, mask),
    );
    return !blocked;
  }

  /** Enable or disable a registered combat collider by Rapier handle (e.g. on destruction/reset). */
  setColliderEnabledByHandle(colliderHandle: number, enabled: boolean): void {
    const world = this.requireWorld();
    const collider = world.getCollider(colliderHandle);
    if (!collider) return;
    collider.setEnabled(enabled);
    world.step();
  }

  /**
   * Compute collision-resolved player movement using Rapier's KinematicCharacterController
   * filtered by the active reality collision mask, then advance the physics world.
   * Dynamically disables ground snapping and autostep during jump ascent so jumps launch
   * cleanly and cannot autostep-vault over high puzzle ledges.
   */
  movePlayer(desiredTranslation: Vec3Tuple): CharacterMoveResult {
    const world = this.requireWorld();
    const controller = this.requireController();
    const playerBody = this.requirePlayerBody();
    const playerCollider = this.requirePlayerCollider();

    const isAscending = desiredTranslation.y > 0.0001;
    if (isAscending) {
      controller.disableSnapToGround();
      controller.disableAutostep();
    } else {
      controller.enableSnapToGround(this.config.snapToGroundDistance);
      controller.enableAutostep(
        this.config.autostepMaxHeight,
        this.config.autostepMinWidth,
        false,
      );
    }

    const activeGroups = packCollisionGroups(
      GROUP_PLAYER,
      getRealityFilterMask(this.activeReality),
    );
    controller.computeColliderMovement(
      playerCollider,
      desiredTranslation,
      undefined,
      activeGroups,
    );
    const corrected = controller.computedMovement();
    const grounded = !isAscending && controller.computedGrounded();
    const hitCeiling =
      isAscending && desiredTranslation.y > 0.001 && corrected.y < desiredTranslation.y * 0.45;

    const current = playerBody.translation();
    const nextPos: Vec3Tuple = {
      x: current.x + corrected.x,
      y: current.y + corrected.y,
      z: current.z + corrected.z,
    };

    playerBody.setNextKinematicTranslation(nextPos);
    world.step();

    const committed = playerBody.translation();
    return {
      position: { x: committed.x, y: committed.y, z: committed.z },
      correctedDelta: { x: corrected.x, y: corrected.y, z: corrected.z },
      grounded,
      hitCeiling,
    };
  }

  get isPlayerCrouched(): boolean {
    return this.playerCrouched;
  }

  getActiveCapsuleHalfHeight(): number {
    return this.playerCrouched
      ? this.config.crouchCapsuleHalfHeight
      : this.config.capsuleHalfHeight;
  }

  getActiveEyeOffsetFromCenter(): number {
    return this.playerCrouched
      ? this.config.crouchEyeOffsetFromCenter
      : this.config.eyeOffsetFromCenter;
  }

  /**
   * Perform a native Rapier overhead clearance test to verify whether NK-07
   * can safely stand up without clipping or embedding into low geometry in the
   * currently active reality.
   */
  canPlayerStand(): boolean {
    if (!this.playerCrouched) return true;
    const world = this.requireWorld();
    const playerBody = this.requirePlayerBody();
    const playerCollider = this.requirePlayerCollider();
    const standingShape = this.standingQueryShape;
    if (!standingShape) return true;

    const pos = playerBody.translation();
    const heightDelta =
      this.config.capsuleHalfHeight - this.config.crouchCapsuleHalfHeight;
    // Reuse cached inward stand probe capsule to prevent per-frame WASM shape allocation while crouched
    const probeShape =
      this.crouchStandProbeShape ??
      (this.crouchStandProbeShape = new RAPIER.Capsule(
        Math.max(0.05, this.config.capsuleHalfHeight - 0.02),
        Math.max(0.1, this.config.capsuleRadius - 0.03),
      ));
    const hit = world.intersectionWithShape(
      { x: pos.x, y: pos.y + heightDelta, z: pos.z },
      IDENTITY_ROTATION,
      probeShape,
      undefined,
      packCollisionGroups(GROUP_PLAYER, getRealityFilterMask(this.activeReality)),
      playerCollider,
    );
    return hit === null;
  }

  /**
   * Dynamically adjust NK-07's Rapier capsule collider height between standing (1.80 m)
   * and crouched (1.14 m) while keeping feet anchored cleanly on the floor surface.
   * Rejects standing up if overhead clearance is blocked.
   */
  setPlayerCrouched(nextCrouched: boolean): boolean {
    if (nextCrouched === this.playerCrouched) {
      return true;
    }
    if (!nextCrouched && !this.canPlayerStand()) {
      return false;
    }

    const world = this.requireWorld();
    const playerBody = this.requirePlayerBody();
    const prevCollider = this.requirePlayerCollider();
    const pos = playerBody.translation();
    const heightDelta =
      this.config.capsuleHalfHeight - this.config.crouchCapsuleHalfHeight;

    // Shift body center so capsule bottom (feet) stays at exact same floor Y
    const nextY = nextCrouched ? pos.y - heightDelta : pos.y + heightDelta;
    const nextHalfHeight = nextCrouched
      ? this.config.crouchCapsuleHalfHeight
      : this.config.capsuleHalfHeight;

    world.removeCollider(prevCollider, false);

    const activeGroups = packCollisionGroups(
      GROUP_PLAYER,
      getRealityFilterMask(this.activeReality),
    );
    const nextColliderDesc = RAPIER.ColliderDesc.capsule(
      nextHalfHeight,
      this.config.capsuleRadius,
    ).setCollisionGroups(activeGroups);
    this.playerCollider = world.createCollider(nextColliderDesc, playerBody);

    const nextPos = { x: pos.x, y: nextY, z: pos.z };
    playerBody.setTranslation(nextPos, true);
    playerBody.setNextKinematicTranslation(nextPos);

    this.playerCrouched = nextCrouched;
    this.playerQueryShape = nextCrouched
      ? this.crouchedQueryShape
      : this.standingQueryShape;
    world.step();
    return true;
  }

  getPlayerPosition(): Vec3Tuple {
    const body = this.requirePlayerBody();
    const pos = body.translation();
    return { x: pos.x, y: pos.y, z: pos.z };
  }

  setPlayerPosition(position: Vec3Tuple): void {
    const world = this.requireWorld();
    const body = this.requirePlayerBody();
    body.setTranslation(position, true);
    body.setNextKinematicTranslation(position);
    world.step();
  }

  /** Release Rapier WASM resources cleanly. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.realityColliders.clear();
    this.kinematicBoxes.clear();
    this.playerQueryShape = null;
    this.standingQueryShape = null;
    this.crouchedQueryShape = null;
    this.crouchStandProbeShape = null;
    this.scratchRay = null;
    this.colliderTransformsDirty = false;
    this.playerCrouched = false;

    if (this.world && this.characterController) {
      this.world.removeCharacterController(this.characterController);
    }
    this.characterController = null;
    this.playerCollider = null;
    this.playerBody = null;

    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.initialized = false;
  }

  private requireWorld(): RAPIER_NS.World {
    if (!this.world || !this.initialized || this.disposed) {
      throw new Error('PhysicsWorld has not been initialized or was disposed');
    }
    return this.world;
  }

  private requireController(): RAPIER_NS.KinematicCharacterController {
    if (!this.characterController) {
      throw new Error('Character controller unavailable');
    }
    return this.characterController;
  }

  private requirePlayerBody(): RAPIER_NS.RigidBody {
    if (!this.playerBody) {
      throw new Error('Player rigid body unavailable');
    }
    return this.playerBody;
  }

  private requirePlayerCollider(): RAPIER_NS.Collider {
    if (!this.playerCollider) {
      throw new Error('Player collider unavailable');
    }
    return this.playerCollider;
  }
}
