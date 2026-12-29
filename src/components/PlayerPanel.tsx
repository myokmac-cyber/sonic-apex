import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Repeat,
  Repeat1,
  Volume2,
  VolumeX,
  Moon,
  Headphones,
  RefreshCw,
  Sliders,
  Radio,
  Power,
  ChevronDown,
} from 'lucide-react';
import { OUTPUT_PROFILES, STUDIO_COVER_URL } from '../constants/audioPresets';
import type { OutputProfileId, RepeatMode, TrackItem } from '../types/audio';
import { formatTime } from '../utils/audioMath';

interface PlayerPanelProps {
  currentTrack: TrackItem | null;
  isPlaying: boolean;
  isDemoActive: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  balance: number;
  shuffle: boolean;
  repeat: RepeatMode;
  bypass: boolean;
  engineReady: boolean;
  sampleRate: number | null;
  outputProfile: OutputProfileId;
  deviceStatus: string;
  sleepRemainingSec: number | null;
  onPlayToggle: () => void;
  onStartDemo: () => void;
  onPrev: () => void;
  onNext: () => void;
  onSeek: (seconds: number) => void;
  onVolumeChange: (val: number) => void;
  onBalanceChange: (val: number) => void;
  onToggleShuffle: () => void;
  onCycleRepeat: () => void;
  onToggleBypass: () => void;
  onOutputProfileChange: (profile: OutputProfileId) => void;
  onDetectDevices: () => void;
  onChooseOutput: () => void;
  onStartSleep: (minutes: number) => void;
}

export const PlayerPanel: React.FC<PlayerPanelProps> = ({
  currentTrack,
  isPlaying,
  isDemoActive,
  currentTime,
  duration,
  volume,
  balance,
  shuffle,
  repeat,
  bypass,
  engineReady,
  sampleRate,
  outputProfile,
  deviceStatus,
  sleepRemainingSec,
  onPlayToggle,
  onStartDemo,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onBalanceChange,
  onToggleShuffle,
  onCycleRepeat,
  onToggleBypass,
  onOutputProfileChange,
  onDetectDevices,
  onChooseOutput,
  onStartSleep,
}) => {
  const [sleepMinutes, setSleepMinutes] = useState(30);
  const [imgError, setImgError] = useState(false);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const balanceLabel =
    Math.abs(balance) < 0.03
      ? 'Merkez'
      : balance < 0
      ? `Sol ${Math.round(Math.abs(balance) * 100)}%`
      : `Sağ ${Math.round(Math.abs(balance) * 100)}%`;

  const repeatLabel =
    repeat === 'off' ? 'Tekrar kapalı' : repeat === 'all' ? 'Tüm liste' : 'Tek parça';

  const sleepLabel =
    sleepRemainingSec !== null
      ? `${Math.ceil(sleepRemainingSec / 60)} dk kaldı`
      : 'Kapalı';

  return (
    <section
      id="oynatici"
      className="flex-1 rounded-2xl border border-hairline bg-surface p-4 sm:p-6 flex flex-col gap-5"
    >
      {/* Section Heading & Studio Master Bypass */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-slate-100">
            Müzik Oynatıcı
          </h1>
          <p className="mt-0.5 text-xs text-slate-400 flex flex-wrap items-center gap-1.5 tabular-nums">
            <span>{engineReady ? 'DSP motoru aktif' : 'DSP motoru hazır'}</span>
            {sampleRate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">{(sampleRate / 1000).toFixed(1)} kHz</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>Yerel işleme</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleBypass}
          aria-pressed={bypass}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
            bypass
              ? 'border-amber-warm/60 bg-amber-warm/15 text-amber-300'
              : 'border-accent/50 bg-accent/10 text-cyan-200 hover:bg-accent/15'
          }`}
        >
          <Power className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{bypass ? 'A/B: Ham Ses (Bypass)' : 'Efektler Açık'}</span>
        </button>
      </div>

      {/* Hero Track Display */}
      <div className="flex items-center gap-4 sm:gap-5">
        <div className="relative h-24 w-24 sm:h-32 sm:w-32 shrink-0 overflow-hidden rounded-2xl border border-hairline-strong bg-surface-elevated">
          {!imgError ? (
            <img
              src={STUDIO_COVER_URL}
              alt="Sonic Apex stüdyo plak ve ses kadranı"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className={`h-full w-full object-cover transition-transform duration-500 ${
                isPlaying ? 'animate-vinyl scale-110' : ''
              }`}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 via-slate-900 to-cyan-950">
              <Radio className="h-9 w-9 text-accent" aria-hidden="true" />
            </div>
          )}
          <div className="pointer-events-none absolute inset-0 rounded-2xl ring-1 ring-inset ring-white/10" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-accent">
            {isPlaying
              ? isDemoActive
                ? 'Stüdyo demosu çalıyor'
                : 'Çalıyor'
              : currentTrack
              ? 'Duraklatıldı'
              : 'Beklemede'}
          </div>
          <h2 className="mt-1 font-display text-lg sm:text-2xl font-semibold leading-snug text-slate-100 break-words line-clamp-2">
            {currentTrack ? currentTrack.name : 'Henüz parça seçilmedi'}
          </h2>
          <p className="mt-1 text-xs text-slate-400 line-clamp-2 leading-relaxed">
            {currentTrack
              ? `${currentTrack.folder} · ${currentTrack.ext.toUpperCase()}`
              : 'Cihazınızdan müzik ekleyin veya dahili stüdyo demosunu başlatın'}
          </p>

          {!currentTrack && (
            <button
              type="button"
              onClick={onStartDemo}
              className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-hairline-strong bg-surface-elevated px-3.5 py-2 text-xs font-medium text-slate-100 transition hover:border-accent/60 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Radio className="h-3.5 w-3.5 text-amber-warm" aria-hidden="true" />
              <span>Stüdyo Demosu Çal</span>
            </button>
          )}
        </div>
      </div>

      {/* Progress Scrubber */}
      <div className="flex flex-col gap-1.5">
        <input
          type="range"
          min={0}
          max={100}
          step={0.1}
          value={progressPct}
          onChange={(e) => {
            if (duration > 0) {
              onSeek((Number(e.target.value) / 100) * duration);
            }
          }}
          aria-label="Parçada ilerle"
          className="studio-range h-6 w-full"
        />
        <div className="flex items-center justify-between font-mono text-xs text-slate-400 tabular-nums">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Transport & Secondary Playback Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleShuffle}
            aria-label="Karışık çalma"
            aria-pressed={shuffle}
            title="Karışık çalma"
            className={`flex h-11 w-11 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              shuffle
                ? 'border-accent/60 bg-accent/15 text-accent'
                : 'border-hairline bg-surface-elevated text-slate-400 hover:text-slate-100'
            }`}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onPrev}
            aria-label="Önceki parça"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-surface-elevated text-slate-100 transition hover:border-hairline-strong active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <SkipBack className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onPlayToggle}
            aria-label={isPlaying ? 'Duraklat' : 'Oynat'}
            className="inline-flex h-13 min-w-[126px] items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-canvas transition hover:bg-cyan-300 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-warm"
          >
            {isPlaying ? (
              <>
                <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Duraklat</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                <span>Oynat</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onNext}
            aria-label="Sonraki parça"
            className="flex h-12 w-12 items-center justify-center rounded-xl border border-hairline bg-surface-elevated text-slate-100 transition hover:border-hairline-strong active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <SkipForward className="h-5 w-5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onCycleRepeat}
            aria-label={repeatLabel}
            title={repeatLabel}
            className={`flex h-11 w-11 items-center justify-center rounded-xl border transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              repeat !== 'off'
                ? 'border-accent/60 bg-accent/15 text-accent'
                : 'border-hairline bg-surface-elevated text-slate-400 hover:text-slate-100'
            }`}
          >
            {repeat === 'one' ? (
              <Repeat1 className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Repeat className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Volume */}
        <div className="flex w-full sm:w-44 items-center gap-2.5">
          <button
            type="button"
            onClick={() => onVolumeChange(volume > 0 ? 0 : 0.85)}
            aria-label={volume > 0 ? 'Sesi kapat' : 'Sesi aç'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-surface-elevated hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {volume === 0 ? (
              <VolumeX className="h-4 w-4 text-amber-warm" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label="Ana ses seviyesi"
            className="studio-range flex-1"
          />
          <span className="w-9 text-right font-mono text-xs text-slate-300 tabular-nums">
            {Math.round(volume * 100)}%
          </span>
        </div>
      </div>

      <div className="border-t border-hairline pt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Output Profile */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="output-profile" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300">
              <Headphones className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              <span>Ses çıkışı profili</span>
            </label>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onDetectDevices}
                aria-label="Çıkış cihazını denetle"
                className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-2 text-[11px] font-medium text-slate-400 hover:bg-surface-elevated hover:text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <RefreshCw className="h-3 w-3" aria-hidden="true" />
                <span>Denetle</span>
              </button>
              <button
                type="button"
                onClick={onChooseOutput}
                className="inline-flex min-h-[34px] items-center rounded-md px-2 text-[11px] font-medium text-accent hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Cihaz seç
              </button>
            </div>
          </div>
          <div className="relative">
            <select
              id="output-profile"
              value={outputProfile}
              onChange={(e) => onOutputProfileChange(e.target.value as OutputProfileId)}
              className="min-h-[44px] w-full appearance-none rounded-xl border border-hairline bg-surface-elevated pl-3 pr-9 text-sm text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {(Object.keys(OUTPUT_PROFILES) as OutputProfileId[]).map((id) => (
                <option key={id} value={id}>
                  {OUTPUT_PROFILES[id].name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
          </div>
          <p className="text-[11px] leading-relaxed text-slate-400">
            {OUTPUT_PROFILES[outputProfile].label} · {deviceStatus}
          </p>
        </div>

        {/* Balance + Sleep Timer */}
        <div className="flex flex-col justify-between gap-3">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-300">
              <label htmlFor="stereo-balance" className="inline-flex items-center gap-1.5 font-medium">
                <Sliders className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Sol / sağ denge</span>
              </label>
              <button
                type="button"
                onClick={() => onBalanceChange(0)}
                className="font-mono text-[11px] text-accent hover:underline tabular-nums"
              >
                {balanceLabel}
              </button>
            </div>
            <input
              id="stereo-balance"
              type="range"
              min={-1}
              max={1}
              step={0.01}
              value={balance}
              onChange={(e) => onBalanceChange(Number(e.target.value))}
              className="studio-range mt-2 w-full"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <label htmlFor="sleep-select" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 whitespace-nowrap">
              <Moon className="h-3.5 w-3.5 text-amber-warm" aria-hidden="true" />
              <span>Uyku</span>
            </label>
            <div className="relative">
              <select
                id="sleep-select"
                value={sleepMinutes}
                onChange={(e) => setSleepMinutes(Number(e.target.value))}
                className="min-h-[38px] appearance-none rounded-lg border border-hairline bg-surface-elevated pl-2.5 pr-7 text-xs text-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <option value={0}>Kapat</option>
                <option value={15}>15 dk</option>
                <option value={30}>30 dk</option>
                <option value={45}>45 dk</option>
                <option value={60}>1 saat</option>
                <option value={90}>1,5 saat</option>
                <option value={120}>2 saat</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
            </div>
            <button
              type="button"
              onClick={() => onStartSleep(sleepRemainingSec !== null && sleepMinutes === 0 ? 0 : sleepMinutes)}
              className="min-h-[38px] rounded-lg border border-hairline-strong bg-surface-elevated px-3 text-xs font-medium text-slate-100 hover:border-accent/60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {sleepRemainingSec !== null ? 'Güncelle' : 'Başlat'}
            </button>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
              {sleepLabel}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
