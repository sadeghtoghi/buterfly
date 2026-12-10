import * as THREE from 'three';
import { BUTTERFLY_COLORS, GameHUDState } from './types';

export interface SpatialGardenHUD {
  archBannerGroup: THREE.Group;
  wristHudGroup: THREE.Group;
  updateFromState: (state: GameHUDState) => void;
  dispose: () => void;
}

export function createSpatialGardenHUD(): SpatialGardenHUD {
  // 1. Pergola Arch Botanical Banner (1024x320)
  const bannerCanvas = document.createElement('canvas');
  bannerCanvas.width = 1024;
  bannerCanvas.height = 320;
  const bCtx = bannerCanvas.getContext('2d')!;
  const bannerTex = new THREE.CanvasTexture(bannerCanvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  bannerTex.anisotropy = 4;

  const archBannerGroup = new THREE.Group();

  // Backing oiled walnut & bronze frame
  const frameGeo = new THREE.BoxGeometry(2.14, 0.72, 0.05);
  const frameMat = new THREE.MeshStandardMaterial({
    color: 0x3b2a1e,
    roughness: 0.72,
    metalness: 0.08,
  });
  const frameMesh = new THREE.Mesh(frameGeo, frameMat);
  archBannerGroup.add(frameMesh);

  const screenGeo = new THREE.PlaneGeometry(2.04, 0.64);
  const screenMat = new THREE.MeshBasicMaterial({ map: bannerTex });
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.position.z = 0.028;
  archBannerGroup.add(screenMesh);

  // 2. Left Wrist Botanical Leaf HUD (384x200)
  const wristCanvas = document.createElement('canvas');
  wristCanvas.width = 384;
  wristCanvas.height = 200;
  const wCtx = wristCanvas.getContext('2d')!;
  const wristTex = new THREE.CanvasTexture(wristCanvas);
  wristTex.colorSpace = THREE.SRGBColorSpace;

  const wristHudGroup = new THREE.Group();
  const wristGeo = new THREE.PlaneGeometry(0.145, 0.076);
  const wristMat = new THREE.MeshBasicMaterial({
    map: wristTex,
    transparent: true,
    opacity: 0.94,
  });
  const wristPlane = new THREE.Mesh(wristGeo, wristMat);
  wristPlane.rotation.x = -Math.PI * 0.32;
  wristPlane.position.set(0.055, 0.048, 0.052);
  wristHudGroup.add(wristPlane);

  let lastSignature = '';

  const drawArchBanner = (state: GameHUDState) => {
    const w = 1024;
    const h = 320;
    bCtx.clearRect(0, 0, w, h);

    // Architectural dark botanical slate plaque
    const bg = bCtx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#141e1a');
    bg.addColorStop(1, '#0c1310');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, w, h);

    // Brushed bronze hairline border
    bCtx.strokeStyle = 'rgba(196, 162, 101, 0.55)';
    bCtx.lineWidth = 4;
    bCtx.strokeRect(12, 12, w - 24, h - 24);

    bCtx.direction = 'rtl';
    bCtx.textAlign = 'center';

    // Stage Title
    bCtx.fillStyle = '#fde68a';
    bCtx.font = 'bold 34px "Vazirmatn", sans-serif';
    bCtx.fillText(state.stageTitleFa, w / 2, 68);

    // Stage Goal / Prompt
    if (state.stage === 2 && state.targetColor) {
      const meta = BUTTERFLY_COLORS[state.targetColor];

      // Vivid color swatch circle on right-center + clear prompt
      bCtx.fillStyle = '#e2e8f0';
      bCtx.font = '600 28px "Vazirmatn", sans-serif';
      bCtx.fillText(`فقط پروانه «${meta.labelFa}» را لمس کنید`, w / 2 + 48, 134);

      bCtx.save();
      bCtx.beginPath();
      bCtx.arc(w / 2 - 220, 124, 28, 0, Math.PI * 2);
      bCtx.fillStyle = meta.primaryHex;
      bCtx.fill();
      bCtx.lineWidth = 4;
      bCtx.strokeStyle = '#ffffff';
      bCtx.stroke();
      bCtx.restore();
    } else if (state.stage === 3) {
      const modeText =
        state.difficulty === 'easy'
          ? 'نسخه آسان: پروانه‌ها را یکی‌یکی لمس کنید'
          : 'پروانه‌های چپ و راست را هم‌زمان با دو دست لمس کنید';
      bCtx.fillStyle = '#bae6fd';
      bCtx.font = '600 28px "Vazirmatn", sans-serif';
      bCtx.fillText(modeText, w / 2, 134);
    } else {
      bCtx.fillStyle = '#d1fae5';
      bCtx.font = '600 27px "Vazirmatn", sans-serif';
      bCtx.fillText(state.stageGoalFa, w / 2, 134);
    }

    // Feedback line
    bCtx.fillStyle =
      state.feedbackTone === 'success'
        ? '#6ee7b7'
        : state.feedbackTone === 'warn'
          ? '#fda4af'
          : '#cbd5e1';
    bCtx.font = '500 24px "Vazirmatn", sans-serif';
    bCtx.fillText(state.feedbackText, w / 2, 198);

    // Bottom metrics bar
    bCtx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    bCtx.fillRect(36, 232, w - 72, 56);

    bCtx.fillStyle = '#f8fafc';
    bCtx.font = 'bold 24px "Vazirmatn", sans-serif';
    bCtx.fillText(
      `آزادشده: ${state.stageProgress} از ${state.stageTotal}   |   امتیاز: ${state.score}   |   دقت: ${state.accuracy}%`,
      w / 2,
      268,
    );

    bannerTex.needsUpdate = true;
  };

  const drawWristHud = (state: GameHUDState) => {
    const w = 384;
    const h = 200;
    wCtx.clearRect(0, 0, w, h);

    wCtx.fillStyle = 'rgba(11, 24, 21, 0.92)';
    wCtx.beginPath();
    wCtx.roundRect(4, 4, w - 8, h - 8, 22);
    wCtx.fill();

    wCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    wCtx.lineWidth = 4;
    wCtx.stroke();

    wCtx.direction = 'rtl';
    wCtx.textAlign = 'center';

    wCtx.fillStyle = '#fde68a';
    wCtx.font = 'bold 26px "Vazirmatn", sans-serif';
    wCtx.fillText(`مرحله ${state.stage} از ۳`, w / 2, 48);

    if (state.stage === 2 && state.targetColor) {
      const meta = BUTTERFLY_COLORS[state.targetColor];
      wCtx.fillStyle = meta.primaryHex;
      wCtx.beginPath();
      wCtx.arc(76, 98, 20, 0, Math.PI * 2);
      wCtx.fill();
      wCtx.strokeStyle = '#ffffff';
      wCtx.lineWidth = 3;
      wCtx.stroke();

      wCtx.fillStyle = '#ffffff';
      wCtx.font = 'bold 28px "Vazirmatn", sans-serif';
      wCtx.fillText(`رنگ: ${meta.labelFa}`, w / 2 + 24, 108);
    } else {
      wCtx.fillStyle = '#e2e8f0';
      wCtx.font = '600 24px "Vazirmatn", sans-serif';
      wCtx.fillText(`پروانه: ${state.stageProgress} / ${state.stageTotal}`, w / 2, 108);
    }

    wCtx.fillStyle = '#6ee7b7';
    wCtx.font = 'bold 24px "Vazirmatn", sans-serif';
    wCtx.fillText(`امتیاز: ${state.score}`, w / 2, 160);

    wristTex.needsUpdate = true;
  };

  return {
    archBannerGroup,
    wristHudGroup,
    updateFromState: (state: GameHUDState) => {
      const sig = `${state.phase}|${state.stage}|${state.difficulty}|${state.targetColor}|${state.stageProgress}|${state.stageTotal}|${state.score}|${state.accuracy}|${state.feedbackText}|${state.bilateralHoldingSide}`;
      if (sig === lastSignature) return;
      lastSignature = sig;
      drawArchBanner(state);
      drawWristHud(state);
    },
    dispose: () => {
      bannerTex.dispose();
      wristTex.dispose();
      frameGeo.dispose();
      frameMat.dispose();
      screenGeo.dispose();
      screenMat.dispose();
      wristGeo.dispose();
      wristMat.dispose();
    },
  };
}
