import * as THREE from 'three';
import { GardenAudioEngine } from './audio';
import { createGardenEnvironment, GardenEnvironmentController } from './environment';
import { createSpatialGardenHUD, SpatialGardenHUD } from './hud3d';
import {
  ButterflyActorModel,
  createButterflyActor,
  createFreeButterfly,
  createHandCatcher,
  FreeButterflyModel,
  HandCatcherModel,
} from './models';
import { createProceduralTextures, ProceduralTextureSet } from './textures';
import {
  BUTTERFLY_COLORS,
  ButterflyColor,
  DifficultyMode,
  EngineCallbacks,
  GameHUDState,
  ReachPreset,
  StageId,
} from './types';

interface ActiveButterflySlot {
  id: number;
  color: ButterflyColor;
  side: 'center' | 'left' | 'right';
  actor: ButterflyActorModel;
  basePos: THREE.Vector3;
  focusProgress: number;
  wobbleTimer: number;
  heldBySide: boolean;
  holdWindowTimer: number;
  bobPhase: number;
}

interface ReleasingButterfly {
  actor: ButterflyActorModel;
  color: ButterflyColor;
  elapsed: number;
  startPos: THREE.Vector3;
  driftX: number;
}

interface StageMeta {
  titleFa: string;
  goalFa: string;
  musclesFa: string;
  total: number;
}

const ALL_COLORS: ButterflyColor[] = ['blue', 'gold', 'crimson', 'emerald', 'violet'];

const STAGE_META: Record<StageId, StageMeta> = {
  1: {
    titleFa: 'حرکت اول: شکار پروانه‌ها',
    goalFa: 'پروانه گرفتار در گل را پیدا کنید، تمرکز کنید و با دست لمس نمایید',
    musclesFa: 'شانه، بازو و ساعد',
    total: 8,
  },
  2: {
    titleFa: 'حرکت دوم: انتخاب رنگ درست',
    goalFa: 'از میان پروانه‌های رنگی، فقط هم‌رنگِ رنگ اعلام‌شده را لمس کنید',
    musclesFa: 'هماهنگی چشم و دست، توجه و دقت حرکتی',
    total: 6,
  },
  3: {
    titleFa: 'حرکت سوم: حرکت دو دست',
    goalFa: 'هر دو پروانه راست و چپ را هم‌زمان با دو دست لمس کنید',
    musclesFa: 'هماهنگی دوطرفه اندام فوقانی و کنترل حرکتی',
    total: 5,
  },
};

function detectSoftwareWebGL(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (!ext) return false;
    const raw = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
    return /SwiftShader|llvmpipe|Software Rasterizer|Mesa OffScreen/i.test(raw);
  } catch {
    return false;
  }
}

export class ButterflyVRGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private playerRig: THREE.Group;

  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private env: GardenEnvironmentController;
  private spatialHud: SpatialGardenHUD;
  private audio = new GardenAudioEngine();

  private leftController: THREE.XRTargetRaySpace;
  private rightController: THREE.XRTargetRaySpace;
  private leftHandModel: HandCatcherModel;
  private rightHandModel: HandCatcherModel;
  private leftInputSource: XRInputSource | null = null;
  private rightInputSource: XRInputSource | null = null;
  private leftTriggerDown = false;
  private rightTriggerDown = false;

  // Bilateral glowing tether line for Stage 3
  private bilateralLine: THREE.Line;
  private bilateralLineMat: THREE.LineBasicMaterial;

  // Game State
  private stage: StageId = 1;
  private difficulty: DifficultyMode = 'standard';
  private reachPreset: ReachPreset = 'normal';
  private phase: GameHUDState['phase'] = 'ready';
  private targetColor: ButterflyColor | null = null;
  private stageProgress = 0;
  private totalFreed = 0;
  private score = 0;
  private attempts = 0;
  private hits = 0;
  private mistakes = 0;
  private feedbackText = 'برای شروع درمان و آزادسازی پروانه‌ها دکمه شروع را بزنید';
  private feedbackTone: GameHUDState['feedbackTone'] = 'neutral';

  private xrSupported: boolean | null = null;
  private xrPresenting = false;
  private nextSlotId = 1;
  private stage3AlternatingSide: 'left' | 'right' = 'left';

  private activeSlots: ActiveButterflySlot[] = [];
  private releasingList: ReleasingButterfly[] = [];
  private freeFlock: FreeButterflyModel[] = [];

  // Desktop interaction & camera look state
  private pointerNdc = new THREE.Vector2(0, 0);
  private pointerActive = false;
  private pointerClickQueued = false;
  private keyLeftReach = false;
  private keyRightReach = false;
  private yaw = 0;
  private pitch = 0.02;
  private keysPressed = new Set<string>();

  // Loop & Reusable Math Scratchpads (zero per-frame GC)
  private disposed = false;
  private rafId = 0;
  private timerId = 0;
  private lastTimeMs = 0;
  private elapsed = 0;

  private _raycaster = new THREE.Raycaster();
  private _vLeft = new THREE.Vector3();
  private _vRight = new THREE.Vector3();
  private _vTarget = new THREE.Vector3();
  private _vRayOrigin = new THREE.Vector3();
  private _vRayDir = new THREE.Vector3();
  private _mRot = new THREE.Matrix4();
  private _lastFocusTickAt = 0;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.isSoftwareGl = detectSoftwareWebGL(this.renderer);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : 2));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.96;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.xr.enabled = true;
    this.renderer.xr.setReferenceSpaceType('local-floor');
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.playerRig = new THREE.Group();
    this.playerRig.position.set(0, 0, 0.35);
    this.scene.add(this.playerRig);

    this.camera = new THREE.PerspectiveCamera(
      65,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.08,
      140,
    );
    this.camera.position.set(0, 1.56, 0);
    this.playerRig.add(this.camera);

    // Procedural Textures, Sunlit Botanical Garden, & Spatial 3D HUD
    this.textures = createProceduralTextures(this.renderer);
    this.env = createGardenEnvironment(this.scene, this.renderer, this.textures, this.isSoftwareGl);
    this.spatialHud = createSpatialGardenHUD();
    this.env.bannerMount.add(this.spatialHud.archBannerGroup);

    // Quest 2 Motion Controllers & Botanical Light-Catchers
    this.leftController = this.renderer.xr.getController(0);
    this.rightController = this.renderer.xr.getController(1);
    this.playerRig.add(this.leftController, this.rightController);

    this.leftHandModel = createHandCatcher('left', this.isSoftwareGl);
    this.rightHandModel = createHandCatcher('right', this.isSoftwareGl);

    // Default desktop/pre-connect placement until XR handedness reports
    this.leftController.add(this.leftHandModel.root);
    this.leftController.add(this.spatialHud.wristHudGroup);
    this.rightController.add(this.rightHandModel.root);

    this.bindControllerEvents(this.leftController, 0);
    this.bindControllerEvents(this.rightController, 1);

    // Stage 3 Bilateral Energy Link Line
    const linkGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-0.5, 1.4, -0.7),
      new THREE.Vector3(0.5, 1.4, -0.7),
    ]);
    this.bilateralLineMat = new THREE.LineBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.72,
    });
    this.bilateralLine = new THREE.Line(linkGeo, this.bilateralLineMat);
    this.bilateralLine.visible = false;
    this.scene.add(this.bilateralLine);

    // Seed initial ambient butterflies orbiting the garden
    for (let i = 0; i < 6; i++) {
      this.spawnFreeFlockButterfly(ALL_COLORS[i % ALL_COLORS.length]);
    }

    // Bind Window / DOM / XR listeners
    this.bindDomListeners();
    void this.checkXrSupport();

    // Display a showcase butterfly on Ready screen so garden feels alive immediately
    this.spawnShowcasePreview();
    this.emitState();
    this.startLoop();
  }

  private bindControllerEvents(ctrl: THREE.XRTargetRaySpace, slotIndex: number): void {
    ctrl.addEventListener('connected', (event) => {
      const data = event.data as XRInputSource;
      const handedness = data?.handedness || (slotIndex === 0 ? 'left' : 'right');
      ctrl.clear();
      if (handedness === 'left') {
        this.leftInputSource = data;
        ctrl.add(this.leftHandModel.root);
        ctrl.add(this.spatialHud.wristHudGroup);
      } else {
        this.rightInputSource = data;
        ctrl.add(this.rightHandModel.root);
      }
    });

    ctrl.addEventListener('disconnected', () => {
      if (ctrl === this.leftController) {
        this.leftInputSource = null;
      } else {
        this.rightInputSource = null;
      }
    });

    ctrl.addEventListener('selectstart', () => {
      this.audio.unlock();
      if (this.isCtrlLeft(ctrl)) {
        this.leftTriggerDown = true;
      } else {
        this.rightTriggerDown = true;
      }
      if (this.phase === 'ready') {
        this.startStage(1);
      } else if (this.phase === 'stage_complete') {
        this.advanceToNextStage();
      } else if (this.phase === 'completed') {
        this.startStage(1);
      }
    });

    ctrl.addEventListener('selectend', () => {
      if (this.isCtrlLeft(ctrl)) {
        this.leftTriggerDown = false;
      } else {
        this.rightTriggerDown = false;
      }
    });
  }

  private isCtrlLeft(ctrl: THREE.XRTargetRaySpace): boolean {
    return ctrl.children.includes(this.leftHandModel.root);
  }

  private bindDomListeners(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.onPointerMove);
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);

    this.renderer.xr.addEventListener('sessionstart', this.onXrSessionStart);
    this.renderer.xr.addEventListener('sessionend', this.onXrSessionEnd);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    this.stopLoop();
  };

  private onContextRestored = (): void => {
    if (!this.disposed) {
      this.startLoop();
    }
  };

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth;
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerActive = true;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.pointerActive = true;
    this.pointerClickQueued = true;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.keysPressed.add(e.code);
    if (e.code === 'KeyQ') this.keyLeftReach = true;
    if (e.code === 'KeyE') this.keyRightReach = true;
    if (e.code === 'Digit1') this.startStage(1);
    if (e.code === 'Digit2') this.startStage(2);
    if (e.code === 'Digit3') this.startStage(3);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
    if (e.code === 'KeyQ') this.keyLeftReach = false;
    if (e.code === 'KeyE') this.keyRightReach = false;
  };

  private onXrSessionStart = (): void => {
    this.xrPresenting = true;
    this.playerRig.position.set(0, 0, 0.35);
    this.stopLoop();
    this.startLoop();
    this.emitState();
  };

  private onXrSessionEnd = (): void => {
    this.xrPresenting = false;
    this.stopLoop();
    this.startLoop();
    this.emitState();
  };

  private async checkXrSupport(): Promise<void> {
    if (!('xr' in navigator) || !navigator.xr) {
      this.xrSupported = false;
      this.emitState();
      return;
    }
    try {
      this.xrSupported = await navigator.xr.isSessionSupported('immersive-vr');
    } catch {
      this.xrSupported = false;
    }
    this.emitState();
  }

  public async enterVR(): Promise<void> {
    this.audio.unlock();
    if (!('xr' in navigator) || !navigator.xr) {
      this.callbacks.onXrError('مرورگر فعلی از WebXR پشتیبانی نمی‌کند. این بازی را در مرورگر Meta Quest باز کنید.');
      return;
    }
    try {
      const supported = await navigator.xr.isSessionSupported('immersive-vr');
      if (!supported) {
        this.callbacks.onXrError('هدست VR متصل شناسایی نشد. برای تست دسکتاپ با ماوس روی پروانه‌ها کلیک کنید.');
        return;
      }
      const session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'],
      });
      await this.renderer.xr.setSession(session);
      if (this.phase === 'ready') {
        this.startStage(1);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'خطا در شروع جلسه واقعیت مجازی';
      this.callbacks.onXrError(`عدم امکان ورود به VR: ${msg}`);
    }
  }

  // Public Controls called from React HUD
  public startGame(): void {
    this.audio.unlock();
    this.score = 0;
    this.totalFreed = 0;
    this.attempts = 0;
    this.hits = 0;
    this.mistakes = 0;
    this.startStage(1);
  }

  public startStage(stageId: StageId): void {
    this.audio.unlock();
    this.stage = stageId;
    this.stageProgress = 0;
    this.phase = 'playing';
    this.targetColor = null;
    this.stage3AlternatingSide = 'left';
    this.clearActiveSlots();

    const meta = STAGE_META[stageId];
    this.feedbackText =
      stageId === 3 && this.difficulty === 'easy'
        ? 'نسخه آسان فعال است: پروانه‌ها را یکی‌یکی لمس کنید'
        : meta.goalFa;
    this.feedbackTone = 'neutral';

    this.spawnNextStageWave();
    this.emitState();
  }

  public advanceToNextStage(): void {
    if (this.stage === 1) {
      this.startStage(2);
    } else if (this.stage === 2) {
      this.startStage(3);
    } else {
      this.startGame();
    }
  }

  public setDifficulty(mode: DifficultyMode): void {
    this.difficulty = mode;
    if (this.stage === 3 && this.phase === 'playing') {
      this.startStage(3);
    } else {
      this.emitState();
    }
  }

  public setReachPreset(preset: ReachPreset): void {
    this.reachPreset = preset;
    if (this.phase === 'playing') {
      this.startStage(this.stage);
    } else {
      this.emitState();
    }
  }

  public toggleAudio(): void {
    this.audio.unlock();
    this.audio.setEnabled(!this.audio.isEnabled());
    this.emitState();
  }

  // Reach Coordinate Computation (Ergonomic Meta Quest 2 Upper-Limb Rehab Arc)
  private getReachMetrics(): { yBase: number; ySpan: number; xSpan: number; zDist: number } {
    switch (this.reachPreset) {
      case 'wide':
        return { yBase: 1.38, ySpan: 0.42, xSpan: 0.78, zDist: -0.78 };
      case 'seated':
        return { yBase: 1.08, ySpan: 0.28, xSpan: 0.56, zDist: -0.66 };
      case 'normal':
      default:
        return { yBase: 1.36, ySpan: 0.34, xSpan: 0.64, zDist: -0.74 };
    }
  }

  private getStageTotal(): number {
    if (this.stage === 3 && this.difficulty === 'easy') return 8;
    return STAGE_META[this.stage].total;
  }

  private spawnShowcasePreview(): void {
    this.clearActiveSlots();
    const { yBase } = this.getReachMetrics();
    this.addButterflySlot('blue', new THREE.Vector3(-0.42, yBase + 0.08, -0.78), 'left');
    this.addButterflySlot('gold', new THREE.Vector3(0.42, yBase + 0.08, -0.78), 'right');
  }

  private spawnNextStageWave(): void {
    this.clearActiveSlots();
    const { yBase, ySpan, xSpan, zDist } = this.getReachMetrics();

    if (this.stage === 1) {
      // Stage 1: Varied 3D FOV arcs targeting shoulder, upper arm, forearm
      const pattern: Array<[number, number, number]> = [
        [0, yBase + ySpan * 0.45, zDist],
        [-xSpan * 0.75, yBase + ySpan * 0.65, zDist + 0.05],
        [xSpan * 0.75, yBase + ySpan * 0.65, zDist + 0.05],
        [-xSpan, yBase, zDist + 0.08],
        [xSpan, yBase, zDist + 0.08],
        [-xSpan * 0.55, yBase - ySpan * 0.55, zDist + 0.1],
        [xSpan * 0.55, yBase - ySpan * 0.55, zDist + 0.1],
        [0, yBase + ySpan * 0.85, zDist - 0.06],
      ];
      const idx = this.stageProgress % pattern.length;
      const [px, py, pz] = pattern[idx];
      const col = ALL_COLORS[this.stageProgress % ALL_COLORS.length];
      this.addButterflySlot(col, new THREE.Vector3(px, py, pz), 'center');
      this.bilateralLine.visible = false;
      return;
    }

    if (this.stage === 2) {
      // Stage 2: Target color + distractors
      const shuffled = [...ALL_COLORS].sort(() => Math.random() - 0.5);
      const count = 4;
      const chosen = shuffled.slice(0, count);
      const target = chosen[Math.floor(Math.random() * chosen.length)];
      this.targetColor = target;
      const colorFa = BUTTERFLY_COLORS[target].labelFa;
      this.feedbackText = `رنگ اعلام‌شده: «${colorFa}» — فقط پروانه ${colorFa} را لمس کنید`;
      this.feedbackTone = 'neutral';

      const xPositions = [-xSpan * 0.92, -xSpan * 0.32, xSpan * 0.32, xSpan * 0.92];
      chosen.forEach((col, i) => {
        const yOff = (i % 2 === 0 ? 1 : -1) * ySpan * 0.32;
        this.addButterflySlot(
          col,
          new THREE.Vector3(xPositions[i], yBase + yOff, zDist - (i === 1 || i === 2 ? 0.08 : 0)),
          'center',
        );
      });
      this.bilateralLine.visible = false;
      return;
    }

    // Stage 3: Bilateral two-hand coordination (Standard = simultaneous L+R, Easy = alternating 1-by-1)
    if (this.difficulty === 'easy') {
      const side = this.stage3AlternatingSide;
      this.stage3AlternatingSide = side === 'left' ? 'right' : 'left';
      const x = side === 'left' ? -xSpan * 0.82 : xSpan * 0.82;
      const col = side === 'left' ? 'blue' : 'gold';
      this.addButterflySlot(col, new THREE.Vector3(x, yBase + (Math.random() - 0.5) * ySpan * 0.5, zDist), side);
      this.bilateralLine.visible = false;
      this.feedbackText =
        side === 'left'
          ? 'نسخه آسان: پروانه سمت چپ را لمس کنید'
          : 'نسخه آسان: پروانه سمت راست را لمس کنید';
      this.feedbackTone = 'neutral';
    } else {
      const yOff = (Math.random() - 0.35) * ySpan * 0.65;
      const leftPos = new THREE.Vector3(-xSpan * 0.84, yBase + yOff, zDist);
      const rightPos = new THREE.Vector3(xSpan * 0.84, yBase + yOff, zDist);
      this.addButterflySlot('blue', leftPos, 'left');
      this.addButterflySlot('gold', rightPos, 'right');

      const posAttr = this.bilateralLine.geometry.attributes.position as THREE.BufferAttribute;
      posAttr.setXYZ(0, leftPos.x, leftPos.y + 0.03, leftPos.z);
      posAttr.setXYZ(1, rightPos.x, rightPos.y + 0.03, rightPos.z);
      posAttr.needsUpdate = true;
      this.bilateralLine.visible = true;
      this.feedbackText = 'پروانه‌های چپ و راست را هم‌زمان با هر دو دست لمس کنید';
      this.feedbackTone = 'neutral';
    }
  }

  private addButterflySlot(
    color: ButterflyColor,
    worldPos: THREE.Vector3,
    side: 'center' | 'left' | 'right',
  ): void {
    const actor = createButterflyActor(color, this.textures, this.isSoftwareGl);
    actor.root.position.copy(worldPos);
    // Slightly tilt toward player
    actor.root.lookAt(this.playerRig.position.x, worldPos.y - 0.1, this.playerRig.position.z + 0.5);
    this.scene.add(actor.root);

    if (side === 'left') actor.setSideHighlight(true, 0x38bdf8);
    if (side === 'right') actor.setSideHighlight(true, 0xfbbf24);

    this.activeSlots.push({
      id: this.nextSlotId++,
      color,
      side,
      actor,
      basePos: worldPos.clone(),
      focusProgress: 0,
      wobbleTimer: 0,
      heldBySide: false,
      holdWindowTimer: 0,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private clearActiveSlots(): void {
    this.activeSlots.forEach((slot) => {
      this.scene.remove(slot.actor.root);
      slot.actor.dispose();
    });
    this.activeSlots = [];
    this.bilateralLine.visible = false;
  }

  private spawnFreeFlockButterfly(color: ButterflyColor, origin?: THREE.Vector3): void {
    if (this.freeFlock.length >= 24) {
      const oldest = this.freeFlock.shift();
      if (oldest) {
        this.scene.remove(oldest.root);
        oldest.dispose();
      }
    }
    const model = createFreeButterfly(color, this.textures);
    if (origin) {
      model.root.position.copy(origin);
    }
    this.scene.add(model.root);
    this.freeFlock.push(model);
  }

  private pulseHaptic(hand: 'left' | 'right' | 'both', intensity: number, durationMs: number): void {
    const tryPulse = (src: XRInputSource | null) => {
      const gp = src?.gamepad;
      const act = gp?.hapticActuators?.[0];
      if (act && typeof act.pulse === 'function') {
        void act.pulse(intensity, durationMs).catch(() => {});
      }
    };
    if (hand === 'left' || hand === 'both') tryPulse(this.leftInputSource);
    if (hand === 'right' || hand === 'both') tryPulse(this.rightInputSource);
  }

  private completeSlotRelease(slot: ActiveButterflySlot): void {
    this.scene.remove(slot.actor.root);
    this.releasingList.push({
      actor: slot.actor,
      color: slot.color,
      elapsed: 0,
      startPos: slot.actor.root.position.clone(),
      driftX: (Math.random() - 0.5) * 0.9,
    });
    this.scene.add(slot.actor.root);
  }

  private handleButterflyTriggered(slot: ActiveButterflySlot, handSide: 'left' | 'right'): void {
    if (this.phase !== 'playing') return;

    // Stage 2: Color validation
    if (this.stage === 2 && this.targetColor && slot.color !== this.targetColor) {
      this.attempts++;
      this.mistakes++;
      slot.wobbleTimer = 0.55;
      slot.focusProgress = 0;
      const targetFa = BUTTERFLY_COLORS[this.targetColor].labelFa;
      const pickedFa = BUTTERFLY_COLORS[slot.color].labelFa;
      this.feedbackText = `پروانه ${pickedFa} اشتباه بود! دنبال پروانه «${targetFa}» بگردید`;
      this.feedbackTone = 'warn';
      this.audio.playWrongColor();
      this.pulseHaptic(handSide, 0.35, 80);
      this.emitState();
      return;
    }

    // Stage 3 Standard: Simultaneous Two-Hand Bilateral Sync
    if (this.stage === 3 && this.difficulty === 'standard') {
      if (!slot.heldBySide) {
        slot.heldBySide = true;
        slot.holdWindowTimer = this.xrPresenting ? 1.35 : 1.85;
        this.audio.playFocusTick();
        this.pulseHaptic(slot.side === 'left' ? 'left' : 'right', 0.45, 75);
      }

      const leftSlot = this.activeSlots.find((s) => s.side === 'left');
      const rightSlot = this.activeSlots.find((s) => s.side === 'right');

      if (leftSlot && rightSlot && leftSlot.heldBySide && rightSlot.heldBySide) {
        this.attempts += 2;
        this.hits += 2;
        this.stageProgress += 1;
        this.totalFreed += 2;
        this.score += 180;
        this.feedbackText = 'عالی! هماهنگی دو دست کامل شد و هر دو پروانه آزاد شدند';
        this.feedbackTone = 'success';
        this.audio.playBilateralSync();
        this.pulseHaptic('both', 0.85, 140);

        this.completeSlotRelease(leftSlot);
        this.completeSlotRelease(rightSlot);
        this.activeSlots = [];
        this.bilateralLine.visible = false;
        this.advanceAfterWaveClear();
      } else {
        this.feedbackText =
          slot.side === 'left'
            ? 'دست چپ آماده است! حالا با دست راست پروانه راست را لمس کنید'
            : 'دست راست آماده است! حالا با دست چپ پروانه چپ را لمس کنید';
        this.feedbackTone = 'neutral';
        this.emitState();
      }
      return;
    }

    // Stage 1, Stage 2 (correct color), or Stage 3 Easy (sequential)
    this.attempts++;
    this.hits++;
    this.stageProgress += 1;
    this.totalFreed += 1;
    this.score += this.stage === 2 ? 140 : 110;
    const colFa = BUTTERFLY_COLORS[slot.color].labelFa;
    this.feedbackText = `آفرین! پروانه ${colFa} آزاد شد و به باغ پیوست`;
    this.feedbackTone = 'success';

    const pan = THREE.MathUtils.clamp(slot.basePos.x, -0.8, 0.8);
    this.audio.playButterflyFree(pan, this.stageProgress);
    this.pulseHaptic(handSide, 0.72, 110);

    // Clear all slots in round (for Stage 2 distractors or single-slot stages)
    this.activeSlots.forEach((other) => {
      if (other.id === slot.id) {
        this.completeSlotRelease(other);
      } else {
        this.scene.remove(other.actor.root);
        other.actor.dispose();
      }
    });
    this.activeSlots = [];
    this.advanceAfterWaveClear();
  }

  private advanceAfterWaveClear(): void {
    const total = this.getStageTotal();
    if (this.stageProgress >= total) {
      this.audio.playStageClear();
      if (this.stage === 3) {
        this.phase = 'completed';
        this.feedbackText = 'تبریک! تمام پروانه‌های باغ با موفقیت آزاد شدند';
      } else {
        this.phase = 'stage_complete';
        this.feedbackText = `مرحله ${this.stage} با موفقیت تکمیل شد! آماده حرکت بعدی هستید`;
      }
      this.feedbackTone = 'success';
      this.emitState();
    } else {
      this.spawnNextStageWave();
      this.emitState();
    }
  }

  private updateFrame(dt: number): void {
    this.elapsed += dt;
    this.env.update(this.elapsed, dt);

    // Desktop gentle camera look / keyboard lean
    if (!this.xrPresenting) {
      const lookSpeed = 1.45 * dt;
      if (this.keysPressed.has('ArrowLeft') || this.keysPressed.has('KeyA')) this.yaw += lookSpeed;
      if (this.keysPressed.has('ArrowRight') || this.keysPressed.has('KeyD')) this.yaw -= lookSpeed;
      if (this.keysPressed.has('ArrowUp') || this.keysPressed.has('KeyW')) this.pitch += lookSpeed * 0.6;
      if (this.keysPressed.has('ArrowDown') || this.keysPressed.has('KeyS')) this.pitch -= lookSpeed * 0.6;
      this.yaw = THREE.MathUtils.clamp(this.yaw, -0.95, 0.95);
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.45, 0.55);
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;

      // Position non-VR desktop light-catchers slightly below shoulder view
      this.leftController.position.set(-0.28, 1.18, -0.35);
      this.rightController.position.set(0.28, 1.18, -0.35);
    }

    // Read XR controller tip positions
    this.leftHandModel.tipAnchor.getWorldPosition(this._vLeft);
    this.rightHandModel.tipAnchor.getWorldPosition(this._vRight);

    let leftNear = 0;
    let rightNear = 0;

    // Desktop cursor raycast
    let rayHoverSlot: ActiveButterflySlot | null = null;
    if (!this.xrPresenting && this.pointerActive) {
      this._raycaster.setFromCamera(this.pointerNdc, this.camera);
      for (const slot of this.activeSlots) {
        const d = this._raycaster.ray.distanceToPoint(slot.actor.root.position);
        if (d < 0.25) {
          rayHoverSlot = slot;
          break;
        }
      }
    }

    // Update active trapped butterflies
    const snapshot = [...this.activeSlots];
    for (const slot of snapshot) {
      // Natural idle wing flutter & blossom hover
      const flutterSpeed = slot.wobbleTimer > 0 ? 22 : 7.5;
      const wingAngle = 0.28 + Math.sin(this.elapsed * flutterSpeed + slot.bobPhase) * 0.36;
      slot.actor.setWingAngle(wingAngle);

      const bobY = Math.sin(this.elapsed * 2.1 + slot.bobPhase) * 0.025;
      const wobbleX = slot.wobbleTimer > 0 ? Math.sin(this.elapsed * 42) * 0.04 : 0;
      if (slot.wobbleTimer > 0) {
        slot.wobbleTimer = Math.max(0, slot.wobbleTimer - dt);
      }
      slot.actor.root.position.set(slot.basePos.x + wobbleX, slot.basePos.y + bobY, slot.basePos.z);

      // Decay bilateral hold window if player hasn't reached the second side yet
      if (slot.heldBySide && slot.holdWindowTimer > 0) {
        slot.holdWindowTimer -= dt;
        if (slot.holdWindowTimer <= 0) {
          slot.heldBySide = false;
        }
      }

      if (this.phase !== 'playing') continue;

      let touchedByHand: 'left' | 'right' | null = null;
      let fillRate = 0;

      // 1) Physical Quest 2 Hand Reach Proximity (primary rehab mechanic)
      if (this.xrPresenting) {
        const dLeft = this._vLeft.distanceTo(slot.actor.root.position);
        const dRight = this._vRight.distanceTo(slot.actor.root.position);
        const allowLeft = slot.side !== 'right' || this.difficulty === 'easy';
        const allowRight = slot.side !== 'left' || this.difficulty === 'easy';

        if (allowLeft && dLeft < 0.28) {
          leftNear = Math.max(leftNear, 1 - dLeft / 0.28);
          touchedByHand = 'left';
          fillRate = this.leftTriggerDown ? 7.5 : 3.6; // ~0.27s dwell or instant trigger
        } else if (allowRight && dRight < 0.28) {
          rightNear = Math.max(rightNear, 1 - dRight / 0.28);
          touchedByHand = 'right';
          fillRate = this.rightTriggerDown ? 7.5 : 3.6;
        } else {
          // 2) Accessible Ray-Assist Aim + Trigger for seated/limited ROM
          const checkRay = (ctrl: THREE.XRTargetRaySpace, hand: 'left' | 'right', trigDown: boolean) => {
            if (hand === 'left' && !allowLeft) return false;
            if (hand === 'right' && !allowRight) return false;
            ctrl.getWorldPosition(this._vRayOrigin);
            this._mRot.extractRotation(ctrl.matrixWorld);
            this._vRayDir.set(0, 0, -1).applyMatrix4(this._mRot).normalize();
            this._vTarget.copy(slot.actor.root.position).sub(this._vRayOrigin);
            const proj = this._vTarget.dot(this._vRayDir);
            if (proj > 0.15 && proj < 2.2) {
              const perpDist = this._vTarget.addScaledVector(this._vRayDir, -proj).length();
              if (perpDist < 0.2) {
                touchedByHand = hand;
                fillRate = trigDown ? 8.0 : 1.75;
                return true;
              }
            }
            return false;
          };
          if (!checkRay(this.rightController, 'right', this.rightTriggerDown)) {
            checkRay(this.leftController, 'left', this.leftTriggerDown);
          }
        }
      } else {
        // Desktop testing (Mouse hover/click + Q for Left / E for Right)
        if (this.keyLeftReach && slot.side === 'left') {
          touchedByHand = 'left';
          fillRate = 6.5;
        } else if (this.keyRightReach && slot.side === 'right') {
          touchedByHand = 'right';
          fillRate = 6.5;
        } else if (rayHoverSlot === slot) {
          touchedByHand = slot.side === 'left' ? 'left' : 'right';
          fillRate = this.pointerClickQueued ? 18 : 2.1;
        }
      }

      if (touchedByHand && fillRate > 0) {
        const prev = slot.focusProgress;
        slot.focusProgress = Math.min(1, slot.focusProgress + fillRate * dt);
        if (prev < 0.2 && slot.focusProgress >= 0.2 && this.elapsed - this._lastFocusTickAt > 0.25) {
          this._lastFocusTickAt = this.elapsed;
          this.audio.playFocusTick();
        }
        if (slot.focusProgress >= 1) {
          this.handleButterflyTriggered(slot, touchedByHand);
        }
      } else if (!slot.heldBySide) {
        slot.focusProgress = Math.max(0, slot.focusProgress - dt * 2.2);
      }

      slot.actor.setFocusProgress(slot.heldBySide ? 1 : slot.focusProgress);
    }

    this.pointerClickQueued = false;

    this.leftHandModel.setActiveState(
      leftNear,
      this.activeSlots.some((s) => s.side === 'left' && s.heldBySide),
    );
    this.rightHandModel.setActiveState(
      rightNear,
      this.activeSlots.some((s) => s.side === 'right' && s.heldBySide),
    );

    // Animate Blooming Cocoons & Spiraling Freed Butterflies
    for (let i = this.releasingList.length - 1; i >= 0; i--) {
      const rel = this.releasingList[i];
      rel.elapsed += dt;
      const t = rel.elapsed;
      const bloomP = Math.min(1, t / 0.42);
      rel.actor.setBloomProgress(bloomP);
      rel.actor.setWingAngle(0.2 + Math.sin(t * 24) * 0.72);
      rel.actor.stemGroup.scale.setScalar(Math.max(0.01, 1 - Math.max(0, t - 0.5) * 0.85));

      const lift = Math.max(0, t - 0.18);
      rel.actor.butterflyGroup.position.set(
        Math.sin(lift * 4.5) * 0.22 + rel.driftX * lift * 0.4,
        0.04 + lift * 1.45,
        -lift * 0.75,
      );

      if (t >= 1.55) {
        const worldOrigin = rel.startPos.clone().add(rel.actor.butterflyGroup.position);
        this.scene.remove(rel.actor.root);
        rel.actor.dispose();
        this.releasingList.splice(i, 1);
        this.spawnFreeFlockButterfly(rel.color, worldOrigin);
      }
    }

    // Animate Free-Flying Butterfly Flock orbiting the Sanctuary Garden
    for (const fb of this.freeFlock) {
      fb.orbitAngle += fb.orbitSpeed * dt;
      const x = Math.cos(fb.orbitAngle) * fb.orbitRadius;
      const z = Math.sin(fb.orbitAngle) * fb.orbitRadius - 1.2;
      const y = fb.baseY + Math.sin(this.elapsed * 1.8 + fb.flapPhase) * 0.26;
      fb.root.position.set(x, y, z);
      fb.root.rotation.y = -fb.orbitAngle;

      const flap = Math.sin(this.elapsed * 14 + fb.flapPhase) * 0.78;
      fb.leftWing.rotation.z = -flap;
      fb.rightWing.rotation.z = flap;
    }
  }

  private emitState(): void {
    const meta = STAGE_META[this.stage];
    const accuracy = this.attempts > 0 ? Math.round((this.hits / this.attempts) * 100) : 100;
    const leftHeld = this.activeSlots.some((s) => s.side === 'left' && s.heldBySide);
    const rightHeld = this.activeSlots.some((s) => s.side === 'right' && s.heldBySide);
    const bilateralHoldingSide: GameHUDState['bilateralHoldingSide'] =
      leftHeld && rightHeld ? 'both' : leftHeld ? 'left' : rightHeld ? 'right' : 'none';

    const state: GameHUDState = {
      phase: this.phase,
      stage: this.stage,
      stageTitleFa: meta.titleFa,
      stageGoalFa: meta.goalFa,
      targetMusclesFa: meta.musclesFa,
      difficulty: this.difficulty,
      reachPreset: this.reachPreset,
      targetColor: this.targetColor,
      stageProgress: this.stageProgress,
      stageTotal: this.getStageTotal(),
      totalFreed: this.totalFreed,
      score: this.score,
      mistakes: this.mistakes,
      accuracy,
      bilateralHoldingSide,
      xrSupported: this.xrSupported,
      xrPresenting: this.xrPresenting,
      audioEnabled: this.audio.isEnabled(),
      feedbackText: this.feedbackText,
      feedbackTone: this.feedbackTone,
    };

    this.spatialHud.updateFromState(state);
    this.callbacks.onStateChange(state);
  }

  private startLoop(): void {
    this.lastTimeMs = performance.now();
    if (!this.isSoftwareGl || this.xrPresenting) {
      this.renderer.setAnimationLoop((timeMs) => {
        if (this.disposed) return;
        const dt = Math.min(0.05, Math.max(0.001, (timeMs - this.lastTimeMs) / 1000));
        this.lastTimeMs = timeMs;
        this.updateFrame(dt);
        this.renderer.render(this.scene, this.camera);
      });
    } else {
      const tick = () => {
        if (this.disposed) return;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
        this.lastTimeMs = now;
        this.updateFrame(dt);
        this.renderer.render(this.scene, this.camera);
        this.rafId = requestAnimationFrame(() => {
          this.timerId = window.setTimeout(tick, 16);
        });
      };
      this.rafId = requestAnimationFrame(tick);
    }
  }

  private stopLoop(): void {
    this.renderer.setAnimationLoop(null);
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = 0;
    }
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.onPointerMove);
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    this.renderer.xr.removeEventListener('sessionstart', this.onXrSessionStart);
    this.renderer.xr.removeEventListener('sessionend', this.onXrSessionEnd);

    this.clearActiveSlots();
    this.releasingList.forEach((r) => {
      this.scene.remove(r.actor.root);
      r.actor.dispose();
    });
    this.releasingList = [];
    this.freeFlock.forEach((f) => {
      this.scene.remove(f.root);
      f.dispose();
    });
    this.freeFlock = [];

    this.bilateralLine.geometry.dispose();
    this.bilateralLineMat.dispose();
    this.spatialHud.dispose();
    this.env.dispose();
    this.textures.disposeAll();
    this.audio.dispose();

    this.renderer.dispose();
    if (dom.parentElement) {
      dom.parentElement.removeChild(dom);
    }
  }
}
