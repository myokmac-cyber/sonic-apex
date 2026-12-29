export type OutputProfileId =
  | 'speaker'
  | 'bluetooth'
  | 'bluetooth-headphones'
  | 'redmi-buds-8-pro';

export type PresetId =
  | 'redmi8pro'
  | 'apex'
  | 'pioneer'
  | 'dolby'
  | 'flat'
  | 'vocal';

export type IeqCurveId = 'balanced' | 'detailed' | 'warm';

export type DaxProfileId =
  | 'dynamic'
  | 'movie'
  | 'music'
  | 'custom'
  | 'mobility'
  | 'voice';

export type ReverbPresetId = 'none' | 'studio' | 'hall' | 'car' | 'festival';

export type RepeatMode = 'off' | 'all' | 'one';

export type EffectKey =
  | 'bass'
  | 'vocal'
  | 'spatial'
  | 'eightD'
  | 'tube'
  | 'loudness'
  | 'limiter';

export type VisualizerMode = 'ribbon3d' | 'capsule' | 'waveform';

export interface EffectState {
  bass: boolean;
  vocal: boolean;
  spatial: boolean;
  eightD: boolean;
  tube: boolean;
  loudness: boolean;
  limiter: boolean;
}

export interface DaxTuning {
  landBass: number;      // 0..255
  landOn: boolean;
  vocalClarity: number;  // 0..100
  hpWidth: number;       // 0..255
  hpOn: boolean;
  virtualBass: number;   // 1..5
  eightDSpeed: number;   // 0.1..2.0
  reverbMix: number;     // 0..1
}

export interface TrackItem {
  id: string;
  name: string;
  folder: string;
  ext: string;
  sizeBytes?: number;
  duration?: number;
  url?: string;
  isDemo?: boolean;
}

export interface CustomEqPreset {
  id: string;
  name: string;
  gains: number[]; // 10 base values (-12..12)
  createdAt: number;
}

export interface SpectralFeatures {
  sub: number;      // 20-60 Hz
  bass: number;     // 60-250 Hz
  lowMid: number;   // 250-500 Hz
  mid: number;      // 500-2000 Hz
  presence: number; // 2000-6000 Hz
  treble: number;   // 6000-14000 Hz
}

export interface AdvisorResult {
  gains: number[];      // Effective 10-band EQ gains (-12..12)
  baseGains: number[];  // Base gains without device offset (-12..12)
  bass: boolean;
  vocal: boolean;
  spatial: boolean;
  warmth: boolean;
  softHighs: boolean;
  summary: string;
  reasons: string[];
  features: SpectralFeatures;
}

export interface StudioSettings {
  baseEq: number[];
  activePreset: PresetId | string | null;
  outputProfile: OutputProfileId;
  activeCurve: IeqCurveId;
  activeDax: DaxProfileId;
  effects: EffectState;
  reverb: ReverbPresetId;
  tuning: DaxTuning;
  headroomEnabled: boolean;
  volume: number;
  balance: number;
  speed: number;
  shuffle: boolean;
  repeat: RepeatMode;
  autoAdvisor: boolean;
  advisorPrompt: string;
  customPresets: CustomEqPreset[];
  visualizerMode: VisualizerMode;
}
