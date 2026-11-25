import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    environment: 'node',
    include: ['test/**/*.test.js'],
    fileParallelism: false,
    testTimeout: 30000,
    hookTimeout: 120000,
    coverage: {
      provider: 'v8',
      include: [
        '{app,db,server}.js',
        '{config,controllers,jobs,middleware,models,providers,routes,services,sockets,utils}/**/*.js',
      ],
      reporter: ['text', 'html'],
      thresholds: { lines: 80, 'services/**': { lines: 90 } },
    },
  },
});
