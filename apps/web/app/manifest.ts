import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Galena XP',
    short_name: 'Galena XP',
    description: 'PlayStation gaming lounge management',
    start_url: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#00ff88',
    orientation: 'any',
  };
}