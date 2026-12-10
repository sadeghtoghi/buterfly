import * as THREE from 'three';
import flowerPetalUrl from '../assets/images/flower_petal_macro_1796625252204.jpg';
import meadowTurfUrl from '../assets/images/garden_meadow_turf_1796625250904.jpg';
import limestoneUrl from '../assets/images/limestone_courtyard_stone_1796625251142.jpg';
import oiledTeakUrl from '../assets/images/oiled_teak_wood_1796625251764.jpg';
import treeBarkUrl from '../assets/images/tree_bark_natural_1796625252189.jpg';
import { BUTTERFLY_COLORS, ButterflyColor } from './types';

export interface ProceduralTextureSet {
  meadowAlbedo: THREE.Texture;
  stonePathAlbedo: THREE.Texture;
  woodAlbedo: THREE.Texture;
  barkAlbedo: THREE.Texture;
  petalAlbedo: THREE.Texture;
  foliageClusterTex: THREE.CanvasTexture;
  meadowTuftTex: THREE.CanvasTexture;
  pollenSprite: THREE.CanvasTexture;
  wingTextures: Record<ButterflyColor, THREE.CanvasTexture>;
  disposeAll: () => void;
}

function hash2d(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function loadPhotoTexture(
  loader: THREE.TextureLoader,
  url: string,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return tex;
}

function createMacroWingTexture(
  color: ButterflyColor,
  meta: { primaryHex: string; accentHex: string },
  anisotropy: number,
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Scalloped forewing + swallowtail-inspired hindwing path anchored on left inner edge (x = 18)
  const traceButterflyWing = () => {
    ctx.beginPath();
    ctx.moveTo(18, 232);
    // Swept upper forewing costa & pointed apex
    ctx.bezierCurveTo(95, 58, 345, 22, 474, 118);
    // Scalloped outer forewing margin
    ctx.bezierCurveTo(486, 172, 444, 242, 378, 272);
    // Hindwing outer curve with subtle swallowtail lobe
    ctx.bezierCurveTo(418, 326, 392, 405, 318, 438);
    if (color === 'emerald' || color === 'violet') {
      // Delicate swallowtail extension
      ctx.quadraticCurveTo(334, 488, 286, 496);
      ctx.quadraticCurveTo(266, 466, 250, 448);
    }
    ctx.bezierCurveTo(174, 468, 62, 412, 22, 294);
    ctx.closePath();
  };

  ctx.save();
  traceButterflyWing();
  ctx.clip();

  // Base dark velvety chitin underlayer
  ctx.fillStyle = '#121015';
  ctx.fillRect(0, 0, size, size);

  // Rich species-authentic iridescent radial field
  const grad = ctx.createRadialGradient(78, 245, 24, 245, 240, 340);
  if (color === 'blue') {
    // Morpho menelaus: luminous cobalt-cyan core fading into deep velvet border
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(0.18, '#1d4ed8');
    grad.addColorStop(0.54, '#38bdf8');
    grad.addColorStop(0.74, '#1e3a8a');
    grad.addColorStop(0.84, '#141118');
    grad.addColorStop(1, '#09090b');
  } else if (color === 'gold') {
    // Monarch Amber: warm saffron-orange cells with burnt umber edges
    grad.addColorStop(0, '#27170b');
    grad.addColorStop(0.18, '#b45309');
    grad.addColorStop(0.55, '#f59e0b');
    grad.addColorStop(0.76, '#fbbf24');
    grad.addColorStop(0.85, '#1c1410');
    grad.addColorStop(1, '#0c0a09');
  } else if (color === 'crimson') {
    // Red Admiral / Cymothoe: deep carmine-scarlet band against charcoal velvet
    grad.addColorStop(0, '#1a0c10');
    grad.addColorStop(0.22, '#7f1d1d');
    grad.addColorStop(0.54, '#dc2626');
    grad.addColorStop(0.72, '#fb7185');
    grad.addColorStop(0.83, '#171115');
    grad.addColorStop(1, '#09090b');
  } else if (color === 'emerald') {
    // Papilio palinurus: velvety olive-black with shimmering emerald band
    grad.addColorStop(0, '#0b1611');
    grad.addColorStop(0.28, '#064e3b');
    grad.addColorStop(0.55, '#10b981');
    grad.addColorStop(0.72, '#34d399');
    grad.addColorStop(0.83, '#101814');
    grad.addColorStop(1, '#070b09');
  } else {
    // Purple Emperor: royal indigo-violet sheen
    grad.addColorStop(0, '#120d1d');
    grad.addColorStop(0.22, '#4c1d95');
    grad.addColorStop(0.54, '#7c3aed');
    grad.addColorStop(0.74, '#c084fc');
    grad.addColorStop(0.84, '#16111f');
    grad.addColorStop(1, '#09080d');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Micro-scale biological wing dust stippling for natural texture
  for (let i = 0; i < 1900; i++) {
    const sx = 28 + hash2d(i, 1) * 430;
    const sy = 45 + hash2d(i, 2) * 415;
    const alpha = 0.04 + hash2d(i, 3) * 0.1;
    ctx.fillStyle = i % 3 === 0 ? `rgba(255,255,255,${alpha})` : `rgba(10,10,14,${alpha * 1.4})`;
    ctx.fillRect(sx, sy, 2.2, 1.5);
  }

  // Realistic organic wing venation (branching dark chitin ribs)
  ctx.strokeStyle = 'rgba(12, 10, 16, 0.78)';
  ctx.lineCap = 'round';
  const veins: Array<[number, number, number, number, number, number, number]> = [
    [20, 224, 185, 118, 432, 104, 4.2],
    [20, 228, 220, 154, 456, 152, 3.8],
    [20, 232, 232, 198, 444, 206, 3.4],
    [20, 236, 212, 246, 392, 260, 3.2],
    [22, 252, 195, 294, 384, 342, 3.6],
    [22, 260, 176, 344, 336, 408, 3.4],
    [22, 268, 128, 374, 232, 434, 3.2],
    [24, 276, 82, 370, 124, 412, 2.8],
  ];
  veins.forEach(([x0, y0, cx, cy, x1, y1, lw]) => {
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  });

  // Natural marginal ocelli (eyespots) and fine ivory border flecks
  const spots: Array<[number, number, number]> = [
    [434, 126, 6],
    [448, 162, 5.5],
    [432, 202, 5],
    [392, 242, 4.5],
    [364, 336, 6],
    [338, 386, 5.5],
    [282, 420, 5],
  ];
  spots.forEach(([sx, sy, sr]) => {
    ctx.fillStyle = 'rgba(248, 245, 235, 0.85)';
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  });

  // Subtle warm accent eyespot on hindwing
  ctx.beginPath();
  ctx.arc(262, 342, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12, 10, 15, 0.72)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(262, 342, 13, 0, Math.PI * 2);
  ctx.fillStyle = meta.accentHex;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(262, 342, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#09090b';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(258, 338, 2.5, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();

  ctx.restore();

  // Crisp velvet outer margin stroke
  traceButterflyWing();
  ctx.strokeStyle = 'rgba(14, 12, 18, 0.92)';
  ctx.lineWidth = 10;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createFoliageClusterTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Draw dense overlapping realistic botanical leaves radiating from twigs
  const drawLeaf = (cx: number, cy: number, len: number, wid: number, ang: number, shade: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);

    const g = ctx.createLinearGradient(0, 0, len, 0);
    g.addColorStop(0, `rgb(${Math.round(34 * shade)}, ${Math.round(68 * shade)}, ${Math.round(32 * shade)})`);
    g.addColorStop(0.55, `rgb(${Math.round(58 * shade)}, ${Math.round(104 * shade)}, ${Math.round(48 * shade)})`);
    g.addColorStop(1, `rgb(${Math.round(86 * shade)}, ${Math.round(134 * shade)}, ${Math.round(62 * shade)})`);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.28, -wid, len * 0.72, -wid * 0.85, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.85, len * 0.28, wid, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Central leaf midrib
    ctx.strokeStyle = 'rgba(148, 178, 108, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(len * 0.9, 0);
    ctx.stroke();

    ctx.restore();
  };

  for (let i = 0; i < 62; i++) {
    const t = i / 62;
    const rad = 30 + hash2d(i, 11) * 145;
    const a = t * Math.PI * 2 + hash2d(i, 12) * 0.7;
    const cx = 256 + Math.cos(a) * rad * 0.65;
    const cy = 256 + Math.sin(a) * rad * 0.65;
    const len = 72 + hash2d(i, 13) * 58;
    const wid = 22 + hash2d(i, 14) * 18;
    const shade = 0.68 + hash2d(i, 15) * 0.56;
    drawLeaf(cx, cy, len, wid, a + (hash2d(i, 16) - 0.5) * 0.8, shade);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function createMeadowTuftTexture(anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Realistic tall grass blades & wildflower stalks rising from bottom edge
  for (let i = 0; i < 28; i++) {
    const bx = 56 + hash2d(i, 21) * 144;
    const tipX = bx + (hash2d(i, 22) - 0.5) * 95;
    const tipY = 48 + hash2d(i, 23) * 110;
    const shade = 0.72 + hash2d(i, 24) * 0.5;
    ctx.strokeStyle = `rgb(${Math.round(52 * shade)}, ${Math.round(98 * shade)}, ${Math.round(42 * shade)})`;
    ctx.lineWidth = 3 + hash2d(i, 25) * 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, 252);
    ctx.quadraticCurveTo((bx + tipX) * 0.5, 160, tipX, tipY);
    ctx.stroke();

    // Small realistic wild chamomile / lavender florets on select stalks
    if (i % 5 === 0) {
      ctx.fillStyle = i % 10 === 0 ? '#f8f6ee' : '#e2d4f0';
      for (let p = 0; p < 6; p++) {
        const pa = (p / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(tipX + Math.cos(pa) * 7, tipY + Math.sin(pa) * 7, 5, 2.5, pa, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(tipX, tipY, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(renderer: THREE.WebGLRenderer): ProceduralTextureSet {
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy() || 1);
  const loader = new THREE.TextureLoader();

  const meadowAlbedo = loadPhotoTexture(loader, meadowTurfUrl, maxAniso, 28, 28);
  const stonePathAlbedo = loadPhotoTexture(loader, limestoneUrl, maxAniso, 4.5, 4.5);
  const woodAlbedo = loadPhotoTexture(loader, oiledTeakUrl, maxAniso, 2, 2);
  const barkAlbedo = loadPhotoTexture(loader, treeBarkUrl, maxAniso, 1.5, 2.5);
  const petalAlbedo = loadPhotoTexture(loader, flowerPetalUrl, maxAniso, 1, 1);

  const foliageClusterTex = createFoliageClusterTexture(maxAniso);
  const meadowTuftTex = createMeadowTuftTexture(maxAniso);

  // Soft natural morning dust/pollen sprite
  const polCanvas = document.createElement('canvas');
  polCanvas.width = 64;
  polCanvas.height = 64;
  const pCtx = polCanvas.getContext('2d')!;
  const pGrad = pCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 248, 224, 0.95)');
  pGrad.addColorStop(0.45, 'rgba(252, 232, 178, 0.45)');
  pGrad.addColorStop(1, 'rgba(252, 232, 178, 0)');
  pCtx.fillStyle = pGrad;
  pCtx.fillRect(0, 0, 64, 64);
  const pollenSprite = new THREE.CanvasTexture(polCanvas);
  pollenSprite.colorSpace = THREE.SRGBColorSpace;
  pollenSprite.needsUpdate = true;

  const wingTextures: Record<ButterflyColor, THREE.CanvasTexture> = {
    blue: createMacroWingTexture('blue', BUTTERFLY_COLORS.blue, maxAniso),
    gold: createMacroWingTexture('gold', BUTTERFLY_COLORS.gold, maxAniso),
    crimson: createMacroWingTexture('crimson', BUTTERFLY_COLORS.crimson, maxAniso),
    emerald: createMacroWingTexture('emerald', BUTTERFLY_COLORS.emerald, maxAniso),
    violet: createMacroWingTexture('violet', BUTTERFLY_COLORS.violet, maxAniso),
  };

  return {
    meadowAlbedo,
    stonePathAlbedo,
    woodAlbedo,
    barkAlbedo,
    petalAlbedo,
    foliageClusterTex,
    meadowTuftTex,
    pollenSprite,
    wingTextures,
    disposeAll: () => {
      meadowAlbedo.dispose();
      stonePathAlbedo.dispose();
      woodAlbedo.dispose();
      barkAlbedo.dispose();
      petalAlbedo.dispose();
      foliageClusterTex.dispose();
      meadowTuftTex.dispose();
      pollenSprite.dispose();
      Object.values(wingTextures).forEach((t) => t.dispose());
    },
  };
}
