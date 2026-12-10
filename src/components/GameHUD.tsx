import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Glasses,
  Hand,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import {
  BUTTERFLY_COLORS,
  DifficultyMode,
  GameHUDState,
  ReachPreset,
  StageId,
} from '../vr/types';

interface GameHUDProps {
  state: GameHUDState;
  xrError: string | null;
  onDismissError: () => void;
  onStartGame: () => void;
  onSelectStage: (stage: StageId) => void;
  onNextStage: () => void;
  onEnterVR: () => void;
  onSetDifficulty: (mode: DifficultyMode) => void;
  onSetReachPreset: (preset: ReachPreset) => void;
  onToggleAudio: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  state,
  xrError,
  onDismissError,
  onStartGame,
  onSelectStage,
  onNextStage,
  onEnterVR,
  onSetDifficulty,
  onSetReachPreset,
  onToggleAudio,
}) => {
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [installNotice, setInstallNotice] = useState<string | null>(null);

  const { isInstallable, isInstalled, swReady, install } = usePWAInstall();
  const isOnline = useOnlineStatus();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH') {
        setDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const handleInstallInVR = async () => {
    if (isInstalled) {
      setInstallNotice('این برنامه هم‌اکنون در لیست برنامه‌های VR نصب شده است و بدون اتصال به کامپیوتر اجرا می‌شود.');
      return;
    }

    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        setInstallNotice('باغ پروانه‌ها در لیست برنامه‌های VR نصب شد! از این پس می‌توانید مستقیماً روی آیکون آن بزنید.');
      }
      return;
    }

    const isLocalhost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (isLocalhost) {
      setInstallNotice(
        'در مرورگر Meta Quest آیکون «Install» در نوار آدرس بالای صفحه را بزنید تا آیکون بازی به App Library اضافه شود. نکته: برای اجرای همیشگی بدون اتصال کابل به کامپیوتر، بازی باید از یک آدرس HTTPS نصب شود یا نسخه APK آن را روی هدست نصب کنید.',
      );
      return;
    }

    setInstallNotice(
      swReady
        ? 'در منوی مرورگر Meta Quest گزینه «Install App» (نصب برنامه) را بزنید تا آیکون باغ پروانه‌ها در لیست برنامه‌های VR قرار گیرد و آفلاین اجرا شود.'
        : 'در حال آماده‌سازی حافظه آفلاین... چند لحظه صبر کنید و سپس گزینه Install در مرورگر کوئست را بزنید.',
    );
  };

  const targetMeta = state.targetColor ? BUTTERFLY_COLORS[state.targetColor] : null;

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-5">
      {/* Top Bar: Minimal Botanical Slate Telemetry */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200/15 bg-[#0d1915]/90 px-4 py-2.5 text-sm shadow-lg">
        <div className="flex items-center gap-3">
          <Sparkles className="h-5 w-5 text-amber-300 shrink-0" />
          <div className="flex items-center gap-2 whitespace-nowrap">
            <span className="font-bold tracking-tight text-[#f4f1ea]">باغ پروانه‌ها</span>
            <span className="text-emerald-600" aria-hidden="true">·</span>
            <span className="text-xs text-emerald-100/80">توانبخشی اندام فوقانی Meta Quest 2</span>
          </div>
        </div>

        {/* Live Telemetry Metrics */}
        <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-emerald-200/70">مرحله:</span>
            <span className="font-mono-num font-bold text-amber-300">{state.stage}/3</span>
          </div>
          <span className="text-emerald-700" aria-hidden="true">/</span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-emerald-200/70">پروانه:</span>
            <span className="font-mono-num font-bold text-emerald-300">
              {state.stageProgress}/{state.stageTotal}
            </span>
          </div>
          <span className="text-emerald-700" aria-hidden="true">/</span>
          <div className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-emerald-200/70">امتیاز:</span>
            <span className="font-mono-num font-bold text-amber-300">{state.score}</span>
          </div>
          <span className="hidden md:inline text-emerald-700" aria-hidden="true">/</span>
          <div className="hidden md:flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-emerald-200/70">دقت:</span>
            <span className="font-mono-num font-semibold text-sky-300">{state.accuracy}%</span>
          </div>
        </div>
      </header>

      {/* Active Stage Instruction & Target Color Cue */}
      <div className="pointer-events-none mx-auto mt-2.5 flex max-w-2xl flex-col items-center gap-2 text-center">
        <div className="rounded-xl border border-emerald-200/15 bg-[#0d1915]/86 px-4 py-2 shadow-lg">
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm">
            <span className="font-bold text-amber-300">{state.stageTitleFa}</span>
            <span className="text-emerald-600" aria-hidden="true">·</span>
            <span className="text-emerald-100/80">هدف: {state.targetMusclesFa}</span>
          </div>

          {state.stage === 2 && targetMeta && state.phase === 'playing' && (
            <div className="mt-2 flex items-center justify-center gap-2.5 rounded-lg border border-white/15 bg-black/25 px-3 py-1.5">
              <span
                className="h-4 w-4 rounded-full border-2 border-white shrink-0"
                style={{ backgroundColor: targetMeta.primaryHex }}
              />
              <span className="text-sm font-bold text-white">
                رنگ اعلام‌شده: {targetMeta.labelFa}
              </span>
            </div>
          )}

          {state.stage === 3 && state.phase === 'playing' && (
            <div className="mt-1.5 flex items-center justify-center gap-3 text-xs">
              {state.difficulty === 'standard' ? (
                <>
                  <span
                    className={`rounded-md px-2 py-0.5 font-medium ${
                      state.bilateralHoldingSide === 'left' || state.bilateralHoldingSide === 'both'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-white/10 text-sky-200'
                    }`}
                  >
                    دست چپ (Q)
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 font-medium ${
                      state.bilateralHoldingSide === 'right' || state.bilateralHoldingSide === 'both'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-white/10 text-amber-200'
                    }`}
                  >
                    دست راست (E)
                  </span>
                </>
              ) : (
                <span className="text-sky-200">نسخه آسان: پروانه‌ها را یکی‌یکی لمس کنید</span>
              )}
            </div>
          )}

          <p
            className={`mt-1 text-xs font-medium ${
              state.feedbackTone === 'success'
                ? 'text-emerald-300'
                : state.feedbackTone === 'warn'
                  ? 'text-rose-300'
                  : 'text-slate-200'
            }`}
          >
            {state.feedbackText}
          </p>
        </div>
      </div>

      {/* Spacer keeping center 3D viewport unobstructed */}
      <div className="flex-1" />

      {/* VR Install Status Dialog (always visible above dock/WebGL) */}
      {installNotice && (
        <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border border-emerald-400/35 bg-[#0d1915] p-5 text-right shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <span className="text-sm font-bold text-emerald-300">نصب باغ پروانه‌ها در Meta Quest</span>
              <button
                type="button"
                onClick={() => setInstallNotice(null)}
                className="rounded-md p-1 text-emerald-300 hover:bg-white/10"
                aria-label="بستن پیام نصب"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs sm:text-sm leading-relaxed text-slate-200">
              {installNotice}
            </p>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setInstallNotice(null)}
                className="rounded-lg bg-emerald-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                متوجه شدم
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Error / Info Toast if VR launch fails on non-VR PC */}
      {xrError && (
        <div className="pointer-events-auto z-20 mx-auto mb-28 flex max-w-lg items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-[#1a1612]/95 px-4 py-3 text-xs text-amber-100 shadow-xl">
          <span>{xrError}</span>
          <button
            type="button"
            onClick={onDismissError}
            className="rounded-md p-1 text-amber-300 hover:bg-white/10"
            aria-label="بستن پیام"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Stage Complete / Full Sanctuary Completed Banner */}
      {(state.phase === 'stage_complete' || state.phase === 'completed') && (
        <div className="pointer-events-auto z-20 mx-auto mb-28 w-full max-w-md rounded-2xl border border-emerald-300/25 bg-[#0d1915]/95 p-5 text-center shadow-2xl">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
            <Award className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-emerald-300">
            {state.phase === 'completed'
              ? 'تمام مراحل باغ پروانه‌ها تکمیل شد!'
              : `مرحله ${state.stage} با موفقیت به پایان رسید`}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            امتیاز کل: <span className="font-mono-num font-bold text-amber-300">{state.score}</span>
            {' · '}
            آزادسازی: <span className="font-mono-num font-bold text-emerald-300">{state.totalFreed}</span>
            {' · '}
            دقت: <span className="font-mono-num font-bold text-sky-300">{state.accuracy}%</span>
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            {state.phase === 'stage_complete' ? (
              <button
                type="button"
                onClick={onNextStage}
                className="flex items-center gap-2 rounded-lg bg-emerald-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-emerald-300"
              >
                <span>شروع مرحله {state.stage + 1}</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartGame}
                className="flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
              >
                <RotateCcw className="h-4 w-4" />
                <span>تمرین مجدد از ابتدا</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      <div
        className={`pointer-events-auto fixed bottom-5 left-1/2 z-20 w-[min(1040px,95vw)] -translate-x-1/2 transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="flex items-center gap-1.5 rounded-t-lg border border-b-0 border-emerald-200/15 bg-[#0d1915]/92 px-3 py-1 text-xs font-medium text-emerald-100/80 hover:text-white"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                <span>نمایش کنترل‌ها (H)</span>
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                <span>مخفی‌کردن کنترل‌ها (H)</span>
              </>
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-200/15 bg-[#0d1915]/92 px-4 py-3 shadow-2xl">
          {/* Primary Actions: Enter Quest 2 VR + Play */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onEnterVR}
              className="flex items-center gap-2 whitespace-nowrap rounded-lg bg-sky-400 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-950 transition-colors hover:bg-sky-300"
            >
              <Glasses className="h-4 w-4" />
              <span>{state.xrPresenting ? 'در حال اجرا در VR' : 'ورود به VR'}</span>
            </button>

            <button
              type="button"
              onClick={onStartGame}
              className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-400 px-3.5 py-2 text-xs sm:text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
            >
              <Play className="h-4 w-4" />
              <span>{state.phase === 'ready' ? 'شروع تمرین' : 'شروع مجدد'}</span>
            </button>
          </div>

          {/* 3-Stage Selector */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5">
              {([1, 2, 3] as StageId[]).map((sid) => (
                <button
                  key={sid}
                  type="button"
                  onClick={() => onSelectStage(sid)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    state.stage === sid
                      ? 'bg-emerald-400 text-slate-950 font-bold'
                      : 'text-slate-200 hover:text-white'
                  }`}
                >
                  {sid === 1 ? '۱. شکار' : sid === 2 ? '۲. انتخاب رنگ' : '۳. دو دست'}
                </button>
              ))}
            </div>

            {/* Stage 3 Easy vs Simultaneous Mode */}
            <div className="flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5">
              <button
                type="button"
                onClick={() => onSetDifficulty('standard')}
                className={`flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  state.difficulty === 'standard'
                    ? 'bg-sky-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>دو دست هم‌زمان</span>
              </button>
              <button
                type="button"
                onClick={() => onSetDifficulty('easy')}
                className={`whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  state.difficulty === 'easy'
                    ? 'bg-amber-300 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                آسان (یکی‌یکی)
              </button>
            </div>

            {/* Ergonomic Reach Distance Preset */}
            <div className="hidden lg:flex items-center rounded-lg border border-white/10 bg-white/5 p-0.5">
              {(
                [
                  { id: 'normal', label: 'دامنه عادی' },
                  { id: 'wide', label: 'گسترده' },
                  { id: 'seated', label: 'نشسته' },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSetReachPreset(preset.id)}
                  className={`whitespace-nowrap rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                    state.reachPreset === preset.id
                      ? 'bg-slate-200 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Utility Buttons: Audio + Single "Install in VR" Action */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleAudio}
              title="قطع و وصل صدا"
              className="rounded-lg border border-white/12 bg-white/5 p-2 text-slate-200 hover:bg-white/10"
              aria-label="تغییر وضعیت صدا"
            >
              {state.audioEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4 text-rose-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleInstallInVR()}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs sm:text-sm font-bold transition-colors ${
                isInstalled
                  ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                  : 'bg-emerald-400 text-slate-950 hover:bg-emerald-300'
              }`}
            >
              {isInstalled ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
              <span>{isInstalled ? 'نصب‌شده در VR' : 'نصب در VR'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Offline Indicator (Static, non-pulsing) */}
      {!isOnline && (
        <div className="pointer-events-none fixed bottom-24 left-4 z-30 flex items-center gap-2 rounded-lg border border-amber-400/40 bg-[#14201c]/95 px-3 py-1.5 text-xs font-medium text-amber-200 shadow-lg">
          <WifiOff className="h-3.5 w-3.5 text-amber-300" />
          <span>حالت آفلاین — اجرا از حافظه کش</span>
        </div>
      )}
    </div>
  );
};
