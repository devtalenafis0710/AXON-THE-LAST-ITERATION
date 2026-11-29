import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 750,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: 'vendor-three',
              test: /node_modules\/three\//,
              priority: 20,
            },
            {
              name: 'vendor-rapier',
              test: /node_modules\/@dimforge\/rapier3d-compat/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
});
