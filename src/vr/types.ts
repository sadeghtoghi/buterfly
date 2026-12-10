export type StageId = 1 | 2 | 3;
export type ButterflyColor = 'blue' | 'gold' | 'crimson' | 'emerald' | 'violet';
export type DifficultyMode = 'standard' | 'easy';
export type ReachPreset = 'normal' | 'wide' | 'seated';

export interface ButterflyColorMeta {
  id: ButterflyColor;
  labelFa: string;
  primaryHex: string;
  accentHex: string;
  colorNum: number;
}

export const BUTTERFLY_COLORS: Record<ButterflyColor, ButterflyColorMeta> = {
  blue: {
    id: 'blue',
    labelFa: 'آبی',
    primaryHex: '#2563eb',
    accentHex: '#60a5fa',
    colorNum: 0x3b82f6,
  },
  gold: {
    id: 'gold',
    labelFa: 'طلایی',
    primaryHex: '#d97706',
    accentHex: '#fde047',
    colorNum: 0xf59e0b,
  },
  crimson: {
    id: 'crimson',
    labelFa: 'قرمز',
    primaryHex: '#dc2626',
    accentHex: '#fb7185',
    colorNum: 0xef4444,
  },
  emerald: {
    id: 'emerald',
    labelFa: 'سبز',
    primaryHex: '#059669',
    accentHex: '#6ee7b7',
    colorNum: 0x10b981,
  },
  violet: {
    id: 'violet',
    labelFa: 'بنفش',
    primaryHex: '#7c3aed',
    accentHex: '#d8b4fe',
    colorNum: 0xa855f7,
  },
};

export interface GameHUDState {
  phase: 'ready' | 'playing' | 'stage_complete' | 'completed';
  stage: StageId;
  stageTitleFa: string;
  stageGoalFa: string;
  targetMusclesFa: string;
  difficulty: DifficultyMode;
  reachPreset: ReachPreset;
  targetColor: ButterflyColor | null;
  stageProgress: number;
  stageTotal: number;
  totalFreed: number;
  score: number;
  mistakes: number;
  accuracy: number;
  bilateralHoldingSide: 'none' | 'left' | 'right' | 'both';
  xrSupported: boolean | null;
  xrPresenting: boolean;
  audioEnabled: boolean;
  feedbackText: string;
  feedbackTone: 'neutral' | 'success' | 'warn';
}

export interface EngineCallbacks {
  onStateChange: (state: GameHUDState) => void;
  onXrError: (message: string) => void;
}
