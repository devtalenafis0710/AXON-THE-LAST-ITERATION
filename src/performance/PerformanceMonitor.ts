import type { GraphicsPreset } from '../ui/UITypes';
import {
  CRITICAL_LONG_FRAME_THRESHOLD_MS,
  LONG_FRAME_THRESHOLD_MS,
  PERFORMANCE_SAMPLE_WINDOW,
} from './PerformanceConfig';
import type { PerformanceMetricsSnapshot } from './PerformanceTypes';

interface WebGL2DisjointTimerExt {
  TIME_ELAPSED_EXT: number;
  GPU_DISJOINT_EXT: number;
}

/**
 * Lightweight circular-buffer frame telemetry & optional developer-only HUD overlay.
 * Pre-allocates typed arrays to eliminate GC pressure inside the render loop and
 * strictly distinguishes CPU render-submission time from optional WebGL2 GPU timer queries.
 */
export class PerformanceMonitor {
  private readonly capacity: number;
  private readonly frameTimesMs: Float64Array;
  private readonly sortedScratch: Float64Array;
  private writeIndex = 0;
  private sampleCount = 0;
  private totalLongFrames = 0;
  private totalCriticalLongFrames = 0;

  private smoothedFrameTimeMs = 16.67;
  private latestPhysicsTimeMs = 0;
  private latestRenderSubmitTimeMs = 0;
  private latestGpuTimeMs: number | null = null;

  private drawCalls = 0;
  private triangles = 0;
  private geometries = 0;
  private textures = 0;
  private activeEntities = 0;
  private internalWidth = 0;
  private internalHeight = 0;
  private pixelRatio = 1;
  private graphicsPreset: GraphicsPreset = 'MEDIUM';
  private adaptiveTierIndex = 2;
  private adaptiveScale = 1.0;
  private decorativeCadenceHz = 60;

  // Optional WebGL2 EXT_disjoint_timer_query_webgl2 state (disabled safely if unsupported)
  private gl2: WebGL2RenderingContext | null = null;
  private timerExt: WebGL2DisjointTimerExt | null = null;
  private activeGpuQuery: WebGLQuery | null = null;
  private pendingGpuQuery: WebGLQuery | null = null;

  private overlayEnabled = false;
  private overlayEl: HTMLElement | null = null;
  private lastOverlayText = '';
  private overlayUpdateAccumSeconds = 0;

  constructor(windowSize = PERFORMANCE_SAMPLE_WINDOW) {
    this.capacity = Math.max(30, windowSize);
    this.frameTimesMs = new Float64Array(this.capacity);
    this.sortedScratch = new Float64Array(this.capacity);
  }

  get isOverlayEnabled(): boolean {
    return this.overlayEnabled;
  }

  get isGpuTimingSupported(): boolean {
    return this.timerExt !== null;
  }

  /** Attach WebGL2 context to probe `EXT_disjoint_timer_query_webgl2` availability cleanly. */
  attachWebGLContext(gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined): void {
    if (!gl || typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) {
      this.gl2 = null;
      this.timerExt = null;
      return;
    }
    this.gl2 = gl;
    this.timerExt = gl.getExtension('EXT_disjoint_timer_query_webgl2') as WebGL2DisjointTimerExt | null;
  }

  /** Toggle optional developer performance overlay (off by default). */
  setOverlayEnabled(enabled: boolean): void {
    this.overlayEnabled = enabled;
    if (enabled && !this.overlayEl && typeof document !== 'undefined' && document.body) {
      const el = document.createElement('aside');
      el.id = 'axon-dev-perf-overlay';
      el.setAttribute('aria-live', 'off');
      el.style.cssText = [
        'position:fixed',
        'top:10px',
        'left:50%',
        'transform:translateX(-50%)',
        'z-index:9999',
        'pointer-events:none',
        'padding:6px 10px',
        'border-radius:4px',
        'background:rgba(7,12,18,0.84)',
        'border:1px solid rgba(90,198,235,0.45)',
        'color:#d6f1ff',
        'font:11px/1.35 ui-monospace,SFMono-Regular,Menlo,monospace',
        'white-space:pre',
        'display:block',
      ].join(';');
      document.body.appendChild(el);
      this.overlayEl = el;
    }
    if (this.overlayEl) {
      this.overlayEl.style.display = enabled ? 'block' : 'none';
    }
  }

  toggleOverlay(): boolean {
    this.setOverlayEnabled(!this.overlayEnabled);
    return this.overlayEnabled;
  }

  beginGpuFrame(): void {
    if (!this.gl2 || !this.timerExt || !this.overlayEnabled) return;
    // Collect previous query result first if ready without blocking.
    this.pollPendingGpuQuery();
    if (this.pendingGpuQuery !== null) return;

    const query = this.gl2.createQuery();
    if (!query) return;
    this.gl2.beginQuery(this.timerExt.TIME_ELAPSED_EXT, query);
    this.activeGpuQuery = query;
  }

  endGpuFrame(): void {
    if (!this.gl2 || !this.timerExt || !this.activeGpuQuery) return;
    this.gl2.endQuery(this.timerExt.TIME_ELAPSED_EXT);
    this.pendingGpuQuery = this.activeGpuQuery;
    this.activeGpuQuery = null;
  }

  /** Record one completed frame's timing and renderer counters. */
  recordFrame(params: {
    readonly frameTimeMs: number;
    readonly physicsTimeMs: number;
    readonly renderSubmitTimeMs: number;
    readonly drawCalls: number;
    readonly triangles: number;
    readonly geometries: number;
    readonly textures: number;
    readonly activeEntities: number;
    readonly internalWidth: number;
    readonly internalHeight: number;
    readonly pixelRatio: number;
    readonly graphicsPreset: GraphicsPreset;
    readonly adaptiveTierIndex: number;
    readonly adaptiveScale: number;
    readonly decorativeAnimationCadenceHz: number;
  }): void {
    const safeFrameMs = Number.isFinite(params.frameTimeMs) && params.frameTimeMs > 0 ? params.frameTimeMs : 0.1;
    this.frameTimesMs[this.writeIndex] = safeFrameMs;
    this.writeIndex = (this.writeIndex + 1) % this.capacity;
    if (this.sampleCount < this.capacity) {
      this.sampleCount += 1;
    }

    if (safeFrameMs > LONG_FRAME_THRESHOLD_MS) {
      this.totalLongFrames += 1;
    }
    if (safeFrameMs > CRITICAL_LONG_FRAME_THRESHOLD_MS) {
      this.totalCriticalLongFrames += 1;
    }

    const alpha = 0.08;
    this.smoothedFrameTimeMs += (safeFrameMs - this.smoothedFrameTimeMs) * alpha;
    this.latestPhysicsTimeMs = params.physicsTimeMs;
    this.latestRenderSubmitTimeMs = params.renderSubmitTimeMs;
    this.drawCalls = params.drawCalls;
    this.triangles = params.triangles;
    this.geometries = params.geometries;
    this.textures = params.textures;
    this.activeEntities = params.activeEntities;
    this.internalWidth = params.internalWidth;
    this.internalHeight = params.internalHeight;
    this.pixelRatio = params.pixelRatio;
    this.graphicsPreset = params.graphicsPreset;
    this.adaptiveTierIndex = params.adaptiveTierIndex;
    this.adaptiveScale = params.adaptiveScale;
    this.decorativeCadenceHz = params.decorativeAnimationCadenceHz;

    if (this.overlayEnabled) {
      this.overlayUpdateAccumSeconds += safeFrameMs / 1000;
      if (this.overlayUpdateAccumSeconds >= 0.25) {
        this.overlayUpdateAccumSeconds = 0;
        this.renderOverlay();
      }
    }
  }

  getSnapshot(): PerformanceMetricsSnapshot {
    const count = this.sampleCount;
    if (count === 0) {
      return {
        sampleCount: 0,
        averageFps: 0,
        onePercentLowFps: 0,
        averageFrameTimeMs: 0,
        medianFrameTimeMs: 0,
        p95FrameTimeMs: 0,
        smoothedFrameTimeMs: this.smoothedFrameTimeMs,
        longFramesCount: this.totalLongFrames,
        criticalLongFramesCount: this.totalCriticalLongFrames,
        physicsTimeMs: this.latestPhysicsTimeMs,
        renderSubmitTimeMs: this.latestRenderSubmitTimeMs,
        gpuTimeMs: this.latestGpuTimeMs,
        gpuTimingSupported: this.timerExt !== null,
        drawCalls: this.drawCalls,
        triangles: this.triangles,
        geometries: this.geometries,
        textures: this.textures,
        activeEntities: this.activeEntities,
        internalWidth: this.internalWidth,
        internalHeight: this.internalHeight,
        pixelRatio: this.pixelRatio,
        graphicsPreset: this.graphicsPreset,
        adaptiveTierIndex: this.adaptiveTierIndex,
        adaptiveScale: this.adaptiveScale,
        decorativeAnimationCadenceHz: this.decorativeCadenceHz,
      };
    }

    let sum = 0;
    for (let i = 0; i < count; i += 1) {
      const v = this.frameTimesMs[i]!;
      this.sortedScratch[i] = v;
      sum += v;
    }

    const slice = this.sortedScratch.subarray(0, count);
    slice.sort();

    const avgMs = sum / count;
    const medianMs = slice[Math.floor(count * 0.5)]!;
    const p95Ms = slice[Math.min(count - 1, Math.floor(count * 0.95))]!;
    const p99Ms = slice[Math.min(count - 1, Math.floor(count * 0.99))]!;

    return {
      sampleCount: count,
      averageFps: avgMs > 0 ? 1000 / avgMs : 0,
      onePercentLowFps: p99Ms > 0 ? 1000 / p99Ms : 0,
      averageFrameTimeMs: avgMs,
      medianFrameTimeMs: medianMs,
      p95FrameTimeMs: p95Ms,
      smoothedFrameTimeMs: this.smoothedFrameTimeMs,
      longFramesCount: this.totalLongFrames,
      criticalLongFramesCount: this.totalCriticalLongFrames,
      physicsTimeMs: this.latestPhysicsTimeMs,
      renderSubmitTimeMs: this.latestRenderSubmitTimeMs,
      gpuTimeMs: this.latestGpuTimeMs,
      gpuTimingSupported: this.timerExt !== null,
      drawCalls: this.drawCalls,
      triangles: this.triangles,
      geometries: this.geometries,
      textures: this.textures,
      activeEntities: this.activeEntities,
      internalWidth: this.internalWidth,
      internalHeight: this.internalHeight,
      pixelRatio: this.pixelRatio,
      graphicsPreset: this.graphicsPreset,
      adaptiveTierIndex: this.adaptiveTierIndex,
      adaptiveScale: this.adaptiveScale,
      decorativeAnimationCadenceHz: this.decorativeCadenceHz,
    };
  }

  reset(): void {
    this.writeIndex = 0;
    this.sampleCount = 0;
    this.totalLongFrames = 0;
    this.totalCriticalLongFrames = 0;
    this.smoothedFrameTimeMs = 16.67;
    this.latestPhysicsTimeMs = 0;
    this.latestRenderSubmitTimeMs = 0;
    this.latestGpuTimeMs = null;
    this.overlayUpdateAccumSeconds = 0;
  }

  dispose(): void {
    if (this.gl2) {
      if (this.activeGpuQuery) {
        this.gl2.deleteQuery(this.activeGpuQuery);
      }
      if (this.pendingGpuQuery) {
        this.gl2.deleteQuery(this.pendingGpuQuery);
      }
    }
    this.activeGpuQuery = null;
    this.pendingGpuQuery = null;
    this.gl2 = null;
    this.timerExt = null;
    if (this.overlayEl && this.overlayEl.parentNode) {
      this.overlayEl.parentNode.removeChild(this.overlayEl);
    }
    this.overlayEl = null;
  }

  private pollPendingGpuQuery(): void {
    if (!this.gl2 || !this.timerExt || !this.pendingGpuQuery) return;
    const gl = this.gl2;
    const available = gl.getQueryParameter(this.pendingGpuQuery, gl.QUERY_RESULT_AVAILABLE) as boolean;
    if (!available) return;

    const disjoint = gl.getParameter(this.timerExt.GPU_DISJOINT_EXT) as boolean;
    if (!disjoint) {
      const ns = gl.getQueryParameter(this.pendingGpuQuery, gl.QUERY_RESULT) as number;
      if (typeof ns === 'number' && Number.isFinite(ns) && ns >= 0) {
        this.latestGpuTimeMs = ns / 1_000_000;
      }
    }
    gl.deleteQuery(this.pendingGpuQuery);
    this.pendingGpuQuery = null;
  }

  private renderOverlay(): void {
    if (!this.overlayEl) return;
    const snap = this.getSnapshot();
    const gpuStr =
      snap.gpuTimeMs !== null
        ? `${snap.gpuTimeMs.toFixed(2)}ms`
        : snap.gpuTimingSupported
          ? 'PENDING'
          : 'UNSUPPORTED';
    const nextText =
      `FPS ${snap.averageFps.toFixed(1)} (1% low ${snap.onePercentLowFps.toFixed(1)}) | ` +
      `MED ${snap.medianFrameTimeMs.toFixed(2)}ms P95 ${snap.p95FrameTimeMs.toFixed(2)}ms | ` +
      `LONG ${snap.longFramesCount}\n` +
      `PHYS ${snap.physicsTimeMs.toFixed(2)}ms | SUBMIT ${snap.renderSubmitTimeMs.toFixed(2)}ms | GPU ${gpuStr}\n` +
      `DC ${snap.drawCalls} TRI ${snap.triangles} GEO ${snap.geometries} TEX ${snap.textures} ENT ${snap.activeEntities}\n` +
      `RES ${snap.internalWidth}x${snap.internalHeight} @${snap.pixelRatio.toFixed(2)}x | PRESET ${snap.graphicsPreset}` +
      (snap.graphicsPreset === 'AUTO' ? ` (T${snap.adaptiveTierIndex} ${Math.round(snap.adaptiveScale * 100)}%)` : '');

    if (nextText !== this.lastOverlayText) {
      this.lastOverlayText = nextText;
      this.overlayEl.textContent = nextText;
    }
  }
}
