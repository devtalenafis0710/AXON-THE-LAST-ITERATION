import type { BossId } from '../bosses/BossTypes';
import type { TypedEventBus } from '../core/TypedEventBus';
import type { EnemyClassId } from '../enemies/EnemyTypes';
import type { Vec3Tuple } from '../world/GreyboxLabLayout';
import type { AudioManager } from './AudioManager';
import type { AdaptiveMusicStateHint } from './AudioTypes';

export interface AudioWorldLookup {
  getEnemyInfo?: (enemyId: string) => { classId: EnemyClassId; position: Vec3Tuple } | null;
  getBossPosition?: (bossId: BossId) => Vec3Tuple | null;
  getAnchorPosition?: (anchorId: string) => Vec3Tuple | null;
  getStructurePosition?: (structureId: string) => Vec3Tuple | null;
}

/**
 * Single authoritative event-to-audio dispatcher listening on TypedEventBus.
 * Guarantees each gameplay occurrence emits at most ONE intentional sound signature
 * with proper spatial coordinates, ownership IDs, and Phase 12C adaptive music hints.
 */
export class AudioEventRouter {
  private readonly eventBus: TypedEventBus;
  private readonly audio: AudioManager;
  private readonly lookup: AudioWorldLookup;

  private readonly unsubscribers: Array<() => void> = [];
  private readonly discoveredStructures = new Set<string>();
  private lastLowHealthWarningActive = false;
  private activeEnemyClasses = new Map<string, EnemyClassId>();
  private lastMusicHint: AdaptiveMusicStateHint = 'EXPLORATION';

  public constructor(
    eventBus: TypedEventBus,
    audio: AudioManager,
    lookup: AudioWorldLookup = {},
  ) {
    this.eventBus = eventBus;
    this.audio = audio;
    this.lookup = lookup;
    this.bindEvents();
  }

  public getLastMusicHint(): AdaptiveMusicStateHint {
    return this.lastMusicHint;
  }

  public resetSession(): void {
    this.discoveredStructures.clear();
    this.activeEnemyClasses.clear();
    this.lastLowHealthWarningActive = false;
    this.emitMusicHint('EXPLORATION');
  }

  public dispose(): void {
    for (const unsub of this.unsubscribers) {
      unsub();
    }
    this.unsubscribers.length = 0;
  }

  private emitMusicHint(
    hint: AdaptiveMusicStateHint,
    bossId?: BossId,
    phaseIndex?: number,
  ): void {
    if (
      this.lastMusicHint === hint &&
      hint !== 'BOSS_PHASE_TRANSITION'
    ) {
      return;
    }
    this.lastMusicHint = hint;
    this.eventBus.emit('audio:adaptiveStateHint', {
      hint,
      bossId,
      phaseIndex,
    });
  }

  private enemyPrefix(classId: EnemyClassId): string {
    switch (classId) {
      case 'FRAGMENT':
        return 'enemy.fragment';
      case 'WARDEN':
        return 'enemy.warden';
      case 'GLITCH_STALKER':
        return 'enemy.stalker';
    }
  }

  private bindEvents(): void {
    this.unsubscribers.push(
      // State machine & pause UI cues
      this.eventBus.on('state:changed', ({ from, to }) => {
        if (to === 'PAUSED' && from === 'PLAYING') {
          this.audio.play('ui.pause.open');
        } else if (to === 'PLAYING' && from === 'PAUSED') {
          this.audio.play('ui.pause.resume');
        }
      }),

      // Reality transitions (only post-validation transitions / rejections)
      this.eventBus.on('reality:changed', ({ to }) => {
        this.audio.setRealityMode(to, false);
        this.audio.play(
          to === 'DIAGNOSTIC' ? 'reality.shift.diagnostic' : 'reality.shift.rendered',
        );
      }),
      this.eventBus.on('reality:transitionRejected', () => {
        this.audio.play('reality.shift.rejected');
      }),
      this.eventBus.on('unrender:lowEnergy', () => {
        this.audio.play('unrender.low', { ownerId: 'player' });
      }),
      this.eventBus.on('unrender:criticalEnergy', () => {
        this.audio.play('unrender.critical', { ownerId: 'player' });
      }),
      this.eventBus.on('unrender:depleted', () => {
        this.audio.play('unrender.depleted', { ownerId: 'player' });
      }),
      this.eventBus.on('unrender:safeReturnPending', () => {
        this.audio.play('unrender.safeReturnPending', { ownerId: 'player' });
      }),
      this.eventBus.on('unrender:rechargeStarted', () => {
        this.audio.play('unrender.recharge.start', { ownerId: 'player' });
      }),
      this.eventBus.on('unrender:rechargeCompleted', () => {
        this.audio.play('unrender.recharge.complete', { ownerId: 'player' });
      }),
      this.eventBus.on('unrender:rechargeCancelled', () => {
        this.audio.play('unrender.recharge.cancel', { ownerId: 'player' });
      }),
      this.eventBus.on('causality:terminalActivated', () => {
        this.audio.play('terminal.physical.activate');
      }),
      this.eventBus.on('causality:powerIsolated', () => {
        this.audio.play('anchor.rejected');
      }),
      this.eventBus.on('causality:backupActivated', () => {
        this.audio.play('anchor.materialize');
      }),
      this.eventBus.on('causality:circuitResolved', ({ source }) => {
        if (source === 'ANCHOR_REPAIR') {
          this.audio.play('anchor.completed');
        }
      }),
      this.eventBus.on('causality:routeChanged', () => {
        this.audio.play('anchor.unlock');
      }),
      this.eventBus.on('causality:objectiveResolved', ({ outcome }) => {
        if (outcome === 'STABLE_RESTORATION') {
          this.audio.play('campaign.objective.completed');
        }
      }),

      // Phase Dash, Jumping, Crouching & Vitality Recovery
      this.eventBus.on('player:jumped', () => {
        this.audio.play('player.jump', { ownerId: 'player' });
      }),
      this.eventBus.on('player:landed', ({ heavy }) => {
        this.audio.play(heavy ? 'player.land.heavy' : 'player.land.soft', { ownerId: 'player' });
      }),
      this.eventBus.on('player:crouchChanged', ({ crouched }) => {
        this.audio.play(crouched ? 'player.crouch.down' : 'player.crouch.up', {
          ownerId: 'player',
        });
      }),
      this.eventBus.on('weapon:empty', () => {
        this.audio.play('weapon.empty', { ownerId: 'player' });
      }),
      this.eventBus.on('weapon:reloadStarted', ({ weaponId }) => {
        this.audio.play(
          weaponId === 'aether-ak47' ? 'weapon.ak47.reload' : 'weapon.p01.reload',
          { ownerId: 'player' },
        );
      }),
      this.eventBus.on('weapon:switched', () => {
        this.audio.play('weapon.equip', { ownerId: 'player' });
      }),
      this.eventBus.on('weapon:stateChanged', ({ to }) => {
        if (to === 'UNEQUIPPING') {
          this.audio.play('weapon.holster', { ownerId: 'player' });
        }
      }),
      this.eventBus.on('weapon:unlocked', ({ source }) => {
        if (source !== 'CHECKPOINT') {
          this.audio.play('weapon.acquired');
        }
      }),
      this.eventBus.on('ammo:pickedUp', () => {
        this.audio.play('weapon.ammo.pickup', { ownerId: 'player' });
      }),
      this.eventBus.on('terminal:activated', () => {
        this.audio.play('terminal.physical.activate');
      }),
      this.eventBus.on('healing:started', () => {
        this.audio.play('healing.start', { ownerId: 'player' });
      }),
      this.eventBus.on('healing:completed', () => {
        this.audio.play('healing.complete', { ownerId: 'player' });
      }),
      this.eventBus.on('healing:interrupted', () => {
        this.audio.play('healing.interrupt', { ownerId: 'player' });
      }),
      this.eventBus.on('healing:stationRefilled', () => {
        this.audio.play('healing.station.refill', { ownerId: 'player' });
      }),
      this.eventBus.on('dash:started', () => {
        this.audio.play('player.dash.start', { ownerId: 'player' });
        this.audio.startLoop('dash:active', 'player.dash.active', { ownerId: 'player' });
      }),
      this.eventBus.on('dash:blocked', () => {
        this.audio.play('player.dash.blocked', { ownerId: 'player' });
      }),
      this.eventBus.on('dash:ended', () => {
        this.audio.stopLoop('dash:active');
        this.audio.play('player.dash.end', { ownerId: 'player' });
      }),
      this.eventBus.on('dash:ready', () => {
        this.audio.play('player.dash.ready', { ownerId: 'player' });
      }),

      // Geometry Anchors & Puzzles
      this.eventBus.on('anchor:targeted', (target) => {
        if (!target) return;
        const pos = this.lookup.getAnchorPosition?.(target.anchorId);
        if (
          this.audio.getMixer().getRealityMode() === 'DIAGNOSTIC' &&
          !this.discoveredStructures.has(target.anchorId)
        ) {
          this.discoveredStructures.add(target.anchorId);
          this.audio.play('reality.structure.discovered', { position: pos ?? undefined });
          return;
        }
        this.audio.play('anchor.targeted', {
          ownerId: `anchor:${target.anchorId}`,
          position: pos ?? undefined,
        });
      }),
      this.eventBus.on('anchor:activated', ({ anchorId, actionType }) => {
        const pos = this.lookup.getAnchorPosition?.(anchorId) ?? undefined;
        const soundId =
          actionType === 'MATERIALIZE'
            ? 'anchor.materialize'
            : actionType === 'TRANSLATE'
              ? 'anchor.translate'
              : actionType === 'UNLOCK'
                ? 'anchor.unlock'
                : actionType === 'DISABLE_SHIELD'
                  ? 'anchor.shieldDisabled'
                  : 'anchor.activate';
        this.audio.play(soundId, { ownerId: `anchor:${anchorId}`, position: pos });
      }),
      this.eventBus.on('anchor:activationRejected', ({ anchorId }) => {
        this.audio.play('anchor.rejected', { ownerId: `anchor:${anchorId}` });
      }),
      this.eventBus.on('anchor:actionCompleted', ({ anchorId }) => {
        const pos = this.lookup.getAnchorPosition?.(anchorId) ?? undefined;
        this.audio.play('anchor.completed', {
          ownerId: `anchor:${anchorId}`,
          position: pos,
        });
      }),
      this.eventBus.on('puzzle:progressChanged', ({ state, progress }) => {
        if (state === 'ACTIVE' && progress.completedSteps > 0) {
          this.audio.play('puzzle.progress');
        }
      }),
      this.eventBus.on('puzzle:completed', () => {
        this.audio.play('puzzle.completed');
      }),

      // Dynamic Arena Reconstruction
      this.eventBus.on('arena:structureTransformStarted', ({ structureId }) => {
        const pos = this.lookup.getStructurePosition?.(structureId) ?? undefined;
        this.audio.play('env.structure.moveStart', {
          ownerId: `struct:${structureId}`,
          position: pos,
        });
        this.audio.startLoop(`struct:${structureId}`, 'env.structure.moveLoop', {
          ownerId: `struct:${structureId}`,
          position: pos,
        });
      }),
      this.eventBus.on('arena:structureTransformCompleted', ({ structureId }) => {
        this.audio.stopLoop(`struct:${structureId}`);
        const pos = this.lookup.getStructurePosition?.(structureId) ?? undefined;
        this.audio.play('env.structure.moveComplete', {
          ownerId: `struct:${structureId}`,
          position: pos,
        });
      }),
      this.eventBus.on('arena:structureTransformBlocked', ({ structureId }) => {
        this.audio.stopLoop(`struct:${structureId}`);
        const pos = this.lookup.getStructurePosition?.(structureId) ?? undefined;
        this.audio.play('env.structure.blocked', {
          ownerId: `struct:${structureId}`,
          position: pos,
        });
      }),

      // Combat & Health
      this.eventBus.on('combat:pulseFired', ({ weaponId }) => {
        const fireSoundId =
          weaponId === 'aether-ak47'
            ? 'weapon.ak47.fire'
            : weaponId === 'aether-p01'
              ? 'weapon.p01.fire'
              : 'combat.pulse.fire';
        this.audio.play(fireSoundId, { ownerId: 'player' });
      }),
      this.eventBus.on('combat:miss', ({ impactPoint, hitGeometry }) => {
        if (hitGeometry) {
          this.audio.playSpatial('combat.pulse.impact', impactPoint);
        }
      }),
      this.eventBus.on('combat:damageApplied', (res) => {
        this.audio.playSpatial(
          res.outcome === 'WEAK_POINT_HIT' ? 'combat.hit.weakPoint' : 'combat.hit.normal',
          res.impactPoint,
        );
      }),
      this.eventBus.on('combat:damageBlocked', (res) => {
        this.audio.playSpatial(
          res.outcome === 'REALITY_BLOCKED'
            ? 'combat.hit.realityBlocked'
            : 'combat.hit.shieldBlocked',
          res.impactPoint,
        );
      }),
      this.eventBus.on('combat:shieldDisabled', ({ targetId }) => {
        const pos = this.lookup.getEnemyInfo?.(targetId)?.position ?? undefined;
        this.audio.play('combat.shield.disabled', { position: pos });
      }),
      this.eventBus.on('combat:targetDestroyed', ({ category, position }) => {
        if (category === 'ENEMY') return;
        this.audio.playSpatial('combat.target.destroyed', position);
      }),
      this.eventBus.on('combat:playerDamaged', ({ blockedByImmunity }) => {
        this.audio.play(
          blockedByImmunity ? 'player.damage.immune' : 'player.damage.hit',
          { ownerId: 'player' },
        );
      }),
      this.eventBus.on('health:changed', ({ current, entityId }) => {
        if (entityId !== 'player') return;
        const low = current > 0 && current <= 25;
        if (low && !this.lastLowHealthWarningActive) {
          this.audio.play('player.health.low', { ownerId: 'player' });
        }
        this.lastLowHealthWarningActive = low;
      }),
      this.eventBus.on('combat:playerDefeated', () => {
        this.audio.voiceManager.stopByFilter(
          (rec) =>
            rec.definition.ownershipPolicy === 'ENEMY' ||
            rec.definition.ownershipPolicy === 'BOSS',
        );
        this.audio.play('player.health.defeat', { ownerId: 'player' });
      }),

      // Regular Enemies & Encounters
      this.eventBus.on('enemy:spawned', ({ enemyId, classId, position }) => {
        this.activeEnemyClasses.set(enemyId, classId);
        if (classId === 'WARDEN') {
          this.audio.startLoop(`enemy:shield:${enemyId}`, 'enemy.warden.shieldHum', {
            ownerId: `enemy:${enemyId}`,
            position,
          });
        }
      }),
      this.eventBus.on('enemy:detected', ({ enemyId, classId }) => {
        this.activeEnemyClasses.set(enemyId, classId);
        const pos = this.lookup.getEnemyInfo?.(enemyId)?.position ?? undefined;
        this.audio.play(`${this.enemyPrefix(classId)}.detect`, {
          ownerId: `enemy:${enemyId}`,
          position: pos,
        });
        this.emitMusicHint('ENEMY_DETECTED');
      }),
      this.eventBus.on('enemy:stateChanged', ({ enemyId, to }) => {
        const info = this.lookup.getEnemyInfo?.(enemyId);
        const classId = info?.classId ?? this.activeEnemyClasses.get(enemyId);
        if (!classId) return;
        const prefix = this.enemyPrefix(classId);
        const pos = info?.position ?? undefined;
        if (to === 'TELEGRAPH') {
          this.audio.play(`${prefix}.charge`, { ownerId: `enemy:${enemyId}`, position: pos });
        } else if (to === 'STAGGER' && classId !== 'GLITCH_STALKER') {
          this.audio.play(`${prefix}.stagger`, { ownerId: `enemy:${enemyId}`, position: pos });
        } else if (to === 'CHASE' && classId === 'GLITCH_STALKER') {
          this.audio.play('enemy.stalker.vulnerable', { ownerId: `enemy:${enemyId}`, position: pos });
        }
      }),
      this.eventBus.on('enemy:attackStarted', ({ enemyId, classId }) => {
        const pos = this.lookup.getEnemyInfo?.(enemyId)?.position ?? undefined;
        this.audio.play(`${this.enemyPrefix(classId)}.attack`, {
          ownerId: `enemy:${enemyId}`,
          position: pos,
        });
      }),
      this.eventBus.on('enemy:shieldDisabled', ({ enemyId }) => {
        this.audio.stopLoop(`enemy:shield:${enemyId}`);
        const pos = this.lookup.getEnemyInfo?.(enemyId)?.position ?? undefined;
        this.audio.play('enemy.warden.shieldBreak', {
          ownerId: `enemy:${enemyId}`,
          position: pos,
        });
      }),
      this.eventBus.on('enemy:realityChanged', ({ enemyId }) => {
        const pos = this.lookup.getEnemyInfo?.(enemyId)?.position ?? undefined;
        this.audio.play('enemy.stalker.phaseOut', {
          ownerId: `enemy:${enemyId}`,
          position: pos,
        });
      }),
      this.eventBus.on('enemy:defeated', ({ enemyId, classId, position }) => {
        this.audio.stopOwnerSounds(`enemy:${enemyId}`);
        this.activeEnemyClasses.delete(enemyId);
        this.audio.playSpatial(`${this.enemyPrefix(classId)}.defeat`, position);
      }),
      this.eventBus.on('enemy:removed', ({ enemyId }) => {
        this.audio.stopOwnerSounds(`enemy:${enemyId}`);
        this.activeEnemyClasses.delete(enemyId);
      }),
      this.eventBus.on('encounter:started', () => {
        this.audio.play('encounter.activated');
        this.emitMusicHint('COMBAT');
      }),
      this.eventBus.on('encounter:completed', () => {
        this.audio.play('encounter.completed');
        this.emitMusicHint('EXPLORATION');
      }),
      this.eventBus.on('encounter:reset', () => {
        this.audio.voiceManager.stopByFilter((rec) => rec.definition.ownershipPolicy === 'ENEMY');
      }),

      // Bosses (SENTINEL, MASON, PARADOX, AXON)
      this.eventBus.on('boss:started', ({ bossId }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        this.audio.play(`boss.${bossId}.intro`, { ownerId: `boss:${bossId}`, position: pos });
        if (bossId === 'sentinel') {
          this.audio.startLoop(`boss:shield:${bossId}`, 'boss.sentinel.shieldLoop', {
            ownerId: `boss:${bossId}`,
            position: pos,
          });
        }
        this.emitMusicHint(bossId === 'axon' ? 'FINAL_BOSS' : 'GUARDIAN_INTRO', bossId, 1);
      }),
      this.eventBus.on('boss:introductionCompleted', ({ bossId }) => {
        this.emitMusicHint(bossId === 'axon' ? 'FINAL_BOSS' : 'GUARDIAN_BATTLE', bossId, 1);
      }),
      this.eventBus.on('boss:phaseChanged', ({ bossId, toPhase }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        if (bossId === 'axon') {
          const phaseSound =
            toPhase === 2
              ? 'boss.axon.architect'
              : toPhase === 3
                ? 'boss.axon.unrendered'
                : toPhase === 4
                  ? 'boss.axon.lastIteration'
                  : 'boss.phase.transition';
          this.audio.play(phaseSound, { ownerId: `boss:${bossId}`, position: pos });
        } else {
          this.audio.play('boss.phase.transition', { ownerId: `boss:${bossId}`, position: pos });
        }
        this.emitMusicHint('BOSS_PHASE_TRANSITION', bossId, toPhase);
      }),
      this.eventBus.on('boss:abilityStarted', ({ bossId, abilityId }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        const opts = { ownerId: `boss:${bossId}`, position: pos };
        if (bossId === 'sentinel') {
          if (abilityId.includes('shockwave')) this.audio.play('boss.sentinel.shockwavePrepare', opts);
          else this.audio.play('boss.sentinel.orbPrepare', opts);
        } else if (bossId === 'mason') {
          this.audio.play('boss.mason.burst', opts);
        } else if (bossId === 'paradox') {
          this.audio.play('boss.paradox.dimensionalShift', opts);
        } else if (bossId === 'axon') {
          this.audio.play('boss.axon.centralEnergy', opts);
        }
      }),
      this.eventBus.on('boss:shieldChanged', ({ bossId, active }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        if (bossId === 'sentinel') {
          if (active) {
            this.audio.startLoop(`boss:shield:${bossId}`, 'boss.sentinel.shieldLoop', {
              ownerId: `boss:${bossId}`,
              position: pos,
            });
          } else {
            this.audio.stopLoop(`boss:shield:${bossId}`);
            this.audio.play('boss.sentinel.coreExposed', { ownerId: `boss:${bossId}`, position: pos });
          }
        }
      }),
      this.eventBus.on('boss:staggered', ({ bossId }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        this.audio.play('boss.staggered', { ownerId: `boss:${bossId}`, position: pos });
      }),
      this.eventBus.on('boss:structuralObjectiveCompleted', ({ bossId }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        this.audio.play(
          bossId === 'axon' ? 'boss.axon.architect' : 'boss.mason.objectiveComplete',
          { ownerId: `boss:${bossId}`, position: pos },
        );
      }),
      this.eventBus.on('boss:dimensionalStateChanged', ({ bossId, to }) => {
        if (to === 'CONVERGED') return;
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        this.audio.play(
          bossId === 'axon' ? 'boss.axon.unrendered' : 'boss.paradox.dimensionalShift',
          { ownerId: `boss:${bossId}`, position: pos },
        );
      }),
      this.eventBus.on('boss:echoCreated', ({ parentBossId, position }) => {
        this.audio.playSpatial('boss.paradox.echoCreate', position, {
          ownerId: `boss:${parentBossId}`,
        });
      }),
      this.eventBus.on('boss:echoRemoved', ({ parentBossId, reason }) => {
        if (reason === 'EXPIRED') {
          const pos = this.lookup.getBossPosition?.(parentBossId) ?? undefined;
          this.audio.play('boss.paradox.echoExpire', {
            ownerId: `boss:${parentBossId}`,
            position: pos,
          });
        }
      }),
      this.eventBus.on('boss:convergenceCompleted', ({ bossId }) => {
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        this.audio.play('boss.paradox.convergence', {
          ownerId: `boss:${bossId}`,
          position: pos,
        });
      }),
      this.eventBus.on('boss:defeated', ({ bossId }) => {
        this.audio.stopOwnerSounds(`boss:${bossId}`);
        const pos = this.lookup.getBossPosition?.(bossId) ?? undefined;
        this.audio.play(`boss.${bossId}.defeat`, { position: pos });
        this.emitMusicHint('EXPLORATION');
      }),

      // Guardian Cores & Core Overload
      this.eventBus.on('guardianCore:available', ({ position }) => {
        this.audio.playSpatial('guardian.core.available', position);
      }),
      this.eventBus.on('guardianCore:collected', ({ bossId }) => {
        const soundId =
          bossId === 'sentinel'
            ? 'guardian.core.collected.1'
            : bossId === 'mason'
              ? 'guardian.core.collected.2'
              : 'guardian.core.collected.3';
        this.audio.play(soundId);
      }),
      this.eventBus.on('progression:centralCoreAuthorized', () => {
        this.audio.play('progression.central.authorized');
      }),
      this.eventBus.on('guardianCore:synchronized', () => {
        this.audio.play('boss.axon.coreSync', { ownerId: 'boss:axon' });
      }),
      this.eventBus.on('guardianCore:synchronizationCompleted', () => {
        this.audio.play('boss.axon.allSynced', { ownerId: 'boss:axon' });
      }),
      this.eventBus.on('coreOverload:ready', () => {
        this.audio.play('boss.axon.coreOverloadReady');
      }),
      this.eventBus.on('coreOverload:activated', () => {
        this.audio.play('boss.axon.coreOverloadActivate');
      }),
      this.eventBus.on('coreOverload:completed', () => {
        this.audio.handleCompletionSilenceHostile();
        this.audio.play('boss.axon.coreOverloadRelease');
      }),
      this.eventBus.on('game:completed', () => {
        this.audio.handleCompletionSilenceHostile();
        this.emitMusicHint('ENDING');
      }),

      // World Region Ambience & Campaign
      this.eventBus.on('world:regionChanged', ({ to }) => {
        this.audio.setActiveRegion(to, false);
      }),
      this.eventBus.on('chapter:started', ({ chapterId }) => {
        if (chapterId !== 'prologue') {
          this.audio.play('campaign.chapter.started');
        }
      }),
      this.eventBus.on('objective:completed', ({ required }) => {
        if (required) {
          this.audio.play('campaign.objective.completed');
        }
      }),
      this.eventBus.on('campaign:checkpointCreated', () => {
        this.audio.play('campaign.checkpoint.saved');
      }),
      this.eventBus.on('campaign:checkpointRestored', () => {
        this.audio.play('campaign.checkpoint.restored');
      }),

      // Narrative Interface Cues
      this.eventBus.on('archive:discovered', () => {
        this.audio.play('narrative.archive.discovered');
      }),
      this.eventBus.on('archive:opened', ({ replayed }) => {
        if (replayed) {
          this.audio.play('narrative.archive.open');
        }
      }),
      this.eventBus.on('archive:closed', () => {
        this.audio.play('narrative.archive.close');
      }),
      this.eventBus.on('narrative:discoveryRecorded', ({ flag }) => {
        if (
          flag === 'PREVIOUS_ITERATIONS_CONFIRMED' ||
          flag === 'FINAL_TRUTH_REVEALED'
        ) {
          this.audio.play('narrative.discovery.important');
        }
      }),
      this.eventBus.on('dialogue:lineStarted', ({ channel }) => {
        if (channel === 'AXON_TRANSMISSION') {
          this.audio.play('narrative.channel.axon');
        } else if (channel === 'EVE_COMMS') {
          this.audio.play('narrative.channel.eve');
        }
      }),
      this.eventBus.on('narrative:endingStarted', () => {
        this.audio.play('narrative.ending.transition');
        this.emitMusicHint('ENDING');
      }),
      this.eventBus.on('narrative:endingCompleted', () => {
        this.audio.play('narrative.credits.transition');
        this.emitMusicHint('CREDITS');
      }),

      // Non-duplicated specific audio cues emitted by abilities/bosses
      this.eventBus.on('audio:cue', ({ cue }) => {
        switch (cue) {
          case 'boss:shockwave':
            this.audio.play('boss.sentinel.shockwave', {
              position: this.lookup.getBossPosition?.('sentinel') ?? undefined,
            });
            break;
          case 'axon:shockwave':
            this.audio.play('boss.axon.shockwave', {
              position: this.lookup.getBossPosition?.('axon') ?? undefined,
            });
            break;
          case 'arena:gate_unlocked':
            this.audio.play('boss.gate.unlocked');
            break;
          case 'mason:platform_materialize':
            this.audio.play('boss.mason.burst', {
              position: this.lookup.getBossPosition?.('mason') ?? undefined,
            });
            break;
          default:
            break;
        }
      }),
    );
  }
}
