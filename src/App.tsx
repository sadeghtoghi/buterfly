import { useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { ButterflyVRGameEngine } from './vr/GameEngine';
import { DifficultyMode, GameHUDState, ReachPreset, StageId } from './vr/types';

const INITIAL_STATE: GameHUDState = {
  phase: 'ready',
  stage: 1,
  stageTitleFa: 'حرکت اول: شکار پروانه‌ها',
  stageGoalFa: 'پروانه گرفتار در گل را پیدا کنید، تمرکز کنید و با دست لمس نمایید',
  targetMusclesFa: 'شانه، بازو و ساعد',
  difficulty: 'standard',
  reachPreset: 'normal',
  targetColor: null,
  stageProgress: 0,
  stageTotal: 8,
  totalFreed: 0,
  score: 0,
  mistakes: 0,
  accuracy: 100,
  bilateralHoldingSide: 'none',
  xrSupported: null,
  xrPresenting: false,
  audioEnabled: true,
  feedbackText: 'برای شروع تمرین و آزادسازی پروانه‌ها دکمه شروع را بزنید',
  feedbackTone: 'neutral',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ButterflyVRGameEngine | null>(null);
  const [hudState, setHudState] = useState<GameHUDState>(INITIAL_STATE);
  const [xrError, setXrError] = useState<string | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new ButterflyVRGameEngine(container, {
      onStateChange: (nextState) => {
        setHudState(nextState);
      },
      onXrError: (msg) => {
        setXrError(msg);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartGame = () => {
    engineRef.current?.startGame();
  };

  const handleSelectStage = (stage: StageId) => {
    engineRef.current?.startStage(stage);
  };

  const handleNextStage = () => {
    engineRef.current?.advanceToNextStage();
  };

  const handleEnterVR = () => {
    setXrError(null);
    void engineRef.current?.enterVR();
  };

  const handleSetDifficulty = (mode: DifficultyMode) => {
    engineRef.current?.setDifficulty(mode);
  };

  const handleSetReachPreset = (preset: ReachPreset) => {
    engineRef.current?.setReachPreset(preset);
  };

  const handleToggleAudio = () => {
    engineRef.current?.toggleAudio();
  };

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0d1915]">
      {/* Isolated WebGL / WebXR Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 z-0" />

      {/* Semantic Persian RTL HUD Overlay */}
      <GameHUD
        state={hudState}
        xrError={xrError}
        onDismissError={() => setXrError(null)}
        onStartGame={handleStartGame}
        onSelectStage={handleSelectStage}
        onNextStage={handleNextStage}
        onEnterVR={handleEnterVR}
        onSetDifficulty={handleSetDifficulty}
        onSetReachPreset={handleSetReachPreset}
        onToggleAudio={handleToggleAudio}
      />
    </main>
  );
}
