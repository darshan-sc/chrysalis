import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Chrysalis',
    short_name: 'Chrysalis',
    description: 'Behavioral loop detection and rewiring',
    start_url: '/',
    display: 'standalone',
    background_color: '#09090b', // zinc-950, common dark mode background
    theme_color: '#09090b',
    orientation: 'portrait-primary',
    icons: [
      {
        src: '/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  }
}
