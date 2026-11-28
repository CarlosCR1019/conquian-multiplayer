import { useEffect, useRef, useState } from 'react';
import { Disc3, Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import {
  LOUNGE_TRACKS,
  getMusicTrack,
  getMusicVolume,
  isMusicEnabled,
  isMuted,
  setMusicTrack,
  setMusicVolume,
  setMuted,
  subscribeAudioState,
  toggleMusic
} from '../audio';

export function LoungeMusicDock({ dockOpenExternal }) {
  const [open, setOpen] = useState(false);
  const [audioState, setAudioState] = useState(() => ({
    muted: isMuted(),
    musicEnabled: isMusicEnabled(),
    track: getMusicTrack(),
    volume: getMusicVolume()
  }));
  const dockRef = useRef(null);

  useEffect(() => {
    return subscribeAudioState((next) => setAudioState(next));
  }, []);

  useEffect(() => {
    if (dockOpenExternal > 0) setOpen((prev) => !prev);
  }, [dockOpenExternal]);

  useEffect(() => {
    if (!open) return undefined;
    const handleOutside = (e) => {
      if (e.target.closest?.('[data-music-trigger]')) return;
      if (dockRef.current && !dockRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open]);

  const isPlayingNow = audioState.musicEnabled && !audioState.muted;
  const activeTrack = LOUNGE_TRACKS.find((t) => t.id === audioState.track) || LOUNGE_TRACKS[0];

  const handleTogglePanel = () => {
    setOpen((prev) => !prev);
  };

  return (
    <div ref={dockRef} className="lounge-music-dock">
      {open && (
        <div className="lounge-music-popover" role="dialog" aria-label="Control de música lounge">
          <div className="lounge-popover-head">
            <div className="lounge-popover-title">
              <Disc3 size={15} className={isPlayingNow ? 'spin-slow' : ''} />
              <div>
                <strong>Salón Musical VIP</strong>
                <span>100% Original · Sin Copyright</span>
              </div>
            </div>
            <button
              type="button"
              className={`lounge-play-pill ${isPlayingNow ? 'playing' : ''}`}
              onClick={() => {
                if (audioState.muted) setMuted(false);
                if (!audioState.musicEnabled || !audioState.muted) toggleMusic();
              }}
              title={isPlayingNow ? 'Pausar música lounge' : 'Reproducir música lounge'}
            >
              {isPlayingNow ? <Pause size={13} /> : <Play size={13} />}
              <span>{isPlayingNow ? 'Pausar' : 'Sonar'}</span>
            </button>
          </div>

          {audioState.muted && (
            <div className="lounge-muted-banner">
              <span>El audio general está silenciado.</span>
              <button type="button" onClick={() => setMuted(false)}>
                Activar audio
              </button>
            </div>
          )}

          <div className="lounge-track-list">
            {LOUNGE_TRACKS.map((track) => {
              const selected = track.id === audioState.track;
              return (
                <button
                  key={track.id}
                  type="button"
                  className={`lounge-track-item ${selected ? 'active' : ''}`}
                  onClick={() => {
                    if (audioState.muted) setMuted(false);
                    setMusicTrack(track.id);
                    if (!audioState.musicEnabled) toggleMusic();
                  }}
                >
                  <div className="lounge-track-meta">
                    <strong>{track.name}</strong>
                    <span>{track.mood}</span>
                  </div>
                  <span className="lounge-track-bpm">{track.tempo}</span>
                </button>
              );
            })}
          </div>

          <div className="lounge-vol-row">
            <button
              type="button"
              className="lounge-vol-mute"
              onClick={() => setMuted(!audioState.muted)}
              title={audioState.muted ? 'Activar sonido' : 'Silenciar todo'}
            >
              {audioState.muted || audioState.volume === 0 ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.02"
              value={audioState.volume}
              onChange={(e) => {
                if (audioState.muted) setMuted(false);
                setMusicVolume(e.target.value);
              }}
              aria-label="Volumen de música lounge"
              className="lounge-vol-slider"
            />
            <span className="lounge-vol-pct">{Math.round(audioState.volume * 100)}%</span>
          </div>
        </div>
      )}

      <button
        type="button"
        className={`lounge-music-fab ${isPlayingNow ? 'playing' : ''}`}
        onClick={handleTogglePanel}
        title={`Música: ${activeTrack.name}${isPlayingNow ? ' (En curso)' : ' (En pausa)'}`}
        aria-label="Abrir controles de música casino"
      >
        {isPlayingNow ? (
          <span className="music-eq" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <Music size={17} />
        )}
      </button>
    </div>
  );
}
