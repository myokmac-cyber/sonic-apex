import React, { useEffect, useRef } from 'react';
import {
  DAX_BAND_HZ,
  DAX_PROFILES,
  IEQ_CURVES,
} from '../constants/audioPresets';
import type { DaxProfileId, DaxTuning, IeqCurveId } from '../types/audio';

interface DaxProfilesPanelProps {
  activeCurve: IeqCurveId;
  activeDax: DaxProfileId;
  tuning: DaxTuning;
  onSelectCurve: (curve: IeqCurveId) => void;
  onSelectDax: (profile: DaxProfileId) => void;
  onTuningChange: (patch: Partial<DaxTuning>) => void;
}

export const DaxProfilesPanel: React.FC<DaxProfilesPanelProps> = ({
  activeCurve,
  activeDax,
  tuning,
  onSelectCurve,
  onSelectDax,
  onTuningChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    if (!g) return;

    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, w, h);

      const L = 38;
      const T = 14;
      const R = 14;
      const B = 28;
      const innerW = Math.max(1, w - L - R);
      const innerH = Math.max(1, h - T - B);

      g.font = '10px "JetBrains Mono", monospace';
      for (let v = -300; v <= 250; v += 50) {
        const y = T + ((250 - v) / 550) * innerH;
        g.strokeStyle = v === 0 ? '#334863' : '#182230';
        g.lineWidth = v === 0 ? 1.2 : 1;
        g.beginPath();
        g.moveTo(L, y);
        g.lineTo(w - R, y);
        g.stroke();

        if (v % 100 === 0 || v === 0) {
          g.fillStyle = '#64748B';
          g.fillText(String(v), 4, y + 3);
        }
      }

      (Object.keys(IEQ_CURVES) as IeqCurveId[]).forEach((curveKey) => {
        const spec = IEQ_CURVES[curveKey];
        const isCurrent = curveKey === activeCurve;
        g.beginPath();
        g.lineWidth = isCurrent ? 2.6 : 1.3;
        g.strokeStyle = spec.color;
        g.globalAlpha = isCurrent ? 1 : 0.35;
        spec.values.forEach((val, idx) => {
          const x = L + (idx / (spec.values.length - 1)) * innerW;
          const y = T + ((250 - val) / 550) * innerH;
          if (idx === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        });
        g.stroke();
      });

      g.globalAlpha = 1;
      g.fillStyle = '#94A3B8';
      DAX_BAND_HZ.forEach((hz, idx) => {
        if (idx % 3 === 0 || idx === DAX_BAND_HZ.length - 1) {
          const x = L + (idx / (DAX_BAND_HZ.length - 1)) * innerW;
          const label = hz >= 1000 ? `${(hz / 1000).toFixed(hz >= 10000 ? 0 : 1)}k` : String(hz);
          g.fillText(label, Math.max(L, Math.min(w - 28, x - 10)), h - 8);
        }
      });
    };

    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [activeCurve]);

  return (
    <section
      id="profiller"
      className="flex-1 rounded-2xl border border-hairline bg-surface p-4 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
            DAX3 Profilleri ve İnce Ayarlar
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            20 bantlı IEQ eğri interpolasyonu · Aktif profil: {DAX_PROFILES[activeDax].name}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          {(Object.keys(IEQ_CURVES) as IeqCurveId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectCurve(id)}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                activeCurve === id
                  ? 'border-accent bg-accent/15 text-cyan-200'
                  : 'border-hairline bg-surface-elevated text-slate-300 hover:border-hairline-strong'
              }`}
            >
              <span
                className="h-1.5 w-3 rounded-full shrink-0"
                style={{ backgroundColor: IEQ_CURVES[id].color }}
                aria-hidden="true"
              />
              <span>{IEQ_CURVES[id].name}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 20-Band IEQ Curve Canvas */}
      <div className="rounded-xl border border-hairline bg-canvas p-2">
        <canvas
          ref={canvasRef}
          className="h-[188px] w-full block"
          aria-label="DAX3 IEQ 47 Hz - 19.6 kHz frekans eğrileri"
        />
      </div>

      {/* Profile Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {(Object.keys(DAX_PROFILES) as DaxProfileId[]).map((id) => {
          const active = activeDax === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectDax(id)}
              aria-pressed={active}
              className={`min-h-[44px] rounded-xl border px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                active
                  ? 'border-accent bg-accent/15 text-cyan-200'
                  : 'border-hairline bg-surface-elevated text-slate-300 hover:border-hairline-strong hover:text-slate-100'
              }`}
            >
              {DAX_PROFILES[id].name}
            </button>
          );
        })}
      </div>

      {/* Wired Fine-Tuning Controls (every slider maps to a real Web Audio filter!) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 border-t border-hairline pt-4">
        <div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <label htmlFor="land-bass" className="font-medium">
              Hoparlör alt bas güçlendirme
            </label>
            <span className="font-mono text-slate-400 tabular-nums">{tuning.landBass}</span>
          </div>
          <input
            id="land-bass"
            type="range"
            min={0}
            max={255}
            value={tuning.landBass}
            onChange={(e) => onTuningChange({ landBass: Number(e.target.value) })}
            className="studio-range mt-2 w-full"
          />
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={tuning.landOn}
              onChange={(e) => onTuningChange({ landOn: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
            <span>Alt bas katmanı etkin</span>
          </label>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <label htmlFor="vocal-clarity" className="font-medium">
              Diyalog ve netlik filtresi (3.8 kHz)
            </label>
            <span className="font-mono text-slate-400 tabular-nums">{tuning.vocalClarity}%</span>
          </div>
          <input
            id="vocal-clarity"
            type="range"
            min={0}
            max={100}
            value={tuning.vocalClarity}
            onChange={(e) => onTuningChange({ vocalClarity: Number(e.target.value) })}
            className="studio-range mt-2 w-full"
          />
          <p className="mt-2 text-[11px] text-slate-500">
            %50 nötr · Altı daha yumuşak, üstü daha belirgin konuşma ve enstrüman atağı
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <label htmlFor="hp-width" className="font-medium">
              Kulaklık sahne genişliği (Haas 3D)
            </label>
            <span className="font-mono text-slate-400 tabular-nums">{tuning.hpWidth}</span>
          </div>
          <input
            id="hp-width"
            type="range"
            min={0}
            max={255}
            value={tuning.hpWidth}
            onChange={(e) => onTuningChange({ hpWidth: Number(e.target.value) })}
            className="studio-range mt-2 w-full"
          />
          <label className="mt-2 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-400">
            <input
              type="checkbox"
              checked={tuning.hpOn}
              onChange={(e) => onTuningChange({ hpOn: e.target.checked })}
              className="h-4 w-4 accent-cyan-400"
            />
            <span>Kulaklık düzenleyicisi etkin</span>
          </label>
        </div>

        <div>
          <div className="flex items-center justify-between text-xs text-slate-300">
            <label htmlFor="virtual-bass" className="font-medium">
              Sanal bas gövdesi (84 Hz bağımsız)
            </label>
            <span className="font-mono text-amber-warm tabular-nums">Mod {tuning.virtualBass}</span>
          </div>
          <input
            id="virtual-bass"
            type="range"
            min={1}
            max={5}
            step={1}
            value={tuning.virtualBass}
            onChange={(e) => onTuningChange({ virtualBass: Number(e.target.value) })}
            className="studio-range studio-range-amber mt-2 w-full"
          />
          <p className="mt-2 text-[11px] text-slate-500">
            10 bantlı EQ ayarınızı bozmadan ayrı bir alt frekans filtresiyle çalışır
          </p>
        </div>
      </div>
    </section>
  );
};
