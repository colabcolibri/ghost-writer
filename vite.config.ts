import { readFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const apiHost = process.env.GW_API_HOST || '127.0.0.1'
const apiPort = process.env.GW_API_PORT || '6110'
const apiTarget = `http://${apiHost}:${apiPort}`

export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    outDir: mode === 'showcase' ? 'dist-showcase' : 'dist',
    copyPublicDir: mode === 'showcase',
  },
  plugins: [react(), tailwindcss(), {
    name: 'writer-local-assets',
    configureServer(server) {
      if (mode === 'showcase') return
      server.middlewares.use('/published', (_req, res) => {
        res.statusCode = 404
        res.end()
      })
    },
    transformIndexHtml(html) {
      return mode === 'showcase' ? html : html.replace(/<link[^>]+https:\/\/fonts\.[^>]+>/g, '')
    },
    generateBundle() {
      if (mode === 'showcase') return
      for (const fileName of ['gw-logo.jpg', 'gw-mascot.jpg']) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(path.join(__dirname, 'public', fileName)) })
      }
    },
  }],
  // Pre-bundle the local UI tarball before serving imports from the studio.
  optimizeDeps: { include: ['@ghost/ui'] },
  server: {
    host: '127.0.0.1',
    port: 6010,
    watch: {
      ignored: ['**/books/**', '**/server/**'],
    },
    proxy: {
      '/api': {
        target: apiTarget,
        changeOrigin: false,
      },
      '^/mcp(?:/|$)': {
        target: apiTarget,
        changeOrigin: false,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
}))
