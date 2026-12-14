import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const apiTarget = (env.VITE_API_BASE_URL || 'https://hcd-dev.hearme-foundation.org').replace(
    /\/$/,
    ''
  );

  // Resolved to a literal boolean at build time so production bundles can
  // dead-code-eliminate the QA login bypass (and the dev credentials with it).
  const bypassAuth =
    mode === 'development' && String(env.VITE_BYPASS_AUTH || '').toLowerCase() === 'true';

  return {
    plugins: [react()],
    define: {
      __HCD_DEV_BYPASS__: JSON.stringify(bypassAuth)
    },
    server: {
      // Listen on all interfaces so the app is reachable from a phone on the
      // same Wi-Fi (http://<your-laptop-LAN-IP>:5173). See README > Run on a phone.
      host: true,
      port: 5173,
      strictPort: false,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          secure: true,
          cookieDomainRewrite: 'localhost'
        },
        '/health': {
          target: apiTarget,
          changeOrigin: true,
          secure: true
        },
        '/ready': {
          target: apiTarget,
          changeOrigin: true,
          secure: true
        }
      }
    },
    preview: {
      host: true,
      port: 4173,
      proxy: {
        '/api': {
          target: apiTarget,
          changeOrigin: true,
          secure: true
        },
        '/health': {
          target: apiTarget,
          changeOrigin: true,
          secure: true
        },
        '/ready': {
          target: apiTarget,
          changeOrigin: true,
          secure: true
        }
      }
    }
  };
});
