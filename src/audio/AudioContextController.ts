import type { TypedEventBus } from '../core/TypedEventBus';
import type {
  AudioBackendContextLike,
  AudioBackendFactory,
} from './AudioTypes';

export type AudioContextLifecycleState =
  | 'UNINITIALIZED'
  | 'RUNNING'
  | 'SUSPENDED'
  | 'UNAVAILABLE'
  | 'DISPOSED';

const browserAudioFactory: AudioBackendFactory = {
  createContext(): AudioBackendContextLike | null {
    if (typeof window === 'undefined') {
      return null;
    }
    const win = window as unknown as {
      AudioContext?: new () => AudioContext;
      webkitAudioContext?: new () => AudioContext;
    };
    const Ctor = win.AudioContext ?? win.webkitAudioContext;
    if (!Ctor) {
      return null;
    }
    try {
      return new Ctor() as unknown as AudioBackendContextLike;
    } catch {
      return null;
    }
  },
};

/**
 * Owns the single shared AudioContext across page lifetime, enforcing browser
 * gesture-unlock rules, visibility attenuation/suspension, and silent failure recovery.
 */
export class AudioContextController {
  private readonly eventBus: TypedEventBus;
  private readonly factory: AudioBackendFactory;

  private ctx: AudioBackendContextLike | null = null;
  private lifecycleState: AudioContextLifecycleState = 'UNINITIALIZED';
  private userPaused = false;
  private hiddenByBrowser = false;
  private availabilityKnownUnavailable = false;
  private visibilityListenerBound = false;

  private readonly handleVisibilityChange = (): void => {
    if (typeof document === 'undefined') return;
    if (document.hidden) {
      this.hiddenByBrowser = true;
      void this.suspendInternal();
    } else {
      this.hiddenByBrowser = false;
      if (!this.userPaused) {
        void this.resumeInternal();
      }
    }
  };

  private readonly handlePageHide = (): void => {
    this.hiddenByBrowser = true;
    void this.suspendInternal();
  };

  private readonly handlePageShow = (): void => {
    this.hiddenByBrowser = false;
    if (!this.userPaused) {
      void this.resumeInternal();
    }
  };

  public constructor(
    eventBus: TypedEventBus,
    factory: AudioBackendFactory = browserAudioFactory,
  ) {
    this.eventBus = eventBus;
    this.factory = factory;
  }

  public getContext(): AudioBackendContextLike | null {
    return this.ctx;
  }

  public getState(): AudioContextLifecycleState {
    return this.lifecycleState;
  }

  public isAvailable(): boolean {
    return this.ctx !== null && this.lifecycleState !== 'UNAVAILABLE' && this.lifecycleState !== 'DISPOSED';
  }

  public isRunning(): boolean {
    return this.lifecycleState === 'RUNNING';
  }

  public getCurrentTime(): number {
    return this.ctx?.currentTime ?? 0;
  }

  public getSampleRate(): number {
    return this.ctx?.sampleRate ?? 44100;
  }

  /**
   * Must be invoked inside a legitimate user gesture (Start / Resume / Slider input).
   * Safe to call repeatedly; creates at most ONE AudioContext per application lifetime.
   */
  public async initializeFromGesture(): Promise<boolean> {
    if (this.lifecycleState === 'DISPOSED' || this.availabilityKnownUnavailable) {
      return false;
    }

    if (!this.ctx) {
      const created = this.factory.createContext();
      if (!created) {
        this.availabilityKnownUnavailable = true;
        this.setLifecycleState('UNAVAILABLE');
        this.eventBus.emit('audio:initialized', {
          sampleRate: 0,
          available: false,
        });
        return false;
      }
      this.ctx = created;
      this.bindVisibilityListenerOnce();
      this.eventBus.emit('audio:initialized', {
        sampleRate: created.sampleRate,
        available: true,
      });
    }

    if (!this.hiddenByBrowser) {
      return this.resumeInternal();
    }
    this.syncStateFromContext();
    return this.isAvailable();
  }

  public async setUserPaused(paused: boolean): Promise<void> {
    this.userPaused = paused;
    if (!this.ctx || this.lifecycleState === 'DISPOSED') {
      return;
    }
    if (paused || this.hiddenByBrowser) {
      await this.suspendInternal();
    } else {
      await this.resumeInternal();
    }
  }

  public async resume(): Promise<boolean> {
    this.userPaused = false;
    if (this.hiddenByBrowser) {
      return false;
    }
    return this.resumeInternal();
  }

  public async suspend(): Promise<void> {
    await this.suspendInternal();
  }

  public dispose(): void {
    if (this.lifecycleState === 'DISPOSED') {
      return;
    }

    this.unbindVisibilityListener();
    const targetCtx = this.ctx;
    this.ctx = null;
    this.setLifecycleState('DISPOSED');

    if (targetCtx) {
      try {
        void targetCtx.close().catch(() => {});
      } catch {
        // Ignore close errors during unload.
      }
    }
  }

  private async resumeInternal(): Promise<boolean> {
    if (!this.ctx || this.lifecycleState === 'DISPOSED') {
      return false;
    }
    if (this.ctx.state === 'running') {
      this.setLifecycleState('RUNNING');
      return true;
    }
    try {
      await this.ctx.resume();
      this.syncStateFromContext();
      return (this.ctx.state as AudioContextState) === 'running';
    } catch {
      this.syncStateFromContext();
      return false;
    }
  }

  private async suspendInternal(): Promise<void> {
    if (!this.ctx || this.lifecycleState === 'DISPOSED') {
      return;
    }
    if (this.ctx.state === 'suspended' || this.ctx.state === 'closed') {
      this.syncStateFromContext();
      return;
    }
    try {
      await this.ctx.suspend();
    } catch {
      // Ignore suspend rejection.
    }
    this.syncStateFromContext();
  }

  private syncStateFromContext(): void {
    if (!this.ctx || this.lifecycleState === 'DISPOSED') {
      return;
    }
    const rawState = this.ctx.state as string;
    if (rawState === 'running') {
      this.setLifecycleState('RUNNING');
    } else if (rawState === 'suspended' || rawState === 'interrupted') {
      this.setLifecycleState('SUSPENDED');
    }
  }

  private setLifecycleState(next: AudioContextLifecycleState): void {
    if (this.lifecycleState === next) {
      return;
    }
    this.lifecycleState = next;
    this.eventBus.emit('audio:availabilityChanged', {
      available: this.isAvailable(),
      state: next,
    });
  }

  private bindVisibilityListenerOnce(): void {
    if (this.visibilityListenerBound || typeof document === 'undefined') {
      return;
    }
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pagehide', this.handlePageHide);
      window.addEventListener('pageshow', this.handlePageShow);
    }
    this.visibilityListenerBound = true;
  }

  private unbindVisibilityListener(): void {
    if (!this.visibilityListenerBound || typeof document === 'undefined') {
      return;
    }
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pagehide', this.handlePageHide);
      window.removeEventListener('pageshow', this.handlePageShow);
    }
    this.visibilityListenerBound = false;
  }
}
