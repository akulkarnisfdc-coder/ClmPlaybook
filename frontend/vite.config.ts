import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig({
  plugins: [
    react(),
    // Generates a legacy bundle for Safari 13+ (WKWebView / older macOS)
    // with Babel transforms + polyfills (fetch, core-js, etc.)
    legacy({
      targets: ['Safari >= 13', 'iOS >= 13', 'last 2 Chrome versions', 'last 2 Edge versions'],
      additionalLegacyPolyfills: ['whatwg-fetch'],
      renderLegacyChunks: true,
    }),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
});
