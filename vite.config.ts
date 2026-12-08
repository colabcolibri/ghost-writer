import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { booksApiPlugin } from './server/books-api-plugin'

export default defineConfig({
  plugins: [react(), tailwindcss(), booksApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
})
