import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import scopeIkb from './postcss-scope-ikb.mjs';

export default defineConfig({
  plugins: [tailwindcss()],
  css: {
    postcss: {
      plugins: [scopeIkb()],
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    chunkSizeWarningLimit: 4096,
    lib: {
      entry: 'src/mount.ts',
      formats: ['es'],
      fileName: () => 'mount.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
