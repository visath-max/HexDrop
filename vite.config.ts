import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'favicon.ico',
        'favicon-16.png',
        'favicon-32.png',
        'favicon.png',
        'apple-touch-icon.png',
        'wordmark.png',
        'wordmark-dark.png',
      ],
      manifest: {
        name: 'HexDrop',
        short_name: 'HexDrop',
        description: 'Direct Wi-Fi peer-to-peer file and text sharing',
        start_url: '/',
        display: 'standalone',
        background_color: '#F3F0EA',
        theme_color: '#D4774E',
        icons: [
          {
            src: '/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable',
          },
          {
            src: '/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable',
          },
        ],
        share_target: {
          action: '/',
          method: 'GET',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
          },
        },
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          firebase: ['firebase/app', 'firebase/firestore'],
          'react-vendor': ['react', 'react-dom'],
          qr: ['qrcode.react', 'jsqr'],
        },
      },
    },
  },
  server: {
    host: true,
  },
});
