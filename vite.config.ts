import { defineConfig } from 'vitest/config';

// cubejs, CommonJS'teki üst düzey `this` değerine güvenir: `this.Cube || require('./cube')`.
// Rolldown bu `this` değerini `undefined` yapar ve worker açılırken çöker. `globalThis`
// verilince `this.Cube` bulunmaz, kod `require` yoluna düşer. Node'da (testlerde) görülmez.
const cubejsContext = { context: 'globalThis' };

export default defineConfig({
  base: './',
  optimizeDeps: { include: ['cubejs'], rolldownOptions: cubejsContext },
  // /analiz ayrı bir sayfadır; ana ekranın kodunu yüklemez.
  build: { rolldownOptions: { input: { main: 'index.html', analiz: 'analiz/index.html' } } },
  worker: { format: 'es', rolldownOptions: cubejsContext },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
