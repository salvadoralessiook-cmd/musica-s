export const SPOTIFY_CLIENT_ID = '3ea3b82ae007481aa59cc7b21c4cb1d9';
const REDIRECT_URI = `${window.location.origin}/callback`;
const TOKEN_KEY = 'harmony_spotify_token';
const VERIFIER_KEY = 'harmony_spotify_verifier';
const STATE_KEY = 'harmony_spotify_state';
const SCOPES = [
  'streaming',
  'user-read-email',
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'user-library-read'
];

type SpotifyToken = {
  access_token: string;
  refresh_token?: string;
  expires_at: number;
};

type SpotifyProfile = {
  display_name?: string;
  email?: string;
  product?: string;
};

type SpotifyPlayerInstance = {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  addListener: (event: string, callback: (payload: any) => void) => boolean;
};

type SpotifyPlaybackState = {
  paused: boolean;
  position: number;
  duration: number;
};

type SpotifyConnectState = {
  is_playing: boolean;
  progress_ms: number;
  item?: { duration_ms?: number; name?: string; artists?: Array<{ name: string }> };
};

type WebPlaybackSdk = {
  Player: new (options: { name: string; getOAuthToken: (callback: (token: string) => void) => void; volume?: number }) => SpotifyPlayerInstance;
};

declare global {
  interface Window {
    Spotify?: WebPlaybackSdk;
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

function randomString(length = 64) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (byte) => chars[byte % chars.length]).join('');
}

async function sha256(value: string) {
  const encoded = new TextEncoder().encode(value);
  return crypto.subtle.digest('SHA-256', encoded);
}

function base64Url(buffer: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function readToken(): SpotifyToken | null {
  const raw = localStorage.getItem(TOKEN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SpotifyToken;
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

function saveToken(payload: { access_token: string; refresh_token?: string; expires_in: number }) {
  const previous = readToken();
  const token: SpotifyToken = {
    access_token: payload.access_token,
    refresh_token: payload.refresh_token || previous?.refresh_token,
    expires_at: Date.now() + payload.expires_in * 1000 - 30000
  };
  localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
  return token;
}

async function spotifyTokenRequest(body: URLSearchParams) {
  const response = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body
  });
  if (!response.ok) throw new Error('Spotify no acepto la autorizacion');
  return response.json() as Promise<{ access_token: string; refresh_token?: string; expires_in: number }>;
}

export const spotify = {
  async login() {
    const verifier = randomString();
    const state = randomString(24);
    const challenge = base64Url(await sha256(verifier));
    localStorage.setItem(VERIFIER_KEY, verifier);
    localStorage.setItem(STATE_KEY, state);
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: SPOTIFY_CLIENT_ID,
      scope: SCOPES.join(' '),
      redirect_uri: REDIRECT_URI,
      code_challenge_method: 'S256',
      code_challenge: challenge,
      state
    });
    window.location.href = `https://accounts.spotify.com/authorize?${params.toString()}`;
  },

  async handleRedirect() {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    if (!code) return false;
    if (state !== localStorage.getItem(STATE_KEY)) throw new Error('La sesion de Spotify no coincide');
    const verifier = localStorage.getItem(VERIFIER_KEY);
    if (!verifier) throw new Error('Falta el verificador de Spotify');
    const token = await spotifyTokenRequest(new URLSearchParams({
      client_id: SPOTIFY_CLIENT_ID,
      grant_type: 'authorization_code',
      code,
      redirect_uri: REDIRECT_URI,
      code_verifier: verifier
    }));
    saveToken(token);
    localStorage.removeItem(VERIFIER_KEY);
    localStorage.removeItem(STATE_KEY);
    window.history.replaceState({}, document.title, '/');
    return true;
  },

  async getAccessToken() {
    const token = readToken();
    if (!token) return '';
    if (token.expires_at > Date.now()) return token.access_token;
    if (!token.refresh_token) return '';
    const refreshed = await spotifyTokenRequest(new URLSearchParams({
      client_id: SPOTIFY_CLIENT_ID,
      grant_type: 'refresh_token',
      refresh_token: token.refresh_token
    }));
    return saveToken(refreshed).access_token;
  },

  logout() {
    localStorage.removeItem(TOKEN_KEY);
  },

  async api<T>(path: string, options: RequestInit = {}) {
    const token = await this.getAccessToken();
    if (!token) throw new Error('Conecta Spotify primero');
    const response = await fetch(`https://api.spotify.com/v1${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });
    if (!response.ok) {
      let detail = '';
      try { detail = (await response.json())?.error?.message || ''; } catch { detail = ''; }
      throw new Error(detail || 'Spotify no pudo completar la accion');
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  },

  async profile() {
    return this.api<SpotifyProfile>('/me');
  },

  async loadSdk() {
    if (window.Spotify) return;
    await new Promise<void>((resolve) => {
      const existing = document.querySelector<HTMLScriptElement>('script[src="https://sdk.scdn.co/spotify-player.js"]');
      window.onSpotifyWebPlaybackSDKReady = () => resolve();
      if (!existing) {
        const script = document.createElement('script');
        script.src = 'https://sdk.scdn.co/spotify-player.js';
        script.async = true;
        document.body.appendChild(script);
      }
    });
  },

  async createPlayer(handlers: { onReady: (deviceId: string) => void; onState: (state: SpotifyPlaybackState | null) => void; onError: (message: string) => void }) {
    await this.loadSdk();
    if (!window.Spotify) throw new Error('Spotify SDK no cargo');
    const player = new window.Spotify.Player({
      name: 'Harmony Player',
      volume: 0.74,
      getOAuthToken: async (callback) => callback(await this.getAccessToken())
    });
    player.addListener('ready', ({ device_id }: { device_id: string }) => handlers.onReady(device_id));
    player.addListener('not_ready', () => handlers.onReady(''));
    player.addListener('player_state_changed', (state: SpotifyPlaybackState | null) => handlers.onState(state));
    player.addListener('initialization_error', ({ message }: { message: string }) => handlers.onError(message));
    player.addListener('authentication_error', ({ message }: { message: string }) => handlers.onError(message));
    player.addListener('account_error', () => handlers.onError('Spotify Premium es necesario para reproducir en Harmony'));
    player.addListener('playback_error', () => handlers.onError('El reproductor web de Spotify no pudo iniciar audio. Abre Spotify en la app o web, reproduce cualquier cancion una vez y vuelve a Harmony.'));
    await player.connect();
    return player;
  },

  async findTrackUri(title: string, artist: string) {
    const primary = encodeURIComponent(`track:${title} artist:${artist}`);
    const loose = encodeURIComponent(`${title} ${artist}`);
    const read = (data: { tracks?: { items: Array<{ uri: string; name: string; artists: Array<{ name: string }> }> } }) => data.tracks?.items?.[0]?.uri || '';
    const exact = await this.api<{ tracks?: { items: Array<{ uri: string; name: string; artists: Array<{ name: string }> }> } }>(`/search?type=track&limit=5&q=${primary}`);
    return read(exact) || read(await this.api<{ tracks?: { items: Array<{ uri: string; name: string; artists: Array<{ name: string }> }> } }>(`/search?type=track&limit=5&q=${loose}`));
  },

  async transferPlayback(deviceId: string) {
    await this.api<void>('/me/player', {
      method: 'PUT',
      body: JSON.stringify({ device_ids: [deviceId], play: false })
    });
  },

  async playSong(song: { title: string; artist: string }, deviceId?: string) {
    const uri = await this.findTrackUri(song.title, song.artist);
    if (!uri) throw new Error('No encontre esta cancion en Spotify');
    const query = deviceId ? `?device_id=${encodeURIComponent(deviceId)}` : '';
    if (deviceId) {
      try { await this.transferPlayback(deviceId); } catch { /* If the web device fails, Spotify can still use an active external device. */ }
    }
    try {
      await this.api<void>(`/me/player/play${query}`, {
        method: 'PUT',
        body: JSON.stringify({ uris: [uri] })
      });
    } catch (error) {
      if (deviceId) {
        await this.api<void>('/me/player/play', {
          method: 'PUT',
          body: JSON.stringify({ uris: [uri] })
        });
        return;
      }
      throw error;
    }
  },

  async playbackState() {
    return this.api<SpotifyConnectState | undefined>('/me/player');
  },

  pause() {
    return this.api<void>('/me/player/pause', { method: 'PUT' });
  },

  resume(deviceId: string) {
    return this.api<void>(`/me/player/play?device_id=${encodeURIComponent(deviceId)}`, { method: 'PUT' });
  },

  seek(positionMs: number) {
    return this.api<void>(`/me/player/seek?position_ms=${Math.max(0, Math.round(positionMs))}`, { method: 'PUT' });
  },

  setVolume(volume: number) {
    return this.api<void>(`/me/player/volume?volume_percent=${Math.max(0, Math.min(100, Math.round(volume)))}`, { method: 'PUT' });
  },

  setShuffle(enabled: boolean) {
    return this.api<void>(`/me/player/shuffle?state=${enabled ? 'true' : 'false'}`, { method: 'PUT' });
  },

  setRepeat(enabled: boolean) {
    return this.api<void>(`/me/player/repeat?state=${enabled ? 'track' : 'off'}`, { method: 'PUT' });
  }
};
