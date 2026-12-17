// Render dashboard settings can set NODE_ENV=development and make Vite ship
// React's development runtime. Production builds must ignore that inherited value.
process.env.NODE_ENV = 'production';

const { build } = await import('vite');
await build();
