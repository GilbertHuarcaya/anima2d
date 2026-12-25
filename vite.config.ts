import { defineConfig } from 'vite';

// base relativa: funciona igual en GitHub Pages que en local.
export default defineConfig({ base: './', build: { target: 'es2022' } });
