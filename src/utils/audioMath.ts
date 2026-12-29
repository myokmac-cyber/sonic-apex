import {
  DAX_BAND_HZ,
  EQ_FREQUENCIES,
  IEQ_CURVES,
  OUTPUT_PROFILES,
} from '../constants/audioPresets';
import type {
  AdvisorResult,
  IeqCurveId,
  OutputProfileId,
  RepeatMode,
  SpectralFeatures,
} from '../types/audio';

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function roundHalf(value: number): number {
  const rounded = Math.round(value * 2) / 2;
  return rounded === 0 ? 0 : rounded;
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes?: number): string {
  if (!Number.isFinite(bytes) || !bytes || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function dbfsFromRms(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0.00001) return -Infinity;
  return 20 * Math.log10(rms);
}

export function formatDbfs(rms: number): string {
  const db = dbfsFromRms(rms);
  if (!Number.isFinite(db)) return '-∞ dBFS';
  return `${db.toFixed(1)} dBFS`;
}

/**
 * Computes the effective 10-band EQ gains after applying output profile compensation.
 */
export function computeEffectiveEQ(
  baseEq: readonly number[],
  outputProfile: OutputProfileId
): number[] {
  const offsets = OUTPUT_PROFILES[outputProfile].offsets;
  return EQ_FREQUENCIES.map((_, i) =>
    clamp(roundHalf((baseEq[i] ?? 0) + (offsets[i] ?? 0)), -12, 12)
  );
}

/**
 * Converts effective UI gains back into device-independent base gains.
 */
export function effectiveToBaseEQ(
  effectiveEq: readonly number[],
  outputProfile: OutputProfileId
): number[] {
  const offsets = OUTPUT_PROFILES[outputProfile].offsets;
  return EQ_FREQUENCIES.map((_, i) =>
    clamp(roundHalf((effectiveEq[i] ?? 0) - (offsets[i] ?? 0)), -12, 12)
  );
}

/**
 * Computes automatic headroom attenuation in linear gain so boosted EQ bands don't clip.
 */
export function computeHeadroomGain(
  effectiveEq: readonly number[],
  enabled: boolean
): number {
  if (!enabled) return 1;
  const maxBoost = Math.max(0, ...effectiveEq);
  const attenuationDb = Math.min(12, maxBoost * 1.1);
  return Math.pow(10, -attenuationDb / 20);
}

/**
 * Log-frequency interpolation from 20 DAX3 IEQ bands (47 Hz - 19.6 kHz)
 * onto the 10-band graphic EQ frequencies (32 Hz - 16 kHz).
 */
export function interpolateDaxCurve(curveId: IeqCurveId): number[] {
  const vals = IEQ_CURVES[curveId].values;
  const logBandHz = DAX_BAND_HZ.map((f) => Math.log10(f));

  return EQ_FREQUENCIES.map((targetHz) => {
    const logTarget = Math.log10(targetHz);
    if (logTarget <= logBandHz[0]) {
      return clamp(roundHalf((vals[0] / 250) * 8), -10, 10);
    }
    const last = logBandHz.length - 1;
    if (logTarget >= logBandHz[last]) {
      return clamp(roundHalf((vals[last] / 250) * 8), -10, 10);
    }
    let idx = 0;
    while (idx < last - 1 && logBandHz[idx + 1] < logTarget) {
      idx++;
    }
    const span = logBandHz[idx + 1] - logBandHz[idx];
    const t = span > 0 ? (logTarget - logBandHz[idx]) / span : 0;
    const interpolated = vals[idx] + (vals[idx + 1] - vals[idx]) * t;
    return clamp(roundHalf((interpolated / 250) * 8), -10, 10);
  });
}

/**
 * Turkish-safe exact word/suffix match so e.g. "basit" or "baskı" never matches "bas".
 */
function hasTurkishTerm(text: string, terms: string[]): boolean {
  const normalized = text.toLocaleLowerCase('tr-TR');
  return terms.some((term) => {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-zçğıöşü0-9])${escaped}([^a-zçğıöşü0-9]|$)`, 'i');
    return re.test(normalized);
  });
}

export interface AdvisorIntent {
  bass: boolean;
  vocal: boolean;
  bright: boolean;
  softHighs: boolean;
  spatial: boolean;
  warmth: boolean;
}

export function parseAdvisorIntent(prompt: string): AdvisorIntent {
  const p = (prompt || '').toLocaleLowerCase('tr-TR');
  const bass = hasTurkishTerm(p, [
    'bas', 'bası', 'basi', 'baslar', 'basları', 'baslı', 'basli', 'basını',
    'bass', 'sub', 'sub-bas', 'derin', 'gümbür', 'tok',
  ]);
  const vocal = hasTurkishTerm(p, [
    'vokal', 'vokali', 'vokaller', 'vokalleri', 'vocal', 'vocals',
    'şarkıcı', 'konuşma', 'voice', 'söz', 'sözler', 'net', 'anlaşılır',
  ]);
  const bright = hasTurkishTerm(p, [
    'parlak', 'detay', 'detaylı', 'canlı', 'berrak', 'kristal', 'açık', 'tizler', 'tiz',
  ]);
  const softHighs =
    /yoru|sert|rahatsız|yumuşa|parlamasın|tırmal|kulağı\s*yor/i.test(p) ||
    hasTurkishTerm(p, ['yumuşak', 'sakin', 'doğal']);
  const spatial = hasTurkishTerm(p, [
    '3d', '8d', 'uzamsal', 'sahne', 'geniş', 'genis', 'atmosfer', 'surround', 'ferah',
  ]);
  const warmth = hasTurkishTerm(p, [
    'sıcak', 'sicak', 'analog', 'tüp', 'tup', 'dolgun', 'lambalı',
  ]);
  return { bass, vocal, bright, softHighs, spatial, warmth };
}

/**
 * Computes rule-based EQ adjustments from a stable baseline without double-stacking
 * or silently clamping untouched bands to ±8 dB.
 */
export function computeAdvisorRecommendation(
  prompt: string,
  baselineBaseEq: readonly number[],
  outputProfile: OutputProfileId,
  features: SpectralFeatures
): AdvisorResult {
  const intent = parseAdvisorIntent(prompt);
  const nextBase = EQ_FREQUENCIES.map((_, i) => clamp(baselineBaseEq[i] ?? 0, -12, 12));
  const reasons: string[] = [];

  const nudge = (idx: number, delta: number) => {
    nextBase[idx] = clamp(roundHalf(nextBase[idx] + delta), -12, 12);
  };

  if (intent.bass) {
    nudge(0, 2.0);
    nudge(1, 1.5);
    nudge(2, 1.0);
    reasons.push('Alt bas ve vurgu frekansları (32–125 Hz) güçlendirildi.');
  }

  if (intent.vocal) {
    nudge(3, 0.5);
    nudge(4, 1.0);
    nudge(5, 1.5);
    nudge(6, 1.0);
    reasons.push('Vokal anlaşılırlığı için 500 Hz – 2 kHz bandı belirginleştirildi.');
  }

  if (intent.bright && !intent.softHighs) {
    nudge(7, 1.0);
    nudge(8, 1.0);
    nudge(9, 0.5);
    reasons.push('Üst detay ve hava için 4–16 kHz yükseltildi.');
  }

  if (intent.softHighs) {
    nudge(7, -1.0);
    nudge(8, -1.5);
    nudge(9, -1.0);
    reasons.push('Kulak yorgunluğunu azaltmak için 4–16 kHz yumuşatıldı.');
  }

  if (intent.warmth) {
    nudge(2, 1.0);
    nudge(3, 1.0);
    nudge(9, -0.5);
    reasons.push('Sıcak ve dolgun analog karakter için alt-orta gövde eklendi.');
  }

  if (intent.spatial) {
    reasons.push('Geniş stereo sahne için 3D uzamsal efekt önerildi.');
  }

  // Real spectral balance compensation
  const hasSignal = features.sub + features.bass + features.mid + features.treble > 0.08;
  if (hasSignal) {
    if (features.sub > features.mid + 0.16) {
      nudge(0, -1.0);
      nudge(1, -0.5);
      reasons.push('Parçadaki yoğun sub-bas enerjisi tespit edildi; taşmayı önlemek için 32–64 Hz dengelendi.');
    } else if (features.bass < features.mid - 0.18 && intent.bass) {
      nudge(0, 1.0);
      nudge(1, 0.5);
      reasons.push('Parçanın bas enerjisi düşük ölçüldü; ekstra alt frekans desteği eklendi.');
    }

    if (features.treble > features.mid + 0.18) {
      nudge(8, -1.0);
      nudge(9, -1.0);
      reasons.push('Yüksek tiz yoğunluğu ölçüldü; 8–16 kHz yumuşatıldı.');
    }
  } else {
    reasons.push('Sinyal enerjisi düşük olduğundan öncelikle metin isteğinize göre ayar yapıldı.');
  }

  const effective = computeEffectiveEQ(nextBase, outputProfile);
  const summaryParts: string[] = [];
  if (intent.bass) summaryParts.push('güçlü bas');
  if (intent.vocal) summaryParts.push('net vokal');
  if (intent.softHighs) summaryParts.push('yumuşak tiz');
  else if (intent.bright) summaryParts.push('parlak detay');
  if (intent.spatial) summaryParts.push('geniş sahne');
  if (intent.warmth) summaryParts.push('sıcak ton');

  return {
    gains: effective,
    baseGains: nextBase,
    bass: intent.bass,
    vocal: intent.vocal,
    spatial: intent.spatial,
    warmth: intent.warmth,
    softHighs: intent.softHighs,
    summary:
      summaryParts.length > 0
        ? `Uygulanan profil: ${summaryParts.join(', ')}`
        : 'Dengeli analiz önerisi hazırlandı',
    reasons,
    features,
  };
}

/**
 * Extracts 6-band spectral averages from a byte frequency FFT buffer.
 */
export function extractSpectralFeatures(
  bins: Uint8Array,
  sampleRate: number
): SpectralFeatures {
  const empty: SpectralFeatures = {
    sub: 0,
    bass: 0,
    lowMid: 0,
    mid: 0,
    presence: 0,
    treble: 0,
  };
  if (!bins.length || !Number.isFinite(sampleRate) || sampleRate <= 0) return empty;
  const nyquist = sampleRate / 2;

  const avg = (lowHz: number, highHz: number) => {
    const lo = clamp(Math.floor((lowHz / nyquist) * bins.length), 0, bins.length - 1);
    const hi = clamp(Math.ceil((highHz / nyquist) * bins.length), lo, bins.length - 1);
    let sum = 0;
    for (let i = lo; i <= hi; i++) sum += bins[i];
    return sum / (hi - lo + 1) / 255;
  };

  return {
    sub: avg(20, 60),
    bass: avg(60, 250),
    lowMid: avg(250, 500),
    mid: avg(500, 2000),
    presence: avg(2000, 6000),
    treble: avg(6000, 14000),
  };
}

/**
 * Maps an audio output device label to the best built-in output profile.
 */
export function detectOutputProfile(label: string): OutputProfileId | null {
  const s = (label || '').toLocaleLowerCase('tr-TR');
  if (/redmi\s*buds\s*8\s*pro|buds\s*8\s*pro/.test(s)) return 'redmi-buds-8-pro';
  if (/headphone|headset|kulakl|earbuds|buds|airpods/.test(s)) return 'bluetooth-headphones';
  if (/bluetooth|speaker|hoparl/.test(s)) return 'bluetooth';
  return null;
}

/**
 * Validates that a loaded EQ preset array is 10 finite numbers clamped to ±12 dB.
 */
export function validateEqArray(data: unknown): number[] | null {
  if (!Array.isArray(data) || data.length !== EQ_FREQUENCIES.length) return null;
  if (!data.every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  return data.map((v) => clamp(roundHalf(v), -12, 12));
}

/**
 * Computes the next track index with shuffle and repeat semantics.
 */
export function getNextTrackIndex(
  current: number,
  length: number,
  shuffle: boolean,
  repeat: RepeatMode,
  randomFn: () => number = Math.random
): number | null {
  if (length <= 0) return null;
  if (repeat === 'one' && current >= 0 && current < length) return current;
  if (shuffle && length > 1) {
    let pick = Math.floor(randomFn() * length);
    if (pick === current) pick = (pick + 1) % length;
    return pick;
  }
  const next = current + 1;
  if (next >= length) {
    return repeat === 'all' ? 0 : null;
  }
  return next;
}

/**
 * Evaluates approximate combined magnitude response (dB) of the 10-band EQ
 * across a frequency point for rendering the real-time EQ response curve.
 */
export function evaluateEqResponseDb(
  freqHz: number,
  gains: readonly number[]
): number {
  const logF = Math.log2(Math.max(10, freqHz));
  let total = 0;

  for (let i = 0; i < EQ_FREQUENCIES.length; i++) {
    const g = gains[i] ?? 0;
    if (Math.abs(g) < 0.01) continue;
    const fc = EQ_FREQUENCIES[i];
    const logFc = Math.log2(fc);

    if (i === 0) {
      // Smooth low-shelf contribution
      const t = 1 / (1 + Math.exp((logF - (logFc + 0.5)) * 2.2));
      total += g * t;
    } else if (i === EQ_FREQUENCIES.length - 1) {
      // Smooth high-shelf contribution
      const t = 1 / (1 + Math.exp(-(logF - (logFc - 0.5)) * 2.2));
      total += g * t;
    } else {
      // Gaussian bell in log-frequency approximating Q=1.4 peaking filter
      const dist = logF - logFc;
      total += g * Math.exp(-(dist * dist) / 0.55);
    }
  }
  return clamp(total, -18, 18);
}
