import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  optimizeDeps: {
    noDiscovery: true,
  },
  build: {
    rollupOptions: {
      input: {
        public: fileURLToPath(new URL('./index.html', import.meta.url)),
        report: fileURLToPath(new URL('./report/index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin/index.html', import.meta.url)),
      },
    },
  },
});
