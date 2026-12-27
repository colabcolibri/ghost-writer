import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    outDir: 'dist-reader',
    copyPublicDir: false,
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'reader.html'),
    },
  },
})
