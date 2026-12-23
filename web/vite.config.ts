import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  root: import.meta.dirname,
  plugins: [react()],
  resolve: { dedupe: ['react', 'react-dom', 'three'] },
  // Two servers sharing one cache would rebuild packages under each other's feet.
  cacheDir: `../node_modules/.vite-${process.env.DINER_SANDBOX ?? 'game'}`,
  // Known from the start, so opening the workshop never reloads the page.
  optimizeDeps: { include: ['react', 'react-dom/client', 'react/jsx-dev-runtime', 'zustand', 'three', '@react-three/fiber'], entries: ['index.html', 'src/**/*.{ts,tsx}', '!src/**/*.test.ts'] },
  // The campaign's info files and the shared code live next to web/.
  server: { fs: { allow: ['..'] } },
  build: { outDir: 'dist', emptyOutDir: true, target: 'es2022', chunkSizeWarningLimit: 4000 },
  worker: { format: 'es' },
})
