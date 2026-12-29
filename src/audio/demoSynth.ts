/**
 * Generates an offline stereo studio reference track buffer (deep sub-bass groove,
 * warm electric-piano chord progression, crisp hi-hat shimmer) so users can immediately
 * hear and audition every EQ band, 3D/8D pan, reverb, and tube effect without files.
 */
export function buildDemoAudioBuffer(ctx: AudioContext): AudioBuffer {
  const durationSec = 16; // seamless 8-bar loop at 120 BPM
  const sr = ctx.sampleRate;
  const totalFrames = Math.floor(sr * durationSec);
  const buffer = ctx.createBuffer(2, totalFrames, sr);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const bpm = 120;
  const beatDur = 60 / bpm; // 0.5s
  const chordDur = beatDur * 4; // 2s per bar

  // Warm minor-9th studio progression (Am9 -> Fmaj7 -> Dm9 -> Em7)
  const chords = [
    [110.0, 164.81, 196.0, 246.94, 329.63],
    [87.31, 130.81, 164.81, 220.0, 261.63],
    [73.42, 146.83, 174.61, 220.0, 261.63],
    [82.41, 123.47, 146.83, 196.0, 293.66],
  ];

  const bassNotes = [55.0, 43.65, 36.71, 41.2];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 1073741823.5 - 1;
  };

  for (let i = 0; i < totalFrames; i++) {
    const t = i / sr;
    const barIdx = Math.floor(t / chordDur) % chords.length;
    const barPos = (t % chordDur) / chordDur;
    const beatPos = (t % beatDur) / beatDur;
    const eighthPos = (t % (beatDur / 2)) / (beatDur / 2);

    // 1. Punchy sub kick on every beat
    const kickEnv = Math.exp(-beatPos * 10.5);
    const kickFreq = 46 + 98 * Math.exp(-beatPos * 28);
    const kick = Math.sin(2 * Math.PI * kickFreq * (t % beatDur)) * kickEnv * 0.42;

    // 2. Warm analog bassline pulse
    const bFreq = bassNotes[barIdx];
    const bassEnv = 0.25 + 0.75 * Math.sin(Math.min(1, beatPos * 1.15) * Math.PI);
    const bass =
      (Math.sin(2 * Math.PI * bFreq * t) * 0.72 +
        Math.sin(2 * Math.PI * bFreq * 2 * t) * 0.2) *
      bassEnv *
      0.24;

    // 3. Stereo warm pad chord
    const padEnv =
      Math.min(1, barPos * 8) * Math.min(1, (1 - barPos) * 6) * 0.85 + 0.15;
    let padL = 0;
    let padR = 0;
    const chord = chords[barIdx];
    for (let c = 0; c < chord.length; c++) {
      const f = chord[c];
      const detune = (c % 2 === 0 ? 1 : -1) * 0.0025;
      const wL =
        Math.sin(2 * Math.PI * f * (1 + detune) * t) +
        0.25 * Math.sin(2 * Math.PI * f * 2 * t);
      const wR =
        Math.sin(2 * Math.PI * f * (1 - detune) * t) +
        0.25 * Math.sin(2 * Math.PI * f * 2 * (1 + detune * 0.5) * t);
      const panWeight = c / (chord.length - 1);
      padL += wL * (0.35 + 0.65 * (1 - panWeight));
      padR += wR * (0.35 + 0.65 * panWeight);
    }
    padL = (padL / chord.length) * padEnv * 0.22;
    padR = (padR / chord.length) * padEnv * 0.22;

    // 4. Gentle arpeggiated melody bell (mid/presence band)
    const stepIdx = Math.floor(t / (beatDur / 2)) % chord.length;
    const arpFreq = chord[stepIdx] * 2;
    const arpEnv = Math.exp(-eighthPos * 8.5) * 0.11;
    const arp =
      (Math.sin(2 * Math.PI * arpFreq * t) +
        0.3 * Math.sin(2 * Math.PI * arpFreq * 2 * t)) *
      arpEnv;

    // 5. Crisp off-beat hi-hat shimmer (treble band for testing high EQ)
    const hatGate = Math.floor(t / (beatDur / 2)) % 2 === 1 ? 1 : 0.25;
    const hatEnv = Math.exp(-eighthPos * 26) * hatGate * 0.055;
    const hat = rand() * hatEnv;

    // Subtle stereo spread on hat and arp
    const sL = kick + bass + padL + arp * 0.8 + hat * 0.65;
    const sR = kick + bass + padR + arp * 1.15 + hat * 1.1;

    // Soft-clip safety so loop never exceeds 0 dBFS
    left[i] = Math.tanh(sL * 1.15) * 0.85;
    right[i] = Math.tanh(sR * 1.15) * 0.85;
  }

  return buffer;
}
