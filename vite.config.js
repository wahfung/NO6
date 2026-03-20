import { defineConfig } from 'vite';

export default defineConfig({
    root: './',
    base: './', // Use relative paths for simplified deployment
    server: {
        open: true,
        host: true
    },
    build: {
        outDir: 'dist'
    }
});
