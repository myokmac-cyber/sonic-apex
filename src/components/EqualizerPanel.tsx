import React, { useMemo, useState } from 'react';
import { RotateCcw, Save, ShieldCheck, Trash2 } from 'lucide-react';
import { EQ_FREQUENCIES, EQ_LABELS, EQ_PRESETS } from '../constants/audioPresets';
import type { CustomEqPreset, PresetId } from '../types/audio';
import { evaluateEqResponseDb } from '../utils/audioMath';

interface EqualizerPanelProps {
  effectiveGains: number[];
  activePreset: PresetId | string | null;
  headroomEnabled: boolean;
  customPresets: CustomEqPreset[];
  onBandChange: (index: number, effectiveValue: number) => void;
  onSelectPreset: (presetId: PresetId) => void;
  onSelectCustomPreset: (preset: CustomEqPreset) => void;
  onSaveCustomPreset: (name: string) => void;
  onDeleteCustomPreset: (id: string) => void;
  onResetFlat: () => void;
  onToggleHeadroom: (enabled: boolean) => void;
}

export const EqualizerPanel: React.FC<EqualizerPanelProps> = ({
  effectiveGains,
  activePreset,
  headroomEnabled,
  customPresets,
  onBandChange,
  onSelectPreset,
  onSelectCustomPreset,
  onSaveCustomPreset,
  onDeleteCustomPreset,
  onResetFlat,
  onToggleHeadroom,
}) => {
  const [presetName, setPresetName] = useState('');
  const [showSave, setShowSave] = useState(false);

  // Build crisp responsive SVG path for real-time combined frequency curve
  const { strokePath, areaPath } = useMemo(() => {
    const W = 1000;
    const H = 120;
    const minLog = Math.log10(20);
    const maxLog = Math.log10(20000);
    const points = 96;
    const coords: string[] = [];

    for (let i = 0; i <= points; i++) {
      const t = i / points;
      const freq = Math.pow(10, minLog + t * (maxLog - minLog));
      const db = evaluateEqResponseDb(freq, effectiveGains);
      const x = t * W;
      const y = H / 2 - (db / 16) * (H / 2 - 10);
      coords.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }

    const stroke = `M ${coords.join(' L ')}`;
    const area = `${stroke} L ${W},${H / 2} L 0,${H / 2} Z`;
    return { strokePath: stroke, areaPath: area };
  }, [effectiveGains]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = presetName.trim();
    if (!trimmed) return;
    onSaveCustomPreset(trimmed);
    setPresetName('');
    setShowSave(false);
  };

  return (
    <section
      id="ekolayzer"
      className="rounded-2xl border border-hairline bg-surface p-4 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
            10 Bantlı Ekolayzer
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            ±12 dB hassas kazanç · Bandı sıfırlamak için değere çift tıklayın
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onResetFlat}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-hairline bg-surface-elevated px-3 text-xs font-medium text-slate-300 hover:border-hairline-strong hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sıfırla</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSave((s) => !s)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-accent/50 bg-accent/10 px-3 text-xs font-medium text-cyan-200 hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Ön Ayar Kaydet</span>
          </button>
        </div>
      </div>

      {/* Inline Save Custom Preset Form */}
      {showSave && (
        <form
          onSubmit={handleSave}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-hairline-strong bg-surface-elevated p-3"
        >
          <input
            type="text"
            value={presetName}
            onChange={(e) => setPresetName(e.target.value)}
            maxLength={32}
            placeholder="Örn: Gece Dinleme, Araç İçi..."
            aria-label="Özel ön ayar adı"
            autoFocus
            className="min-h-[40px] flex-1 min-w-[180px] rounded-lg border border-hairline bg-canvas px-3 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <button
            type="submit"
            disabled={!presetName.trim()}
            className="min-h-[40px] rounded-lg bg-accent px-4 text-xs font-semibold text-canvas disabled:opacity-40"
          >
            Kaydet
          </button>
          <button
            type="button"
            onClick={() => setShowSave(false)}
            className="min-h-[40px] rounded-lg px-3 text-xs text-slate-400 hover:text-slate-100"
          >
            Vazgeç
          </button>
        </form>
      )}

      {/* Built-in & Custom Presets Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {(Object.keys(EQ_PRESETS) as PresetId[]).map((id) => {
          const active = activePreset === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectPreset(id)}
              title={EQ_PRESETS[id].desc}
              className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg border px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                active
                  ? 'border-accent bg-accent/15 text-cyan-200'
                  : 'border-hairline bg-surface-elevated text-slate-300 hover:border-hairline-strong hover:text-slate-100'
              }`}
            >
              {EQ_PRESETS[id].label}
            </button>
          );
        })}

        {customPresets.map((preset) => {
          const active = activePreset === preset.id;
          return (
            <div
              key={preset.id}
              className={`inline-flex shrink-0 items-center rounded-lg border ${
                active
                  ? 'border-amber-warm bg-amber-warm/15'
                  : 'border-hairline-strong bg-surface-elevated'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectCustomPreset(preset)}
                className={`min-h-[40px] whitespace-nowrap px-3 text-xs font-medium ${
                  active ? 'text-amber-200' : 'text-slate-200'
                }`}
              >
                {preset.name}
              </button>
              <button
                type="button"
                onClick={() => onDeleteCustomPreset(preset.id)}
                aria-label={`${preset.name} ön ayarını sil`}
                className="flex h-[38px] w-8 items-center justify-center text-slate-500 hover:text-red-300"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Live Combined Response Curve */}
      <div className="flex items-stretch overflow-hidden rounded-xl border border-hairline bg-canvas px-3 py-2 gap-2">
        <svg
          viewBox="0 0 1000 120"
          preserveAspectRatio="none"
          className="h-[88px] min-w-0 flex-1"
          role="img"
          aria-label="Anlık 10 bantlı ekolayzer frekans tepki eğrisi"
        >
          <defs>
            <linearGradient id="eqFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.0" />
            </linearGradient>
          </defs>
          {/* Reference grid */}
          <line x1="0" y1="22" x2="1000" y2="22" stroke="#1A2433" strokeWidth="1" />
          <line x1="0" y1="60" x2="1000" y2="60" stroke="#2D3E55" strokeWidth="1.2" strokeDasharray="6 6" />
          <line x1="0" y1="98" x2="1000" y2="98" stroke="#1A2433" strokeWidth="1" />
          <path d={areaPath} fill="url(#eqFill)" />
          <path d={strokePath} fill="none" stroke="#22D3EE" strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
        <div className="flex flex-col justify-between py-0.5 text-right font-mono text-[10px] text-slate-500 tabular-nums shrink-0 w-10">
          <span>+12 dB</span>
          <span>0 dB</span>
          <span>-12 dB</span>
        </div>
      </div>

      {/* 10 Vertical Faders */}
      <div className="overflow-x-auto pb-1">
        <div className="grid min-w-[600px] grid-cols-10 divide-x divide-hairline/70 rounded-xl border border-hairline bg-canvas/70 py-3">
          {EQ_FREQUENCIES.map((freq, idx) => {
            const val = effectiveGains[idx] ?? 0;
            const label = EQ_LABELS[idx];
            return (
              <div key={freq} className="flex flex-col items-center gap-2 px-1">
                <button
                  type="button"
                  onDoubleClick={() => onBandChange(idx, 0)}
                  title="Sıfırlamak için çift tıklayın"
                  className={`font-mono text-xs font-medium tabular-nums ${
                    Math.abs(val) < 0.05
                      ? 'text-slate-400'
                      : val > 0
                      ? 'text-accent'
                      : 'text-amber-warm'
                  }`}
                >
                  {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)}
                </button>

                <input
                  type="range"
                  min={-12}
                  max={12}
                  step={0.5}
                  value={val}
                  onChange={(e) => onBandChange(idx, Number(e.target.value))}
                  aria-label={`${label} ekolayzer bandı`}
                  className="eq-fader"
                />

                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                  {label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Headroom Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-4">
        <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2.5 text-xs font-medium text-slate-200">
          <input
            type="checkbox"
            checked={headroomEnabled}
            onChange={(e) => onToggleHeadroom(e.target.checked)}
            className="h-4 w-4 rounded accent-cyan-400"
          />
          <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Otomatik EQ taşma koruması (Headroom)</span>
        </label>
        <span className="text-[11px] text-slate-400">
          Yüksek bant artışlarında dijital bozulmayı önler
        </span>
      </div>
    </section>
  );
};
