const MUTE_KEY = 'conquian_muted';

let audioCtx = null;
let mutedState = typeof window !== 'undefined'
  ? localStorage.getItem(MUTE_KEY) === 'true'
  : false;

export const isMuted = () => mutedState;

export const setMuted = (value) => {
  mutedState = Boolean(value);
  if (typeof window !== 'undefined') {
    localStorage.setItem(MUTE_KEY, String(mutedState));
  }
  return mutedState;
};

export const toggleMute = () => setMuted(!mutedState);

const initAudio = () => {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) audioCtx = new Ctx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

const playTone = (ctx, { type = 'sine', freqStart, freqEnd, startOffset = 0, duration = 0.1, volume = 0.25 }) => {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  if (freqEnd && freqEnd !== freqStart) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.01);
};

const playCardNoise = (ctx, { startOffset = 0, duration = 0.08, filterType = 'bandpass', filterFreq = 1700, q = 1.2, volume = 0.22 }) => {
  const sampleCount = Math.max(128, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const now = ctx.currentTime + startOffset;
  const src = ctx.createBufferSource();
  src.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, now);
  filter.Q.setValueAtTime(q, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  src.start(now);
  src.stop(now + duration + 0.01);
};

export const playSfx = (type) => {
  if (mutedState) return;
  try {
    const ctx = initAudio();
    if (!ctx) return;

    switch (type) {
      case 'deal': {
        [0, 0.075, 0.15, 0.225].forEach((offset, i) => {
          playCardNoise(ctx, {
            startOffset: offset,
            duration: 0.06,
            filterFreq: 1850 + i * 180,
            q: 1.4,
            volume: 0.22
          });
          playTone(ctx, {
            type: 'triangle',
            freqStart: 280 + i * 25,
            freqEnd: 110,
            startOffset: offset,
            duration: 0.055,
            volume: 0.11
          });
        });
        break;
      }
      case 'draw':
      case 'flip': {
        playCardNoise(ctx, {
          duration: 0.095,
          filterType: 'bandpass',
          filterFreq: 2100,
          q: 1.0,
          volume: 0.24
        });
        playTone(ctx, {
          type: 'sine',
          freqStart: 310,
          freqEnd: 520,
          duration: 0.09,
          volume: 0.11
        });
        break;
      }
      case 'play': {
        playCardNoise(ctx, {
          duration: 0.06,
          filterType: 'lowpass',
          filterFreq: 1200,
          q: 0.9,
          volume: 0.28
        });
        playTone(ctx, {
          type: 'triangle',
          freqStart: 190,
          freqEnd: 85,
          duration: 0.06,
          volume: 0.18
        });
        break;
      }
      case 'select': {
        playCardNoise(ctx, {
          duration: 0.028,
          filterType: 'highpass',
          filterFreq: 2400,
          q: 1.0,
          volume: 0.1
        });
        playTone(ctx, {
          type: 'sine',
          freqStart: 640,
          freqEnd: 820,
          duration: 0.04,
          volume: 0.1
        });
        break;
      }
      case 'meld': {
        playCardNoise(ctx, {
          duration: 0.07,
          filterType: 'lowpass',
          filterFreq: 1300,
          volume: 0.22
        });
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          playTone(ctx, {
            type: 'triangle',
            freqStart: freq,
            freqEnd: freq * 1.02,
            startOffset: i * 0.065,
            duration: 0.22,
            volume: 0.19
          });
        });
        break;
      }
      case 'conquian': {
        playCardNoise(ctx, {
          duration: 0.09,
          filterType: 'lowpass',
          filterFreq: 1400,
          volume: 0.28
        });
        [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
          playTone(ctx, {
            type: 'triangle',
            freqStart: freq,
            startOffset: i * 0.08,
            duration: i === 4 ? 0.55 : 0.2,
            volume: 0.24
          });
        });
        break;
      }
      case 'error': {
        playTone(ctx, {
          type: 'triangle',
          freqStart: 195,
          freqEnd: 130,
          duration: 0.16,
          volume: 0.2
        });
        break;
      }
      case 'coin': {
        playTone(ctx, {
          type: 'sine',
          freqStart: 987.77,
          startOffset: 0,
          duration: 0.09,
          volume: 0.17
        });
        playTone(ctx, {
          type: 'sine',
          freqStart: 1318.51,
          startOffset: 0.08,
          duration: 0.22,
          volume: 0.19
        });
        break;
      }
      case 'turn': {
        playTone(ctx, {
          type: 'sine',
          freqStart: 392,
          startOffset: 0,
          duration: 0.08,
          volume: 0.13
        });
        playTone(ctx, {
          type: 'sine',
          freqStart: 493.88,
          startOffset: 0.08,
          duration: 0.14,
          volume: 0.13
        });
        break;
      }
      case 'win': {
        const fanfare = [523.25, 659.25, 783.99, 1046.5];
        fanfare.forEach((freq, i) => {
          playTone(ctx, {
            type: 'triangle',
            freqStart: freq,
            startOffset: i * 0.11,
            duration: i === fanfare.length - 1 ? 0.55 : 0.18,
            volume: 0.24
          });
        });
        break;
      }
      case 'lose': {
        [440, 349.23, 293.66].forEach((freq, i) => {
          playTone(ctx, {
            type: 'sine',
            freqStart: freq,
            startOffset: i * 0.14,
            duration: 0.24,
            volume: 0.17
          });
        });
        break;
      }
      default:
        break;
    }
  } catch (e) {
    console.error('Audio play failed', e);
  }
};
