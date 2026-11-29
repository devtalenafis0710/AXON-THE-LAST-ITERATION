import * as THREE from 'three';

/**
 * Owns the Three.js WebGLRenderer, canvas resize handling, depth-cleared
 * viewmodel pass support, and GPU cleanup.
 */
export class RenderSystem {
  readonly renderer: THREE.WebGLRenderer;
  private readonly canvas: HTMLCanvasElement;
  private readonly onResizeCallback: ((width: number, height: number) => void) | undefined;
  private disposed = false;

  constructor(
    canvas: HTMLCanvasElement,
    onResize?: (width: number, height: number) => void,
  ) {
    this.canvas = canvas;
    this.onResizeCallback = onResize;

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.autoClear = false;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;

    this.handleResize();
    window.addEventListener('resize', this.handleResize);
  }

  render(
    scene: THREE.Scene,
    camera: THREE.Camera,
    viewmodelScene?: THREE.Scene,
    viewmodelCamera?: THREE.Camera,
  ): void {
    if (this.disposed) return;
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
    this.renderer.dispose();
  }

  private readonly handleResize = (): void => {
    if (this.disposed) return;
    const width = Math.max(1, window.innerWidth);
    const height = Math.max(1, window.innerHeight);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height, false);
    this.onResizeCallback?.(width, height);
  };
}
