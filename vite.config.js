import { defineConfig } from 'vite';

// Base is '/' for Netlify root deploys. Override via VITE_BASE if hosting in a sub-path.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    target: 'es2020',
    // Three.js alone exceeds the default 500 kB warning; this is expected.
    chunkSizeWarningLimit: 800,
  },
  server: {
    host: true,
    open: true,
  },
});
