import { describe, expect, it, vi } from 'vitest';
import { TypedEventBus, type EngineEventMap } from '../src/core/TypedEventBus';
import { RealityManager } from '../src/reality/RealityManager';

describe('RealityManager state & event lifecycle', () => {
  it('starts in RENDERED mode by default and toggles unlimited times between RENDERED and DIAGNOSTIC', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const changedEvents: Array<{ from: string; to: string }> = [];
    const audioCues: string[] = [];

    bus.on('reality:changed', (payload) => changedEvents.push(payload));
    bus.on('audio:cue', (payload) => audioCues.push(payload.cue));

    const manager = new RealityManager({ eventBus: bus });
    expect(manager.mode).toBe('RENDERED');
    expect(manager.isDiagnostic).toBe(false);

    // Unlimited repeated switches
    const first = manager.toggle();
    expect(first).toEqual({
      switched: true,
      previousMode: 'RENDERED',
      currentMode: 'DIAGNOSTIC',
    });
    expect(manager.mode).toBe('DIAGNOSTIC');
    expect(manager.isDiagnostic).toBe(true);

    const second = manager.toggle();
    expect(second).toEqual({
      switched: true,
      previousMode: 'DIAGNOSTIC',
      currentMode: 'RENDERED',
    });
    expect(manager.mode).toBe('RENDERED');

    for (let i = 0; i < 10; i++) {
      const res = manager.toggle();
      expect(res.switched).toBe(true);
    }
    expect(manager.mode).toBe('RENDERED');
    expect(changedEvents.length).toBe(12);
    expect(audioCues.slice(0, 2)).toEqual([
      'reality:switch_diagnostic',
      'reality:switch_rendered',
    ]);
  });

  it('prevents switching when gameplay is paused or disallowed without emitting rejection', () => {
    let playing = false;
    const bus = new TypedEventBus<EngineEventMap>();
    const onChange = vi.fn();
    bus.on('reality:changed', onChange);

    const manager = new RealityManager({
      eventBus: bus,
      canSwitch: () => playing,
    });

    const blocked = manager.toggle();
    expect(blocked.switched).toBe(false);
    expect(manager.mode).toBe('RENDERED');
    expect(onChange).not.toHaveBeenCalled();

    playing = true;
    expect(manager.toggle().switched).toBe(true);
    expect(manager.mode).toBe('DIAGNOSTIC');

    playing = false;
    expect(manager.toggle().switched).toBe(false);
    expect(manager.mode).toBe('DIAGNOSTIC');
  });

  it('rejects unsafe transitions atomically, preserving previous mode and emitting rejection events', () => {
    const bus = new TypedEventBus<EngineEventMap>();
    const rejections: Array<{ current: string; attempted: string; reason: string }> = [];
    const audioCues: string[] = [];
    const changed = vi.fn();

    bus.on('reality:changed', changed);
    bus.on('reality:transitionRejected', (e) => rejections.push(e));
    bus.on('audio:cue', (e) => audioCues.push(e.cue));

    let allowRendered = true;
    const manager = new RealityManager({
      eventBus: bus,
      validateTransition: (target) =>
        target === 'RENDERED' && !allowRendered
          ? { allowed: false, reason: 'Obstructed by rendered barrier' }
          : { allowed: true },
    });

    expect(manager.toggle().currentMode).toBe('DIAGNOSTIC');
    expect(changed).toHaveBeenCalledTimes(1);

    allowRendered = false;
    const rejected = manager.toggle();
    expect(rejected).toEqual({
      switched: false,
      previousMode: 'DIAGNOSTIC',
      currentMode: 'DIAGNOSTIC',
      rejectedReason: 'Obstructed by rendered barrier',
    });
    expect(manager.mode).toBe('DIAGNOSTIC');
    expect(changed).toHaveBeenCalledTimes(1);
    expect(rejections).toEqual([
      {
        current: 'DIAGNOSTIC',
        attempted: 'RENDERED',
        reason: 'Obstructed by rendered barrier',
      },
    ]);
    expect(audioCues[audioCues.length - 1]).toBe('reality:switch_rejected');
  });
});
