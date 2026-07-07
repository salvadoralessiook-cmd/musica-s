import { Heart, MoreHorizontal, Pencil, Play, Trash2 } from 'lucide-react';
import type { Album, Artist, Playlist, Song } from '../types/music';
import { Cover, coverStyle } from './Cover';

export function SongRow({ song, index, currentSongId, onPlay, onFavorite, onMore }: { song: Song; index: number; currentSongId?: number; onPlay: (song: Song) => void; onFavorite: (song: Song) => void; onMore: (song: Song) => void }) {
  const active = currentSongId === song.id;
  const rowClass = 'group grid grid-cols-[34px_52px_minmax(0,1.6fr)_minmax(120px,.9fr)_84px_82px] items-center gap-3 rounded-lg px-3 py-2 text-sm transition max-md:grid-cols-[34px_52px_minmax(0,1fr)_72px] ' + (active ? 'bg-aqua/10 text-aqua ring-1 ring-aqua/25' : 'text-harmony-muted hover:bg-white/7 light:hover:bg-black/5');
  return (
    <div className={rowClass}>
      <div className="grid h-9 place-items-center">
        <span className={active ? 'text-aqua' : 'text-xs group-hover:hidden'}>{index + 1}</span>
        {!active && (
          <button onClick={() => onPlay(song)} className="hidden h-8 w-8 place-items-center rounded-full bg-aqua text-harmony-bg group-hover:grid" title="Reproducir">
            <Play size={15} fill="currentColor" />
          </button>
        )}
      </div>
      <div className="h-11 w-11 rounded-md border border-white/10 bg-cover bg-center" style={coverStyle(song.cover)} />
      <div className="min-w-0">
        <p className={'truncate font-semibold ' + (active ? 'text-aqua' : 'text-white light:text-[#101417]')}>{song.title}</p>
        <p className="truncate text-xs">{song.artist}</p>
      </div>
      <p className="hidden truncate md:block">{song.album}</p>
      <p className="hidden truncate text-xs lg:block">{song.mood}</p>
      <div className="flex min-w-0 items-center justify-end gap-3">
        <button onClick={() => onFavorite(song)} className={song.favorite ? 'text-aqua' : 'opacity-0 hover:text-aqua group-hover:opacity-100'} title="Favorito">
          <Heart size={17} fill={song.favorite ? 'currentColor' : 'none'} />
        </button>
        <span className="w-10 text-right text-xs">{song.duration}</span>
        <button onClick={() => onMore(song)} className="opacity-0 hover:text-aqua group-hover:opacity-100" title="Detalles"><MoreHorizontal size={18} /></button>
      </div>
    </div>
  );
}

export function AlbumCard({ album, onOpen }: { album: Album; onOpen: (album: Album) => void }) {
  return (
    <button onClick={() => onOpen(album)} className="card-hover rounded-lg bg-harmony-card p-3 text-left light:bg-white">
      <Cover gradient={album.cover} label={album.title} className="aspect-square rounded-lg" />
      <h3 className="mt-3 truncate text-sm font-bold">{album.title}</h3>
      <p className="truncate text-xs text-harmony-muted">{album.artist} - {album.year}</p>
    </button>
  );
}

export function ArtistCard({ artist, onOpen }: { artist: Artist; onOpen: (artist: Artist) => void }) {
  return (
    <button onClick={() => onOpen(artist)} className="card-hover flex items-center gap-3 rounded-lg bg-harmony-card p-3 text-left light:bg-white">
      <div className="h-14 w-14 shrink-0 rounded-full border border-white/10 bg-cover bg-center" style={coverStyle(artist.image)} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-bold">{artist.name}</span>
        <span className="block truncate text-xs text-harmony-muted">{artist.genre} - {artist.followers}</span>
      </span>
    </button>
  );
}

export function PlaylistCard({ playlist, onEdit, onDelete, onOpen }: { playlist: Playlist; onEdit: (playlist: Playlist) => void; onDelete: (playlist: Playlist) => void; onOpen: (playlist: Playlist) => void }) {
  return (
    <article className="card-hover rounded-lg bg-harmony-card p-3 light:bg-white">
      <button onClick={() => onOpen(playlist)} className="w-full text-left">
        <Cover gradient={playlist.cover} label={playlist.name} className="aspect-square rounded-lg" />
      </button>
      <div className="mt-3 flex items-start justify-between gap-3">
        <button onClick={() => onOpen(playlist)} className="min-w-0 text-left">
          <h3 className="truncate text-sm font-bold">{playlist.name}</h3>
          <p className="line-clamp-2 text-xs text-harmony-muted">{playlist.description}</p>
          <p className="mt-2 text-xs font-semibold text-aqua">{playlist.tracks} canciones</p>
        </button>
        <div className="flex gap-1">
          <button onClick={() => onEdit(playlist)} className="grid h-8 w-8 place-items-center rounded-full border border-harmony-border hover:text-aqua" title="Editar">
            <Pencil size={15} />
          </button>
          <button onClick={() => onDelete(playlist)} className="grid h-8 w-8 place-items-center rounded-full border border-harmony-border hover:text-aqua" title="Eliminar">
            <Trash2 size={15} />
          </button>
        </div>
      </div>
    </article>
  );
}
