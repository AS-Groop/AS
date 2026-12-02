import pg from 'pg';

// timestamptz -> ISO satr (Date emas), bigint/numeric -> number
pg.types.setTypeParser(1184, (v) => new Date(v).toISOString());
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));
pg.types.setTypeParser(1082, (v) => v); // date -> 'YYYY-MM-DD'

let pool: pg.Pool;
export function initPool(connectionString: string) {
  pool = new pg.Pool({ connectionString, max: 10 });
  pool.on('error', (e) => console.error('pg pool error', e));
  return pool;
}

export interface Db {
  q<T = any>(text: string, params?: unknown[]): Promise<T[]>;
  one<T = any>(text: string, params?: unknown[]): Promise<T | undefined>;
}

function wrap(runner: { query: (t: string, p?: any[]) => Promise<pg.QueryResult> }): Db {
  return {
    async q(text, params) { return (await runner.query(text, params as any[])).rows; },
    async one(text, params) { return (await runner.query(text, params as any[])).rows[0]; },
  };
}

export const db: Db = {
  q: (t, p) => wrap(pool).q(t, p),
  one: (t, p) => wrap(pool).one(t, p),
};

export async function tx<T>(fn: (d: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    const res = await fn(wrap(client));
    await client.query('commit');
    return res;
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export async function closePool() { await pool?.end(); }
