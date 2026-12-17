import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { chunks } from './vite.chunks.ts'

export default defineConfig({
  root: 'viewer',
  envDir: false,
  plugins: [react()],
  build: {
    outDir: '../viewer-dist',
    emptyOutDir: true,
    rolldownOptions: chunks,
  },
})
