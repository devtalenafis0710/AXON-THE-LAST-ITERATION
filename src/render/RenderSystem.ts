import * as THREE from 'three';
import { getPresetMaxPixelRatio } from '../performance/PerformanceConfig';
import type { GraphicsSettingsSnapshot } from '../ui/UITypes';

export interface RenderSystemStats {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly pixelRatio: number;
  readonly internalWidth: number;
  readonly internalHeight: number;
  readonly shadowsEnabled: boolean;
}

export interface RenderSystemCallbacks {
  readonly onResize?: (width: number, height: number) => void;
  readonly onContextLost?: () => void;
  readonly onContextRestored?: () => void;
}

/**
 * Owns the Three.js WebGLRenderer, canvas resize handling, depth-cleared
 * viewmodel pass support, live graphics quality controls, WebGL context-loss
 * recovery hooks, and GPU cleanup.
 */
export class RenderSystem {
  readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly onResizeCallback: ((width: number, height: number) => void) | undefined;
  private readonly onContextLostCallback: (() => void) | undefined;
  private readonly onContextRestoredCallback: (() => void) | undefined;
  private renderScale = 1.0;
  private maxPixelRatio = getPresetMaxPixelRatio('MEDIUM');
  private lastAppliedPixelRatio = -1;
  private lastWidth = -1;
  private lastHeight = -1;
  private readonly drawingBufferSize = new THREE.Vector2();
  private contextLost = false;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    onResizeOrCallbacks?: ((width: number, height: number) => void) | RenderSystemCallbacks,
  ) {
    this.canvas = canvas;
    if (typeof onResizeOrCallbacks === 'function') {
      this.onResizeCallback = onResizeOrCallbacks;
    } else if (onResizeOrCallbacks) {
      this.onResizeCallback = onResizeOrCallbacks.onResize;
      this.onContextLostCallback = onResizeOrCallbacks.onContextLost;
      this.onContextRestoredCallback = onResizeOrCallbacks.onContextRestored;
    }

    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch (err) {
      throw new Error(
        `WebGL initialization failed. Please enable hardware-accelerated WebGL in a supported modern browser. (${err instanceof Error ? err.message : 'WebGL unavailable'})`,
      );
    }

    this.renderer.autoClear = false;
    this.applyEffectivePixelRatio();
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  get isContextLost(): boolean {
    return this.contextLost;
  }

  /** Apply validated graphics quality settings with Retina DPR capping cleanly to WebGLRenderer. */
  applyGraphicsSettings(settings: GraphicsSettingsSnapshot): void {
    if (this.disposed) return;
    this.renderScale = Math.max(0.5, Math.min(1.25, settings.renderScale));
    this.maxPixelRatio = getPresetMaxPixelRatio(settings.preset);
    this.applyEffectivePixelRatio();

    const targetShadowType =
      settings.preset === 'HIGH' || settings.preset === 'ULTRA'
        ? THREE.PCFSoftShadowMap
        : THREE.PCFShadowMap;
    const shadowChanged =
      this.renderer.shadowMap.enabled !== settings.shadowsEnabled ||
      this.renderer.shadowMap.type !== targetShadowType;
    this.renderer.shadowMap.enabled = settings.shadowsEnabled;
    this.renderer.shadowMap.type = targetShadowType;
    if (shadowChanged || settings.shadowsEnabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.toneMappingExposure = settings.preset === 'LOW' ? 1.18 : 1.24;
  }

  /** Trigger shadow map re-render on the next frame (used when geometry/actors/anchor move). */
  invalidateShadows(): void {
    if (this.disposed || !this.renderer.shadowMap.enabled) return;
    this.renderer.shadowMap.needsUpdate = true;
  }

  getWebGLContext(): WebGLRenderingContext | WebGL2RenderingContext | null {
    if (this.disposed) return null;
    return this.renderer.getContext();
  }

  /** Return current WebGL draw/geometry/texture counters for diagnostics and tests. */
  getRenderStats(): RenderSystemStats {
    this.renderer.getDrawingBufferSize(this.drawingBufferSize);
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      pixelRatio: this.renderer.getPixelRatio(),
      internalWidth: Math.round(this.drawingBufferSize.x),
      internalHeight: Math.round(this.drawingBufferSize.y),
      shadowsEnabled: this.renderer.shadowMap.enabled,
    };
  }

  render(
    scene: THREE.Scene,
    camera: THREE.Camera,
    viewmodelScene?: THREE.Scene,
    viewmodelCamera?: THREE.Camera,
  ): void {
    if (this.disposed || this.contextLost) return;
    this.renderer.clear();
    this.renderer.render(scene, camera);

    if (viewmodelScene && viewmodelCamera) {
      this.renderer.clearDepth();
      this.renderer.render(viewmodelScene, viewmodelCamera);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.canvas.removeEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.removeEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.renderer.dispose();
  }

  private readonly handleContextLost = (event: Event): void => {
    event.preventDefault();
    this.contextLost = true;
    this.onContextLostCallback?.();
  };

  private readonly handleContextRestored = (): void => {
    this.contextLost = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.handleResize();
    this.onContextRestoredCallback?.();
  };

  private computeEffectivePixelRatio(): number {
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const raw = Math.min(dpr, this.maxPixelRatio) * this.renderScale;
    return Math.max(0.5, Math.min(this.maxPixelRatio, raw));
  }

  private applyEffectivePixelRatio(): void {
    const target = this.computeEffectivePixelRatio();
    if (Math.abs(target - this.lastAppliedPixelRatio) > 0.004) {
      this.lastAppliedPixelRatio = target;
      this.renderer.setPixelRatio(target);
    }
  }

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);

    this.applyEffectivePixelRatio();
    if (width !== this.lastWidth || height !== this.lastHeight) {
      this.lastWidth = width;
      this.lastHeight = height;
      this.renderer.setSize(width, height, false);
    }
    this.onResizeCallback?.(width, height);
  };
}
