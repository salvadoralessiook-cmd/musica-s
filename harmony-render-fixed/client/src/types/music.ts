export type Song = {
  id: number;
  title: string;
  artist: string;
  album: string;
  duration: string;
  cover: string;
  plays: number;
  mood: string;
  favorite?: boolean;
  previewUrl?: string;
  artworkUrl?: string;
};

export type Artist = {
  id: number;
  name: string;
  genre: string;
  image: string;
  followers: string;
};

export type Album = {
  id: number;
  title: string;
  artist: string;
  cover: string;
  year: number;
};

export type Playlist = {
  id: number;
  name: string;
  description: string;
  cover: string;
  tracks: number;
};
