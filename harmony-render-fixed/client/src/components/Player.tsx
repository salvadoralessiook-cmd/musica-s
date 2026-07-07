import { Heart, ListMusic, Pause, Play, Repeat2, Shuffle, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import type { Song } from '../types/music';
import { coverStyle } from './Cover';

type PlayerProps = {
  song?: Song;
  playing: boolean;
  progress: number;
  shuffle: boolean;
  repeat: boolean;
  queueOpen: boolean;
  volume: number;
  setPlaying: (value: boolean) => void;
  setProgress: (value: number) => void;
  currentTime: string;
  durationLabel: string;
  setVolume: (value: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onShuffle: () => void;
  onRepeat: () => void;
  onQueue: () => void;
  onFavorite: () => void;
};

export function Player({ song, playing, progress, shuffle, repeat, queueOpen, volume, setPlaying, setProgress, setVolume, currentTime, durationLabel, onNext, onPrevious, onShuffle, onRepeat, onQueue, onFavorite }: PlayerProps) {
  return (
    <footer className="fixed bottom-0 left-0 right-0 z-40 border-t border-aqua/20 bg-[#090C0E]/94 px-4 py-3 backdrop-blur-2xl light:bg-white/95">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-4 md:grid-cols-[1fr_1.4fr_1fr]">
        <div className="flex min-w-0 items-center gap-3">
          <div className="h-14 w-14 shrink-0 rounded-md border border-white/10 bg-cover bg-center" style={coverStyle(song?.cover)} />
          <div className="min-w-0">
            <p className="truncate text-sm font-bold">{song?.title || 'Selecciona una cancion'}</p>
            <p className="truncate text-xs text-harmony-muted">{song?.artist || 'Harmony'}</p>
          </div>
          <button onClick={onFavorite} className={song?.favorite ? 'text-aqua' : 'text-harmony-muted hover:text-aqua'} title="Favorito">
            <Heart size={18} fill={song?.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>
        <div className="space-y-2">
          <div className="flex items-center justify-center gap-3">
            <button onClick={onShuffle} className={shuffle ? 'text-aqua' : 'text-harmony-muted hover:text-aqua'} title="Aleatorio"><Shuffle size={18} /></button>
            <button onClick={onPrevious} className="text-harmony-muted hover:text-aqua" title="Anterior"><SkipBack size={21} /></button>
            <button onClick={() => setPlaying(!playing)} className="grid h-12 w-12 place-items-center rounded-full bg-aqua text-harmony-bg shadow-glow" title={playing ? 'Pausar' : 'Reproducir'}>
              {playing ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
            </button>
            <button onClick={onNext} className="text-harmony-muted hover:text-aqua" title="Siguiente"><SkipForward size={21} /></button>
            <button onClick={onRepeat} className={repeat ? 'text-aqua' : 'text-harmony-muted hover:text-aqua'} title="Repetir"><Repeat2 size={18} /></button>
          </div>
          <div className="grid grid-cols-[42px_1fr_42px] items-center gap-3 text-[11px] text-harmony-muted">
            <span>{currentTime}</span>
            <input aria-label="Progreso" className="range h-2 w-full cursor-pointer" type="range" min="0" max="100" value={progress} onChange={(event) => setProgress(Number(event.target.value))} />
            <span>{durationLabel || song?.duration || '0:00'}</span>
          </div>
        </div>
        <div className="hidden items-center justify-end gap-4 md:flex">
          <button onClick={onQueue} className={queueOpen ? 'text-aqua' : 'text-harmony-muted hover:text-aqua'} title="Cola"><ListMusic size={19} /></button>
          <Volume2 className="text-aqua" size={19} />
          <input aria-label="Volumen" className="range w-28" type="range" min="0" max="100" value={volume} onChange={(event) => setVolume(Number(event.target.value))} />
        </div>
      </div>
    </footer>
  );
}
