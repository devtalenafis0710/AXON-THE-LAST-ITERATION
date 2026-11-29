import * as THREE from 'three';

export interface FacilityTextureSet {
  readonly floorAlbedo: THREE.CanvasTexture;
  readonly floorRoughness: THREE.CanvasTexture;
  readonly wallPanelAlbedo: THREE.CanvasTexture;
  readonly wallPanelBump: THREE.CanvasTexture;
  readonly wallPanelRoughness: THREE.CanvasTexture;
  readonly concreteAlbedo: THREE.CanvasTexture;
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
 * Generates realistic deterministic CanvasTextures for AETHERION's bright white ceramic
 * composite cladding, industrial concrete, matte rubber/composite floor tiles, brushed
 * aluminium treads, safety markings, vents, and crisp clinical telemetry displays.
 */
export function createFacilityTextures(): FacilityTextureSet {
  const allTextures: THREE.CanvasTexture[] = [];

  // 1. Matte Light-Slate Industrial Composite Floor Tiles
  const [floorCan, fCtx] = createCanvas(512, 512);
  fCtx.fillStyle = '#5a646e';
  fCtx.fillRect(0, 0, 512, 512);
  for (let gx = 0; gx < 2; gx++) {
    for (let gy = 0; gy < 2; gy++) {
      const ox = gx * 256;
      const oy = gy * 256;
      fCtx.fillStyle = (gx + gy) % 2 === 0 ? '#6e7984' : '#65707b';
      fCtx.fillRect(ox + 6, oy + 6, 244, 244);

      fCtx.strokeStyle = '#3f4750';
      fCtx.lineWidth = 4;
      fCtx.strokeRect(ox + 2, oy + 2, 252, 252);

      fCtx.strokeStyle = '#7e8994';
      fCtx.lineWidth = 1.5;
      fCtx.strokeRect(ox + 16, oy + 16, 224, 224);

      // Subtle architectural alignment fasteners
      fCtx.fillStyle = '#4e5862';
      const inset = 22;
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

  // 2. Floor Roughness Map (matte rubberized composite interior, slightly smoother trim seams)
  const [roughCan, rCtx] = createCanvas(512, 512);
  rCtx.fillStyle = '#dcdcdc';
  rCtx.fillRect(0, 0, 512, 512);
  rCtx.strokeStyle = '#9c9c9c';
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

  // 3. Clean Architectural White/Light-Grey Ceramic Composite Wall Panels
  const [wallCan, wCtx] = createCanvas(512, 512);
  wCtx.fillStyle = '#bcc5ce';
  wCtx.fillRect(0, 0, 512, 512);
  // Large modular ceramic cladding slabs
  wCtx.fillStyle = '#dae1e8';
  wCtx.fillRect(10, 16, 492, 196);
  wCtx.fillStyle = '#cfd7df';
  wCtx.fillRect(10, 226, 492, 168);
  // Grounded matte architectural steel kickplate at base
  wCtx.fillStyle = '#4c5560';
  wCtx.fillRect(0, 408, 512, 104);
  // Crisp shadow seams
  wCtx.strokeStyle = '#7e8994';
  wCtx.lineWidth = 4;
  wCtx.strokeRect(10, 16, 492, 196);
  wCtx.strokeRect(10, 226, 492, 168);
  // Subtle micro-wear & panel bevel highlight
  wCtx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  for (let y = 24; y < 388; y += 12) {
    wCtx.fillRect(18, y, 476, 1);
  }
  wCtx.strokeStyle = '#eef3f7';
  wCtx.lineWidth = 1.5;
  wCtx.strokeRect(18, 24, 476, 180);
  wCtx.strokeRect(18, 234, 476, 152);
  // Brushed aluminium baseboard divider rail & service fasteners
  wCtx.fillStyle = '#8d98a4';
  wCtx.fillRect(0, 402, 512, 6);
  wCtx.fillStyle = '#6c7782';
  for (const [bx, by] of [
    [28, 34],
    [484, 34],
    [28, 194],
    [484, 194],
    [28, 246],
    [484, 246],
  ] as const) {
    wCtx.fillRect(bx - 2, by - 2, 4, 4);
  }
  const wallPanelAlbedo = makeTexture(wallCan, THREE.SRGBColorSpace, 4, 1);
  allTextures.push(wallPanelAlbedo);

  const [bumpCan, bCtx] = createCanvas(512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#b4b4b4';
  bCtx.fillRect(14, 20, 484, 188);
  bCtx.fillRect(14, 230, 484, 160);
  bCtx.strokeStyle = '#383838';
  bCtx.lineWidth = 6;
  bCtx.strokeRect(10, 16, 492, 196);
  bCtx.strokeRect(10, 226, 492, 168);
  const wallPanelBump = makeTexture(bumpCan, THREE.NoColorSpace, 4, 1);
  allTextures.push(wallPanelBump);

  // 3b. Wall Roughness Map (satin ceramic upper panels, matte brushed kickplate)
  const [wallRoughCan, wrCtx] = createCanvas(512, 512);
  wrCtx.fillStyle = '#b8b8b8';
  wrCtx.fillRect(0, 0, 512, 512);
  wrCtx.fillStyle = '#888888';
  wrCtx.fillRect(0, 408, 512, 104);
  wrCtx.strokeStyle = '#6a6a6a';
  wrCtx.lineWidth = 8;
  wrCtx.strokeRect(10, 16, 492, 196);
  wrCtx.strokeRect(10, 226, 492, 168);
  const wallPanelRoughness = makeTexture(wallRoughCan, THREE.NoColorSpace, 4, 1);
  allTextures.push(wallPanelRoughness);

  // 3c. Architectural Poured Industrial Concrete (Structural Foundry)
  const [concCan, concCtx] = createCanvas(512, 512);
  concCtx.fillStyle = '#8c8a85';
  concCtx.fillRect(0, 0, 512, 512);
  concCtx.fillStyle = '#97948f';
  concCtx.fillRect(6, 6, 500, 244);
  concCtx.fillStyle = '#85837e';
  concCtx.fillRect(6, 260, 500, 246);
  concCtx.strokeStyle = '#65635f';
  concCtx.lineWidth = 4;
  concCtx.strokeRect(4, 4, 504, 248);
  concCtx.strokeRect(4, 258, 504, 250);
  // Subtle deterministic weathered formwork streaks & tie-rod sockets
  concCtx.fillStyle = 'rgba(55, 53, 49, 0.08)';
  for (let i = 0; i < 64; i++) {
    const x = (i * 73) % 496;
    const y = (i * 41) % 496;
    concCtx.fillRect(x, y, 22 + (i % 18), 4);
  }
  concCtx.fillStyle = '#575551';
  for (const [tx, ty] of [
    [64, 64],
    [448, 64],
    [64, 192],
    [448, 192],
    [64, 320],
    [448, 320],
    [64, 448],
    [448, 448],
  ] as const) {
    concCtx.fillRect(tx - 4, ty - 4, 8, 8);
  }
  const concreteAlbedo = makeTexture(concCan, THREE.SRGBColorSpace, 4, 2);
  allTextures.push(concreteAlbedo);

  // 4. Brushed Aluminium / Stainless Ramp & Step Metallic Tread Texture
  const [treadCan, tCtx] = createCanvas(256, 256);
  tCtx.fillStyle = '#8a95a0';
  tCtx.fillRect(0, 0, 256, 256);
  tCtx.fillStyle = '#a5b0bb';
  for (let y = 12; y < 256; y += 32) {
    tCtx.fillRect(12, y, 232, 12);
  }
  tCtx.fillStyle = '#5c6670';
  tCtx.fillRect(0, 0, 10, 256);
  tCtx.fillRect(246, 0, 10, 256);
  const treadAlbedo = makeTexture(treadCan, THREE.SRGBColorSpace, 1, 2);
  allTextures.push(treadAlbedo);

  // 5. Industrial Matte Safety Stripe Texture (Functional Amber & Charcoal)
  const [hazCan, hCtx] = createCanvas(256, 64);
  hCtx.fillStyle = '#333940';
  hCtx.fillRect(0, 0, 256, 64);
  hCtx.fillStyle = '#d69926';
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

  // 6. Galvanized Steel Ventilation Louver Grille
  const [ventCan, vCtx] = createCanvas(256, 256);
  vCtx.fillStyle = '#252d36';
  vCtx.fillRect(0, 0, 256, 256);
  for (let y = 14; y < 242; y += 22) {
    vCtx.fillStyle = '#687482';
    vCtx.fillRect(14, y, 228, 10);
    vCtx.fillStyle = '#323c46';
    vCtx.fillRect(14, y + 10, 228, 6);
  }
  vCtx.strokeStyle = '#7e8b99';
  vCtx.lineWidth = 8;
  vCtx.strokeRect(4, 4, 248, 248);
  const ventLouvers = makeTexture(ventCan, THREE.SRGBColorSpace, 1, 1);
  allTextures.push(ventLouvers);

  // 7. AETHERION Clinical Telemetry Console Display
  const [conCan, cCtx] = createCanvas(512, 256);
  cCtx.fillStyle = '#14202c';
  cCtx.fillRect(0, 0, 512, 256);
  cCtx.strokeStyle = '#6db2cc';
  cCtx.lineWidth = 3;
  cCtx.strokeRect(10, 10, 492, 236);
  cCtx.fillStyle = '#dcebf5';
  cCtx.font = 'bold 20px monospace';
  cCtx.fillText('AETHERION // SECTOR-01', 26, 44);
  cCtx.fillStyle = '#9ac0d6';
  cCtx.font = '14px monospace';
  cCtx.fillText('CONTAINMENT INTEGRITY: NOMINAL', 26, 74);
  cCtx.fillText('ENV NODE: RESEARCH LAB-A', 26, 98);
  for (let i = 0; i < 14; i++) {
    const barH = 26 + ((i * 37) % 68);
    cCtx.fillStyle = i % 5 === 0 ? '#d9a03b' : '#5ea6c4';
    cCtx.fillRect(28 + i * 32, 212 - barH, 20, barH);
  }
  const consoleDisplay = makeTexture(conCan, THREE.SRGBColorSpace, 1, 1);
  consoleDisplay.wrapS = THREE.ClampToEdgeWrapping;
  consoleDisplay.wrapT = THREE.ClampToEdgeWrapping;
  allTextures.push(consoleDisplay);

  // 8. Painted Industrial Floor Identification Stencil ("AETHERION // LAB-01")
  const [signCan, sCtx] = createCanvas(512, 256);
  sCtx.clearRect(0, 0, 512, 256);
  sCtx.strokeStyle = 'rgba(220, 230, 240, 0.65)';
  sCtx.lineWidth = 4;
  sCtx.strokeRect(14, 14, 484, 228);
  sCtx.fillStyle = 'rgba(232, 240, 248, 0.85)';
  sCtx.font = 'bold 34px monospace';
  sCtx.textAlign = 'center';
  sCtx.fillText('AETHERION // LAB-01', 256, 110);
  sCtx.fillStyle = 'rgba(222, 168, 62, 0.85)';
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
    wallPanelRoughness,
    concreteAlbedo,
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
