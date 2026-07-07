import axios from 'axios';
import type { Album, Artist, Playlist, Song } from '../types/music';

const api = axios.create({ baseURL: '/api' });

api.interceptors.request.use((config) => {
  config.headers.Authorization = `Bearer ${localStorage.getItem('harmony_token') || 'demo-token'}`;
  return config;
});

export const harmonyApi = {
  async bootstrap() {
    const { data } = await api.get<{
      songs: Song[];
      artists: Artist[];
      albums: Album[];
      playlists: Playlist[];
      favorites: Song[];
      history: Song[];
      recommendations: Song[];
    }>('/bootstrap');
    return data;
  },
  async search(q: string) {
    const { data } = await api.get<{ songs: Song[]; artists: Artist[]; albums: Album[] }>('/search', { params: { q } });
    return data;
  },
  async createPlaylist(payload: Pick<Playlist, 'name' | 'description'>) {
    const { data } = await api.post<Playlist>('/playlists', payload);
    return data;
  },
  async updatePlaylist(id: number, payload: Pick<Playlist, 'name' | 'description'>) {
    const { data } = await api.put<Playlist>(`/playlists/${id}`, payload);
    return data;
  },
  async deletePlaylist(id: number) {
    await api.delete(`/playlists/${id}`);
  },
  async toggleFavorite(songId: number) {
    const { data } = await api.post<{ favorite: boolean }>(`/favorites/${songId}`);
    return data.favorite;
  },
  async play(songId: number) {
    await api.post(`/history/${songId}`);
  },
  async externalSongSearch(term: string) {
    const { data } = await api.get<{ results: Array<{ trackName?: string; artistName?: string; collectionName?: string; previewUrl?: string; artworkUrl100?: string; artworkUrl60?: string; trackTimeMillis?: number }> }>('/itunes/search', { params: { term } });
    return data.results || [];
  }
};
