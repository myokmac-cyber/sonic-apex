import { EQ_FREQUENCIES, REVERB_PRESETS } from '../constants/audioPresets';
import type {
  DaxTuning,
  EffectState,
  ReverbPresetId,
  SpectralFeatures,
} from '../types/audio';
import {
  clamp,
  computeHeadroomGain,
  extractSpectralFeatures,
} from '../utils/audioMath';
import { buildDemoAudioBuffer } from './demoSynth';

function buildTubeCurve(amount: number): Float32Array<ArrayBuffer> {
  const samples = 4096;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const norm = amount > 0 ? Math.tanh(1 + amount / 18) : 1;
  for (let i = 0; i < samples; i++) {
    const x = (2 * i) / (samples - 1) - 1;
    curve[i] = amount > 0 ? Math.tanh((1 + amount / 18) * x) / norm : x;
  }
  return curve;
}

function buildImpulseResponse(
  ctx: AudioContext,
  duration: number,
  decay: number
): AudioBuffer {
  const safeDuration = Math.max(0.15, duration);
  const length = Math.floor(ctx.sampleRate * safeDuration);
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      // Early reflection density shape with smooth tail
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

/**
 * Singleton Web Audio DSP Engine.
 * Fixes the original HTML's routing bugs:
 * - Balance (L/R pan) now governs the ENTIRE processed mix (direct + 3D spatial + reverb).
 * - 3D Spatial uses complementary L/R stereo Haas delays (no muddy mono comb filtering).
 * - Virtual Bass & Vocal Clarity each have dedicated BiquadFilterNodes instead of corrupting EQ bands.
 * - 8D rotation pauses smoothly when audio pauses.
 */
export class SonicDspEngine {
  private ctx: AudioContext | null = null;
  private mediaElement: HTMLAudioElement | null = null;
  private mediaSource: MediaElementAudioSourceNode | null = null;
  private inputBus: GainNode | null = null;
  private dryGain: GainNode | null = null;
  private processedGain: GainNode | null = null;

  private eqFilters: BiquadFilterNode[] = [];
  private subFilter: BiquadFilterNode | null = null;
  private virtualBassFilter: BiquadFilterNode | null = null;
  private vocalFilter: BiquadFilterNode | null = null;
  private clarityFilter: BiquadFilterNode | null = null;
  private loudnessLow: BiquadFilterNode | null = null;
  private loudnessHigh: BiquadFilterNode | null = null;
  private tubeShaper: WaveShaperNode | null = null;
  private headroomGain: GainNode | null = null;
  private eightDPan: StereoPannerNode | null = null;

  // Spatial stereo Haas branch
  private spatialSplitter: ChannelSplitterNode | null = null;
  private spatialMerger: ChannelMergerNode | null = null;
  private spatialDelayL: DelayNode | null = null;
  private spatialDelayR: DelayNode | null = null;
  private spatialHp: BiquadFilterNode | null = null;
  private spatialWet: GainNode | null = null;

  // Convolution reverb branch
  private convolver: ConvolverNode | null = null;
  private reverbWet: GainNode | null = null;
  private currentReverb: ReverbPresetId = 'none';

  // Post-mix balance + limiter + master + meters
  private balancePan: StereoPannerNode | null = null;
  private limiter: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  public analyser: AnalyserNode | null = null;
  public analyserL: AnalyserNode | null = null;
  public analyserR: AnalyserNode | null = null;

  // Demo loop playback
  private demoBuffer: AudioBuffer | null = null;
  private demoSource: AudioBufferSourceNode | null = null;
  private demoStartTime = 0;
  private demoOffset = 0;
  private demoPlaying = false;
  private demoRate = 1;

  // 8D rotation
  private eightDTimer: number | null = null;
  private eightDAngle = 0;
  private eightDActive = false;
  private eightDSpeed = 0.8;
  private isPlayingAudio = false;
  private isBypassed = false;

  // Pre-allocated analysis buffers (avoids GC churn in animation loop)
  private freqBins: Uint8Array<ArrayBuffer> | null = null;

  public get sampleRate(): number | null {
    return this.ctx?.sampleRate ?? null;
  }

  public get isInitialized(): boolean {
    return this.ctx !== null;
  }

  public get audioContext(): AudioContext | null {
    return this.ctx;
  }

  public init(audioEl: HTMLAudioElement): boolean {
    if (this.ctx) {
      return true;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) {
        throw new Error('Bu tarayıcı Web Audio API desteklemiyor.');
      }

      const ctx = new AudioCtx();
      this.ctx = ctx;
      this.mediaElement = audioEl;

      this.inputBus = ctx.createGain();
      this.mediaSource = ctx.createMediaElementSource(audioEl);
      this.mediaSource.connect(this.inputBus);

      this.dryGain = ctx.createGain();
      this.processedGain = ctx.createGain();

      // 10-band EQ
      this.eqFilters = EQ_FREQUENCIES.map((freq, idx) => {
        const f = ctx.createBiquadFilter();
        f.type = idx === 0 ? 'lowshelf' : idx === 9 ? 'highshelf' : 'peaking';
        f.frequency.value = freq;
        f.Q.value = idx === 0 || idx === 9 ? 0.7 : 1.4;
        f.gain.value = 0;
        return f;
      });

      this.subFilter = ctx.createBiquadFilter();
      this.subFilter.type = 'lowshelf';
      this.subFilter.frequency.value = 58;

      this.virtualBassFilter = ctx.createBiquadFilter();
      this.virtualBassFilter.type = 'peaking';
      this.virtualBassFilter.frequency.value = 84;
      this.virtualBassFilter.Q.value = 1.0;

      this.vocalFilter = ctx.createBiquadFilter();
      this.vocalFilter.type = 'peaking';
      this.vocalFilter.frequency.value = 2800;
      this.vocalFilter.Q.value = 1.2;

      // Dedicated clarity filter (fixes dead portrait slider from original HTML)
      this.clarityFilter = ctx.createBiquadFilter();
      this.clarityFilter.type = 'peaking';
      this.clarityFilter.frequency.value = 3800;
      this.clarityFilter.Q.value = 0.9;

      this.loudnessLow = ctx.createBiquadFilter();
      this.loudnessLow.type = 'lowshelf';
      this.loudnessLow.frequency.value = 95;

      this.loudnessHigh = ctx.createBiquadFilter();
      this.loudnessHigh.type = 'highshelf';
      this.loudnessHigh.frequency.value = 10000;

      this.tubeShaper = ctx.createWaveShaper();
      this.tubeShaper.curve = buildTubeCurve(0);
      this.tubeShaper.oversample = '2x';

      this.headroomGain = ctx.createGain();
      this.eightDPan = ctx.createStereoPanner();

      // True stereo Haas spatial branch
      this.spatialHp = ctx.createBiquadFilter();
      this.spatialHp.type = 'highpass';
      this.spatialHp.frequency.value = 280;
      this.spatialSplitter = ctx.createChannelSplitter(2);
      this.spatialDelayL = ctx.createDelay(0.05);
      this.spatialDelayR = ctx.createDelay(0.05);
      this.spatialDelayL.delayTime.value = 0.008;
      this.spatialDelayR.delayTime.value = 0.015;
      this.spatialMerger = ctx.createChannelMerger(2);
      this.spatialWet = ctx.createGain();
      this.spatialWet.gain.value = 0;

      // Convolution reverb branch
      this.convolver = ctx.createConvolver();
      this.reverbWet = ctx.createGain();
      this.reverbWet.gain.value = 0;

      // Balance governs the entire processed stereo signal
      this.balancePan = ctx.createStereoPanner();

      // Anti-clip brickwall-like compressor/limiter
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -1.5;
      this.limiter.knee.value = 6;
      this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003;
      this.limiter.release.value = 0.16;

      this.masterGain = ctx.createGain();
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 2048;
      this.analyser.smoothingTimeConstant = 0.78;
      this.freqBins = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

      this.analyserL = ctx.createAnalyser();
      this.analyserR = ctx.createAnalyser();
      this.analyserL.fftSize = 512;
      this.analyserR.fftSize = 512;
      const meterSplitter = ctx.createChannelSplitter(2);

      // Dry bypass path
      this.inputBus.connect(this.dryGain);
      this.dryGain.connect(this.balancePan);

      // Main processed serial DSP chain
      this.inputBus.connect(this.eqFilters[0]);
      for (let i = 0; i < this.eqFilters.length - 1; i++) {
        this.eqFilters[i].connect(this.eqFilters[i + 1]);
      }
      this.eqFilters[9].connect(this.subFilter);
      this.subFilter.connect(this.virtualBassFilter);
      this.virtualBassFilter.connect(this.vocalFilter);
      this.vocalFilter.connect(this.clarityFilter);
      this.clarityFilter.connect(this.loudnessLow);
      this.loudnessLow.connect(this.loudnessHigh);
      this.loudnessHigh.connect(this.tubeShaper);
      this.tubeShaper.connect(this.headroomGain);
      this.headroomGain.connect(this.eightDPan);

      // Processed -> balance
      this.eightDPan.connect(this.processedGain);
      this.processedGain.connect(this.balancePan);

      // Spatial stereo branch (routed into processedGain so Bypass & Balance both affect it!)
      this.eightDPan.connect(this.spatialHp);
      this.spatialHp.connect(this.spatialSplitter);
      this.spatialSplitter.connect(this.spatialDelayL, 0);
      this.spatialSplitter.connect(this.spatialDelayR, 1);
      // Slight cross-channel widening
      this.spatialDelayL.connect(this.spatialMerger, 0, 1);
      this.spatialDelayR.connect(this.spatialMerger, 0, 0);
      this.spatialMerger.connect(this.spatialWet);
      this.spatialWet.connect(this.processedGain);

      // Reverb branch (also respects Bypass & Balance!)
      this.eightDPan.connect(this.convolver);
      this.convolver.connect(this.reverbWet);
      this.reverbWet.connect(this.processedGain);

      // Final bus
      this.balancePan.connect(this.limiter);
      this.limiter.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
      this.analyser.connect(ctx.destination);
      this.masterGain.connect(meterSplitter);
      meterSplitter.connect(this.analyserL, 0);
      meterSplitter.connect(this.analyserR, 1);

      audioEl.volume = 1;
      return true;
    } catch (err) {
      console.error('DSP engine init failed:', err);
      return false;
    }
  }

  public async resume(): Promise<void> {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  private ramp(param: AudioParam | undefined | null, value: number, time = 0.03): void {
    if (!this.ctx || !param) return;
    param.setTargetAtTime(value, this.ctx.currentTime, time);
  }

  public applyEQ(effectiveGains: readonly number[], headroomEnabled: boolean): void {
    if (!this.ctx) return;
    this.eqFilters.forEach((filter, idx) => {
      this.ramp(filter.gain, clamp(effectiveGains[idx] ?? 0, -12, 12));
    });
    const head = computeHeadroomGain(effectiveGains, headroomEnabled);
    this.ramp(this.headroomGain?.gain, head);
  }

  public applyEffects(params: {
    effects: EffectState;
    tuning: DaxTuning;
    outputProfile: string;
    reverb: ReverbPresetId;
    bypass: boolean;
    volume: number;
    balance: number;
  }): void {
    if (!this.ctx) return;
    const { effects, tuning, outputProfile, reverb, bypass, volume, balance } = params;

    this.isBypassed = bypass;

    const landBoost = tuning.landOn ? (tuning.landBass / 255) * 2.5 : 0;
    const speakerTrim = outputProfile === 'speaker' ? -1.5 : 0;
    this.ramp(this.subFilter?.gain, (effects.bass ? 4.5 : 0) + landBoost + speakerTrim);

    // Virtual bass (1..5 -> 0..+5 dB gentle punch around 84 Hz without touching EQ band 1)
    this.ramp(this.virtualBassFilter?.gain, (tuning.virtualBass - 1) * 1.15);

    this.ramp(this.vocalFilter?.gain, effects.vocal ? 3.8 : 0);

    // Vocal clarity wired directly to the fine-tune control (50% = 0 dB neutral)
    this.ramp(this.clarityFilter?.gain, ((tuning.vocalClarity - 50) / 50) * 3.0);

    this.ramp(this.loudnessLow?.gain, effects.loudness ? 4.0 : 0);
    this.ramp(this.loudnessHigh?.gain, effects.loudness ? 3.0 : 0);

    if (this.tubeShaper) {
      this.tubeShaper.curve = buildTubeCurve(effects.tube ? 26 : 0);
    }

    const spatialAmt =
      effects.spatial && tuning.hpOn ? (tuning.hpWidth / 255) * 0.28 : 0;
    this.ramp(this.spatialWet?.gain, spatialAmt);

    this.setReverb(reverb, tuning.reverbMix);

    this.ramp(this.limiter?.threshold, effects.limiter ? -1.5 : 0);
    this.ramp(this.limiter?.ratio, effects.limiter ? 12 : 1);

    this.ramp(this.dryGain?.gain, bypass ? 1 : 0);
    this.ramp(this.processedGain?.gain, bypass ? 0 : 1);
    this.ramp(this.masterGain?.gain, clamp(volume, 0, 1));
    this.ramp(this.balancePan?.pan, clamp(balance, -1, 1));

    this.eightDActive = effects.eightD;
    this.eightDSpeed = clamp(tuning.eightDSpeed, 0.2, 2.0);
    this.updateEightDTimer();
  }

  public setVolume(value: number): void {
    this.ramp(this.masterGain?.gain, clamp(value, 0, 1));
  }

  public setBalance(value: number): void {
    this.ramp(this.balancePan?.pan, clamp(value, -1, 1));
  }

  public setReverb(preset: ReverbPresetId, mix: number): void {
    if (!this.ctx || !this.convolver || !this.reverbWet) return;
    if (preset === 'none') {
      this.currentReverb = 'none';
      this.ramp(this.reverbWet.gain, 0);
      return;
    }
    if (preset !== this.currentReverb) {
      const spec = REVERB_PRESETS[preset];
      this.convolver.buffer = buildImpulseResponse(this.ctx, spec.duration, spec.decay);
      this.currentReverb = preset;
    }
    this.ramp(this.reverbWet.gain, clamp(mix, 0, 0.8));
  }

  public setPlayingState(playing: boolean): void {
    this.isPlayingAudio = playing;
    this.updateEightDTimer();
  }

  private updateEightDTimer(): void {
    if (this.eightDTimer !== null) {
      window.clearInterval(this.eightDTimer);
      this.eightDTimer = null;
    }
    if (this.eightDActive && this.isPlayingAudio && !this.isBypassed && this.ctx) {
      this.eightDTimer = window.setInterval(() => {
        if (!this.ctx || !this.eightDPan) return;
        this.eightDAngle += 0.045 * this.eightDSpeed;
        this.ramp(this.eightDPan.pan, Math.sin(this.eightDAngle), 0.03);
      }, 45);
    } else if (this.eightDPan && this.ctx) {
      this.ramp(this.eightDPan.pan, 0, 0.06);
    }
  }

  public async setSinkId(deviceId: string): Promise<boolean> {
    if (this.ctx && 'setSinkId' in this.ctx && typeof (this.ctx as unknown as { setSinkId: (id: string) => Promise<void> }).setSinkId === 'function') {
      await (this.ctx as unknown as { setSinkId: (id: string) => Promise<void> }).setSinkId(deviceId);
      return true;
    }
    if (this.mediaElement && 'setSinkId' in this.mediaElement && typeof (this.mediaElement as unknown as { setSinkId: (id: string) => Promise<void> }).setSinkId === 'function') {
      await (this.mediaElement as unknown as { setSinkId: (id: string) => Promise<void> }).setSinkId(deviceId);
      return true;
    }
    return false;
  }

  public getSpectralFeatures(): SpectralFeatures {
    if (!this.analyser || !this.ctx || !this.freqBins) {
      return { sub: 0, bass: 0, lowMid: 0, mid: 0, presence: 0, treble: 0 };
    }
    this.analyser.getByteFrequencyData(this.freqBins);
    return extractSpectralFeatures(this.freqBins, this.ctx.sampleRate);
  }

  // --- Built-in Offline Studio Demo Track Controls ---

  public get demoDuration(): number {
    return this.demoBuffer?.duration ?? 16;
  }

  public get demoCurrentTime(): number {
    if (!this.ctx) return this.demoOffset;
    if (!this.demoPlaying) return this.demoOffset;
    const elapsed = (this.ctx.currentTime - this.demoStartTime) * this.demoRate;
    return (this.demoOffset + elapsed) % this.demoDuration;
  }

  public get isDemoPlaying(): boolean {
    return this.demoPlaying;
  }

  public startDemo(playbackRate = 1): void {
    if (!this.ctx || !this.inputBus) return;
    this.stopDemoNode();
    if (!this.demoBuffer) {
      this.demoBuffer = buildDemoAudioBuffer(this.ctx);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.demoBuffer;
    src.loop = true;
    src.playbackRate.value = clamp(playbackRate, 0.5, 1.5);
    src.connect(this.inputBus);
    this.demoRate = src.playbackRate.value;
    this.demoStartTime = this.ctx.currentTime;
    src.start(0, this.demoOffset % this.demoDuration);
    this.demoSource = src;
    this.demoPlaying = true;
    this.setPlayingState(true);
  }

  public pauseDemo(): void {
    if (!this.demoPlaying) return;
    this.demoOffset = this.demoCurrentTime;
    this.stopDemoNode();
    this.demoPlaying = false;
    this.setPlayingState(false);
  }

  public stopDemo(resetOffset = true): void {
    this.stopDemoNode();
    this.demoPlaying = false;
    if (resetOffset) this.demoOffset = 0;
    this.setPlayingState(false);
  }

  public seekDemo(seconds: number): void {
    this.demoOffset = clamp(seconds, 0, this.demoDuration - 0.05);
    if (this.demoPlaying) {
      this.startDemo(this.demoRate);
    }
  }

  public setDemoRate(rate: number): void {
    const safe = clamp(rate, 0.5, 1.5);
    if (this.demoPlaying && this.ctx) {
      this.demoOffset = this.demoCurrentTime;
      this.demoStartTime = this.ctx.currentTime;
    }
    this.demoRate = safe;
    if (this.demoSource) {
      this.demoSource.playbackRate.value = safe;
    }
  }

  private stopDemoNode(): void {
    if (this.demoSource) {
      try {
        this.demoSource.stop();
        this.demoSource.disconnect();
      } catch {
        // Already stopped
      }
      this.demoSource = null;
    }
  }

  public dispose(): void {
    this.stopDemo(true);
    if (this.eightDTimer !== null) {
      window.clearInterval(this.eightDTimer);
      this.eightDTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
