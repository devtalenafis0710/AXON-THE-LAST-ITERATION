import { describe, expect, it } from 'vitest';
import type { BossVisualSnapshot } from '../src/bosses/BossTypes';
import { AxonVisualFactory } from '../src/bosses/axon/AxonVisualFactory';
import { MasonVisualFactory } from '../src/bosses/mason/MasonVisualFactory';
import { ParadoxVisualFactory } from '../src/bosses/paradox/ParadoxVisualFactory';
import { SentinelVisualFactory } from '../src/bosses/sentinel/SentinelVisualFactory';
import type { EnemyStateId, EnemyVisualStateSnapshot } from '../src/enemies/EnemyTypes';
import { EnemyVisualFactory } from '../src/enemies/EnemyVisualFactory';
import { CombatEffectsManager } from '../src/render/CombatEffectsManager';
import { RendererDeviceViewmodel } from '../src/render/RendererDeviceViewmodel';
import { GRAPHICS_PRESET_CONFIGS } from '../src/ui/UserSettingsManager';

describe('Phase 14 — Visual Quality, Procedural Animations & Pooled Effects', () => {
  it('updates RendererDeviceViewmodel with reducedMotion dampening, recoil, and reality calibration', () => {
    const vm = new RendererDeviceViewmodel(16 / 9);
    vm.triggerPulseRecoil();
    vm.update(0.016, {
      isMoving: true,
      isSprinting: true,
      isDashing: true,
      realityMode: 'DIAGNOSTIC',
      visible: true,
      reducedMotion: false,
      chargeRatio: 0.9,
    });
    expect(vm.isVisible).toBe(true);
    expect(vm.scene.children.length).toBeGreaterThanOrEqual(4);

    // Reduced motion keeps viewmodel stable without errors
    vm.update(0.016, {
      isMoving: true,
      isSprinting: true,
      isDashing: true,
      realityMode: 'RENDERED',
      visible: true,
      reducedMotion: true,
      chargeRatio: 1.0,
    });
    vm.reset();
    vm.dispose();
    expect(vm.scene.children.length).toBe(0);
  });

  it('animates FRAGMENT, WARDEN, and GLITCH_STALKER distinctly across all enemy states', () => {
    const factory = new EnemyVisualFactory();
    const frag = factory.createVisual('frag-1', 'FRAGMENT', { x: 0, y: 1.5, z: 0 });
    const warden = factory.createVisual('warden-1', 'WARDEN', { x: 4, y: 1.2, z: 0 });
    const stalker = factory.createVisual('stalker-1', 'GLITCH_STALKER', { x: -4, y: 1.5, z: 0 });

    const states: readonly EnemyStateId[] = [
      'IDLE',
      'PATROL',
      'DETECT',
      'CHASE',
      'TELEGRAPH',
      'ATTACK',
      'RECOVERY',
      'STAGGER',
      'DEAD',
    ];

    let t = 0;
    for (const state of states) {
      t += 0.1;
      const snap: EnemyVisualStateSnapshot = {
        state,
        activeReality: state === 'TELEGRAPH' ? 'DIAGNOSTIC' : 'RENDERED',
        phase: state === 'ATTACK' ? 'DIAGNOSTIC' : 'RENDERED',
        shieldActive: state !== 'RECOVERY',
        isCharging: state === 'TELEGRAPH',
        chargeProgress: state === 'TELEGRAPH' ? 0.75 : 0,
        isDimensionalTransitioning: state === 'TELEGRAPH',
        transitionAlpha: 0.5,
        velocitySpeed: state === 'CHASE' || state === 'PATROL' ? 3.5 : 0,
        timeSeconds: t,
      };
      frag.updateVisuals(snap, 0.016);
      warden.updateVisuals(snap, 0.016);
      stalker.updateVisuals(snap, 0.016);
    }

    expect(factory.group.children.length).toBe(3);
    frag.resetVisuals();
    warden.resetVisuals();
    stalker.resetVisuals();
    factory.dispose();
    expect(factory.group.children.length).toBe(0);
  });

  it('renders AXON 4-phase visual evolution (including Phase 4 Convergence Halo) and all 3 Guardians cleanly', () => {
    const axonFactory = new AxonVisualFactory();
    const axon = axonFactory.createAxonVisual({ x: 0, y: 3, z: -161 });
    const root = axonFactory.group.getObjectByName('axon-boss-root');
    const halo = axonFactory.group.getObjectByName('axon-convergence-halo');
    expect(root).toBeTruthy();
    expect(halo).toBeTruthy();

    for (const phaseIndex of [1, 2, 3, 4] as const) {
      const snap: BossVisualSnapshot = {
        lifecycleState: 'ACTIVE',
        phaseIndex,
        activeReality: phaseIndex === 3 ? 'DIAGNOSTIC' : 'RENDERED',
        shieldActive: phaseIndex === 1,
        activeAbilityId: phaseIndex === 2 ? 'axon_beam' : null,
        abilityPhaseState: phaseIndex === 2 ? 'WINDUP' : 'EXECUTING',
        windupProgress: 0.7,
        timeSeconds: phaseIndex * 1.5,
        dimensionalState: phaseIndex === 3 ? 'DIAGNOSTIC_ALIGNED' : 'CONVERGED',
        coreSyncCount: phaseIndex === 4 ? 3 : 0,
        coreOverloadReady: phaseIndex === 4,
      };
      axon.updateVisuals(snap, 0.016);
      expect(root?.userData.visualPhase).toBe(phaseIndex);
      expect(halo?.visible).toBe(phaseIndex === 4);
    }

    axon.setDefeated(true);
    axon.updateVisuals(
      {
        lifecycleState: 'DEFEATED',
        phaseIndex: 4,
        activeReality: 'RENDERED',
        shieldActive: false,
        activeAbilityId: null,
        abilityPhaseState: 'IDLE',
        windupProgress: 0,
        timeSeconds: 8,
      },
      0.5,
    );
    expect(halo?.visible).toBe(false);
    axon.resetVisuals();
    axonFactory.dispose();

    // Smoke-verify SENTINEL, MASON, PARADOX visual factories
    const sf = new SentinelVisualFactory();
    const sv = sf.createSentinelVisual({ x: 0, y: 2, z: -40 });
    sv.updateVisuals(
      {
        lifecycleState: 'ACTIVE',
        phaseIndex: 2,
        activeReality: 'DIAGNOSTIC',
        shieldActive: true,
        activeAbilityId: 'sentinel_shockwave',
        abilityPhaseState: 'WINDUP',
        windupProgress: 0.6,
        timeSeconds: 1.2,
      },
      0.016,
    );
    sf.dispose();

    const mf = new MasonVisualFactory();
    const mv = mf.createMasonVisual({ x: 0, y: 2, z: -78 });
    mv.updateVisuals(
      {
        lifecycleState: 'ACTIVE',
        phaseIndex: 2,
        activeReality: 'RENDERED',
        shieldActive: false,
        activeAbilityId: 'mason_burst',
        abilityPhaseState: 'EXECUTING',
        windupProgress: 0,
        timeSeconds: 2.0,
      },
      0.016,
    );
    mf.dispose();

    const pf = new ParadoxVisualFactory();
    const pv = pf.createParadoxVisual({ x: 0, y: 2, z: -117 });
    pv.updateVisuals(
      {
        lifecycleState: 'ACTIVE',
        phaseIndex: 3,
        activeReality: 'DIAGNOSTIC',
        shieldActive: false,
        activeAbilityId: 'paradox_rift',
        abilityPhaseState: 'WINDUP',
        windupProgress: 0.8,
        timeSeconds: 3.1,
        dimensionalState: 'DIAGNOSTIC_ALIGNED',
      },
      0.016,
    );
    pf.dispose();
  });

  it('keeps CombatEffectsManager pools strictly bounded under heavy VFX spawning and clean disposal', () => {
    const vfx = new CombatEffectsManager();
    vfx.applyGraphicsSettings(GRAPHICS_PRESET_CONFIGS.HIGH);

    for (let i = 0; i < 40; i++) {
      vfx.spawnPulseTrace({ x: 0, y: 1.7, z: 0 }, 0, 0, { x: 0, y: 1.7, z: -12 });
      vfx.spawnImpact({ x: 0, y: 1.7, z: -12 }, i % 2 === 0 ? 'WEAK_POINT_HIT' : 'SHIELD_BLOCKED');
      vfx.spawnTargetFragmentation({ x: 0, y: 1.5, z: -10 });
      vfx.spawnPulseRing({ x: 0, y: 1.0, z: -8 }, 0x48d7f2, 3.6);
    }

    const stats = vfx.getPoolStats();
    expect(stats.activeBeams).toBeLessThanOrEqual(stats.maxBeams);
    expect(stats.activeBursts).toBeLessThanOrEqual(stats.maxBursts);
    expect(stats.activeShards).toBeLessThanOrEqual(stats.maxShards);
    expect(stats.activeRings).toBeLessThanOrEqual(stats.maxRings);
    expect(stats.activeRings).toBeGreaterThan(0);

    // Advance past all lifetimes -> all pooled slots auto-release
    for (let step = 0; step < 30; step++) {
      vfx.update(0.05);
    }
    const postStats = vfx.getPoolStats();
    expect(postStats.activeBeams).toBe(0);
    expect(postStats.activeBursts).toBe(0);
    expect(postStats.activeShards).toBe(0);
    expect(postStats.activeRings).toBe(0);

    vfx.dispose();
    expect(vfx.group.children.length).toBe(0);
  });
});
