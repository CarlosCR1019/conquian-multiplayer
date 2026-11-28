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

export const playSfx = (type) => {
  if (mutedState) return;
  try {
    const ctx = initAudio();
    if (!ctx) return;

    switch (type) {
      case 'deal': {
        [0, 0.08, 0.16, 0.24].forEach((offset, i) => {
          playTone(ctx, {
            type: 'triangle',
            freqStart: 420 + i * 35,
            freqEnd: 130,
            startOffset: offset,
            duration: 0.085,
            volume: 0.24
          });
        });
        break;
      }
      case 'draw':
      case 'flip': {
        playTone(ctx, {
          type: 'sine',
          freqStart: 280,
          freqEnd: 560,
          duration: 0.12,
          volume: 0.22
        });
        break;
      }
      case 'play': {
        playTone(ctx, {
          type: 'triangle',
          freqStart: 240,
          freqEnd: 110,
          duration: 0.07,
          volume: 0.28
        });
        break;
      }
      case 'select': {
        playTone(ctx, {
          type: 'sine',
          freqStart: 620,
          freqEnd: 780,
          duration: 0.045,
          volume: 0.14
        });
        break;
      }
      case 'meld': {
        [523.25, 659.25, 783.99].forEach((freq, i) => {
          playTone(ctx, {
            type: 'triangle',
            freqStart: freq,
            freqEnd: freq * 1.02,
            startOffset: i * 0.07,
            duration: 0.22,
            volume: 0.2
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
          volume: 0.22
        });
        break;
      }
      case 'coin': {
        playTone(ctx, {
          type: 'sine',
          freqStart: 987.77,
          startOffset: 0,
          duration: 0.09,
          volume: 0.18
        });
        playTone(ctx, {
          type: 'sine',
          freqStart: 1318.51,
          startOffset: 0.08,
          duration: 0.22,
          volume: 0.2
        });
        break;
      }
      case 'turn': {
        playTone(ctx, {
          type: 'sine',
          freqStart: 392,
          startOffset: 0,
          duration: 0.08,
          volume: 0.14
        });
        playTone(ctx, {
          type: 'sine',
          freqStart: 493.88,
          startOffset: 0.08,
          duration: 0.14,
          volume: 0.14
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
            volume: 0.25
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
            volume: 0.18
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
