import React, { useEffect, useRef } from 'react';
import type { SonicDspEngine } from '../audio/dspEngine';
import type { VisualizerMode } from '../types/audio';
import { formatDbfs } from '../utils/audioMath';

interface VisualizerCanvasProps {
  engineRef: React.MutableRefObject<SonicDspEngine | null>;
  isPlaying: boolean;
  mode: VisualizerMode;
}

interface Particle {
  x: number;
  y: number;
  vy: number;
  vx: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
}

function drawSmoothCurve(
  ctx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  count: number
) {
  ctx.moveTo(xs[0], ys[0]);
  for (let i = 1; i < count - 1; i++) {
    const xc = (xs[i] + xs[i + 1]) * 0.5;
    const yc = (ys[i] + ys[i + 1]) * 0.5;
    ctx.quadraticCurveTo(xs[i], ys[i], xc, yc);
  }
  ctx.lineTo(xs[count - 1], ys[count - 1]);
}

export const VisualizerCanvas: React.FC<VisualizerCanvasProps> = ({
  engineRef,
  isPlaying,
  mode,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const vuLBarRef = useRef<HTMLDivElement>(null);
  const vuRBarRef = useRef<HTMLDivElement>(null);
  const vuLTextRef = useRef<HTMLSpanElement>(null);
  const vuRTextRef = useRef<HTMLSpanElement>(null);
  const modeRef = useRef<VisualizerMode>(mode);
  const playingRef = useRef<boolean>(isPlaying);

  modeRef.current = mode;
  playingRef.current = isPlaying;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = 1;
    let height = 1;

    // Cached gradients & offscreen halftone dot-matrix (rebuilt ONLY on resize for silky 60fps!)
    let ribbonBgGrad: CanvasGradient | null = null;
    let ribbonFillFront: CanvasGradient | null = null;
    let ribbonFillMid: CanvasGradient | null = null;
    let ribbonStrokeFront: CanvasGradient | null = null;
    let ribbonStrokeBack: CanvasGradient | null = null;
    let ribbonReflectGrad: CanvasGradient | null = null;
    let ribbonReflectDeepGrad: CanvasGradient | null = null;
    let ribbonSeamGrad: CanvasGradient | null = null;
    let ribbonPlumeGrad: CanvasGradient | null = null;
    let capsuleBgGrad: CanvasGradient | null = null;
    let capsuleBarGrad: CanvasGradient | null = null;
    let waveBgGrad: CanvasGradient | null = null;
    let waveStrokeGrad: CanvasGradient | null = null;

    const halftoneCanvas = document.createElement('canvas');
    const halftoneCtx = halftoneCanvas.getContext('2d');
    const dotCols = 96;
    const rowStep = 6;

    const rebuildHalftoneCache = (dpr: number) => {
      if (!halftoneCtx) return;
      halftoneCanvas.width = Math.floor(width * dpr);
      halftoneCanvas.height = Math.floor(height * dpr);
      halftoneCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      halftoneCtx.clearRect(0, 0, width, height);

      const midY = height * 0.5;
      const colStep = width / dotCols;
      const maxRows = Math.floor((height * 0.47) / rowStep);

      // Rich warm reference palette: golden cream -> amber -> coral-rose -> dusty violet
      const colorStops: [number, string][] = [
        [0.0, 'rgba(255, 241, 200, 0.92)'],
        [0.2, 'rgba(253, 186, 92, 0.88)'],
        [0.42, 'rgba(249, 115, 76, 0.80)'],
        [0.64, 'rgba(232, 93, 148, 0.68)'],
        [0.84, 'rgba(176, 108, 224, 0.52)'],
        [1.0, 'rgba(124, 96, 206, 0.34)'],
      ];

      for (let r = 0; r < maxRows; r++) {
        const ratio = r / Math.max(1, maxRows - 1);
        let fill = colorStops[colorStops.length - 1][1];
        for (let s = 0; s < colorStops.length - 1; s++) {
          if (ratio >= colorStops[s][0] && ratio <= colorStops[s + 1][0]) {
            fill = colorStops[s][1];
            break;
          }
        }
        halftoneCtx.fillStyle = fill;
        const baseRadius = Math.max(1.0, Math.min(2.6, colStep * 0.36) * (1 - ratio * 0.34));
        const yTop = midY - r * rowStep - 3;
        const yBot = midY + r * rowStep + 3;

        halftoneCtx.beginPath();
        for (let c = 0; c < dotCols; c++) {
          const x = c * colStep + colStep * 0.5;
          const edge = Math.sin((c / (dotCols - 1)) * Math.PI);
          if (edge < 0.06 && r > maxRows * 0.5) continue;
          const rScaled = baseRadius * (0.76 + 0.24 * edge);
          halftoneCtx.moveTo(x + rScaled, yTop);
          halftoneCtx.arc(x, yTop, rScaled, 0, Math.PI * 2);
          halftoneCtx.moveTo(x + rScaled, yBot);
          halftoneCtx.arc(x, yBot, rScaled, 0, Math.PI * 2);
        }
        halftoneCtx.fill();
      }
    };

    const rebuildGradients = (dpr: number) => {
      const horizonY = height * 0.63;
      const upperAmp = height * 0.52;
      const midY = height * 0.5;

      ribbonBgGrad = ctx.createLinearGradient(0, 0, 0, height);
      ribbonBgGrad.addColorStop(0, '#04030A');
      ribbonBgGrad.addColorStop(0.52, '#0F0622');
      ribbonBgGrad.addColorStop(0.63, '#2D0A40');
      ribbonBgGrad.addColorStop(0.78, '#140E3B');
      ribbonBgGrad.addColorStop(1, '#040614');

      ribbonPlumeGrad = ctx.createRadialGradient(
        width * 0.34,
        horizonY - upperAmp * 0.36,
        8,
        width * 0.42,
        horizonY - upperAmp * 0.22,
        width * 0.46
      );
      ribbonPlumeGrad.addColorStop(0, 'rgba(244, 63, 144, 0.38)');
      ribbonPlumeGrad.addColorStop(0.36, 'rgba(168, 85, 247, 0.19)');
      ribbonPlumeGrad.addColorStop(0.72, 'rgba(79, 70, 229, 0.08)');
      ribbonPlumeGrad.addColorStop(1, 'rgba(79, 70, 229, 0)');

      ribbonFillFront = ctx.createLinearGradient(0, horizonY - upperAmp, 0, horizonY);
      ribbonFillFront.addColorStop(0, 'rgba(251, 207, 232, 0.68)');
      ribbonFillFront.addColorStop(0.34, 'rgba(236, 72, 153, 0.52)');
      ribbonFillFront.addColorStop(0.72, 'rgba(109, 40, 217, 0.38)');
      ribbonFillFront.addColorStop(1, 'rgba(30, 27, 75, 0.08)');

      ribbonFillMid = ctx.createLinearGradient(0, horizonY - upperAmp, 0, horizonY);
      ribbonFillMid.addColorStop(0, 'rgba(192, 132, 252, 0.24)');
      ribbonFillMid.addColorStop(0.55, 'rgba(99, 102, 241, 0.12)');
      ribbonFillMid.addColorStop(1, 'rgba(30, 27, 75, 0.02)');

      ribbonStrokeFront = ctx.createLinearGradient(0, 0, width, 0);
      ribbonStrokeFront.addColorStop(0, '#7C3AED');
      ribbonStrokeFront.addColorStop(0.24, '#EC4899');
      ribbonStrokeFront.addColorStop(0.36, '#FFF1F7');
      ribbonStrokeFront.addColorStop(0.56, '#E879F9');
      ribbonStrokeFront.addColorStop(0.78, '#8B5CF6');
      ribbonStrokeFront.addColorStop(1, '#4F46E5');

      ribbonStrokeBack = ctx.createLinearGradient(0, 0, width, 0);
      ribbonStrokeBack.addColorStop(0, '#4F46E5');
      ribbonStrokeBack.addColorStop(0.34, '#EC4899');
      ribbonStrokeBack.addColorStop(0.46, '#FBCFE8');
      ribbonStrokeBack.addColorStop(0.72, '#A855F7');
      ribbonStrokeBack.addColorStop(1, '#6366F1');

      ribbonReflectGrad = ctx.createLinearGradient(0, horizonY, 0, height);
      ribbonReflectGrad.addColorStop(0, 'rgba(244, 63, 128, 0.88)');
      ribbonReflectGrad.addColorStop(0.28, 'rgba(192, 38, 163, 0.72)');
      ribbonReflectGrad.addColorStop(0.6, 'rgba(99, 60, 246, 0.62)');
      ribbonReflectGrad.addColorStop(1, 'rgba(37, 99, 235, 0.08)');

      ribbonReflectDeepGrad = ctx.createLinearGradient(0, horizonY, 0, height);
      ribbonReflectDeepGrad.addColorStop(0, 'rgba(168, 85, 247, 0.55)');
      ribbonReflectDeepGrad.addColorStop(0.45, 'rgba(79, 70, 229, 0.62)');
      ribbonReflectDeepGrad.addColorStop(0.85, 'rgba(37, 99, 235, 0.42)');
      ribbonReflectDeepGrad.addColorStop(1, 'rgba(15, 23, 42, 0.04)');

      ribbonSeamGrad = ctx.createLinearGradient(0, 0, width, 0);
      ribbonSeamGrad.addColorStop(0, 'rgba(99, 102, 241, 0.06)');
      ribbonSeamGrad.addColorStop(0.2, 'rgba(236, 72, 153, 0.68)');
      ribbonSeamGrad.addColorStop(0.36, 'rgba(255, 235, 245, 0.98)');
      ribbonSeamGrad.addColorStop(0.68, 'rgba(192, 132, 252, 0.68)');
      ribbonSeamGrad.addColorStop(1, 'rgba(79, 70, 229, 0.08)');

      capsuleBgGrad = ctx.createRadialGradient(
        width * 0.5,
        midY,
        16,
        width * 0.5,
        midY,
        width * 0.58
      );
      capsuleBgGrad.addColorStop(0, '#361B23');
      capsuleBgGrad.addColorStop(0.42, '#1A0F1B');
      capsuleBgGrad.addColorStop(0.78, '#0B0912');
      capsuleBgGrad.addColorStop(1, '#050609');

      capsuleBarGrad = ctx.createLinearGradient(0, midY - height * 0.34, 0, midY + height * 0.34);
      capsuleBarGrad.addColorStop(0, '#FFFFFF');
      capsuleBarGrad.addColorStop(0.5, '#FFFFFF');
      capsuleBarGrad.addColorStop(1, '#FFF7ED');

      waveBgGrad = ctx.createLinearGradient(0, 0, 0, height);
      waveBgGrad.addColorStop(0, '#070B14');
      waveBgGrad.addColorStop(0.5, '#0E1526');
      waveBgGrad.addColorStop(1, '#070B14');

      waveStrokeGrad = ctx.createLinearGradient(0, 0, width, 0);
      waveStrokeGrad.addColorStop(0, '#38BDF8');
      waveStrokeGrad.addColorStop(0.5, '#22D3EE');
      waveStrokeGrad.addColorStop(1, '#C084FC');

      rebuildHalftoneCache(dpr);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      if (
        canvas.width !== Math.floor(width * dpr) ||
        canvas.height !== Math.floor(height * dpr)
      ) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rebuildGradients(dpr);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    // Pre-allocated typed buffers for zero-GC animation
    const points = 60;
    const xs = new Float32Array(points);
    const ys = new Float32Array(points);
    const smoothed = new Float32Array(points);
    const ribbonHistoryCount = 11;
    const ribbonHistory: Float32Array[] = Array.from(
      { length: ribbonHistoryCount },
      () => new Float32Array(points)
    );
    const capsuleCount = 38;
    const capsuleSmoothed = new Float32Array(capsuleCount);
    const dotSmoothed = new Float32Array(dotCols);
    const sampleCount = 104;
    const wx = new Float32Array(sampleCount);
    const wy = new Float32Array(sampleCount);

    let freqBuf: Uint8Array<ArrayBuffer> | null = null;
    let waveBuf: Uint8Array<ArrayBuffer> | null = null;
    let bufL: Float32Array<ArrayBuffer> | null = null;
    let bufR: Float32Array<ArrayBuffer> | null = null;

    const particles: Particle[] = Array.from({ length: 32 }, (_, i) => ({
      x: 0.08 + Math.random() * 0.84,
      y: Math.random() * 0.64,
      vy: 0.0006 + Math.random() * 0.0014,
      vx: (Math.random() - 0.5) * 0.0003,
      size: 1 + Math.random() * 2,
      alpha: 0.3 + Math.random() * 0.5,
      life: Math.random(),
      maxLife: 0.7 + Math.random() * 0.8,
      color: i % 3 === 0 ? '#F472B6' : i % 3 === 1 ? '#C084FC' : '#38BDF8',
    }));

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let rafId = 0;
    let lastMeterUpdate = 0;
    let frameCount = 0;
    let phase = 0;

    const sampleSpectrum = (
      targetCount: number,
      out: Float32Array,
      time: number,
      symmetric: boolean
    ) => {
      const analyser = engineRef.current?.analyser;
      const active = playingRef.current && !!analyser;

      if (active && analyser) {
        if (!freqBuf || freqBuf.length !== analyser.frequencyBinCount) {
          freqBuf = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));
        }
        analyser.getByteFrequencyData(freqBuf);
        const usable = Math.floor(freqBuf.length * 0.58);

        for (let i = 0; i < targetCount; i++) {
          const normPos = symmetric
            ? Math.abs(i / (targetCount - 1) - 0.5) * 2
            : i / (targetCount - 1);
          const lo = Math.floor(Math.pow(normPos, 1.65) * usable);
          const hi = Math.max(
            lo + 1,
            Math.floor(Math.pow(Math.min(1, normPos + 1 / targetCount), 1.65) * usable)
          );
          let sum = 0;
          let count = 0;
          for (let j = lo; j < Math.min(hi, freqBuf.length); j++) {
            sum += freqBuf[j];
            count++;
          }
          const raw = count > 0 ? sum / count / 255 : 0;
          const boost = symmetric ? 1.18 - normPos * 0.25 : 1.05;
          const target = Math.min(1, Math.pow(raw * boost, 1.15));
          const lerp = target > out[i] ? 0.34 : 0.14;
          out[i] += (target - out[i]) * lerp;
        }
      } else {
        for (let i = 0; i < targetCount; i++) {
          const u = i / (targetCount - 1);
          const env = Math.sin(u * Math.PI);
          // Sculpted multi-peak alpine silhouette for lush idle preview
          const p0 = Math.exp(-Math.pow((u - 0.14) / 0.065, 2)) * (0.36 + 0.08 * Math.sin(time * 1.2 + 0.4));
          const p1 = Math.exp(-Math.pow((u - 0.33) / 0.078, 2)) * (0.76 + 0.12 * Math.sin(time * 1.05));
          const p2 = Math.exp(-Math.pow((u - 0.54) / 0.058, 2)) * (0.50 + 0.12 * Math.sin(time * 1.45 + 1.5));
          const p3 = Math.exp(-Math.pow((u - 0.71) / 0.062, 2)) * (0.44 + 0.11 * Math.cos(time * 0.95 + 0.7));
          const p4 = Math.exp(-Math.pow((u - 0.85) / 0.055, 2)) * (0.34 + 0.09 * Math.sin(time * 1.3 + 2.2));
          const ripple =
            (Math.sin(u * 26 + time * 1.8) * 0.055 + Math.cos(u * 13 - time * 1.2) * 0.04) * env;
          const target = Math.max(
            0.04,
            Math.min(0.95, (p0 + p1 + p2 + p3 + p4 + ripple) * (0.74 + 0.26 * env))
          );
          out[i] += (target - out[i]) * 0.14;
        }
      }
    };

    const drawRibbon3D = (time: number) => {
      sampleSpectrum(points, smoothed, time, true);

      if (frameCount % 2 === 0 || frameCount === 1) {
        const last = ribbonHistory.pop()!;
        last.set(smoothed);
        ribbonHistory.unshift(last);
      }

      const horizonY = height * 0.63;
      const upperAmp = height * 0.52;
      const reflectAmp = height * 0.30;

      if (ribbonBgGrad) {
        ctx.fillStyle = ribbonBgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      let maxEnergy = 0;
      for (let i = 0; i < points; i += 3) {
        if (smoothed[i] > maxEnergy) maxEnergy = smoothed[i];
      }

      // Single cached aurora glow behind the mountain range (reactive opacity)
      if (ribbonPlumeGrad) {
        ctx.globalAlpha = 0.65 + maxEnergy * 0.35;
        ctx.fillStyle = ribbonPlumeGrad;
        ctx.fillRect(0, 0, width, horizonY);
        ctx.globalAlpha = 1;
      }

      // Floating glowing micro-particles (fast fillRect instead of arc)
      const speedBoost = 1 + maxEnergy * 2.2;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!reducedMotion) {
          p.y -= p.vy * speedBoost;
          p.x += p.vx;
          p.life += 0.008 * speedBoost;
          if (p.y < 0.03 || p.life > p.maxLife || p.x < 0.02 || p.x > 0.98) {
            p.x = 0.08 + Math.random() * 0.84;
            p.y = 0.61 - Math.random() * 0.08;
            p.life = 0;
          }
        }
        const fade = Math.sin(Math.min(1, p.life / p.maxLife) * Math.PI);
        ctx.globalAlpha = fade * p.alpha * (0.48 + maxEnergy * 0.52);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x * width, p.y * height, p.size, p.size);
      }
      ctx.globalAlpha = 1;

      // Back-to-front 3D perspective silk contour lines (zero per-frame gradient allocations!)
      for (let layer = ribbonHistoryCount - 1; layer >= 0; layer--) {
        const depth = layer / (ribbonHistoryCount - 1);
        const curve = ribbonHistory[layer];
        const baselineY = horizonY - depth * (height * 0.068);
        const scale = 1 - depth * 0.22;
        const inset = depth * width * 0.04;

        for (let i = 0; i < points; i++) {
          const u = i / (points - 1);
          xs[i] = inset + u * (width - inset * 2);
          const waveLift =
            curve[i] * upperAmp * scale +
            Math.sin(u * 16 + time * 1.4 + layer * 0.55) * 3 * (1 - depth * 0.4);
          ys[i] = Math.max(8, baselineY - Math.max(0, waveLift));
        }

        if (layer === 0 && ribbonFillFront) {
          ctx.beginPath();
          drawSmoothCurve(ctx, xs, ys, points);
          ctx.lineTo(xs[points - 1], horizonY);
          ctx.lineTo(xs[0], horizonY);
          ctx.closePath();
          ctx.fillStyle = ribbonFillFront;
          ctx.fill();
        } else if (layer % 3 === 0 && ribbonFillMid) {
          ctx.beginPath();
          drawSmoothCurve(ctx, xs, ys, points);
          ctx.lineTo(xs[points - 1], horizonY);
          ctx.lineTo(xs[0], horizonY);
          ctx.closePath();
          ctx.fillStyle = ribbonFillMid;
          ctx.fill();
        }

        ctx.beginPath();
        drawSmoothCurve(ctx, xs, ys, points);
        if (layer === 0 && ribbonStrokeFront) {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = ribbonStrokeFront;
          ctx.lineWidth = 2.4;
        } else if (ribbonStrokeBack) {
          ctx.globalAlpha = (1 - depth) * 0.72 + 0.14;
          ctx.strokeStyle = ribbonStrokeBack;
          ctx.lineWidth = 1.1;
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Deep indigo-cobalt secondary liquid reflection layer
      const midHist = ribbonHistory[Math.min(4, ribbonHistoryCount - 1)];
      for (let i = 0; i < points; i++) {
        const u = i / (points - 1);
        xs[i] = u * width;
        ys[i] = Math.min(
          height - 2,
          horizonY + midHist[i] * reflectAmp * 1.06 + Math.sin(u * 18 - time * 2.1) * 4
        );
      }
      if (ribbonReflectDeepGrad) {
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        drawSmoothCurve(ctx, xs, ys, points);
        ctx.lineTo(width, horizonY);
        ctx.closePath();
        ctx.fillStyle = ribbonReflectDeepGrad;
        ctx.fill();
      }

      // Primary vivid pink-magenta-violet liquid reflection below horizon
      for (let i = 0; i < points; i++) {
        xs[i] = (i / (points - 1)) * width;
        ys[i] = Math.min(height - 3, horizonY + smoothed[i] * reflectAmp * 0.84);
      }
      if (ribbonReflectGrad) {
        ctx.beginPath();
        ctx.moveTo(0, horizonY);
        drawSmoothCurve(ctx, xs, ys, points);
        ctx.lineTo(width, horizonY);
        ctx.closePath();
        ctx.fillStyle = ribbonReflectGrad;
        ctx.fill();
      }

      ctx.beginPath();
      drawSmoothCurve(ctx, xs, ys, points);
      ctx.strokeStyle = 'rgba(244, 114, 182, 0.36)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Luminous razor horizon seam
      if (ribbonSeamGrad) {
        ctx.fillStyle = ribbonSeamGrad;
        ctx.fillRect(0, horizonY - 1, width, 2.2);
      }
    };

    const drawCapsuleHalftone = (time: number) => {
      sampleSpectrum(dotCols, dotSmoothed, time, false);
      sampleSpectrum(capsuleCount, capsuleSmoothed, time + 0.25, true);

      const midY = height * 0.5;
      if (capsuleBgGrad) {
        ctx.fillStyle = capsuleBgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      // Single blit of cached dense halftone dot-matrix + seamless top/bottom wave mask
      // (zero clip paths, zero per-column drawImage calls!)
      ctx.drawImage(halftoneCanvas, 0, 0, width, height);

      const colStep = width / dotCols;
      const maxRows = Math.floor((height * 0.47) / rowStep);
      if (capsuleBgGrad) {
        ctx.fillStyle = capsuleBgGrad;
        ctx.beginPath();
        // Top negative space outside the halftone wave
        ctx.moveTo(0, 0);
        ctx.lineTo(width, 0);
        for (let c = dotCols - 1; c >= 0; c--) {
          const u = c / (dotCols - 1);
          const edge = 0.55 + 0.45 * Math.sin(u * Math.PI);
          const energy = Math.min(1, (0.32 + dotSmoothed[c] * 0.96) * edge);
          const litRows = Math.max(3, Math.round(energy * maxRows));
          const halfH = Math.min(height * 0.49, litRows * rowStep + 2);
          ctx.lineTo((c + 1) * colStep, midY - halfH);
          ctx.lineTo(c * colStep, midY - halfH);
        }
        ctx.closePath();

        // Bottom mirrored negative space outside the halftone wave
        ctx.moveTo(0, height);
        ctx.lineTo(width, height);
        for (let c = dotCols - 1; c >= 0; c--) {
          const u = c / (dotCols - 1);
          const edge = 0.55 + 0.45 * Math.sin(u * Math.PI);
          const energy = Math.min(1, (0.32 + dotSmoothed[c] * 0.96) * edge);
          const litRows = Math.max(3, Math.round(energy * maxRows));
          const halfH = Math.min(height * 0.49, litRows * rowStep + 2);
          ctx.lineTo((c + 1) * colStep, midY + halfH);
          ctx.lineTo(c * colStep, midY + halfH);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Soft warm glow halo pass (single batched path for ultra-low CPU cost)
      const usableW = width * 0.86;
      const startX = (width - usableW) * 0.5;
      const slot = usableW / capsuleCount;
      const barW = Math.max(3.2, Math.min(8.5, slot * 0.52));

      ctx.fillStyle = 'rgba(255, 224, 178, 0.24)';
      ctx.beginPath();
      for (let i = 0; i < capsuleCount; i++) {
        const amp = Math.max(0.08, capsuleSmoothed[i]);
        const halfH = Math.max(6, amp * (height * 0.29)) + 3;
        const x = startX + i * slot + (slot - barW) * 0.5 - 2.5;
        ctx.roundRect(x, midY - halfH, barW + 5, halfH * 2, (barW + 5) * 0.5);
      }
      ctx.fill();

      // Crisp rounded pure-white symmetrical capsule bars (single batched path)
      if (capsuleBarGrad) ctx.fillStyle = capsuleBarGrad;
      ctx.beginPath();
      for (let i = 0; i < capsuleCount; i++) {
        const amp = Math.max(0.08, capsuleSmoothed[i]);
        const halfH = Math.max(4.5, amp * (height * 0.29));
        const x = startX + i * slot + (slot - barW) * 0.5;
        ctx.roundRect(x, midY - halfH, barW, halfH * 2, Math.min(barW * 0.5, halfH));
      }
      ctx.fill();
    };

    const drawWaveform = (time: number) => {
      if (waveBgGrad) {
        ctx.fillStyle = waveBgGrad;
        ctx.fillRect(0, 0, width, height);
      }

      const midY = height * 0.5;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      const analyser = engineRef.current?.analyser;
      const active = playingRef.current && !!analyser;

      if (active && analyser) {
        if (!waveBuf || waveBuf.length !== analyser.fftSize) {
          waveBuf = new Uint8Array(new ArrayBuffer(analyser.fftSize));
        }
        analyser.getByteTimeDomainData(waveBuf);
        const step = waveBuf.length / sampleCount;
        for (let i = 0; i < sampleCount; i++) {
          const val = waveBuf[Math.floor(i * step)] / 128 - 1;
          wx[i] = (i / (sampleCount - 1)) * width;
          wy[i] = midY + val * (height * 0.42);
        }
      } else {
        for (let i = 0; i < sampleCount; i++) {
          const u = i / (sampleCount - 1);
          const env = Math.sin(u * Math.PI);
          wx[i] = u * width;
          wy[i] =
            midY +
            (Math.sin(u * 20 + time * 2.2) * 0.45 + Math.cos(u * 9 - time * 1.4) * 0.25) *
              env *
              (height * 0.18);
        }
      }

      ctx.beginPath();
      ctx.moveTo(wx[0], midY - (wy[0] - midY) * 0.55);
      for (let i = 1; i < sampleCount; i++) {
        ctx.lineTo(wx[i], midY - (wy[i] - midY) * 0.55);
      }
      ctx.strokeStyle = 'rgba(236, 72, 153, 0.42)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (waveStrokeGrad) {
        ctx.beginPath();
        drawSmoothCurve(ctx, wx, wy, sampleCount);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.28)';
        ctx.lineWidth = 7;
        ctx.stroke();

        ctx.beginPath();
        drawSmoothCurve(ctx, wx, wy, sampleCount);
        ctx.strokeStyle = waveStrokeGrad;
        ctx.lineWidth = 2.6;
        ctx.stroke();
      }
    };

    const updateMeters = (now: number) => {
      if (now - lastMeterUpdate < 70) return;
      lastMeterUpdate = now;
      const engine = engineRef.current;

      if (!playingRef.current || !engine?.analyserL || !engine?.analyserR) {
        if (vuLBarRef.current) vuLBarRef.current.style.width = '0%';
        if (vuRBarRef.current) vuRBarRef.current.style.width = '0%';
        if (vuLTextRef.current) vuLTextRef.current.textContent = '-∞ dBFS';
        if (vuRTextRef.current) vuRTextRef.current.textContent = '-∞ dBFS';
        return;
      }

      const n = engine.analyserL.fftSize;
      if (!bufL || bufL.length !== n) bufL = new Float32Array(new ArrayBuffer(n * 4));
      if (!bufR || bufR.length !== n) bufR = new Float32Array(new ArrayBuffer(n * 4));

      engine.analyserL.getFloatTimeDomainData(bufL);
      engine.analyserR.getFloatTimeDomainData(bufR);

      let sumL = 0;
      let sumR = 0;
      for (let i = 0; i < n; i++) {
        sumL += bufL[i] * bufL[i];
        sumR += bufR[i] * bufR[i];
      }
      const rmsL = Math.sqrt(sumL / n);
      const rmsR = Math.sqrt(sumR / n);

      if (vuLBarRef.current)
        vuLBarRef.current.style.width = `${Math.min(100, rmsL * 155).toFixed(1)}%`;
      if (vuRBarRef.current)
        vuRBarRef.current.style.width = `${Math.min(100, rmsR * 155).toFixed(1)}%`;
      if (vuLTextRef.current) vuLTextRef.current.textContent = formatDbfs(rmsL);
      if (vuRTextRef.current) vuRTextRef.current.textContent = formatDbfs(rmsR);
    };

    let lastDrawTime = 0;
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      // Pace ambient idle animation smoothly (~30fps) to save mobile battery & CPU;
      // run full 60fps when audio is actively playing.
      if (!playingRef.current && now - lastDrawTime < 32) return;
      lastDrawTime = now;

      frameCount++;
      if (!reducedMotion) phase += playingRef.current ? 0.016 : 0.028;
      const currentMode = modeRef.current;

      if (currentMode === 'ribbon3d') drawRibbon3D(phase);
      else if (currentMode === 'capsule') drawCapsuleHalftone(phase);
      else drawWaveform(phase);

      updateMeters(now);
    };

    // Seed several history layers immediately so first paint looks lush and 3D
    for (let k = 0; k < ribbonHistoryCount; k++) {
      sampleSpectrum(points, smoothed, phase - k * 0.05, true);
      ribbonHistory[k].set(smoothed);
    }

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [engineRef]);

  return (
    <div className="flex flex-col gap-3 overflow-hidden rounded-2xl border border-hairline-strong bg-[#05040D] p-3">
      <div className="relative overflow-hidden rounded-xl border border-white/5">
        <canvas
          ref={canvasRef}
          data-testid="spectrum-canvas"
          className="h-[230px] sm:h-[270px] w-full block"
          aria-label="Canlı 3D dalga, kapsül ve osiloskop ses görselleştiricisi"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-1 pt-1">
        <div className="flex items-center gap-2.5">
          <span className="w-7 text-[11px] font-medium text-slate-400">Sol</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-elevated">
            <div
              ref={vuLBarRef}
              className="h-full w-0 rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-400 to-amber-300 transition-[width] duration-75"
            />
          </div>
          <span
            ref={vuLTextRef}
            className="w-[74px] shrink-0 whitespace-nowrap text-right font-mono text-[11px] text-slate-300 tabular-nums"
          >
            -∞ dBFS
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="w-7 text-[11px] font-medium text-slate-400">Sağ</span>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-elevated">
            <div
              ref={vuRBarRef}
              className="h-full w-0 rounded-full bg-gradient-to-r from-indigo-500 via-fuchsia-400 to-amber-300 transition-[width] duration-75"
            />
          </div>
          <span
            ref={vuRTextRef}
            className="w-[74px] shrink-0 whitespace-nowrap text-right font-mono text-[11px] text-slate-300 tabular-nums"
          >
            -∞ dBFS
          </span>
        </div>
      </div>
    </div>
  );
};
