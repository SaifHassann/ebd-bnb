import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';

dotenv.config({ path: fileURLToPath(new URL('../backend/.env', import.meta.url)), quiet: true });
const connection = mongoose.createConnection();
try {
  if (!process.env.MONGODB_URI) throw new Error('missing');
  await connection.openUri(process.env.MONGODB_URI, {
    autoCreate: false,
    autoIndex: false,
    serverSelectionTimeoutMS: 10000,
  });
  await connection.db.command({ ping: 1 });
  console.log(connection.host, connection.name);
} catch {
  console.error('Database check failed. Check MONGODB_URI and network access.');
  process.exitCode = 1;
} finally {
  await connection.close();
}
