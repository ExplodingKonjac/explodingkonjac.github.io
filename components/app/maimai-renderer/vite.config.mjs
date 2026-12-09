import { defineConfig } from 'vite';

const publicPort = Number(process.env.DEV_PUBLIC_PORT) || undefined;

export default defineConfig({
  base: '/app/maimai-renderer/',
  appType: 'mpa',
  server: {
    strictPort: true,
    // Unique WebSocket path so the root dev proxy can route HMR by prefix.
    ws: { path: '/__hmr/app', clientPort: publicPort },
  },
});
