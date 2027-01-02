import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:single` gera um único lume.html que abre direto do computador (sem servidor)
export default defineConfig(({ mode }) => ({
  base: './',
  build: mode === 'single' ? { outDir: 'dist-single' } : undefined,
  plugins: mode === 'single' ? [react(), viteSingleFile()] : [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'favicon.ico', 'favicon-32.png', 'apple-touch-icon.png'],
      // push-sw.js recebe as notificações (metas e revisões do dia) mesmo com o app fechado
      workbox: { importScripts: ['push-sw.js'], globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,mp3}'] },
      manifest: {
        name: 'Lume — planejamento de estudos',
        short_name: 'Lume',
        description: 'Planejamento de estudos para concursos com planos que compartilham o progresso.',
        lang: 'pt-BR',
        theme_color: '#3a4430',
        background_color: '#eae2d3',
        display: 'standalone',
        start_url: './',
        icons: [
          { src: 'icon-192.png?v=3', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png?v=3', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg?v=3', sizes: 'any', type: 'image/svg+xml' }
        ]
      }
    })
  ]
}))
