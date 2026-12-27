import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    envPrefix: ['VITE_'],
    build: {
      sourcemap: false,
      target: 'es2020',
      chunkSizeWarningLimit: 1200,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('three') || id.includes('@react-three')) return 'vendor-3d';
            if (id.includes('konva') || id.includes('react-konva')) return 'vendor-2d';
            if (id.includes('firebase')) return 'vendor-firebase';
            if (id.includes('jspdf') || id.includes('qrcode')) return 'vendor-docs';
            if (id.includes('motion') || id.includes('lucide-react')) return 'vendor-ui';
          },
        },
      },
    },
    server: {
      hmr: {
        overlay: false
      },
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
