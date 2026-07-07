import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Clock3, Moon, Plus, SlidersHorizontal, Sparkles, Sun, X } from 'lucide-react';
import { AlbumCard, ArtistCard, PlaylistCard, SongRow } from './components/Cards';
import { Cover, coverStyle } from './components/Cover';
import { Player } from './components/Player';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { harmonyApi } from './services/api';
import { spotify } from './services/spotify';
import type { Album, Artist, Playlist, Song } from './types/music';

type Data = {
  songs: Song[];
  artists: Artist[];
  albums: Album[];
  playlists: Playlist[];
  favorites: Song[];
  history: Song[];
  recommendations: Song[];
};

const empty: Data = { songs: [], artists: [], albums: [], playlists: [], favorites: [], history: [], recommendations: [] };
export function App() {
  const [view, setView] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('view') || 'Inicio';
  });
  const [query, setQuery] = useState('');
  const [data, setData] = useState<Data>(empty);
  const [currentSong, setCurrentSong] = useState<Song>();
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(74);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [filter, setFilter] = useState<{ type: 'artist' | 'album' | 'playlist'; value: string } | null>(null);
  const [editing, setEditing] = useState<Playlist | null>(null);
  const [selectedSong, setSelectedSong] = useState<Song | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<Album | null>(null);
  const [playlistForm, setPlaylistForm] = useState({ name: '', description: '' });
  const [settings, setSettings] = useState([true, true, true, false]);
  const [darkMode, setDarkMode] = useState(true);
  const [user, setUser] = useState(() => {
    const profile = localStorage.getItem('harmony_profile');
    if (profile) {
      try { return JSON.parse(profile).name || ''; } catch { return ''; }
    }
    return localStorage.getItem('harmony_user') || '';
  });
  const [loginName, setLoginName] = useState('');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const spotifyDurationMsRef = useRef(0);
  const spotifyProgressMsRef = useRef(0);
  const lastProgressTickRef = useRef(0);
  const [spotifyConnected, setSpotifyConnected] = useState(false);
  const [spotifyEmail, setSpotifyEmail] = useState('');
  const [currentTimeLabel, setCurrentTimeLabel] = useState('0:00');
  const [durationLabel, setDurationLabel] = useState('0:00');

  const notify = (message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 2200);
  };

  const load = () => harmonyApi.bootstrap().then((payload) => {
    setData(payload);
    setCurrentSong((song) => song || payload.songs[0]);
  });

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    let cancelled = false;
    const bootSpotify = async () => {
      try {
        const redirected = await spotify.handleRedirect();
        const token = await spotify.getAccessToken();
        if (!token || cancelled) return;
        const profile = await spotify.profile();
        if (cancelled) return;
        const name = profile.display_name || 'Spotify';
        setSpotifyConnected(true);
        setSpotifyEmail(profile.email || '');
        setUser(name);
        localStorage.setItem('harmony_user', name);
        localStorage.setItem('harmony_profile', JSON.stringify({ name, email: profile.email || '' }));
        notify(redirected ? 'Sesion de Spotify iniciada. Abre Spotify y deja un dispositivo activo para reproducir.' : 'Spotify conectado. Usa tu dispositivo activo de Spotify.');
      } catch (error) {
        notify(error instanceof Error ? error.message : 'No se pudo conectar Spotify');
      }
    };
    bootSpotify();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!query.trim()) {
      load();
      return;
    }
    const timer = window.setTimeout(async () => {
      const results = await harmonyApi.search(query);
      setData((old) => ({ ...old, ...results }));
      setFilter(null);
    }, 220);
    return () => window.clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!currentSong) return;
    if (playing) {
      startAudio(currentSong);
    } else {
      if (spotifyConnected) spotify.pause().catch(() => undefined);
      audioRef.current?.pause();
    }
  }, [playing, currentSong?.id, spotifyConnected]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = Math.max(0, Math.min(1, volume / 100));
    if (spotifyConnected) spotify.setVolume(volume).catch(() => undefined);
  }, [volume, spotifyConnected]);

  useEffect(() => {
    if (!spotifyConnected) return;
    let cancelled = false;
    const sync = async () => {
      try {
        const state = await spotify.playbackState();
        if (cancelled || !state) return;
        const duration = state.item?.duration_ms || parseDurationMs(currentSong?.duration);
        setPlaying(state.is_playing);
        paintProgress(state.progress_ms || 0, duration);
      } catch {
        // Spotify returns 204 when no device is active; keep UI stable.
      }
    };
    sync();
    const timer = window.setInterval(sync, 1000);
    return () => { cancelled = true; window.clearInterval(timer); };
  }, [spotifyConnected, currentSong?.id]);

  useEffect(() => {
    if (!spotifyConnected || !playing) return;
    const timer = window.setInterval(() => {
      const duration = spotifyDurationMsRef.current || parseDurationMs(currentSong?.duration);
      if (!duration) return;
      const now = Date.now();
      const elapsed = lastProgressTickRef.current ? now - lastProgressTickRef.current : 1000;
      paintProgress(Math.min(duration, spotifyProgressMsRef.current + elapsed), duration);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [spotifyConnected, playing, currentSong?.id]);

  const formatTime = (seconds: number) => {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  };

  const parseDurationMs = (duration?: string) => {
    if (!duration) return 0;
    return duration.split(':').reduce((total, part) => total * 60 + Number(part || 0), 0) * 1000;
  };

  const paintProgress = (positionMs: number, durationMs: number) => {
    spotifyProgressMsRef.current = Math.max(0, Math.min(positionMs, durationMs || positionMs));
    spotifyDurationMsRef.current = durationMs || spotifyDurationMsRef.current;
    lastProgressTickRef.current = Date.now();
    setCurrentTimeLabel(formatTime(spotifyProgressMsRef.current / 1000));
    setDurationLabel(durationMs ? formatTime(durationMs / 1000) : currentSong?.duration || '0:00');
    setProgress(durationMs ? (spotifyProgressMsRef.current / durationMs) * 100 : 0);
  };

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
    }
  };

  const artworkSize = (url?: string) => url ? url.replace('100x100bb', '600x600bb').replace('60x60bb', '600x600bb') : undefined;

  const formatMillis = (ms?: number) => {
    if (!ms || !Number.isFinite(ms)) return '0:30';
    const totalSeconds = Math.max(1, Math.round(ms / 1000));
    return Math.floor(totalSeconds / 60) + ':' + String(totalSeconds % 60).padStart(2, '0');
  };

  const findExternalTrack = async (song: Song) => {
    const term = `${song.title} ${song.artist}`;
    const results = await harmonyApi.externalSongSearch(term);
    return results.find((item) =>
      item.previewUrl &&
      item.trackName?.toLowerCase().includes(song.title.toLowerCase().split(' ')[0]) &&
      item.artistName?.toLowerCase().includes(song.artist.toLowerCase().split(',')[0].split(' ')[0])
    ) || results.find((item) => item.previewUrl) || results[0];
  };

  const mergeExternalSong = (songId: number, previewUrl?: string, artworkUrl?: string) => {
    if (!previewUrl && !artworkUrl) return;
    const update = (items: Song[]) => items.map((item) => item.id === songId ? { ...item, previewUrl: previewUrl || item.previewUrl, cover: artworkUrl || item.cover, artworkUrl: artworkUrl || item.artworkUrl } : item);
    setData((old) => ({
      ...old,
      songs: update(old.songs),
      recommendations: update(old.recommendations),
      favorites: update(old.favorites),
      history: update(old.history),
      albums: artworkUrl ? old.albums.map((album) => old.songs.find((song) => song.id === songId)?.album === album.title ? { ...album, cover: artworkUrl } : album) : old.albums
    }));
    setCurrentSong((item) => item?.id === songId ? { ...item, previewUrl: previewUrl || item.previewUrl, cover: artworkUrl || item.cover, artworkUrl: artworkUrl || item.artworkUrl } : item);
  };

  const startAudio = async (song: Song) => {
    audioRef.current?.pause();
    if (!spotifyConnected) {
      setPlaying(false);
      setDurationLabel(song.duration);
      notify('Conecta Spotify Premium para reproducir canciones completas. Los previews estan desactivados.');
      return;
    }
    try {
      const duration = parseDurationMs(song.duration);
      paintProgress(0, duration);
      await spotify.playSong(song);
    } catch (error) {
      setPlaying(false);
      notify(error instanceof Error ? error.message : 'Spotify no pudo reproducir esta cancion');
    }
  };

  const heroSong = currentSong || data.songs[0];

  const visibleSongs = useMemo(() => {
    let songs = view === 'Favoritos' ? data.favorites : view === 'Historial' ? data.history : data.songs;
    if (filter?.type === 'artist') songs = songs.filter((song) => song.artist === filter.value || song.artist.includes(filter.value));
    if (filter?.type === 'album') songs = songs.filter((song) => song.album === filter.value && (!selectedAlbum || song.artist === selectedAlbum.artist));
    if (filter?.type === 'playlist') songs = songs.filter((_, index) => index < 48);
    return songs;
  }, [view, data, filter, selectedAlbum]);

  const currentIndex = Math.max(0, data.songs.findIndex((song) => song.id === currentSong?.id));

  const playSong = async (song?: Song) => {
    if (!song) return;
    if (audioRef.current && currentSong?.id !== song.id) {
      audioRef.current.pause();
      audioRef.current.removeAttribute('src');
      audioRef.current.load();
    }
    setCurrentSong(song);
    setPlaying(true);
    setProgress(0);
    setCurrentTimeLabel('0:00');
    await harmonyApi.play(song.id);
  };

  const nextSong = () => {
    if (!data.songs.length) return;
    const index = shuffle ? Math.floor(Math.random() * data.songs.length) : (currentIndex + 1) % data.songs.length;
    playSong(data.songs[index]);
  };

  const previousSong = () => {
    if (!data.songs.length) return;
    const index = currentIndex <= 0 ? data.songs.length - 1 : currentIndex - 1;
    playSong(data.songs[index]);
  };

  const toggleFavorite = async (song: Song) => {
    const favorite = await harmonyApi.toggleFavorite(song.id);
    const update = (items: Song[]) => items.map((item) => (item.id === song.id ? { ...item, favorite } : item));
    setData((old) => ({
      ...old,
      songs: update(old.songs),
      recommendations: update(old.recommendations),
      history: update(old.history),
      favorites: favorite ? [...old.favorites.filter((item) => item.id !== song.id), { ...song, favorite }] : old.favorites.filter((item) => item.id !== song.id)
    }));
    setCurrentSong((item) => (item?.id === song.id ? { ...item, favorite } : item));
    notify(favorite ? 'Agregado a favoritos' : 'Quitado de favoritos');
  };

  const savePlaylist = async () => {
    if (!playlistForm.name.trim()) return notify('Ponle nombre a la playlist');
    const saved = editing?.id ? await harmonyApi.updatePlaylist(editing.id, playlistForm) : await harmonyApi.createPlaylist(playlistForm);
    setData((old) => ({
      ...old,
      playlists: editing?.id ? old.playlists.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...old.playlists]
    }));
    setEditing(null);
    setPlaylistForm({ name: '', description: '' });
    notify(editing?.id ? 'Playlist actualizada' : 'Playlist creada');
  };

  const deletePlaylist = async (playlist: Playlist) => {
    await harmonyApi.deletePlaylist(playlist.id);
    setData((old) => ({ ...old, playlists: old.playlists.filter((item) => item.id !== playlist.id) }));
    notify('Playlist eliminada');
  };

  const openArtist = async (artist: Artist) => {
    setSelectedAlbum(null);
    setFilter({ type: 'artist', value: artist.name });
    setView('Artistas');
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    const existing = data.songs.some((song) => song.artist === artist.name || song.artist.includes(artist.name));
    if (existing) return;
    const external = await harmonyApi.externalSongSearch(artist.name);
    const mappedSongs: Song[] = external
      .filter((item) => item.trackName && item.artistName && item.collectionName)
      .slice(0, 30)
      .map((item, index) => {
        const cover = (item.artworkUrl100 || item.artworkUrl60 || '').replace('100x100bb', '600x600bb').replace('60x60bb', '600x600bb');
        return {
          id: 900000 + artist.id * 100 + index,
          title: item.trackName || 'Cancion',
          artist: item.artistName || artist.name,
          album: item.collectionName || 'Single',
          duration: formatMillis(item.trackTimeMillis),
          cover,
          artworkUrl: cover,
          previewUrl: item.previewUrl || '',
          plays: 500000000 - index,
          mood: 'Music',
          favorite: false
        };
      });
    const albumMap = new Map<string, Album>();
    mappedSongs.forEach((song, index) => {
      if (!albumMap.has(song.album)) {
        albumMap.set(song.album, {
          id: 900000 + artist.id * 100 + index,
          title: song.album,
          artist: song.artist,
          cover: song.cover,
          year: 2024
        });
      }
    });
    if (mappedSongs.length) {
      setData((old) => ({
        ...old,
        songs: [...mappedSongs, ...old.songs],
        albums: [...albumMap.values(), ...old.albums],
        artists: old.artists.map((item) => item.id === artist.id ? { ...item, image: mappedSongs[0].cover, genre: mappedSongs[0].mood, followers: String(mappedSongs.length) + ' canciones' } : item)
      }));
    } else {
      notify('No se encontraron canciones para este artista');
    }
  };

  const openAlbum = (album: Album) => {
    setSelectedAlbum(album);
    setFilter({ type: 'album', value: album.title });
    setView('Albumes');
    setQuery('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPlaylist = (playlist: Playlist) => {
    setView('Playlists');
    setFilter({ type: 'playlist', value: playlist.name });
  };

  const seekPlayer = (value: number) => {
    setProgress(value);
    if (spotifyConnected) {
      const duration = spotifyDurationMsRef.current || parseDurationMs(currentSong?.duration);
      if (!duration) return;
      const position = (value / 100) * duration;
      paintProgress(position, duration);
      spotify.seek(position).catch((error) => notify(error instanceof Error ? error.message : 'No se pudo mover la cancion en Spotify'));
    } else if (audioRef.current?.duration) {
      audioRef.current.currentTime = (value / 100) * audioRef.current.duration;
    }
  };

  const toggleShuffleMode = () => {
    const next = !shuffle;
    setShuffle(next);
    if (spotifyConnected) spotify.setShuffle(next).catch((error) => notify(error instanceof Error ? error.message : 'No se pudo cambiar aleatorio en Spotify'));
    notify(next ? 'Aleatorio activado' : 'Aleatorio desactivado');
  };

  const toggleRepeatMode = () => {
    const next = !repeat;
    setRepeat(next);
    if (spotifyConnected) spotify.setRepeat(next).catch((error) => notify(error instanceof Error ? error.message : 'No se pudo cambiar repeticion en Spotify'));
    notify(next ? 'Repeticion activada' : 'Repeticion desactivada');
  };

  const openView = (target: string) => {
    setView(target);
    setQuery('');
    setFilter(null);
    setSelectedAlbum(null);
    setSelectedSong(null);
    setQueueOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const rootClass = `${darkMode ? '' : 'light'} min-h-screen overflow-x-hidden pb-32 bg-harmony-bg`;

  return (
    <div className={rootClass}>
      <Sidebar active={view} onSelect={openView} mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />
      <Topbar
        query={query}
        setQuery={setQuery}
        setView={setView}
        onMenu={() => setMobileOpen(true)}
        onNotify={() => openView('Historial')}
      />
      <main className="min-w-0 overflow-x-hidden px-4 sm:px-6 lg:ml-72">
        <>
            <section className="mb-7 overflow-hidden rounded-2xl bg-gradient-to-b from-aqua/22 via-harmony-panel to-harmony-bg p-6 shadow-lift sm:p-8">
              <div className="flex flex-col gap-7 md:flex-row md:items-end md:justify-between">
                <div className="max-w-3xl">
                  <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-black/28 px-4 py-2 text-sm font-bold text-aqua light:bg-white">
                    <Sparkles size={16} /> Harmony
                  </p>
                  <h1 className="text-4xl font-black leading-tight sm:text-6xl">Hola{user ? `, ${user}` : ''}</h1>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button onClick={() => playSong(heroSong)} className="rounded-full bg-aqua px-7 py-3 font-black text-harmony-bg">Reproducir</button>
                    <button onClick={() => setQueueOpen(true)} className="rounded-full border border-white/15 bg-black/20 px-6 py-3 font-bold text-white hover:text-aqua light:bg-white">Cola</button>
                    <span className="text-sm text-harmony-muted">{user ? `Hola, ${user}` : `${data.songs.length} canciones`}</span>
                  </div>
                </div>
                {heroSong && <Cover gradient={heroSong.cover} label={heroSong.artist} className="aspect-square w-full max-w-[230px] rounded-lg" />}
              </div>
            </section>

            {view === 'Inicio' && <SpotifyLikeHome data={data} user={user} onPlay={playSong} onAlbum={openAlbum} onPlaylist={openPlaylist} />}

            {view === 'Artistas' && filter?.type === 'artist' && <ArtistPage artistName={filter.value} songs={data.songs.filter((song) => song.artist === filter.value)} albums={data.albums.filter((album) => album.artist === filter.value)} currentSongId={currentSong?.id} onPlay={playSong} onFavorite={toggleFavorite} onAlbum={openAlbum} onMore={setSelectedSong} onBack={() => setFilter(null)} />}

            {view === 'Albumes' && filter?.type === 'album' && selectedAlbum && <AlbumPage album={selectedAlbum} songs={visibleSongs} currentSongId={currentSong?.id} onPlay={playSong} onFavorite={toggleFavorite} onMore={setSelectedSong} onBack={() => { setFilter(null); setSelectedAlbum(null); }} />}

            {(view === 'Inicio' || view === 'Buscar' || view === 'Biblioteca' || view === 'Favoritos' || view === 'Historial') && (
              <Section
                title={view === 'Buscar' ? 'Resultados' : view === 'Biblioteca' ? 'Tu musica' : view === 'Favoritos' ? 'Favoritos' : view === 'Historial' ? 'Historial' : filter ? filter.value : 'Populares'}
                action={filter && <button onClick={() => setFilter(null)} className="rounded-full border border-harmony-border px-4 py-2 text-sm font-bold text-aqua">Limpiar filtro</button>}
              >
                <div className="rounded-xl bg-harmony-card/70 p-2 light:bg-white">
                  <div className="grid grid-cols-[28px_44px_1.5fr_.9fr_76px_88px] gap-3 px-3 py-2 text-xs uppercase text-harmony-muted">
                    <span>#</span><span></span><span>Titulo</span><span className="hidden md:block">Album</span><span className="hidden lg:block">Genero</span><span className="text-right"><Clock3 size={14} className="ml-auto" /></span>
                  </div>
                  {visibleSongs.slice(0, view === 'Inicio' ? 16 : 160).map((song, index) => <SongRow key={`${view}-${song.id}`} song={song} index={index} currentSongId={currentSong?.id} onPlay={playSong} onFavorite={toggleFavorite} onMore={setSelectedSong} />)}
                </div>
              </Section>
            )}

            {((view === 'Artistas' && filter?.type !== 'artist') || view === 'Buscar') && (
              <Section title="Artistas">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 2xl:grid-cols-5">
                  {data.artists.map((artist) => <ArtistCard key={artist.id} artist={artist} onOpen={openArtist} />)}
                </div>
              </Section>
            )}

            {((view === 'Albumes' && filter?.type !== 'album') || view === 'Buscar') && (
              <Section title="Albumes">
                <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
                  {data.albums.map((album) => <AlbumCard key={album.id} album={album} onOpen={openAlbum} />)}
                </div>
              </Section>
            )}

            {(view === 'Playlists' || view === 'Biblioteca') && (
              <Section
                title="Playlists"
                action={<button onClick={() => { setEditing({ id: 0, name: '', description: '', cover: '', tracks: 0 }); setPlaylistForm({ name: '', description: '' }); }} className="inline-flex items-center gap-2 rounded-full bg-aqua px-4 py-2 text-sm font-bold text-harmony-bg"><Plus size={17} /> Nueva</button>}
              >
                <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-6">
                  {data.playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onOpen={openPlaylist} onEdit={(item) => { setEditing(item); setPlaylistForm({ name: item.name, description: item.description }); }} onDelete={deletePlaylist} />)}
                </div>
              </Section>
            )}

            {(view === 'Perfil' || view === 'Configuracion') && <SettingsPanel settings={settings} setSettings={setSettings} notify={notify} darkMode={darkMode} setDarkMode={setDarkMode} user={user} loginName={loginName} setLoginName={setLoginName} loginEmail={loginEmail} setLoginEmail={setLoginEmail} loginPassword={loginPassword} setLoginPassword={setLoginPassword} spotifyConnected={spotifyConnected} spotifyEmail={spotifyEmail} onSpotifyLogin={() => spotify.login()} onSpotifyLogout={() => { spotify.logout(); setSpotifyConnected(false); notify('Spotify desconectado'); }} onLogin={() => { const name = loginName.trim(); const email = loginEmail.trim(); const password = loginPassword.trim(); if (!name || !email || !password) return notify('Completa nombre, correo y contrasena'); localStorage.setItem('harmony_profile', JSON.stringify({ name, email })); localStorage.setItem('harmony_user', name); setUser(name); notify(`Sesion iniciada: ${name}`); }} onLogout={() => { localStorage.removeItem('harmony_profile'); localStorage.removeItem('harmony_user'); setUser(''); setLoginName(''); setLoginEmail(''); setLoginPassword(''); notify('Sesion cerrada'); }} />}
          </>
      </main>

      {queueOpen && <QueuePanel songs={data.songs} currentIndex={currentIndex} playSong={playSong} onClose={() => setQueueOpen(false)} />}
      {selectedSong && <SongDetails song={selectedSong} onClose={() => setSelectedSong(null)} onPlay={playSong} onFavorite={toggleFavorite} />}
      {editing && <PlaylistModal editing={editing} playlistForm={playlistForm} setPlaylistForm={setPlaylistForm} onCancel={() => setEditing(null)} onSave={savePlaylist} />}
      {toast && <div className="fixed right-4 top-20 z-[60] rounded-full border border-aqua/30 bg-harmony-card px-5 py-3 text-sm font-bold text-aqua shadow-glow light:bg-white">{toast}</div>}

      <Player song={currentSong} playing={playing} progress={progress} shuffle={shuffle} repeat={repeat} queueOpen={queueOpen} volume={volume} setPlaying={setPlaying} setProgress={seekPlayer} setVolume={setVolume} currentTime={currentTimeLabel} durationLabel={durationLabel} onNext={nextSong} onPrevious={previousSong} onShuffle={toggleShuffleMode} onRepeat={toggleRepeatMode} onQueue={() => setQueueOpen(!queueOpen)} onFavorite={() => currentSong && toggleFavorite(currentSong)} />
    </div>
  );
}

function AlbumPage({ album, songs, currentSongId, onPlay, onFavorite, onMore, onBack }: { album: Album; songs: Song[]; currentSongId?: number; onPlay: (song: Song) => void; onFavorite: (song: Song) => void; onMore: (song: Song) => void; onBack: () => void }) {
  return (
    <section className="mb-9">
      <div className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-b from-aqua/18 via-harmony-panel to-harmony-bg p-6 shadow-lift sm:p-8">
        <button onClick={onBack} className="mb-5 rounded-full border border-harmony-border px-4 py-2 text-sm font-bold text-aqua">Volver a albumes</button>
        <div className="flex flex-col gap-6 md:flex-row md:items-end">
          <Cover gradient={album.cover} label={album.title} className="aspect-square w-full max-w-[220px] rounded-xl" />
          <div className="min-w-0">
            <p className="text-sm font-black uppercase tracking-[.2em] text-aqua">Album</p>
            <h1 className="mt-2 break-words text-4xl font-black leading-tight sm:text-6xl">{album.title}</h1>
            <p className="mt-3 text-harmony-muted">{album.artist} - {album.year} - {songs.length} canciones</p>
            <button onClick={() => songs[0] && onPlay(songs[0])} className="mt-5 rounded-full bg-aqua px-7 py-3 font-black text-harmony-bg">Reproducir</button>
          </div>
        </div>
      </div>

      <Section title="Canciones">
        <div className="rounded-xl bg-harmony-card/70 p-2 light:bg-white">
          <div className="grid grid-cols-[28px_44px_1.5fr_.9fr_76px_88px] gap-3 px-3 py-2 text-xs uppercase text-harmony-muted">
            <span>#</span><span></span><span>Titulo</span><span className="hidden md:block">Album</span><span className="hidden lg:block">Genero</span><span className="text-right"><Clock3 size={14} className="ml-auto" /></span>
          </div>
          {songs.map((song, index) => <SongRow key={song.id} song={song} index={index} currentSongId={currentSongId} onPlay={onPlay} onFavorite={onFavorite} onMore={onMore} />)}
        </div>
      </Section>
    </section>
  );
}

function ArtistPage({ artistName, songs, albums, currentSongId, onPlay, onFavorite, onAlbum, onMore, onBack }: { artistName: string; songs: Song[]; albums: Album[]; currentSongId?: number; onPlay: (song: Song) => void; onFavorite: (song: Song) => void; onAlbum: (album: Album) => void; onMore: (song: Song) => void; onBack: () => void }) {
  const hero = songs[0]?.cover || albums[0]?.cover;
  return (
    <section className="mb-9">
      <div className="mb-6 overflow-hidden rounded-2xl bg-gradient-to-b from-aqua/20 via-harmony-panel to-harmony-bg p-6 shadow-lift sm:p-8">
        <button onClick={onBack} className="mb-5 rounded-full border border-harmony-border px-4 py-2 text-sm font-bold text-aqua">Volver a artistas</button>
        <div className="flex flex-col gap-6 md:flex-row md:items-end">
          <div className="h-40 w-40 shrink-0 rounded-full bg-cover bg-center shadow-lift" style={coverStyle(hero)} />
          <div>
            <p className="text-sm font-black uppercase tracking-[.2em] text-aqua">Artista</p>
            <h1 className="mt-2 text-5xl font-black leading-tight sm:text-7xl">{artistName}</h1>
            <p className="mt-3 text-harmony-muted">{songs.length} canciones - {albums.length} albumes</p>
            <button onClick={() => songs[0] && onPlay(songs[0])} className="mt-5 rounded-full bg-aqua px-7 py-3 font-black text-harmony-bg">Reproducir</button>
          </div>
        </div>
      </div>

      <Section title="Canciones">
        <div className="rounded-xl bg-harmony-card/70 p-2 light:bg-white">
          <div className="grid grid-cols-[28px_44px_1.5fr_.9fr_76px_88px] gap-3 px-3 py-2 text-xs uppercase text-harmony-muted">
            <span>#</span><span></span><span>Titulo</span><span className="hidden md:block">Album</span><span className="hidden lg:block">Genero</span><span className="text-right"><Clock3 size={14} className="ml-auto" /></span>
          </div>
          {songs.map((song, index) => <SongRow key={song.id} song={song} index={index} currentSongId={currentSongId} onPlay={onPlay} onFavorite={onFavorite} onMore={onMore} />)}
        </div>
      </Section>

      <Section title="Albumes">
        <div className="grid gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {albums.map((album) => <AlbumCard key={album.id} album={album} onOpen={onAlbum} />)}
        </div>
      </Section>
    </section>
  );
}

function SpotifyLikeHome({ data, user, onPlay }: { data: Data; user: string; onPlay: (song?: Song) => void; onAlbum: (album: Album) => void; onPlaylist: (playlist: Playlist) => void }) {
  const quickSongs = data.songs.slice(0, 8);
  const madeFor = data.songs.slice(8, 14);
  const radioGroups = [0, 1, 2, 3, 4, 5].map((index) => {
    const start = 24 + index * 8;
    const tracks = data.songs.slice(start, start + 8);
    const seed = tracks[0] || data.songs[index];
    return { id: index, seed, tracks };
  }).filter((radio) => radio.seed);
  return (
    <section className="mb-9">
      <div className="mb-9 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {quickSongs.map((song) => (
          <button key={song.id} onClick={() => onPlay(song)} className="group flex h-16 items-center gap-3 overflow-hidden rounded-lg bg-white/10 text-left hover:bg-white/15">
            <div className="h-16 w-16 shrink-0 bg-cover bg-center" style={coverStyle(song.cover)} />
            <span className="min-w-0 flex-1 truncate pr-2 font-extrabold">{song.title}</span>
            <span className="mr-3 hidden h-9 w-9 place-items-center rounded-full bg-aqua text-harmony-bg shadow-glow group-hover:grid"><Sparkles size={16} /></span>
          </button>
        ))}
      </div>
      <div className="mb-8"><p className="text-sm font-semibold text-harmony-muted">Hecho para</p><h2 className="text-3xl font-black">{user || 'ti'}</h2></div>
      <div className="mb-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {madeFor.map((song, index) => (
          <button key={song.id} onClick={() => onPlay(song)} className="text-left"><div className="relative aspect-square overflow-hidden rounded-lg bg-harmony-card"><div className="h-full w-full bg-cover bg-center" style={coverStyle(song.cover)} /><span className="absolute bottom-3 left-3 right-3 truncate rounded-sm bg-aqua px-2 py-1 text-sm font-black text-harmony-bg">Cancion {index + 1}</span></div><p className="mt-3 line-clamp-2 text-sm font-semibold text-harmony-muted">{song.title} - {song.artist}</p></button>
        ))}
      </div>
      <div className="mb-8"><p className="text-sm font-semibold text-harmony-muted">Musica sin interrupciones basada en tus favoritos.</p><h2 className="text-3xl font-black">Estaciones recomendadas</h2></div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
        {radioGroups.map((radio) => (
          <button key={radio.id} onClick={() => onPlay(radio.seed)} className="overflow-hidden rounded-lg bg-harmony-card text-left hover:bg-white/10"><div className="aspect-[1.55] bg-cover bg-center" style={coverStyle(radio.seed.cover)} /><div className="p-3"><p className="text-xs font-black uppercase tracking-[.22em] text-aqua">Radio</p><p className="mt-1 truncate font-bold">Radio de {radio.seed.artist}</p><p className="mt-1 truncate text-xs text-harmony-muted">{radio.tracks.length} canciones distintas</p></div></button>
        ))}
      </div>
    </section>
  );
}
function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return <section className="mb-9"><div className="mb-4 flex items-center justify-between gap-3"><h2 className="text-2xl font-extrabold">{title}</h2>{action}</div>{children}</section>;
}

function QueuePanel({ songs, currentIndex, playSong, onClose }: { songs: Song[]; currentIndex: number; playSong: (song: Song) => void; onClose: () => void }) {
  return (
    <aside className="glass fixed bottom-24 right-4 z-50 max-h-[60vh] w-[min(430px,calc(100vw-32px))] overflow-auto rounded-2xl p-4 shadow-lift">
      <div className="mb-3 flex items-center justify-between"><h2 className="font-extrabold">Cola</h2><button onClick={onClose} className="text-harmony-muted hover:text-aqua"><X size={18} /></button></div>
      <div className="space-y-2">
        {songs.slice(currentIndex + 1).concat(songs.slice(0, currentIndex + 1)).slice(0, 16).map((song, index) => (
          <button key={`queue-${song.id}`} onClick={() => playSong(song)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-white/7 light:hover:bg-black/5">
            <span className="w-5 text-xs text-harmony-muted">{index + 1}</span><div className="h-10 w-10 rounded-md bg-cover bg-center" style={coverStyle(song.cover)} /><span className="min-w-0"><span className="block truncate text-sm font-bold">{song.title}</span><span className="block truncate text-xs text-harmony-muted">{song.artist}</span></span>
          </button>
        ))}
      </div>
    </aside>
  );
}

function SongDetails({ song, onClose, onPlay, onFavorite }: { song: Song; onClose: () => void; onPlay: (song: Song) => void; onFavorite: (song: Song) => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/62 p-4 backdrop-blur-md">
      <div className="glass w-full max-w-xl rounded-2xl p-6">
        <div className="flex justify-end"><button onClick={onClose} className="text-harmony-muted hover:text-aqua"><X size={20} /></button></div>
        <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
          <div className="aspect-square rounded-xl bg-cover bg-center" style={coverStyle(song.cover)} />
          <div>
            <h2 className="text-3xl font-black">{song.title}</h2>
            <p className="mt-2 text-harmony-muted">{song.artist}</p>
            <p className="mt-1 text-harmony-muted">{song.album}</p>
            <p className="mt-1 text-aqua">{song.mood}</p>
            <div className="mt-6 flex gap-3">
              <button onClick={() => onPlay(song)} className="rounded-full bg-aqua px-5 py-3 font-bold text-harmony-bg">Reproducir</button>
              <button onClick={() => onFavorite(song)} className="rounded-full border border-harmony-border px-5 py-3 font-bold text-aqua">Favorito</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function PlaylistModal({ editing, playlistForm, setPlaylistForm, onCancel, onSave }: { editing: Playlist; playlistForm: { name: string; description: string }; setPlaylistForm: (value: { name: string; description: string }) => void; onCancel: () => void; onSave: () => void }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/62 p-4 backdrop-blur-md">
      <div className="glass w-full max-w-lg rounded-2xl p-6">
        <h2 className="text-2xl font-extrabold">{editing.id ? 'Editar playlist' : 'Crear playlist'}</h2>
        <input value={playlistForm.name} onChange={(e) => setPlaylistForm({ ...playlistForm, name: e.target.value })} placeholder="Nombre" className="mt-5 h-12 w-full rounded-full border border-harmony-border bg-harmony-bg px-4 outline-none focus:border-aqua" />
        <input value={playlistForm.description} onChange={(e) => setPlaylistForm({ ...playlistForm, description: e.target.value })} placeholder="Descripcion" className="mt-3 h-12 w-full rounded-full border border-harmony-border bg-harmony-bg px-4 outline-none focus:border-aqua" />
        <div className="mt-5 flex justify-end gap-3"><button onClick={onCancel} className="rounded-full border border-harmony-border px-5 py-3 font-bold text-harmony-muted">Cancelar</button><button onClick={onSave} className="rounded-full bg-aqua px-5 py-3 font-bold text-harmony-bg">Guardar</button></div>
      </div>
    </div>
  );
}

function SettingsPanel({ settings, setSettings, notify, darkMode, setDarkMode, user, loginName, setLoginName, loginEmail, setLoginEmail, loginPassword, setLoginPassword, spotifyConnected, spotifyEmail, onSpotifyLogin, onSpotifyLogout, onLogin, onLogout }: { settings: boolean[]; setSettings: (value: boolean[]) => void; notify: (message: string) => void; darkMode: boolean; setDarkMode: (value: boolean) => void; user: string; loginName: string; setLoginName: (value: string) => void; loginEmail: string; setLoginEmail: (value: string) => void; loginPassword: string; setLoginPassword: (value: string) => void; spotifyConnected: boolean; spotifyEmail: string; onSpotifyLogin: () => void; onSpotifyLogout: () => void; onLogin: () => void; onLogout: () => void }) {
  const labels = ['Calidad alta', 'Reproduccion automatica', 'Notificaciones', 'Sesion privada'];
  return (
    <section className="glass rounded-2xl p-6">
      <div className="mb-6 flex items-center gap-3"><SlidersHorizontal className="text-aqua" /><h2 className="text-2xl font-extrabold">Preferencias</h2></div>
      <div className="mb-4 rounded-2xl border border-harmony-border bg-harmony-card p-5 light:bg-white">
        <p className="mb-3 text-xl font-extrabold">{user ? `Hola, ${user}` : 'Iniciar sesion'}</p>
        <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_auto_auto]">
          <input value={loginName} onChange={(event) => setLoginName(event.target.value)} placeholder="Nombre" className="h-12 rounded-full border border-harmony-border bg-harmony-bg px-4 outline-none focus:border-aqua" />
          <input type="email" value={loginEmail} onChange={(event) => setLoginEmail(event.target.value)} placeholder="Correo" className="h-12 rounded-full border border-harmony-border bg-harmony-bg px-4 outline-none focus:border-aqua" />
          <input type="password" value={loginPassword} onChange={(event) => setLoginPassword(event.target.value)} placeholder="Contrasena" className="h-12 rounded-full border border-harmony-border bg-harmony-bg px-4 outline-none focus:border-aqua" />
          <button onClick={onLogin} className="rounded-full bg-aqua px-6 py-3 font-bold text-harmony-bg">Entrar</button>
          {user && <button onClick={onLogout} className="rounded-full border border-harmony-border px-6 py-3 font-bold text-aqua">Salir</button>}
        </div>
        <p className="mt-3 text-sm text-harmony-muted">Tu sesion guarda preferencias locales y personaliza saludos, favoritos y recomendaciones de esta instalacion.</p>
      </div>
      <div className="mb-4 rounded-2xl border border-aqua/25 bg-harmony-card p-5 light:bg-white">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-extrabold text-aqua">Spotify Premium</p>
            <p className="mt-1 text-sm text-harmony-muted">{spotifyConnected ? `Conectado a Spotify Connect${spotifyEmail ? `: ${spotifyEmail}` : ''}` : 'Conecta Spotify y reproduce desde tu dispositivo activo para canciones completas.'}</p>
          </div>
          <button onClick={spotifyConnected ? onSpotifyLogout : onSpotifyLogin} className={spotifyConnected ? 'rounded-full border border-harmony-border px-6 py-3 font-bold text-aqua' : 'rounded-full bg-aqua px-6 py-3 font-bold text-harmony-bg'}>{spotifyConnected ? 'Desconectar Spotify' : 'Conectar Spotify'}</button>
        </div>
      </div>
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-harmony-border bg-harmony-card p-5 light:bg-white">
        <span className="flex items-center gap-3 font-semibold">{darkMode ? <Moon className="text-aqua" /> : <Sun className="text-aqua" />} Modo oscuro</span>
        <button onClick={() => { setDarkMode(!darkMode); notify(!darkMode ? 'Modo oscuro activado' : 'Modo claro activado'); }} className={`h-8 w-14 rounded-full p-1 ${darkMode ? 'bg-aqua' : 'bg-black/15'}`}><span className={`block h-6 w-6 rounded-full bg-white transition ${darkMode ? 'translate-x-6' : ''}`} /></button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {labels.map((setting, index) => (
          <div key={setting} className="flex items-center justify-between rounded-2xl border border-harmony-border bg-harmony-card p-5 light:bg-white">
            <span className="font-semibold">{setting}</span>
            <button onClick={() => { const next = settings.map((value, itemIndex) => itemIndex === index ? !value : value); setSettings(next); notify(`${setting}: ${next[index] ? 'activo' : 'inactivo'}`); }} className={`h-8 w-14 rounded-full p-1 ${settings[index] ? 'bg-aqua' : 'bg-white/10 light:bg-black/15'}`}><span className={`block h-6 w-6 rounded-full bg-white transition ${settings[index] ? 'translate-x-6' : ''}`} /></button>
          </div>
        ))}
      </div>
    </section>
  );
}


