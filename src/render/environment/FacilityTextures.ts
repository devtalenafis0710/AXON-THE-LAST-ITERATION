import * as THREE from 'three';

export interface FacilityTextureSet {
  readonly floorAlbedo: THREE.CanvasTexture;
  readonly floorRoughness: THREE.CanvasTexture;
  readonly wallPanelAlbedo: THREE.CanvasTexture;
  readonly wallPanelBump: THREE.CanvasTexture;
  readonly treadAlbedo: THREE.CanvasTexture;
  readonly hazardStripe: THREE.CanvasTexture;
  readonly ventLouvers: THREE.CanvasTexture;
  readonly consoleDisplay: THREE.CanvasTexture;
  readonly floorSignage: THREE.CanvasTexture;
  dispose(): void;
}

function createCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to create 2D canvas context for procedural textures');
  }
  return [canvas, ctx];
}

function makeTexture(
  canvas: HTMLCanvasElement,
  colorSpace: THREE.ColorSpace,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates deterministic procedural CanvasTextures for AETHERION's composite panels,
 * floor tiles, industrial treads, hazard markings, vents, and telemetry screens.
 */
export function createFacilityTextures(): FacilityTextureSet {
  const allTextures: THREE.CanvasTexture[] = [];

  // 1. Floor Albedo (dark composite tiles with recessed seams & corner fasteners)
  const [floorCan, fCtx] = createCanvas(512, 512);
  fCtx.fillStyle = '#141c26';
  fCtx.fillRect(0, 0, 512, 512);
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const ox = gx * 256;
      const oy = gy * 256;
      fCtx.fillStyle = (gx + gy) % 2 === 0 ? '#18222e' : '#151e29';
      fCtx.fillRect(ox + 6, oy + 6, 244, 244);

      fCtx.strokeStyle = '#0c1219';
      fCtx.lineWidth = 4;
      fCtx.strokeRect(ox + 2, oy + 2, 252, 252);

      fCtx.strokeStyle = '#223142';
      fCtx.lineWidth = 1.5;
      fCtx.strokeRect(ox + 18, oy + 18, 220, 220);

      // Corner rivet markers
      fCtx.fillStyle = '#2d4154';
      const inset = 24;
      for (const [rx, ry] of [
        [ox + inset, oy + inset],
        [ox + 256 - inset, oy + inset],
        [ox + inset, oy + 256 - inset],
        [ox + 256 - inset, oy + 256 - inset],
      ] as const) {
        fCtx.fillRect(rx - 2, ry - 2, 4, 4);
      }
    }
  }
  const floorAlbedo = makeTexture(floorCan, THREE.SRGBColorSpace, 10, 10);
  allTextures.push(floorAlbedo);

  // 2. Floor Roughness Map (matte interior panels, slightly smoother recessed trims)
  const [roughCan, rCtx] = createCanvas(512, 512);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, 512, 512);
  rCtx.strokeStyle = '#888888';
  rCtx.lineWidth = 10;
  rCtx.strokeRect(0, 0, 512, 512);
  rCtx.beginPath();
  rCtx.moveTo(256, 0);
  rCtx.lineTo(256, 512);
  rCtx.moveTo(0, 256);
  rCtx.lineTo(512, 256);
  rCtx.stroke();
  const floorRoughness = makeTexture(roughCan, THREE.NoColorSpace, 10, 10);
  allTextures.push(floorRoughness);

  // 3. Wall Composite Panels Albedo + Bump
  const [wallCan, wCtx] = createCanvas(512, 512);
  wCtx.fillStyle = '#1c2633';
  wCtx.fillRect(0, 0, 512, 512);
  // Horizontal cladding bands
  wCtx.fillStyle = '#222e3d';
  wCtx.fillRect(10, 16, 492, 196);
  wCtx.fillRect(10, 228, 492, 168);
  // Lower kickplate
  wCtx.fillStyle = '#141c26';
  wCtx.fillRect(0, 412, 512, 100);
  // Panel bevel seams
  wCtx.strokeStyle = '#0e141c';
  wCtx.lineWidth = 4;
  wCtx.strokeRect(10, 16, 492, 196);
  wCtx.strokeRect(10, 228, 492, 168);
  // Subtle technical pinstripe
  wCtx.fillStyle = '#2f455c';
  wCtx.fillRect(18, 402, 476, 4);
  const wallPanelAlbedo = makeTexture(wallCan, THREE.SRGBColorSpace, 4, 1);
  allTextures.push(wallPanelAlbedo);

  const [bumpCan, bCtx] = createCanvas(512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(14, 20, 484, 188);
  bCtx.fillRect(14, 232, 484, 160);
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(10, 16, 492, 196);
  bCtx.strokeRect(10, 228, 492, 168);
  const wallPanelBump = makeTexture(bumpCan, THREE.NoColorSpace, 4, 1);
  allTextures.push(wallPanelBump);

  // 4. Ramp / Step Metallic Tread Texture
  const [treadCan, tCtx] = createCanvas(256, 256);
  tCtx.fillStyle = '#243444';
  tCtx.fillRect(0, 0, 256, 256);
  tCtx.fillStyle = '#32485e';
  for (let y = 12; y < 256; y += 32) {
    tCtx.fillRect(12, y, 232, 12);
  }
  tCtx.fillStyle = '#18222d';
  tCtx.fillRect(0, 0, 10, 256);
  tCtx.fillRect(246, 0, 10, 256);
  const treadAlbedo = makeTexture(treadCan, THREE.SRGBColorSpace, 1, 2);
  allTextures.push(treadAlbedo);

  // 5. Amber / Dark Hazard Stripe Texture
  const [hazCan, hCtx] = createCanvas(256, 64);
  hCtx.fillStyle = '#182028';
  hCtx.fillRect(0, 0, 256, 64);
  hCtx.fillStyle = '#d98a18';
  for (let x = -64; x < 320; x += 48) {
    hCtx.beginPath();
    hCtx.moveTo(x, 64);
    hCtx.lineTo(x + 24, 64);
    hCtx.lineTo(x + 56, 0);
    hCtx.lineTo(x + 32, 0);
    hCtx.closePath();
    hCtx.fill();
  }
  const hazardStripe = makeTexture(hazCan, THREE.SRGBColorSpace, 4, 1);
  allTextures.push(hazardStripe);

  // 6. Ventilation Louver Grille
  const [ventCan, vCtx] = createCanvas(256, 256);
  vCtx.fillStyle = '#0c1118';
  vCtx.fillRect(0, 0, 256, 256);
  for (let y = 14; y < 242; y += 22) {
    vCtx.fillStyle = '#2a3746';
    vCtx.fillRect(14, y, 228, 10);
    vCtx.fillStyle = '#121922';
    vCtx.fillRect(14, y + 10, 228, 6);
  }
  vCtx.strokeStyle = '#3c4e61';
  vCtx.lineWidth = 8;
  vCtx.strokeRect(4, 4, 248, 248);
  const ventLouvers = makeTexture(ventCan, THREE.SRGBColorSpace, 1, 1);
  allTextures.push(ventLouvers);

  // 7. AETHERION Telemetry Console Display
  const [conCan, cCtx] = createCanvas(512, 256);
  cCtx.fillStyle = '#06121d';
  cCtx.fillRect(0, 0, 512, 256);
  cCtx.strokeStyle = '#29b6f6';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(10, 10, 492, 236);
  cCtx.fillStyle = '#5ee0ff';
  cCtx.font = 'bold 20px monospace';
  cCtx.fillText('AETHERION // SECTOR-01', 26, 44);
  cCtx.fillStyle = '#8ec7e6';
  cCtx.font = '14px monospace';
  cCtx.fillText('CONTAINMENT INTEGRITY: NOMINAL', 26, 74);
  cCtx.fillText('ENV NODE: RESEARCH LAB-A', 26, 98);
  // Telemetry bar graph
  for (let i = 0; i < 14; i++) {
    const barH = 26 + ((i * 37) % 68);
    cCtx.fillStyle = i % 5 === 0 ? '#ffb020' : '#26c6ff';
    cCtx.fillRect(28 + i * 32, 212 - barH, 20, barH);
  }
  const consoleDisplay = makeTexture(conCan, THREE.SRGBColorSpace, 1, 1);
  consoleDisplay.wrapS = THREE.ClampToEdgeWrapping;
  consoleDisplay.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(consoleDisplay);

  // 8. Floor Identification Decal ("AETHERION // SECTOR-01")
  const [signCan, sCtx] = createCanvas(512, 256);
  sCtx.clearRect(0, 0, 512, 256);
  sCtx.strokeStyle = 'rgba(72, 206, 255, 0.72)';
  sCtx.lineWidth = 4;
  sCtx.strokeRect(14, 14, 484, 228);
  sCtx.fillStyle = 'rgba(72, 206, 255, 0.88)';
  sCtx.font = 'bold 34px monospace';
  sCtx.textAlign = 'center';
  sCtx.fillText('AETHERION // LAB-01', 256, 110);
  sCtx.fillStyle = 'rgba(255, 176, 32, 0.88)';
  sCtx.font = 'bold 20px monospace';
  sCtx.fillText('SECTOR ACCESS & KINEMATIC BAY', 256, 158);
  const floorSignage = makeTexture(signCan, THREE.SRGBColorSpace, 1, 1);
  floorSignage.wrapS = THREE.ClampToEdgeWrapping;
  floorSignage.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(floorSignage);

  return {
    floorAlbedo,
    floorRoughness,
    wallPanelAlbedo,
    wallPanelBump,
    treadAlbedo,
    hazardStripe,
    ventLouvers,
    consoleDisplay,
    floorSignage,
    dispose(): void {
      for (const tex of allTextures) {
        tex.dispose();
      }
    },
  };
}
