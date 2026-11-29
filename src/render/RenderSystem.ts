import * as THREE from 'three';
import type { GraphicsSettingsSnapshot } from '../ui/UITypes';

export interface RenderSystemStats {
  readonly drawCalls: number;
  readonly triangles: number;
  readonly geometries: number;
  readonly textures: number;
  readonly pixelRatio: number;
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
        `WebGL initialization failed. Please enable hardware-accelerated WebGL in a supported desktop browser. (${err instanceof Error ? err.message : 'WebGL unavailable'})`,
      );
    }

    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(this.computeEffectivePixelRatio());
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
    this.canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this.handleContextRestored, false);
  }

  get isContextLost(): boolean {
    return this.contextLost;
  }

  /** Apply validated Phase 13/14 graphics quality settings directly to the WebGLRenderer. */
  applyGraphicsSettings(settings: GraphicsSettingsSnapshot): void {
    if (this.disposed) return;
    this.renderScale = Math.max(0.5, Math.min(1.25, settings.renderScale));
    this.renderer.setPixelRatio(this.computeEffectivePixelRatio());
    const shadowChanged = this.renderer.shadowMap.enabled !== settings.shadowsEnabled;
    this.renderer.shadowMap.enabled = settings.shadowsEnabled;
    if (shadowChanged || settings.shadowsEnabled) {
      this.renderer.shadowMap.needsUpdate = true;
    }
    this.renderer.toneMappingExposure = settings.preset === 'LOW' ? 1.18 : 1.24;
  }

  /** Return current WebGL draw/geometry/texture counters for diagnostics and tests. */
  getRenderStats(): RenderSystemStats {
    return {
      drawCalls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
      geometries: this.renderer.info.memory.geometries,
      textures: this.renderer.info.memory.textures,
      pixelRatio: this.renderer.getPixelRatio(),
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
    return Math.max(0.5, Math.min(dpr, 2) * this.renderScale);
  }

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);

    this.renderer.setPixelRatio(this.computeEffectivePixelRatio());
    this.renderer.setSize(width, height, false);
    this.onResizeCallback?.(width, height);
  };
}
