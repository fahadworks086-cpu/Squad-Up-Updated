// Web Audio API Sound Synthesizer for SquadUp Match Engine
// Generates crisp, realistic match sound effects with zero external audio assets

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

/**
 * Ring a rich, resonant match bell & referee whistle when a half is completed.
 */
export function playHalfEndBell() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // --- 1. Dual Bell Strike (Chime) ---
    const bellFreqs = [880, 1760, 2640, 3520];
    bellFreqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      const volume = idx === 0 ? 0.4 : 0.2 / (idx + 1);
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 2.5);
    });

    // --- 2. Second Bell Ring after 0.4s ---
    setTimeout(() => {
      try {
        const t2 = ctx.currentTime;
        bellFreqs.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();

          osc.type = 'sine';
          osc.frequency.setValueAtTime(freq * 1.05, t2);

          const volume = idx === 0 ? 0.45 : 0.25 / (idx + 1);
          gain.gain.setValueAtTime(volume, t2);
          gain.gain.exponentialRampToValueAtTime(0.0001, t2 + 2.8);

          osc.connect(gain);
          gain.connect(ctx.destination);

          osc.start(t2);
          osc.stop(t2 + 2.8);
        });
      } catch {}
    }, 400);

    // --- 3. Long Referee Triple Whistle at 0.8s ---
    setTimeout(() => {
      try {
        playWhistlePattern([0.2, 0.2, 0.7]);
      } catch {}
    }, 800);

  } catch (err) {
    console.warn('Audio play failed:', err);
  }
}

/**
 * Referee Whistle blast with realistic dual-frequency trill
 */
export function playWhistle(duration = 0.4) {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    // Whistle creates two high pitched beating tones
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';

    osc1.frequency.setValueAtTime(2600, now);
    osc2.frequency.setValueAtTime(2850, now);

    // Filter to soften the harshness and give stadium acoustics
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2725, now);
    filter.Q.setValueAtTime(4.0, now);

    // Envelope
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.35, now + 0.04);
    gain.gain.setValueAtTime(0.35, now + duration - 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration);
    osc2.stop(now + duration);
  } catch (err) {
    console.warn('Whistle play failed:', err);
  }
}

/**
 * Play pattern of whistle blows (e.g. short, short, long)
 */
export function playWhistlePattern(durations: number[]) {
  let delay = 0;
  durations.forEach((dur) => {
    setTimeout(() => {
      playWhistle(dur);
    }, delay * 1000);
    delay += dur + 0.12;
  });
}

/**
 * Goal celebratory chime
 */
export function playGoalChime() {
  try {
    const ctx = getAudioContext();
    const now = ctx.currentTime;

    const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
    notes.forEach((freq, idx) => {
      const startTime = now + idx * 0.12;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0.3, startTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.8);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.8);
    });
  } catch (err) {
    console.warn('Goal chime failed:', err);
  }
}
