import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// base: './' pozwala hostować aplikację w podfolderze (np. GitHub Pages: /budowa-app/).
export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'Budowa – planer budowy domu',
        short_name: 'Budowa',
        description: 'Kalkulatory, kosztorys i prowadzenie budowy domu.',
        lang: 'pl',
        start_url: '.',
        display: 'standalone',
        background_color: '#F4F3EF',
        theme_color: '#F4F3EF',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
