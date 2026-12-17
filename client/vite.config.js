import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    strictPort: true,
    proxy: {
      // In development, /api → Express backend (avoids CORS headaches while coding)
      '/api': {
        target: 'http://127.0.0.1:5000',
        changeOrigin: true,
        configure(proxy) {
          proxy.on('error', (_err, _req, res) => {
            if (!res || typeof res.writeHead !== 'function' || res.headersSent) return;
            res.writeHead(503, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                success: false,
                message:
                  'BillBuddy is still starting. Wait a second and try again. Your saved bills are still in your account.',
              })
            );
          });
        },
      },
    },
  },
});
