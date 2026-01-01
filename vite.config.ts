import path from 'path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const isProduction = mode === 'production';
    
    return {
      server: {
        port: 5173,
        host: '0.0.0.0',
        // Disable HMR WebSocket in production-like environments
        hmr: !isProduction,
        proxy: {
          '/api/xiaomi': {
            target: 'https://api.xiaomimimo.com',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api\/xiaomi/, '')
          },
          '/api/siliconflow': {
            target: 'https://api.siliconflow.cn/v1',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/siliconflow/, '')
          },
          '/api/openrouter': {
            target: 'https://openrouter.ai/api/v1',
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api\/openrouter/, '')
          },
          '/api/zhipu': {
            target: 'https://open.bigmodel.cn/api/paas/v4',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api\/zhipu/, '')
          },
          '/api/volcano': {
            target: 'https://ark.cn-beijing.volces.com/api/v3',
            changeOrigin: true,
            secure: false,
            rewrite: (path) => path.replace(/^\/api\/volcano/, '')
          }
        }
      },
      plugins: [
        react({
          // Disable Fast Refresh in production to avoid HMR code injection
          fastRefresh: !isProduction,
        })
      ],
      base: './',
      build: {
        minify: isProduction ? 'esbuild' : false,
        sourcemap: !isProduction,
        // Ensure clean production build
        rollupOptions: {
          output: {
            // Avoid including dev-only modules
            manualChunks: undefined,
          }
        }
      },
      define: {
        'process.env.API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
        // Explicitly set NODE_ENV for production builds
        'process.env.NODE_ENV': JSON.stringify(mode),
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});