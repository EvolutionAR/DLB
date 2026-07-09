import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  plugins: [vue()],
  server: {
    port: 5188,
    strictPort: true,
    proxy: {
      '/api': 'http://localhost:4000'
    }
  },
  preview: {
    port: 4173
  }
});
