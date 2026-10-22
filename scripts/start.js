process.env.NODE_ENV = 'production';
const { runServer } = await import('../server/src/server.js');
await runServer();
