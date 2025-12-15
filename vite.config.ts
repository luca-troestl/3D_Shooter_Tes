import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'esnext',
    minify: 'esbuild',
    sourcemap: true
  },
  define: {
    'import.meta.env.TEST_MODE': JSON.stringify(process.env.TEST_MODE || '')
  },
  server: {
    port: 3000,
    open: true
  }
});

