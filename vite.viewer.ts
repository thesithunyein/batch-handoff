import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { chunks } from './vite.chunks.ts'

export default defineConfig({
  root: 'viewer',
  envDir: false,
  plugins: [react()],
  build: {
    outDir: '../viewer-dist',
    emptyOutDir: true,
    rolldownOptions: {
      ...chunks,
      input: [
        fileURLToPath(new URL('./viewer/index.html', import.meta.url)),
        fileURLToPath(new URL('./viewer/help/index.html', import.meta.url)),
        fileURLToPath(new URL('./viewer/docs/index.html', import.meta.url)),
      ],
    },
  },
})
