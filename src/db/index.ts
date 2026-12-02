import dotenv from 'dotenv';
dotenv.config();

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  console.log('Creating pool with:', {
    host: process.env.SQL_HOST,
    user: process.env.SQL_USER,
    database: process.env.SQL_DB_NAME,
  });
  // Force fresh connection to avoid caching issues
  const pool = new Pool({
    host: process.env.SQL_HOST,
    user: process.env.SQL_USER,
    password: process.env.SQL_PASSWORD,
    database: process.env.SQL_DB_NAME,
    max: 10,
    connectionTimeoutMillis: 15000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected error on idle SQL pool client:', err);
  });
  return pool;
};

export const pool = createPool();
export const db = drizzle(pool, { schema });
