import React, { useState } from 'react';
import { Mic, Sparkles, Check, RotateCcw } from 'lucide-react';
import { EQ_LABELS } from '../constants/audioPresets';
import type { AdvisorResult } from '../types/audio';

interface AdvisorPanelProps {
  prompt: string;
  autoAdvisor: boolean;
  isPlaying: boolean;
  pendingResult: AdvisorResult | null;
  statusText: string;
  onPromptChange: (value: string) => void;
  onToggleAuto: (enabled: boolean) => void;
  onAnalyze: () => void;
  onApply: () => void;
  onClear: () => void;
}

const QUICK_PROMPTS = [
  'Bas güçlü olsun, vokaller net kalsın; tizler yorucu olmasın.',
  'Sıcak ve dolgun analog ton istiyorum.',
  'Konuşma ve podcast için vokal berraklığını artır.',
  'Geniş 3D sahne, detaylı ve canlı tizler.',
];

export const AdvisorPanel: React.FC<AdvisorPanelProps> = ({
  prompt,
  autoAdvisor,
  isPlaying,
  pendingResult,
  statusText,
  onPromptChange,
  onToggleAuto,
  onAnalyze,
  onApply,
  onClear,
}) => {
  const [micMessage, setMicMessage] = useState(
    'Sesli komut yalnızca cihaz üzerinde çevrimdışı Türkçe konuşma tanıma desteklenirse çalışır.'
  );

  const handleMic = async () => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        processLocally?: boolean;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        processLocally?: boolean;
        continuous: boolean;
        interimResults: boolean;
        onresult: ((e: { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }) => void) | null;
        onerror: ((e: { error?: string }) => void) | null;
        onend: (() => void) | null;
        start: () => void;
      };
    };

    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec || !('processLocally' in Rec.prototype)) {
      setMicMessage(
        'Bu tarayıcıda cihaz içi Türkçe ses tanıma desteklenmiyor. İsteğinizi doğrudan yazabilirsiniz.'
      );
      return;
    }

    try {
      const rec = new Rec();
      rec.lang = 'tr-TR';
      rec.processLocally = true;
      rec.continuous = false;
      rec.interimResults = false;
      setMicMessage('Dinleniyor...');
      rec.onresult = (e) => {
        const text = e.results?.[0]?.[0]?.transcript;
        if (text) {
          onPromptChange(text);
          setMicMessage(`Anlaşıldı: "${text}"`);
        }
      };
      rec.onerror = (e) => setMicMessage(`Mikrofon hatası: ${e.error ?? 'bilinmiyor'}`);
      rec.onend = () => {
        setMicMessage((prev) => (prev === 'Dinleniyor...' ? 'Dinleme tamamlandı.' : prev));
      };
      rec.start();
    } catch (err) {
      setMicMessage(
        `Mikrofon başlatılamadı: ${err instanceof Error ? err.message : 'izin gerekli'}`
      );
    }
  };

  return (
    <section
      id="danisman"
      className="flex-1 rounded-2xl border border-hairline bg-surface p-4 sm:p-6 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-semibold tracking-tight text-slate-100">
            Akıllı Ses Danışmanı
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Çevrimdışı kural tabanlı frekans analizi · {statusText}
          </p>
        </div>

        <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-hairline bg-surface-elevated px-3 text-xs font-medium text-slate-200">
          <input
            type="checkbox"
            checked={autoAdvisor}
            onChange={(e) => onToggleAuto(e.target.checked)}
            className="h-4 w-4 accent-cyan-400"
          />
          <span>Parça başlayınca otomatik uygula</span>
        </label>
      </div>

      {/* Quick Prompt Selector */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onPromptChange(q)}
            className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg border border-hairline bg-canvas px-3 text-xs text-slate-300 hover:border-hairline-strong hover:text-slate-100"
          >
            {q.length > 34 ? `${q.slice(0, 34)}...` : q}
          </button>
        ))}
      </div>

      {/* Input + Mic */}
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="Nasıl bir ses karakteri istiyorsunuz?"
          aria-label="Ses tercihi metni"
          className="min-h-[44px] flex-1 rounded-xl border border-hairline bg-canvas px-3.5 text-sm text-slate-100 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
        <button
          type="button"
          onClick={handleMic}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-hairline-strong bg-surface-elevated px-4 text-xs font-medium text-slate-200 hover:border-accent/60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Mic className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Sesle Yaz</span>
        </button>
      </div>
      <p className="text-[11px] text-slate-500">{micMessage}</p>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onAnalyze}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-4 text-xs font-semibold text-canvas hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-warm"
        >
          <Sparkles className="h-4 w-4" aria-hidden="true" />
          <span>Şimdi Analiz Et</span>
        </button>

        <button
          type="button"
          onClick={onApply}
          disabled={!pendingResult}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-hairline-strong bg-surface-elevated px-4 text-xs font-medium text-slate-100 hover:border-accent/60 disabled:opacity-40"
        >
          <Check className="h-4 w-4 text-accent" aria-hidden="true" />
          <span>Öneriyi Uygula</span>
        </button>

        <button
          type="button"
          onClick={onClear}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3 text-xs font-medium text-slate-400 hover:text-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Temizle</span>
        </button>
      </div>

      {/* Results & Measured 6-Band Energy */}
      <div
        aria-live="polite"
        className="rounded-xl border border-hairline bg-canvas p-4 text-xs leading-relaxed text-slate-300"
      >
        {pendingResult ? (
          <div className="space-y-3">
            <div className="font-medium text-slate-100">{pendingResult.summary}</div>
            <ul className="space-y-1 text-slate-400">
              {pendingResult.reasons.map((r, i) => (
                <li key={i}>• {r}</li>
              ))}
            </ul>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 border-t border-hairline pt-3 font-mono text-[10px] tabular-nums">
              {pendingResult.gains.map((g, i) => (
                <div key={EQ_LABELS[i]} className="text-center">
                  <div className="text-slate-500">{EQ_LABELS[i].replace(' Hz', '')}</div>
                  <div className={g > 0 ? 'text-accent' : g < 0 ? 'text-amber-warm' : 'text-slate-400'}>
                    {g > 0 ? `+${g.toFixed(1)}` : g.toFixed(1)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <span className="text-slate-400">
            {isPlaying
              ? 'Analiz için "Şimdi Analiz Et" düğmesine tıklayın.'
              : 'İsteğinizi yazın; parça çalarken gerçek zamanlı frekans dağılımı ölçülür ve size özel EQ önerisi hazırlanır.'}
          </span>
        )}
      </div>
    </section>
  );
};
