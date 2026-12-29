import {
  DEFAULT_EFFECTS,
  DEFAULT_SETTINGS,
  DEFAULT_TUNING,
  LEGACY_EQ_KEY,
  OUTPUT_PROFILES,
  STORAGE_KEY,
} from '../constants/audioPresets';
import type {
  CustomEqPreset,
  OutputProfileId,
  StudioSettings,
} from '../types/audio';
import { clamp, effectiveToBaseEQ, validateEqArray } from './audioMath';

export function loadStudioSettings(): StudioSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioSettings>;
      const outputProfile: OutputProfileId =
        parsed.outputProfile && parsed.outputProfile in OUTPUT_PROFILES
          ? parsed.outputProfile
          : DEFAULT_SETTINGS.outputProfile;

      const baseEq = validateEqArray(parsed.baseEq) ?? DEFAULT_SETTINGS.baseEq.slice();
      const customPresets: CustomEqPreset[] = Array.isArray(parsed.customPresets)
        ? parsed.customPresets
            .filter(
              (p): p is CustomEqPreset =>
                !!p &&
                typeof p.id === 'string' &&
                typeof p.name === 'string' &&
                p.name.trim().length > 0 &&
                validateEqArray(p.gains) !== null
            )
            .map((p) => ({
              id: p.id,
              name: p.name.trim().slice(0, 40),
              gains: validateEqArray(p.gains)!,
              createdAt: Number.isFinite(p.createdAt) ? p.createdAt : Date.now(),
            }))
        : [];

      return {
        baseEq,
        activePreset:
          typeof parsed.activePreset === 'string' || parsed.activePreset === null
            ? parsed.activePreset
            : DEFAULT_SETTINGS.activePreset,
        outputProfile,
        activeCurve:
          parsed.activeCurve === 'balanced' ||
          parsed.activeCurve === 'detailed' ||
          parsed.activeCurve === 'warm'
            ? parsed.activeCurve
            : DEFAULT_SETTINGS.activeCurve,
        activeDax:
          parsed.activeDax &&
          ['dynamic', 'movie', 'music', 'custom', 'mobility', 'voice'].includes(
            parsed.activeDax
          )
            ? parsed.activeDax
            : DEFAULT_SETTINGS.activeDax,
        effects: {
          ...DEFAULT_EFFECTS,
          ...(parsed.effects && typeof parsed.effects === 'object' ? parsed.effects : {}),
        },
        reverb:
          parsed.reverb &&
          ['none', 'studio', 'hall', 'car', 'festival'].includes(parsed.reverb)
            ? parsed.reverb
            : DEFAULT_SETTINGS.reverb,
        tuning: {
          ...DEFAULT_TUNING,
          ...(parsed.tuning && typeof parsed.tuning === 'object' ? parsed.tuning : {}),
          landBass: clamp(parsed.tuning?.landBass ?? DEFAULT_TUNING.landBass, 0, 255),
          vocalClarity: clamp(
            parsed.tuning?.vocalClarity ?? DEFAULT_TUNING.vocalClarity,
            0,
            100
          ),
          hpWidth: clamp(parsed.tuning?.hpWidth ?? DEFAULT_TUNING.hpWidth, 0, 255),
          virtualBass: clamp(
            Math.round(parsed.tuning?.virtualBass ?? DEFAULT_TUNING.virtualBass),
            1,
            5
          ),
          eightDSpeed: clamp(
            parsed.tuning?.eightDSpeed ?? DEFAULT_TUNING.eightDSpeed,
            0.2,
            2.0
          ),
          reverbMix: clamp(
            parsed.tuning?.reverbMix ?? DEFAULT_TUNING.reverbMix,
            0,
            0.8
          ),
        },
        headroomEnabled:
          typeof parsed.headroomEnabled === 'boolean'
            ? parsed.headroomEnabled
            : DEFAULT_SETTINGS.headroomEnabled,
        volume: clamp(parsed.volume ?? DEFAULT_SETTINGS.volume, 0, 1),
        balance: clamp(parsed.balance ?? DEFAULT_SETTINGS.balance, -1, 1),
        speed: clamp(parsed.speed ?? DEFAULT_SETTINGS.speed, 0.5, 1.5),
        shuffle: Boolean(parsed.shuffle),
        repeat:
          parsed.repeat === 'off' || parsed.repeat === 'all' || parsed.repeat === 'one'
            ? parsed.repeat
            : DEFAULT_SETTINGS.repeat,
        autoAdvisor:
          typeof parsed.autoAdvisor === 'boolean'
            ? parsed.autoAdvisor
            : DEFAULT_SETTINGS.autoAdvisor,
        advisorPrompt:
          typeof parsed.advisorPrompt === 'string'
            ? parsed.advisorPrompt
            : DEFAULT_SETTINGS.advisorPrompt,
        customPresets,
        visualizerMode:
          parsed.visualizerMode === 'capsule' ||
          parsed.visualizerMode === 'waveform' ||
          parsed.visualizerMode === 'ribbon3d'
            ? parsed.visualizerMode
            : 'ribbon3d',
      };
    }

    // Migrate legacy single EQ save if present
    const legacy = localStorage.getItem(LEGACY_EQ_KEY);
    if (legacy) {
      const arr = validateEqArray(JSON.parse(legacy));
      if (arr) {
        return {
          ...DEFAULT_SETTINGS,
          baseEq: effectiveToBaseEQ(arr, DEFAULT_SETTINGS.outputProfile),
          activePreset: null,
          customPresets: [
            {
              id: 'legacy-eq',
              name: 'Önceki Kayıt',
              gains: effectiveToBaseEQ(arr, DEFAULT_SETTINGS.outputProfile),
              createdAt: Date.now(),
            },
          ],
        };
      }
    }
  } catch {
    // Ignore storage access or malformed JSON errors
  }

  return {
    ...DEFAULT_SETTINGS,
    baseEq: DEFAULT_SETTINGS.baseEq.slice(),
    effects: { ...DEFAULT_EFFECTS },
    tuning: { ...DEFAULT_TUNING },
    customPresets: [],
  };
}

export function saveStudioSettings(settings: StudioSettings): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    return true;
  } catch {
    return false;
  }
}

export function exportSettingsJson(settings: StudioSettings): string {
  return JSON.stringify(
    {
      app: 'Sonic Apex Pro',
      version: 4,
      exportedAt: new Date().toISOString(),
      settings,
    },
    null,
    2
  );
}

export function parseImportedSettings(raw: string): StudioSettings | null {
  try {
    const parsed = JSON.parse(raw) as { settings?: Partial<StudioSettings> } & Partial<StudioSettings>;
    const candidate = parsed.settings ?? parsed;
    const baseEq = validateEqArray(candidate.baseEq);
    if (!baseEq) return null;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...DEFAULT_SETTINGS, ...candidate, baseEq }));
    return loadStudioSettings();
  } catch {
    return null;
  }
}
