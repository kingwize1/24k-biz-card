import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:4024',
      '/pixel': 'http://localhost:4024',
      '/track': 'http://localhost:4024',
      '/user_behavior': 'http://localhost:4024',
      '/uploads': 'http://localhost:4024',
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
