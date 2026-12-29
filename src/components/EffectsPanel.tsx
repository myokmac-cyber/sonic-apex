import React from 'react';
import { AudioWaveform, BarChart3, ChevronDown, Waves, Sparkles } from 'lucide-react';
import type { SonicDspEngine } from '../audio/dspEngine';
import { EFFECT_META, REVERB_PRESETS } from '../constants/audioPresets';
import type {
  DaxTuning,
  EffectKey,
  EffectState,
  ReverbPresetId,
  VisualizerMode,
} from '../types/audio';
import { VisualizerCanvas } from './VisualizerCanvas';

interface EffectsPanelProps {
  engineRef: React.MutableRefObject<SonicDspEngine | null>;
  isPlaying: boolean;
  effects: EffectState;
  reverb: ReverbPresetId;
  tuning: DaxTuning;
  speed: number;
  visualizerMode: VisualizerMode;
  onToggleEffect: (key: EffectKey) => void;
  onReverbChange: (preset: ReverbPresetId) => void;
  onTuningChange: (patch: Partial<DaxTuning>) => void;
  onSpeedChange: (rate: number) => void;
  onVisualizerModeChange: (mode: VisualizerMode) => void;
}

const EFFECT_KEYS: EffectKey[] = [
  'bass',
  'vocal',
  'spatial',
  'eightD',
  'tube',
  'loudness',
  'limiter',
];

const VISUALIZER_MODES: Array<{
  id: VisualizerMode;
  label: string;
  Icon: React.FC<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'ribbon3d', label: 'Dalga 3D', Icon: Sparkles },
  { id: 'capsule', label: 'Kapsül', Icon: BarChart3 },
  { id: 'waveform', label: 'Osiloskop', Icon: AudioWaveform },
];

export const EffectsPanel: React.FC<EffectsPanelProps> = ({
  engineRef,
  isPlaying,
  effects,
  reverb,
  tuning,
  speed,
  visualizerMode,
  onToggleEffect,
  onReverbChange,
  onTuningChange,
  onSpeedChange,
  onVisualizerModeChange,
}) => {
  return (
    <section
      id="efektler"
      className="rounded-2xl border border-hairline bg-surface p-4 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
            Ses Efektleri ve Canlı Görselleştirici
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            3D yansımalı frekans dalgaları, noktalı kapsül çubuklar ve stereo DSP işleme
          </p>
        </div>

        <div
          role="group"
          aria-label="Görselleştirici stili"
          className="inline-flex rounded-lg border border-hairline bg-canvas p-1 gap-0.5"
        >
          {VISUALIZER_MODES.map(({ id, label, Icon }) => {
            const active = visualizerMode === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onVisualizerModeChange(id)}
                aria-pressed={active}
                className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  active
                    ? 'bg-surface-elevated text-fuchsia-300 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden={true} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Upgraded Multi-Mode Cinematic Visualizer */}
      <VisualizerCanvas
        engineRef={engineRef}
        isPlaying={isPlaying}
        mode={visualizerMode}
      />

      {/* Effect Switches + Reverb/Speed Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {EFFECT_KEYS.map((key) => {
            const active = effects[key];
            const meta = EFFECT_META[key];
            return (
              <button
                key={key}
                type="button"
                onClick={() => onToggleEffect(key)}
                aria-pressed={active}
                className={`flex min-h-[56px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                  key === 'limiter' ? 'sm:col-span-2' : ''
                } ${
                  active
                    ? 'border-accent/60 bg-accent/10'
                    : 'border-hairline bg-surface-elevated/60 hover:border-hairline-strong'
                }`}
              >
                <div className="min-w-0">
                  <div className={`text-sm font-medium ${active ? 'text-cyan-100' : 'text-slate-200'}`}>
                    {meta.label}
                  </div>
                  <div className="truncate text-[11px] text-slate-400">{meta.desc}</div>
                </div>
                <span
                  className={`shrink-0 font-mono text-[11px] font-semibold uppercase ${
                    active ? 'text-accent' : 'text-slate-500'
                  }`}
                >
                  {active ? 'Açık' : 'Kapalı'}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col justify-between gap-4 border-t border-hairline pt-4 lg:border-t-0 lg:border-l lg:pl-5 lg:pt-0">
          <div className="flex flex-col gap-2">
            <label
              htmlFor="reverb-select"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300"
            >
              <Waves className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Ortam yankısı</span>
            </label>
            <div className="relative">
              <select
                id="reverb-select"
                value={reverb}
                onChange={(e) => onReverbChange(e.target.value as ReverbPresetId)}
                className="min-h-[44px] w-full appearance-none rounded-xl border border-hairline bg-surface-elevated pl-3 pr-9 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {(Object.keys(REVERB_PRESETS) as ReverbPresetId[]).map((id) => (
                  <option key={id} value={id}>
                    {REVERB_PRESETS[id].label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
            </div>

            <div className="mt-1">
              <div className="flex justify-between text-xs text-slate-400">
                <label htmlFor="reverb-mix">Yankı yoğunluğu</label>
                <span className="font-mono text-slate-200 tabular-nums">
                  {Math.round(tuning.reverbMix * 100)}%
                </span>
              </div>
              <input
                id="reverb-mix"
                type="range"
                min={0}
                max={0.7}
                step={0.01}
                value={tuning.reverbMix}
                onChange={(e) => onTuningChange({ reverbMix: Number(e.target.value) })}
                disabled={reverb === 'none'}
                className="studio-range mt-1.5 w-full disabled:opacity-40"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-400">
              <label htmlFor="eightd-speed">8D dönüş hızı</label>
              <span className="font-mono text-slate-200 tabular-nums">
                {tuning.eightDSpeed.toFixed(1)}x
              </span>
            </div>
            <input
              id="eightd-speed"
              type="range"
              min={0.2}
              max={2.0}
              step={0.1}
              value={tuning.eightDSpeed}
              onChange={(e) => onTuningChange({ eightDSpeed: Number(e.target.value) })}
              className="studio-range mt-1.5 w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs text-slate-400">
              <label htmlFor="playback-speed">Oynatma hızı</label>
              <button
                type="button"
                onClick={() => onSpeedChange(1)}
                className="font-mono text-accent hover:underline tabular-nums"
              >
                {speed.toFixed(2)}x
              </button>
            </div>
            <input
              id="playback-speed"
              type="range"
              min={0.5}
              max={1.5}
              step={0.05}
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              className="studio-range studio-range-amber mt-1.5 w-full"
            />
          </div>
        </div>
      </div>
    </section>
  );
};
