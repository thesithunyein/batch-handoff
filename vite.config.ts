import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { demoSigner } from './server/demo.ts'
import { chunks } from './vite.chunks.ts'

export default defineConfig(({ mode }) => ({
  envDir: false,
  define: {
    'process.env.BATCH_PUBLIC': JSON.stringify(
      mode === 'demo' ? process.env.BATCH_PUBLIC || 'null' : 'null',
    ),
  },
  plugins: [react(), ...(mode === 'demo' ? [demoSigner] : [])],
  // Discover both wallet dependencies before the first Approve-to-Send handoff.
  optimizeDeps: { include: ['@stellar/varial-sdk', 'smart-account-kit'] },
  build: {
    outDir: mode === 'demo' ? '.demo-dist' : 'dist',
    rolldownOptions: chunks,
  },
  server: { host: '127.0.0.1', cors: false },
  preview: { host: '127.0.0.1', port: 4173, strictPort: true, cors: false },
}))
