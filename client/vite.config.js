import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': process.env.API_PROXY_TARGET || 'http://127.0.0.1:3000',
      '/uploads': process.env.API_PROXY_TARGET || 'http://127.0.0.1:3000',
      '/photo-credits': process.env.API_PROXY_TARGET || 'http://127.0.0.1:3000',
      '/socket.io': { target: process.env.API_PROXY_TARGET || 'http://127.0.0.1:3000', ws: true },
    },
  },
});
