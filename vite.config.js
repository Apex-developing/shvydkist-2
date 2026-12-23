import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const base = '/shvydkist-2/', app = 'trainer', name = 'Trainer'
const db = 'woktvswftwlqwsmnawmn.supabase.co'
// GitHub Pages не дає задавати заголовки, тому політика безпеки лежить у самій сторінці.
const csp = `default-src 'self'; connect-src 'self' https://${db} wss://${db}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'self'`

export default defineConfig({
  base,
  define: { 'import.meta.env.VITE_APP': JSON.stringify(app) },
  plugins: [
    react(),
    { name: 'csp', apply: 'build', transformIndexHtml: () => [
      { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
      { tag: 'meta', attrs: { name: 'referrer', content: 'no-referrer' }, injectTo: 'head' }] },
    VitePWA({
      registerType: 'autoUpdate', injectRegister: 'script-defer',
      workbox: { globPatterns: ['**/*.{js,css,html,png}'], navigateFallback: `${base}index.html`, cacheId: app },
      manifest: {
        id: base, name: `${name}: швидкість на корті`, short_name: name, lang: 'uk', start_url: base, scope: base,
        display: 'standalone', background_color: '#f3f6fa', theme_color: '#f3f6fa',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
      },
    }),
  ],
})
