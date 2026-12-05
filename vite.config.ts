import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import pkg from './package.json' with { type: 'json' };

// base: './' pozwala hostować aplikację w podfolderze (np. GitHub Pages: /budowa-app/).
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: null,
      includeAssets: ['icon.svg'],
      // .mjs = pdf.worker (wczytywanie PDF bez internetu); domyślnie Workbox go pomija. .glb = modele mebli 3D.
      workbox: { globPatterns: ['**/*.{js,mjs,css,html,svg,png,woff2,glb}'], maximumFileSizeToCacheInBytes: 3 * 1024 * 1024 },
      manifest: {
        name: 'Budowa – planer budowy domu',
        short_name: 'Budowa',
        description: 'Kalkulatory, kosztorys i prowadzenie budowy domu.',
        lang: 'pl',
        start_url: '.',
        display: 'standalone',
        background_color: '#070B12',
        theme_color: '#070B12',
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
