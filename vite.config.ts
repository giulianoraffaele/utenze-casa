import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// L'app è pubblicata su GitHub Pages in https://<utente>.github.io/utenze-casa/
export default defineConfig({
  base: '/utenze-casa/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Utenze di casa',
        short_name: 'Utenze',
        description: 'Bollette, fornitori e spese delle utenze di casa',
        lang: 'it',
        start_url: '/utenze-casa/',
        scope: '/utenze-casa/',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f6f7f9',
        theme_color: '#1b64be',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Solo la "scocca" dell'app va in cache: i dati arrivano sempre freschi da Supabase.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: 'index.html',
        // L'informativa sulla privacy è una pagina a sé: non va sostituita con l'app.
        navigateFallbackDenylist: [/privacy\.html$/],
      },
    }),
  ],
})
