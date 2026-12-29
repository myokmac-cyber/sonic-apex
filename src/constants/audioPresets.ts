import type {
  DaxProfileId,
  DaxTuning,
  EffectKey,
  EffectState,
  IeqCurveId,
  OutputProfileId,
  PresetId,
  ReverbPresetId,
  StudioSettings,
} from '../types/audio';

export const EQ_FREQUENCIES = [
  32, 64, 125, 250, 500, 1000, 2000, 4000, 8000, 16000,
] as const;

export const EQ_LABELS = [
  '32 Hz',
  '64 Hz',
  '125 Hz',
  '250 Hz',
  '500 Hz',
  '1 kHz',
  '2 kHz',
  '4 kHz',
  '8 kHz',
  '16 kHz',
] as const;

export const EQ_PRESETS: Record<PresetId, { label: string; desc: string; gains: number[] }> = {
  apex: {
    label: 'Apex Referans',
    desc: 'Dengeli dinamik sahne ve güçlü alt frekanslar',
    gains: [4, 3.5, 1.5, -1, -0.5, 1, 2.5, 3.5, 4, 3],
  },
  redmi8pro: {
    label: 'Redmi Buds 8 Pro',
    desc: 'TWS kulaklık için V-şeklinde detaylı eğri',
    gains: [4.5, 4, 2, -1.5, -0.5, 1.5, 2.5, 3.5, 4.5, 4],
  },
  pioneer: {
    label: 'Pioneer Super Bass',
    desc: 'Yüksek bas vuruşu ve enerjik kulüp tepkisi',
    gains: [6.5, 5.5, 3, 0.5, -1, 0, 1.5, 2.5, 3, 2],
  },
  dolby: {
    label: 'Dolby Sahne 3D',
    desc: 'Geniş üst frekans havası ve sinematik denge',
    gains: [3, 2.5, 1, -0.5, 0.5, 1.5, 3, 4.5, 5, 4.5],
  },
  vocal: {
    label: 'Kristal Vokal',
    desc: 'Söz ve podcast için öne çıkarılmış orta bant',
    gains: [-2, -1, 0, 1.5, 3.5, 4.5, 4, 2.5, 1, 0.5],
  },
  flat: {
    label: 'Stüdyo Flat',
    desc: 'Renksiz, doğal referans çizgisi',
    gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
};

export const OUTPUT_PROFILES: Record<
  OutputProfileId,
  { name: string; label: string; offsets: number[] }
> = {
  speaker: {
    name: 'Telefon Hoparlörü',
    label: 'Kontrollü alt bas ve öne çıkarılmış net vokal',
    offsets: [-3, -2, -0.5, 1, 1.5, 1.5, 0.5, -0.5, -1.5, -2],
  },
  bluetooth: {
    name: 'Bluetooth Hoparlör',
    label: 'Dengeli gövde ve dış mekâna uygun üst frekans',
    offsets: [0.5, 0.8, 0.5, 0, 0, 0.3, 0.5, 0.2, -0.5, -0.8],
  },
  'bluetooth-headphones': {
    name: 'Bluetooth Kulaklık',
    label: 'Kulak içi ve kulak üstü için nötr telafi eğrisi',
    offsets: [0.3, 0.5, 0.2, 0, 0.2, 0.3, 0.2, 0, -0.3, -0.5],
  },
  'redmi-buds-8-pro': {
    name: 'Redmi Buds 8 Pro',
    label: 'Özel kulaklık kalibrasyonu ve sıcak orta frekans',
    offsets: [0.8, 1, 0.5, 0.2, 0.8, 0.7, 0.3, -0.2, -0.8, -1],
  },
};

export const DAX_BAND_HZ = [
  47, 141, 234, 328, 469, 656, 844, 1031, 1313, 1688, 2250, 3000, 3750, 4688,
  5813, 7125, 9000, 11250, 13875, 19688,
] as const;

export const IEQ_CURVES: Record<
  IeqCurveId,
  { name: string; color: string; values: number[] }
> = {
  balanced: {
    name: 'Dengeli',
    color: '#22D3EE',
    values: [72, 66, 56, 26, -18, -28, -18, -10, 12, 36, 68, 102, 106, 92, 32, 10, -4, -18, -42, -105],
  },
  detailed: {
    name: 'Detaylı',
    color: '#FB923C',
    values: [118, 112, 96, 38, -38, -54, -36, -14, 18, 56, 106, 152, 154, 132, 38, 12, -6, -34, -88, -205],
  },
  warm: {
    name: 'Sıcak',
    color: '#F59E0B',
    values: [152, 144, 124, 46, -54, -76, -48, -18, 22, 74, 140, 190, 192, 168, 44, 14, -8, -52, -132, -270],
  },
};

export const DAX_PROFILES: Record<
  DaxProfileId,
  { name: string; curve: IeqCurveId; vocal: boolean; bass: boolean; spatial: boolean }
> = {
  music: { name: 'Müzik', curve: 'balanced', vocal: false, bass: false, spatial: true },
  dynamic: { name: 'Dinamik', curve: 'balanced', vocal: false, bass: true, spatial: true },
  movie: { name: 'Film', curve: 'detailed', vocal: true, bass: true, spatial: true },
  mobility: { name: 'Yolculuk', curve: 'balanced', vocal: true, bass: true, spatial: false },
  voice: { name: 'Konuşma', curve: 'detailed', vocal: true, bass: false, spatial: false },
  custom: { name: 'Özel', curve: 'warm', vocal: false, bass: true, spatial: false },
};

export const EFFECT_META: Record<
  EffectKey,
  { label: string; desc: string }
> = {
  bass: { label: 'Sub Bass', desc: '58 Hz alt bas raf güçlendirmesi' },
  vocal: { label: 'Vokal Netliği', desc: '2.8 kHz insan sesi odağı' },
  spatial: { label: '3D Uzamsal Sahne', desc: 'Genişletilmiş stereo Haas derinliği' },
  eightD: { label: '8D Dönen Ses', desc: 'Otomatik sol-sağ yörünge taraması' },
  tube: { label: 'Tüp Sıcaklığı', desc: 'Yumuşak harmonik doygunluk simülasyonu' },
  loudness: { label: 'Loudness', desc: 'Düşük seste bas/tiz kontur dengesi' },
  limiter: { label: 'Anti-Clip Limiter', desc: 'Tepe noktası bozulma koruması' },
};

export const REVERB_PRESETS: Record<
  ReverbPresetId,
  { label: string; duration: number; decay: number; defaultMix: number }
> = {
  none: { label: 'Kapalı', duration: 0, decay: 1, defaultMix: 0 },
  studio: { label: 'Stüdyo Odası', duration: 0.85, decay: 3.2, defaultMix: 0.22 },
  hall: { label: 'Konser Salonu', duration: 2.6, decay: 2.0, defaultMix: 0.34 },
  car: { label: 'Araç İçi', duration: 0.35, decay: 4.5, defaultMix: 0.28 },
  festival: { label: 'Açık Hava Sahne', duration: 1.85, decay: 1.55, defaultMix: 0.3 },
};

export const DEFAULT_EFFECTS: EffectState = {
  bass: false,
  vocal: false,
  spatial: false,
  eightD: false,
  tube: false,
  loudness: false,
  limiter: true,
};

export const DEFAULT_TUNING: DaxTuning = {
  landBass: 192,
  landOn: true,
  vocalClarity: 50,
  hpWidth: 160,
  hpOn: true,
  virtualBass: 2,
  eightDSpeed: 0.8,
  reverbMix: 0.25,
};

export const DEFAULT_SETTINGS: StudioSettings = {
  baseEq: EQ_PRESETS.apex.gains.slice(),
  activePreset: 'apex',
  outputProfile: 'speaker',
  activeCurve: 'balanced',
  activeDax: 'music',
  effects: { ...DEFAULT_EFFECTS },
  reverb: 'none',
  tuning: { ...DEFAULT_TUNING },
  headroomEnabled: true,
  volume: 0.85,
  balance: 0,
  speed: 1,
  shuffle: false,
  repeat: 'off',
  autoAdvisor: true,
  advisorPrompt: 'Bas güçlü olsun, vokaller temiz ve doğal kalsın; tizler yorucu olmasın.',
  customPresets: [],
  visualizerMode: 'ribbon3d',
};

export const STORAGE_KEY = 'sonic_apex_pro_v4_settings';
export const LEGACY_EQ_KEY = 'sonic_apex_custom_eq';
export const STUDIO_COVER_URL = '/src/assets/images/studio_vinyl_cover_1798533555821.jpg';
