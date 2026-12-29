import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { WifiOff } from 'lucide-react';
import { SpeedInsights } from '@vercel/speed-insights/react';
import { SonicDspEngine } from './audio/dspEngine';
import { AdvisorPanel } from './components/AdvisorPanel';
import { DaxProfilesPanel } from './components/DaxProfilesPanel';
import { EffectsPanel } from './components/EffectsPanel';
import { EqualizerPanel } from './components/EqualizerPanel';
import { Header } from './components/Header';
import { InstallModal } from './components/InstallModal';
import { MobileNav } from './components/MobileNav';
import { PlayerPanel } from './components/PlayerPanel';
import { PlaylistPanel } from './components/PlaylistPanel';
import {
  DAX_PROFILES,
  EQ_PRESETS,
  OUTPUT_PROFILES,
  REVERB_PRESETS,
  STUDIO_COVER_URL,
} from './constants/audioPresets';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import type {
  AdvisorResult,
  CustomEqPreset,
  DaxProfileId,
  DaxTuning,
  EffectKey,
  IeqCurveId,
  OutputProfileId,
  PresetId,
  ReverbPresetId,
  StudioSettings,
  TrackItem,
  VisualizerMode,
} from './types/audio';
import {
  clamp,
  computeAdvisorRecommendation,
  computeEffectiveEQ,
  detectOutputProfile,
  effectiveToBaseEQ,
  getNextTrackIndex,
  interpolateDaxCurve,
} from './utils/audioMath';
import {
  exportSettingsJson,
  loadStudioSettings,
  parseImportedSettings,
  saveStudioSettings,
} from './utils/storage';

const DEMO_TRACK: TrackItem = {
  id: 'sonic-apex-demo-track',
  name: 'Gece Stüdyo Referansı (Demo)',
  folder: 'Dahili Sentezleyici',
  ext: 'loop',
  duration: 16,
  isDemo: true,
};

export default function App() {
  const [settings, setSettings] = useState<StudioSettings>(() => loadStudioSettings());
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isDemoActive, setIsDemoActive] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bypass, setBypass] = useState(false);
  const [engineReady, setEngineReady] = useState(false);
  const [sampleRate, setSampleRate] = useState<number | null>(null);
  const [deviceStatus, setDeviceStatus] = useState('Çıkış cihazı doğrulanmadı');
  const [selectedSinkId, setSelectedSinkId] = useState('');
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [advisorResult, setAdvisorResult] = useState<AdvisorResult | null>(null);
  const [advisorStatus, setAdvisorStatus] = useState('Hazır');
  const [toast, setToast] = useState<string | null>(null);
  const [installOpen, setInstallOpen] = useState(false);
  const [activeSection, setActiveSection] = useState('oynatici');

  const audioRef = useRef<HTMLAudioElement>(null);
  const engineRef = useRef<SonicDspEngine | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const sleepTimerRef = useRef<number | null>(null);
  const sleepTickRef = useRef<number | null>(null);
  const sleepFadeRef = useRef<number | null>(null);
  const autoAiTimerRef = useRef<number | null>(null);
  const autoBaselineRef = useRef<number[] | null>(null);
  const autoTrackKeyRef = useRef<string>('');
  const tracksRef = useRef<TrackItem[]>(tracks);
  tracksRef.current = tracks;
  const settingsRef = useRef<StudioSettings>(settings);
  settingsRef.current = settings;
  const bypassRef = useRef<boolean>(bypass);
  bypassRef.current = bypass;

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const effectiveGains = useMemo(
    () => computeEffectiveEQ(settings.baseEq, settings.outputProfile),
    [settings.baseEq, settings.outputProfile]
  );

  const currentTrack: TrackItem | null = isDemoActive
    ? DEMO_TRACK
    : currentIndex >= 0 && currentIndex < tracks.length
    ? tracks[currentIndex]
    : null;

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  // Persist studio settings to localStorage
  useEffect(() => {
    saveStudioSettings(settings);
  }, [settings]);

  // Ensure AudioContext & DSP engine initialized on user gesture
  const ensureEngine = useCallback((): SonicDspEngine | null => {
    if (!audioRef.current) return null;
    if (!engineRef.current) {
      engineRef.current = new SonicDspEngine();
    }
    const ok = engineRef.current.init(audioRef.current);
    if (!ok) {
      showToast('Ses motoru başlatılamadı.');
      return null;
    }
    const engine = engineRef.current;
    setEngineReady(true);
    setSampleRate(engine.sampleRate);
    const s = settingsRef.current;
    engine.applyEQ(computeEffectiveEQ(s.baseEq, s.outputProfile), s.headroomEnabled);
    engine.applyEffects({
      effects: s.effects,
      tuning: s.tuning,
      outputProfile: s.outputProfile,
      reverb: s.reverb,
      bypass: bypassRef.current,
      volume: s.volume,
      balance: s.balance,
    });
    return engine;
  }, [showToast]);

  // Sync EQ and DSP parameters whenever settings change
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engine.isInitialized) return;
    engine.applyEQ(effectiveGains, settings.headroomEnabled);
  }, [effectiveGains, settings.headroomEnabled]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine || !engine.isInitialized) return;
    engine.applyEffects({
      effects: settings.effects,
      tuning: settings.tuning,
      outputProfile: settings.outputProfile,
      reverb: settings.reverb,
      bypass,
      volume: settings.volume,
      balance: settings.balance,
    });
  }, [
    settings.effects,
    settings.tuning,
    settings.outputProfile,
    settings.reverb,
    settings.volume,
    settings.balance,
    bypass,
  ]);

  useEffect(() => {
    engineRef.current?.setPlayingState(isPlaying);
  }, [isPlaying]);

  // Apply playbackRate to both <audio> and demo synth
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = settings.speed;
    }
    engineRef.current?.setDemoRate(settings.speed);
  }, [settings.speed]);

  // Demo playback time updater
  useEffect(() => {
    if (!isDemoActive || !isPlaying) return;
    const id = window.setInterval(() => {
      if (engineRef.current) {
        setCurrentTime(engineRef.current.demoCurrentTime);
        setDuration(engineRef.current.demoDuration);
      }
    }, 180);
    return () => window.clearInterval(id);
  }, [isDemoActive, isPlaying]);

  // Cleanup Object URLs and timers on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (sleepTimerRef.current !== null) window.clearTimeout(sleepTimerRef.current);
      if (sleepTickRef.current !== null) window.clearInterval(sleepTickRef.current);
      if (sleepFadeRef.current !== null) window.clearInterval(sleepFadeRef.current);
      if (autoAiTimerRef.current !== null) window.clearTimeout(autoAiTimerRef.current);
      tracksRef.current.forEach((t) => {
        if (t.url) URL.revokeObjectURL(t.url);
      });
      engineRef.current?.dispose();
    };
  }, []);

  // Scroll-spy for mobile bottom tab bar
  useEffect(() => {
    const ids = ['oynatici', 'ekolayzer', 'efektler', 'profiller', 'danisman'];
    const onScroll = () => {
      const marker = window.scrollY + 180;
      let current = ids[0];
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.offsetTop <= marker) current = id;
      }
      setActiveSection(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Smart Advisor helper
  const runAdvisor = useCallback(
    (automatic: boolean) => {
      const engine = engineRef.current;
      const features = engine?.getSpectralFeatures() ?? {
        sub: 0,
        bass: 0,
        lowMid: 0,
        mid: 0,
        presence: 0,
        treble: 0,
      };
      const s = settingsRef.current;
      const trackKey = isDemoActive ? 'demo' : String(currentIndex);
      if (autoTrackKeyRef.current !== trackKey) {
        autoTrackKeyRef.current = trackKey;
        autoBaselineRef.current = s.baseEq.slice();
      }
      const baseline =
        automatic && autoBaselineRef.current ? autoBaselineRef.current : s.baseEq;

      const result = computeAdvisorRecommendation(
        s.advisorPrompt,
        baseline,
        s.outputProfile,
        features
      );
      setAdvisorResult(result);

      if (automatic) {
        setSettings((prev) => ({
          ...prev,
          baseEq: result.baseGains.slice(),
          activePreset: null,
          effects: {
            ...prev.effects,
            bass: result.bass,
            vocal: result.vocal,
            spatial: result.spatial,
            tube: result.warmth ? true : prev.effects.tube,
            limiter: true,
          },
        }));
        setAdvisorStatus('Otomatik uygulandı');
      } else {
        setAdvisorStatus('Öneri hazır');
      }
    },
    [currentIndex, isDemoActive]
  );

  // Schedule auto advisor shortly after playback begins
  useEffect(() => {
    if (autoAiTimerRef.current !== null) {
      window.clearTimeout(autoAiTimerRef.current);
      autoAiTimerRef.current = null;
    }
    if (!isPlaying || !settings.autoAdvisor || (!isDemoActive && currentIndex < 0)) {
      return;
    }
    autoAiTimerRef.current = window.setTimeout(() => {
      runAdvisor(true);
    }, 1600);
    return () => {
      if (autoAiTimerRef.current !== null) window.clearTimeout(autoAiTimerRef.current);
    };
  }, [isPlaying, currentIndex, isDemoActive, settings.autoAdvisor, runAdvisor]);

  // --- Playback Handlers ---
  const playTrackAt = useCallback(
    async (index: number) => {
      const target = tracksRef.current[index];
      if (!target || !target.url || !audioRef.current) return;
      const engine = ensureEngine();
      engine?.stopDemo(false);
      setIsDemoActive(false);

      const audio = audioRef.current;
      if (index !== currentIndex) {
        autoBaselineRef.current = null;
        autoTrackKeyRef.current = '';
      }
      setCurrentIndex(index);
      audio.src = target.url;
      audio.load();
      audio.playbackRate = settingsRef.current.speed;

      try {
        if (engine) await engine.resume();
        await audio.play();
        setIsPlaying(true);
      } catch (err) {
        showToast(
          `Oynatma hatası: ${err instanceof Error ? err.message : 'dosya açılamadı'}`
        );
      }
    },
    [currentIndex, ensureEngine, showToast]
  );

  const startDemo = useCallback(async () => {
    const engine = ensureEngine();
    if (!engine) return;
    if (audioRef.current) {
      audioRef.current.pause();
    }
    setIsDemoActive(true);
    setCurrentIndex(-1);
    autoBaselineRef.current = null;
    autoTrackKeyRef.current = '';
    await engine.resume();
    engine.startDemo(settingsRef.current.speed);
    setDuration(engine.demoDuration);
    setCurrentTime(engine.demoCurrentTime);
    setIsPlaying(true);
    showToast('Dahili stüdyo demosu çalıyor');
  }, [ensureEngine, showToast]);

  const handlePlayToggle = useCallback(async () => {
    if (isDemoActive) {
      const engine = ensureEngine();
      if (!engine) return;
      await engine.resume();
      if (isPlaying) {
        engine.pauseDemo();
        setIsPlaying(false);
      } else {
        engine.startDemo(settingsRef.current.speed);
        setIsPlaying(true);
      }
      return;
    }

    const audio = audioRef.current;
    if (tracksRef.current.length === 0 || !audio?.src) {
      if (tracksRef.current.length > 0) {
        await playTrackAt(Math.max(0, currentIndex));
      } else {
        await startDemo();
      }
      return;
    }

    const engine = ensureEngine();
    try {
      if (engine) await engine.resume();
      if (audio.paused) {
        await audio.play();
        setIsPlaying(true);
      } else {
        audio.pause();
        setIsPlaying(false);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Oynatma başarısız');
    }
  }, [currentIndex, ensureEngine, isDemoActive, isPlaying, playTrackAt, showToast, startDemo]);

  const handleNext = useCallback(() => {
    if (isDemoActive && tracksRef.current.length === 0) {
      engineRef.current?.seekDemo(0);
      setCurrentTime(0);
      return;
    }
    const nextIdx = getNextTrackIndex(
      currentIndex,
      tracksRef.current.length,
      settingsRef.current.shuffle,
      settingsRef.current.repeat
    );
    if (nextIdx !== null) {
      playTrackAt(nextIdx);
    } else {
      setIsPlaying(false);
    }
  }, [currentIndex, isDemoActive, playTrackAt]);

  const handlePrev = useCallback(() => {
    if (isDemoActive) {
      engineRef.current?.seekDemo(0);
      setCurrentTime(0);
      return;
    }
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }
    if (tracksRef.current.length === 0) return;
    const prevIdx =
      currentIndex <= 0
        ? settingsRef.current.repeat === 'all'
          ? tracksRef.current.length - 1
          : 0
        : currentIndex - 1;
    playTrackAt(prevIdx);
  }, [currentIndex, isDemoActive, playTrackAt]);

  const handleSeek = useCallback(
    (seconds: number) => {
      if (isDemoActive) {
        engineRef.current?.seekDemo(seconds);
        setCurrentTime(clamp(seconds, 0, engineRef.current?.demoDuration ?? 16));
      } else if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
        audioRef.current.currentTime = clamp(seconds, 0, audioRef.current.duration);
        setCurrentTime(audioRef.current.currentTime);
      }
    },
    [isDemoActive]
  );

  // Media Session API for Android lock screen & Bluetooth headset buttons
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.name,
        artist: 'Sonic Apex Pro',
        album: currentTrack.folder,
        artwork: [
          { src: STUDIO_COVER_URL, sizes: '512x512', type: 'image/jpeg' },
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        ],
      });
      navigator.mediaSession.setActionHandler('play', () => handlePlayToggle());
      navigator.mediaSession.setActionHandler('pause', () => handlePlayToggle());
      navigator.mediaSession.setActionHandler('previoustrack', () => handlePrev());
      navigator.mediaSession.setActionHandler('nexttrack', () => handleNext());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') handleSeek(details.seekTime);
      });
    } catch {
      // Unsupported browser capability
    }
  }, [currentTrack, handleNext, handlePlayToggle, handlePrev, handleSeek]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON'].includes(target.tagName)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayToggle();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setSettings((prev) => ({
          ...prev,
          volume: clamp(Number((prev.volume + 0.05).toFixed(2)), 0, 1),
        }));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setSettings((prev) => ({
          ...prev,
          volume: clamp(Number((prev.volume - 0.05).toFixed(2)), 0, 1),
        }));
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (e.key.toLowerCase() === 'm') {
        setSettings((prev) => ({ ...prev, volume: prev.volume > 0 ? 0 : 0.85 }));
      } else if (e.key.toLowerCase() === 'n') {
        handleNext();
      } else if (e.key.toLowerCase() === 'p') {
        handlePrev();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentTime, handleNext, handlePlayToggle, handlePrev, handleSeek]);

  // Sleep Timer with smooth fade-out & clean cancellation
  const cancelSleepTimers = () => {
    if (sleepTimerRef.current !== null) window.clearTimeout(sleepTimerRef.current);
    if (sleepTickRef.current !== null) window.clearInterval(sleepTickRef.current);
    if (sleepFadeRef.current !== null) window.clearInterval(sleepFadeRef.current);
    sleepTimerRef.current = null;
    sleepTickRef.current = null;
    sleepFadeRef.current = null;
  };

  const handleStartSleep = (minutes: number) => {
    cancelSleepTimers();
    if (!minutes || minutes <= 0) {
      setSleepRemainingSec(null);
      showToast('Uyku zamanlayıcısı kapatıldı');
      return;
    }
    const endTime = Date.now() + minutes * 60_000;
    setSleepRemainingSec(minutes * 60);
    showToast(`Uyku zamanlayıcısı: ${minutes} dk ayarlandı`);

    sleepTickRef.current = window.setInterval(() => {
      const rem = Math.max(0, Math.round((endTime - Date.now()) / 1000));
      setSleepRemainingSec(rem);
    }, 1000);

    sleepTimerRef.current = window.setTimeout(() => {
      const originalVol = settingsRef.current.volume;
      let step = 0;
      const steps = 16;
      sleepFadeRef.current = window.setInterval(() => {
        step += 1;
        const faded = originalVol * Math.max(0, 1 - step / steps);
        engineRef.current?.setVolume(faded);
        if (step >= steps) {
          cancelSleepTimers();
          if (audioRef.current) audioRef.current.pause();
          engineRef.current?.pauseDemo();
          setIsPlaying(false);
          setSleepRemainingSec(null);
          engineRef.current?.setVolume(originalVol);
          showToast('Uyku süresi doldu, oynatma duraklatıldı');
        }
      }, 250);
    }, minutes * 60_000);
  };

  // Device detection
  const detectDevices = useCallback(async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setDeviceStatus('Çıkış listesi desteklenmiyor');
      return;
    }
    try {
      const list = await navigator.mediaDevices.enumerateDevices();
      const outputs = list.filter(
        (d) =>
          d.kind === 'audiooutput' &&
          d.label &&
          d.deviceId !== 'default' &&
          d.deviceId !== 'communications'
      );
      const active = selectedSinkId
        ? outputs.find((o) => o.deviceId === selectedSinkId)
        : undefined;

      if (active) {
        const matched = detectOutputProfile(active.label);
        setDeviceStatus(`Çıkış: ${active.label}`);
        if (matched && matched !== settingsRef.current.outputProfile) {
          setSettings((prev) => ({ ...prev, outputProfile: matched }));
          showToast(`Profil otomatik seçildi: ${OUTPUT_PROFILES[matched].name}`);
        }
      } else if (outputs.length === 1) {
        setDeviceStatus(`Algılanan: ${outputs[0].label}`);
      } else {
        setDeviceStatus(
          outputs.length > 1
            ? 'Birden fazla çıkış mevcut'
            : 'Tarayıcı cihaz adını gizliyor'
        );
      }
    } catch {
      setDeviceStatus('Cihaz erişimi kısıtlı');
    }
  }, [selectedSinkId, showToast]);

  const handleChooseOutput = async () => {
    const md = navigator.mediaDevices as MediaDevices & {
      selectAudioOutput?: () => Promise<{ deviceId: string; label?: string }>;
    };
    if (!md?.selectAudioOutput) {
      showToast('Bu tarayıcı çıkış seçimi desteklemiyor; Android Bluetooth ayarlarını kullanın.');
      return;
    }
    try {
      const picked = await md.selectAudioOutput();
      setSelectedSinkId(picked.deviceId);
      const engine = ensureEngine();
      await engine?.setSinkId(picked.deviceId);
      if (picked.label) {
        const matched = detectOutputProfile(picked.label);
        setDeviceStatus(`Çıkış: ${picked.label}`);
        if (matched) {
          setSettings((prev) => ({ ...prev, outputProfile: matched }));
        }
      }
    } catch {
      showToast('Çıkış cihazı seçilemedi');
    }
  };

  useEffect(() => {
    detectDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', detectDevices);
    return () => {
      navigator.mediaDevices?.removeEventListener?.('devicechange', detectDevices);
    };
  }, [detectDevices]);

  // Playlist operations
  const handleAddFiles = (files: FileList | File[]) => {
    const incoming: TrackItem[] = [];
    for (const file of Array.from(files)) {
      const ext = (file.name.split('.').pop() ?? '').toLowerCase();
      if (
        !file.type.startsWith('audio/') &&
        !/^(mp3|wav|flac|ogg|m4a|aac|opus|wma)$/.test(ext)
      ) {
        continue;
      }
      const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      const folder = rel.includes('/')
        ? rel.split('/').slice(0, -1).join(' / ')
        : 'Yerel Kütüphane';
      incoming.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: file.name.replace(/\.[^.]+$/, ''),
        folder,
        ext: ext || 'ses',
        sizeBytes: file.size,
        url: URL.createObjectURL(file),
      });
    }
    if (!incoming.length) {
      showToast('Desteklenen ses dosyası bulunamadı');
      return;
    }
    const wasEmpty = tracks.length === 0;
    setTracks((prev) => [...prev, ...incoming]);
    showToast(`${incoming.length} parça listeye eklendi`);
    if (wasEmpty && !isDemoActive) {
      setTimeout(() => playTrackAt(0), 50);
    }
  };

  const handleRemoveTrack = (index: number) => {
    const target = tracks[index];
    if (target?.url) URL.revokeObjectURL(target.url);
    const next = tracks.filter((_, i) => i !== index);
    setTracks(next);

    if (index === currentIndex) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute('src');
        audioRef.current.load();
      }
      setCurrentIndex(-1);
      setIsPlaying(false);
      setCurrentTime(0);
      setDuration(0);
    } else if (index < currentIndex) {
      setCurrentIndex((prev) => prev - 1);
    }
  };

  const handleMoveTrack = (from: number, to: number) => {
    if (to < 0 || to >= tracks.length) return;
    setTracks((prev) => {
      const copy = prev.slice();
      const [item] = copy.splice(from, 1);
      copy.splice(to, 0, item);
      return copy;
    });
    if (currentIndex === from) setCurrentIndex(to);
    else if (from < currentIndex && to >= currentIndex) setCurrentIndex((c) => c - 1);
    else if (from > currentIndex && to <= currentIndex) setCurrentIndex((c) => c + 1);
  };

  const handleClearAll = () => {
    tracks.forEach((t) => {
      if (t.url) URL.revokeObjectURL(t.url);
    });
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    engineRef.current?.stopDemo(true);
    setTracks([]);
    setCurrentIndex(-1);
    setIsDemoActive(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    showToast('Müzik listesi temizlendi');
  };

  // EQ & DSP update handlers
  const handleBandChange = (idx: number, effVal: number) => {
    ensureEngine();
    const updatedEff = effectiveGains.slice();
    updatedEff[idx] = effVal;
    const nextBase = effectiveToBaseEQ(updatedEff, settings.outputProfile);
    setSettings((prev) => ({ ...prev, baseEq: nextBase, activePreset: null }));
  };

  const handleSelectPreset = (id: PresetId) => {
    ensureEngine();
    setSettings((prev) => ({
      ...prev,
      baseEq: EQ_PRESETS[id].gains.slice(),
      activePreset: id,
    }));
    showToast(`${EQ_PRESETS[id].label} etkin`);
  };

  const handleSaveCustomPreset = (name: string) => {
    const newPreset: CustomEqPreset = {
      id: `custom-${Date.now()}`,
      name,
      gains: settings.baseEq.slice(),
      createdAt: Date.now(),
    };
    setSettings((prev) => ({
      ...prev,
      activePreset: newPreset.id,
      customPresets: [...prev.customPresets, newPreset],
    }));
    showToast(`"${name}" kaydedildi`);
  };

  const handleSelectCustomPreset = (preset: CustomEqPreset) => {
    ensureEngine();
    setSettings((prev) => ({
      ...prev,
      baseEq: preset.gains.slice(),
      activePreset: preset.id,
    }));
    showToast(`"${preset.name}" yüklendi`);
  };

  const handleDeleteCustomPreset = (id: string) => {
    setSettings((prev) => ({
      ...prev,
      activePreset: prev.activePreset === id ? null : prev.activePreset,
      customPresets: prev.customPresets.filter((p) => p.id !== id),
    }));
    showToast('Özel ön ayar silindi');
  };

  const handleSelectCurve = (curveId: IeqCurveId) => {
    ensureEngine();
    const interpolated = interpolateDaxCurve(curveId);
    setSettings((prev) => ({
      ...prev,
      activeCurve: curveId,
      baseEq: interpolated,
      activePreset: null,
    }));
  };

  const handleSelectDax = (profileId: DaxProfileId) => {
    ensureEngine();
    const spec = DAX_PROFILES[profileId];
    const interpolated = interpolateDaxCurve(spec.curve);
    setSettings((prev) => ({
      ...prev,
      activeDax: profileId,
      activeCurve: spec.curve,
      baseEq: interpolated,
      activePreset: null,
      effects: {
        ...prev.effects,
        vocal: spec.vocal,
        bass: spec.bass,
        spatial: spec.spatial,
      },
    }));
    showToast(`${spec.name} profili etkin`);
  };

  const handleToggleEffect = (key: EffectKey) => {
    ensureEngine();
    setSettings((prev) => ({
      ...prev,
      effects: { ...prev.effects, [key]: !prev.effects[key] },
    }));
  };

  const handleReverbChange = (preset: ReverbPresetId) => {
    ensureEngine();
    setSettings((prev) => ({
      ...prev,
      reverb: preset,
      tuning: {
        ...prev.tuning,
        reverbMix:
          preset === 'none' ? prev.tuning.reverbMix : REVERB_PRESETS[preset].defaultMix,
      },
    }));
  };

  const handleTuningChange = (patch: Partial<DaxTuning>) => {
    ensureEngine();
    setSettings((prev) => ({
      ...prev,
      tuning: { ...prev.tuning, ...patch },
    }));
  };

  const handleExportSettings = () => {
    const json = exportSettingsJson(settings);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sonic-apex-ayarlar.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Ayar yedeği indirildi');
  };

  const handleImportSettings = (raw: string) => {
    const imported = parseImportedSettings(raw);
    if (!imported) {
      showToast('Geçersiz yedek dosyası');
      return;
    }
    setSettings(imported);
    showToast('Ayarlar başarıyla içe aktarıldı');
  };

  return (
    <div className="min-h-screen bg-canvas text-slate-100">
      <Header onOpenInstall={() => setInstallOpen(true)} isInstalled={isInstalled} />

      <main className="mx-auto max-w-7xl px-3.5 sm:px-6 pt-4 sm:pt-6 pb-24 md:pb-12 space-y-5">
        {/* Upper Studio Deck: Player + Playlist Queue side by side on desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 flex flex-col">
            <PlayerPanel
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              isDemoActive={isDemoActive}
              currentTime={currentTime}
              duration={duration}
              volume={settings.volume}
              balance={settings.balance}
              shuffle={settings.shuffle}
              repeat={settings.repeat}
              bypass={bypass}
              engineReady={engineReady}
              sampleRate={sampleRate}
              outputProfile={settings.outputProfile}
              deviceStatus={deviceStatus}
              sleepRemainingSec={sleepRemainingSec}
              onPlayToggle={handlePlayToggle}
              onStartDemo={startDemo}
              onPrev={handlePrev}
              onNext={handleNext}
              onSeek={handleSeek}
              onVolumeChange={(v) => {
                setSettings((prev) => ({ ...prev, volume: clamp(v, 0, 1) }));
                engineRef.current?.setVolume(v);
              }}
              onBalanceChange={(b) => {
                setSettings((prev) => ({ ...prev, balance: clamp(b, -1, 1) }));
                engineRef.current?.setBalance(b);
              }}
              onToggleShuffle={() =>
                setSettings((prev) => ({ ...prev, shuffle: !prev.shuffle }))
              }
              onCycleRepeat={() =>
                setSettings((prev) => ({
                  ...prev,
                  repeat:
                    prev.repeat === 'off'
                      ? 'all'
                      : prev.repeat === 'all'
                      ? 'one'
                      : 'off',
                }))
              }
              onToggleBypass={() => {
                ensureEngine();
                setBypass((b) => !b);
              }}
              onOutputProfileChange={(p: OutputProfileId) => {
                ensureEngine();
                setSettings((prev) => ({ ...prev, outputProfile: p }));
              }}
              onDetectDevices={detectDevices}
              onChooseOutput={handleChooseOutput}
              onStartSleep={handleStartSleep}
            />
          </div>

          <div className="lg:col-span-5 flex flex-col">
            <PlaylistPanel
              tracks={tracks}
              currentIndex={currentIndex}
              isPlaying={isPlaying && !isDemoActive}
              onAddFiles={handleAddFiles}
              onSelectTrack={playTrackAt}
              onRemoveTrack={handleRemoveTrack}
              onMoveTrack={handleMoveTrack}
              onClearAll={handleClearAll}
              onStartDemo={startDemo}
            />
          </div>
        </div>

        {/* 10-Band Parametric Equalizer */}
        <EqualizerPanel
          effectiveGains={effectiveGains}
          activePreset={settings.activePreset}
          headroomEnabled={settings.headroomEnabled}
          customPresets={settings.customPresets}
          onBandChange={handleBandChange}
          onSelectPreset={handleSelectPreset}
          onSelectCustomPreset={handleSelectCustomPreset}
          onSaveCustomPreset={handleSaveCustomPreset}
          onDeleteCustomPreset={handleDeleteCustomPreset}
          onResetFlat={() => handleSelectPreset('flat')}
          onToggleHeadroom={(enabled) =>
            setSettings((prev) => ({ ...prev, headroomEnabled: enabled }))
          }
        />

        {/* Effects & Dual Live Visualizer */}
        <EffectsPanel
          engineRef={engineRef}
          isPlaying={isPlaying}
          effects={settings.effects}
          reverb={settings.reverb}
          tuning={settings.tuning}
          speed={settings.speed}
          visualizerMode={settings.visualizerMode}
          onToggleEffect={handleToggleEffect}
          onReverbChange={handleReverbChange}
          onTuningChange={handleTuningChange}
          onSpeedChange={(rate) =>
            setSettings((prev) => ({ ...prev, speed: clamp(rate, 0.5, 1.5) }))
          }
          onVisualizerModeChange={(mode: VisualizerMode) =>
            setSettings((prev) => ({ ...prev, visualizerMode: mode }))
          }
        />

        {/* Lower Split: DAX3 Profiles + Smart Offline Advisor */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-7 flex flex-col">
            <DaxProfilesPanel
              activeCurve={settings.activeCurve}
              activeDax={settings.activeDax}
              tuning={settings.tuning}
              onSelectCurve={handleSelectCurve}
              onSelectDax={handleSelectDax}
              onTuningChange={handleTuningChange}
            />
          </div>

          <div className="xl:col-span-5 flex flex-col">
            <AdvisorPanel
              prompt={settings.advisorPrompt}
              autoAdvisor={settings.autoAdvisor}
              isPlaying={isPlaying}
              pendingResult={advisorResult}
              statusText={advisorStatus}
              onPromptChange={(value) =>
                setSettings((prev) => ({ ...prev, advisorPrompt: value }))
              }
              onToggleAuto={(enabled) => {
                setSettings((prev) => ({ ...prev, autoAdvisor: enabled }));
                setAdvisorStatus(enabled ? 'Otomatik mod açık' : 'Elle kontrol modu');
              }}
              onAnalyze={() => runAdvisor(false)}
              onApply={() => {
                if (!advisorResult) return;
                ensureEngine();
                setSettings((prev) => ({
                  ...prev,
                  baseEq: advisorResult.baseGains.slice(),
                  activePreset: null,
                  effects: {
                    ...prev.effects,
                    bass: advisorResult.bass,
                    vocal: advisorResult.vocal,
                    spatial: advisorResult.spatial,
                    tube: advisorResult.warmth ? true : prev.effects.tube,
                    limiter: true,
                  },
                }));
                setAdvisorStatus('Öneri uygulandı');
                showToast('Danışman önerisi uygulandı');
              }}
              onClear={() => {
                setAdvisorResult(null);
                setAdvisorStatus('Temizlendi');
              }}
            />
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-5 text-xs text-slate-500">
          <span>Sonic Apex Pro · Tüm ses işleme ve analiz cihazınızda yerel olarak yapılır</span>
          <button
            type="button"
            onClick={() => setInstallOpen(true)}
            className="text-slate-400 hover:text-accent underline-offset-4 hover:underline"
          >
            Mobil kurulum ve APK rehberi
          </button>
        </footer>
      </main>

      <MobileNav activeSection={activeSection} />

      <InstallModal
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        isInstallable={isInstallable}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstallPWA={install}
        onExportSettings={handleExportSettings}
        onImportSettings={handleImportSettings}
      />

      {/* Offline Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 md:bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-xl border border-amber-warm/50 bg-surface-elevated px-3.5 py-2 text-xs font-medium text-amber-200 shadow-lg"
        >
          <WifiOff className="h-3.5 w-3.5 text-amber-warm" aria-hidden="true" />
          <span>Çevrimdışı mod — Yerel DSP aktif</span>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[72px] md:bottom-5 left-3 right-3 md:left-auto md:right-5 z-40 mx-auto md:mx-0 max-w-sm rounded-xl border border-accent/50 bg-surface-elevated px-4 py-2.5 text-center md:text-left text-xs font-medium text-slate-100 shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Underlying HTML5 Audio Element */}
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => {
          if (!isDemoActive) setIsPlaying(false);
        }}
        onLoadedMetadata={(e) => {
          const el = e.currentTarget;
          el.playbackRate = settingsRef.current.speed;
          setDuration(Number.isFinite(el.duration) ? el.duration : 0);
          setTracks((prev) =>
            prev.map((t, i) =>
              i === currentIndex && Number.isFinite(el.duration)
                ? { ...t, duration: el.duration }
                : t
            )
          );
        }}
        onTimeUpdate={(e) => {
          if (!isDemoActive) setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          if (settingsRef.current.repeat === 'one' && audioRef.current) {
            audioRef.current.currentTime = 0;
            audioRef.current.play().catch(() => {});
          } else {
            handleNext();
          }
        }}
        onError={() => {
          if (audioRef.current?.error) {
            showToast('Ses dosyası açılamadı veya biçim desteklenmiyor');
          }
        }}
      />

      <SpeedInsights />
    </div>
  );
}
