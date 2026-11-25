process.env.NODE_ENV = 'production';
const { runServer } = await import('../backend/server.js');
await runServer();
