const MUTE_KEY = 'conquian_muted';
const MUSIC_ENABLED_KEY = 'conquian_music_enabled';
const MUSIC_TRACK_KEY = 'conquian_music_track';
const MUSIC_VOL_KEY = 'conquian_music_volume';

export const LOUNGE_TRACKS = [
  { id: 'monte_carlo_jazz', name: 'Monte Carlo Jazz', tempo: '82 BPM', mood: 'Rhodes, contrabajo y escobillas VIP' },
  { id: 'velvet_bossa', name: 'Velvet Bossa', tempo: '94 BPM', mood: 'Bossa nova cálida de salón privado' },
  { id: 'nocturne_piano', name: 'Nocturne VIP', tempo: '68 BPM', mood: 'Piano nocturno y atmósfera de gala' }
];

let audioCtx = null;
let mutedState = typeof window !== 'undefined'
  ? localStorage.getItem(MUTE_KEY) === 'true'
  : false;

let musicEnabledState = typeof window !== 'undefined'
  ? localStorage.getItem(MUSIC_ENABLED_KEY) !== 'false'
  : true;

let musicTrackState = typeof window !== 'undefined' && LOUNGE_TRACKS.some((t) => t.id === localStorage.getItem(MUSIC_TRACK_KEY))
  ? localStorage.getItem(MUSIC_TRACK_KEY)
  : 'monte_carlo_jazz';

const storedVol = typeof window !== 'undefined' ? Number.parseFloat(localStorage.getItem(MUSIC_VOL_KEY)) : Number.NaN;
let musicVolumeState = Number.isFinite(storedVol) ? Math.min(1, Math.max(0, storedVol)) : 0.32;

const audioListeners = new Set();
let musicBus = null;
let musicMasterGain = null;
let brushNoiseBuffer = null;
let schedulerTimer = null;
let nextStepTime = 0;
let stepCounter = 0;

const notifyAudioListeners = () => {
  const snapshot = {
    muted: mutedState,
    musicEnabled: musicEnabledState,
    track: musicTrackState,
    volume: musicVolumeState
  };
  audioListeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // ignore listener errors
    }
  });
};

export const subscribeAudioState = (listener) => {
  audioListeners.add(listener);
  return () => audioListeners.delete(listener);
};

const midiToFreq = (midi) => 440 * Math.pow(2, (midi - 69) / 12);

const ensureMusicContext = () => {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      audioCtx = new AudioCtx();
    }
  }
  if (!audioCtx) return null;
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
};

const ensureMusicBus = (ctx) => {
  if (musicBus && musicMasterGain) return { bus: musicBus, master: musicMasterGain };

  const bus = ctx.createGain();
  bus.gain.value = 1;

  const lowpass = ctx.createBiquadFilter();
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 2600;
  lowpass.Q.value = 0.65;

  const master = ctx.createGain();
  master.gain.value = 0.0001;

  // Warm intimate lounge room reflection
  const delay = ctx.createDelay(1.0);
  delay.delayTime.value = 0.24;
  const delayFilter = ctx.createBiquadFilter();
  delayFilter.type = 'lowpass';
  delayFilter.frequency.value = 1250;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.24;
  const wetGain = ctx.createGain();
  wetGain.gain.value = 0.28;

  bus.connect(lowpass);
  lowpass.connect(master);

  lowpass.connect(delay);
  delay.connect(delayFilter);
  delayFilter.connect(feedback);
  feedback.connect(delay);
  delayFilter.connect(wetGain);
  wetGain.connect(master);

  master.connect(ctx.destination);

  musicBus = bus;
  musicMasterGain = master;
  return { bus, master };
};

const ensureBrushNoise = (ctx) => {
  if (brushNoiseBuffer) return brushNoiseBuffer;
  const length = Math.floor(ctx.sampleRate * 0.08);
  const buf = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.35));
  }
  brushNoiseBuffer = buf;
  return buf;
};

const syncMusicGain = () => {
  if (!audioCtx || !musicMasterGain) return;
  const target = !mutedState && musicEnabledState ? musicVolumeState * 0.34 : 0;
  const now = audioCtx.currentTime;
  musicMasterGain.gain.cancelScheduledValues(now);
  musicMasterGain.gain.setTargetAtTime(Math.max(0.0001, target), now, 0.14);
};

const playLoungeNote = (ctx, bus, freq, startTime, duration, {
  type = 'triangle',
  gain = 0.12,
  attack = 0.025,
  cutoff = 1800,
  detune = 0
} = {}) => {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);
  if (detune) osc.detune.setValueAtTime(detune, startTime);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(260, cutoff * 0.45), startTime + duration);

  amp.gain.setValueAtTime(0.0001, startTime);
  amp.gain.linearRampToValueAtTime(gain, startTime + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(amp);
  amp.connect(bus);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.04);
};

const playLoungeChord = (ctx, bus, midiNotes, startTime, duration, options = {}) => {
  const spread = options.roll ?? 0.018;
  midiNotes.forEach((midi, idx) => {
    const t = startTime + idx * spread;
    playLoungeNote(ctx, bus, midiToFreq(midi), t, duration, {
      type: options.type || 'triangle',
      gain: (options.gain ?? 0.08) * (idx === 0 ? 1.05 : 0.88),
      attack: options.attack ?? 0.028,
      cutoff: options.cutoff ?? 1500,
      detune: idx % 2 === 0 ? -3.5 : 3.5
    });
  });
};

const playBrushHit = (ctx, bus, startTime, gain = 0.025, freq = 4800) => {
  const src = ctx.createBufferSource();
  src.buffer = ensureBrushNoise(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(freq, startTime);
  bp.Q.value = 1.4;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, startTime);
  amp.gain.linearRampToValueAtTime(gain, startTime + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.075);

  src.connect(bp);
  bp.connect(amp);
  amp.connect(bus);
  src.start(startTime);
  src.stop(startTime + 0.085);
};

const JAZZ_BARS = [
  { bass: [48, 55, 52, 54], chord: [60, 64, 67, 71, 74], motif: [null, 76, null, null, null, 74, null, null] },
  { bass: [45, 52, 49, 51], chord: [57, 61, 67, 70, 76], motif: [null, 73, null, null, null, 72, null, null] },
  { bass: [50, 57, 53, 55], chord: [60, 64, 65, 69, 72], motif: [null, 76, null, null, 74, null, null, null] },
  { bass: [43, 50, 47, 49], chord: [59, 64, 65, 69, 74], motif: [null, null, 71, null, null, 72, null, null] },
  { bass: [52, 59, 55, 57], chord: [59, 62, 66, 67, 74], motif: [null, 78, null, null, null, 76, null, null] },
  { bass: [45, 52, 50, 49], chord: [57, 61, 65, 67, 73], motif: [null, 74, null, null, null, 72, null, null] },
  { bass: [50, 57, 53, 52], chord: [60, 64, 65, 69, 72], motif: [null, 71, null, null, 72, null, null, null] },
  { bass: [43, 50, 48, 47], chord: [59, 62, 65, 69, 72], motif: [null, null, 74, null, null, 71, null, null] }
];

const BOSSA_BARS = [
  { bass: [41, null, null, 48, 41, null, null, 45], chord: [57, 60, 64, 67], motif: [null, 76, null, null, 74, null, null, null] },
  { bass: [41, null, null, 48, 41, null, null, 43], chord: [57, 60, 64, 67], motif: [null, null, 72, null, null, 74, null, null] },
  { bass: [43, null, null, 50, 43, null, null, 47], chord: [57, 59, 62, 65], motif: [null, 74, null, null, 71, null, null, null] },
  { bass: [43, null, null, 50, 43, null, null, 45], chord: [57, 59, 62, 65], motif: [null, null, 69, null, null, 71, null, null] },
  { bass: [43, null, null, 50, 43, null, null, 46], chord: [58, 62, 65, 69], motif: [null, 74, null, null, 72, null, null, null] },
  { bass: [48, null, null, 55, 48, null, null, 46], chord: [58, 62, 64, 69], motif: [null, null, 76, null, null, 74, null, null] },
  { bass: [41, null, null, 48, 41, null, null, 45], chord: [57, 60, 64, 67], motif: [null, 72, null, null, 74, null, null, null] },
  { bass: [48, null, null, 55, 48, null, null, 43], chord: [58, 62, 65, 67], motif: [null, null, 72, null, null, 70, null, null] }
];

const NOCTURNE_BARS = [
  { bass: 45, arp: [52, 57, 59, 64, 67, 64, 59, 69] },
  { bass: 41, arp: [48, 53, 57, 60, 64, 60, 57, 65] },
  { bass: 50, arp: [57, 60, 64, 65, 69, 65, 64, 60] },
  { bass: 40, arp: [52, 56, 59, 64, 62, 59, 56, 52] },
  { bass: 45, arp: [52, 57, 60, 64, 67, 64, 60, 71] },
  { bass: 43, arp: [50, 55, 59, 62, 67, 62, 59, 64] },
  { bass: 41, arp: [48, 53, 57, 60, 64, 60, 57, 55] },
  { bass: 40, arp: [52, 56, 59, 64, 60, 59, 56, 59] }
];

const scheduleTrackStep = (ctx, bus, trackId, stepIndex, time, stepDur) => {
  const barIdx = Math.floor(stepIndex / 8) % 8;
  const subStep = stepIndex % 8;

  if (trackId === 'velvet_bossa') {
    const bar = BOSSA_BARS[barIdx];
    const bassNote = bar.bass[subStep];
    if (bassNote) {
      playLoungeNote(ctx, bus, midiToFreq(bassNote), time, stepDur * 2.1, {
        type: 'triangle',
        gain: 0.22,
        attack: 0.014,
        cutoff: 320
      });
    }
    const compSteps = barIdx % 2 === 0 ? [0, 3, 6] : [1, 4];
    if (compSteps.includes(subStep)) {
      playLoungeChord(ctx, bus, bar.chord, time, stepDur * 2.2, {
        type: 'sine',
        gain: 0.068,
        attack: 0.018,
        cutoff: 1650,
        roll: 0.022
      });
    }
    const motifNote = bar.motif[subStep];
    if (motifNote) {
      playLoungeNote(ctx, bus, midiToFreq(motifNote), time, stepDur * 2.5, {
        type: 'sine',
        gain: 0.048,
        attack: 0.035,
        cutoff: 2000
      });
    }
    playBrushHit(ctx, bus, time, subStep % 2 === 0 ? 0.028 : 0.015, 5800);
    return;
  }

  if (trackId === 'nocturne_piano') {
    const bar = NOCTURNE_BARS[barIdx];
    if (subStep === 0) {
      playLoungeNote(ctx, bus, midiToFreq(bar.bass), time, stepDur * 6.8, {
        type: 'sine',
        gain: 0.22,
        attack: 0.055,
        cutoff: 380
      });
    }
    const arpNote = bar.arp[subStep];
    if (arpNote) {
      playLoungeNote(ctx, bus, midiToFreq(arpNote), time, stepDur * (subStep === 4 ? 3.8 : 2.6), {
        type: 'sine',
        gain: subStep === 4 ? 0.092 : 0.066,
        attack: 0.022,
        cutoff: 1550
      });
    }
    if (subStep === 0 || subStep === 4) {
      playLoungeNote(ctx, bus, midiToFreq(bar.arp[subStep] + 12), time + 0.02, stepDur * 3.4, {
        type: 'sine',
        gain: 0.026,
        attack: 0.06,
        cutoff: 1900
      });
    }
    return;
  }

  // Default: Monte Carlo Jazz (swing feel on odd eighth notes)
  const bar = JAZZ_BARS[barIdx];
  const swingTime = subStep % 2 === 1 ? time + stepDur * 0.16 : time;

  if (subStep % 2 === 0) {
    const bassMidi = bar.bass[subStep / 2];
    if (bassMidi) {
      playLoungeNote(ctx, bus, midiToFreq(bassMidi), swingTime, stepDur * 1.75, {
        type: 'triangle',
        gain: 0.24,
        attack: 0.015,
        cutoff: 300
      });
    }
  }

  if (subStep === 0 || subStep === 3) {
    playLoungeChord(ctx, bus, bar.chord, swingTime, stepDur * (subStep === 0 ? 2.1 : 2.9), {
      type: 'triangle',
      gain: 0.062,
      attack: 0.024,
      cutoff: 1380,
      roll: 0.02
    });
  }

  const bellMidi = bar.motif[subStep];
  if (bellMidi) {
    playLoungeNote(ctx, bus, midiToFreq(bellMidi), swingTime, stepDur * 2.8, {
      type: 'sine',
      gain: 0.044,
      attack: 0.02,
      cutoff: 2100
    });
  }

  playBrushHit(ctx, bus, swingTime, subStep % 2 === 0 ? 0.024 : 0.014, subStep % 4 === 2 ? 4300 : 5300);
};

const stepDurationForTrack = (trackId) => {
  const bpm = trackId === 'velvet_bossa' ? 94 : trackId === 'nocturne_piano' ? 68 : 82;
  return 60 / bpm / 2;
};

const runMusicScheduler = () => {
  if (!audioCtx || !musicBus || mutedState || !musicEnabledState) return;
  const now = audioCtx.currentTime;
  if (nextStepTime < now - 0.25) {
    nextStepTime = now + 0.04;
  }
  const stepDur = stepDurationForTrack(musicTrackState);
  while (nextStepTime < now + 0.24) {
    scheduleTrackStep(audioCtx, musicBus, musicTrackState, stepCounter, nextStepTime, stepDur);
    nextStepTime += stepDur;
    stepCounter = (stepCounter + 1) % 64;
  }
};

export const ensureMusicStarted = () => {
  if (typeof window === 'undefined' || mutedState || !musicEnabledState) return false;
  const ctx = ensureMusicContext();
  if (!ctx) return false;
  ensureMusicBus(ctx);
  syncMusicGain();
  if (!schedulerTimer) {
    nextStepTime = ctx.currentTime + 0.06;
    schedulerTimer = window.setInterval(runMusicScheduler, 110);
  }
  return true;
};

export const isMusicEnabled = () => musicEnabledState;
export const getMusicTrack = () => musicTrackState;
export const getMusicVolume = () => musicVolumeState;

export const setMusicEnabled = (value) => {
  musicEnabledState = Boolean(value);
  if (typeof window !== 'undefined') {
    localStorage.setItem(MUSIC_ENABLED_KEY, String(musicEnabledState));
  }
  if (musicEnabledState && !mutedState) {
    ensureMusicStarted();
  }
  syncMusicGain();
  notifyAudioListeners();
  return musicEnabledState;
};

export const toggleMusic = () => setMusicEnabled(!musicEnabledState);

export const setMusicTrack = (trackId) => {
  if (!LOUNGE_TRACKS.some((t) => t.id === trackId)) return musicTrackState;
  musicTrackState = trackId;
  stepCounter = 0;
  if (typeof window !== 'undefined') {
    localStorage.setItem(MUSIC_TRACK_KEY, trackId);
  }
  if (musicEnabledState && !mutedState) {
    ensureMusicStarted();
  }
  notifyAudioListeners();
  return musicTrackState;
};

export const setMusicVolume = (vol) => {
  const parsed = Number(vol);
  if (!Number.isFinite(parsed)) return musicVolumeState;
  musicVolumeState = Math.min(1, Math.max(0, parsed));
  if (typeof window !== 'undefined') {
    localStorage.setItem(MUSIC_VOL_KEY, String(musicVolumeState));
  }
  syncMusicGain();
  notifyAudioListeners();
  return musicVolumeState;
};

export const isMuted = () => mutedState;

export const setMuted = (value) => {
  mutedState = Boolean(value);
  if (typeof window !== 'undefined') {
    localStorage.setItem(MUTE_KEY, String(mutedState));
  }
  if (!mutedState && musicEnabledState) {
    ensureMusicStarted();
  }
  syncMusicGain();
  notifyAudioListeners();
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
