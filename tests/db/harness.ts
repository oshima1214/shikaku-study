/**
 * Local-Postgres test harness (no Docker, no Supabase).
 *
 * API:
 *  - startDb(): Promise<Db>  Start a throw-away Postgres 16 (or, when TEST_DB_SOCKET is set by
 *                            vitest globalSetup, connect to the shared one), apply auth_shim.sql
 *                            and supabase/migrations/*.sql. Idempotent per process.
 *  - stopDb()                Close pools; stop the server and delete its temp dir if we started it.
 *  - createUser(meta?)       Insert into auth.users (profile trigger fires); returns the uuid.
 *  - asUser(id, fn)          Run fn in a transaction as role `authenticated` with auth.uid() = id.
 *                            Commits on success, rolls back (and rethrows) on error.
 *  - asService(fn)           Same, as role `service_role` (bypasses RLS).
 *  - sql(text, params?)      Query as the superuser (setup / assertions that ignore RLS).
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';

const PG_BIN = process.env.PG_BIN ?? '/usr/lib/postgresql/16/bin';
const ROOT = path.resolve(__dirname, '../..');

export type Db = { pool: pg.Pool; socketDir: string; port: number };

let db: Db | null = null;
let starting: Promise<Db> | null = null;
let owned: { dir: string; data: string; socketDir: string; runAs: string | null } | null = null;

const isRoot = () => process.getuid?.() === 0;

function run(runAs: string | null, cmd: string, args: string[]) {
  const [c, a] = runAs ? ['runuser', ['-u', runAs, '--', cmd, ...args]] : [cmd, args];
  return execFileSync(c, a, { stdio: ['ignore', 'pipe', 'pipe'], encoding: 'utf8' });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address() as net.AddressInfo;
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

function makePool(socketDir: string, port: number) {
  return new pg.Pool({ host: socketDir, port, user: 'postgres', database: 'postgres', max: 8 });
}

async function applySql(pool: pg.Pool) {
  await pool.query(fs.readFileSync(path.join(__dirname, 'auth_shim.sql'), 'utf8'));
  const dir = path.join(ROOT, 'supabase/migrations');
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.sql')).sort()) {
    await pool.query(fs.readFileSync(path.join(dir, f), 'utf8'));
  }
}

async function boot(): Promise<Db> {
  const shared = process.env.TEST_DB_SOCKET;
  if (shared) {
    const port = Number(process.env.TEST_DB_PORT);
    return { pool: makePool(shared, port), socketDir: shared, port };
  }
  const runAs = isRoot() ? 'postgres' : null;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shikaku-pg-'));
  const data = path.join(dir, 'data');
  const socketDir = path.join(dir, 'sock');
  fs.mkdirSync(socketDir);
  if (runAs) execFileSync('chown', ['-R', runAs, dir]);
  fs.chmodSync(dir, 0o755);
  owned = { dir, data, socketDir, runAs };
  const port = await freePort();
  run(runAs, `${PG_BIN}/initdb`, ['-D', data, '-U', 'postgres', '-A', 'trust', '-E', 'UTF8', '--locale=C.UTF-8']);
  run(runAs, `${PG_BIN}/pg_ctl`, [
    '-D', data, '-w', '-l', path.join(dir, 'log'),
    '-o', `-p ${port} -k ${socketDir} -c listen_addresses= -c fsync=off -c synchronous_commit=off -c full_page_writes=off`,
    'start',
  ]);
  const pool = makePool(socketDir, port);
  await applySql(pool);
  process.env.TEST_DB_SOCKET = socketDir;
  process.env.TEST_DB_PORT = String(port);
  process.env.TEST_DB_OWNER_PID = String(process.pid);
  return { pool, socketDir, port };
}

export function startDb(): Promise<Db> {
  if (db) return Promise.resolve(db);
  starting ??= boot().then((d) => (db = d));
  return starting;
}

export async function stopDb(): Promise<void> {
  const d = db;
  db = null;
  starting = null;
  if (d) await d.pool.end().catch(() => {});
  if (owned) {
    const o = owned;
    owned = null;
    spawnSync(
      o.runAs ? 'runuser' : `${PG_BIN}/pg_ctl`,
      o.runAs ? ['-u', o.runAs, '--', `${PG_BIN}/pg_ctl`, '-D', o.data, '-m', 'immediate', '-w', 'stop'] : ['-D', o.data, '-m', 'immediate', '-w', 'stop'],
    );
    fs.rmSync(o.dir, { recursive: true, force: true });
    delete process.env.TEST_DB_SOCKET;
    delete process.env.TEST_DB_PORT;
    delete process.env.TEST_DB_OWNER_PID;
  }
}

function pool(): pg.Pool {
  if (!db) throw new Error('startDb() has not been called');
  return db.pool;
}

export function sql(text: string, params?: unknown[]) {
  return pool().query(text, params);
}

export async function createUser(meta?: { full_name?: string; name?: string }): Promise<string> {
  const id = randomUUID();
  await sql('insert into auth.users (id, raw_user_meta_data) values ($1, $2)', [id, meta ? JSON.stringify(meta) : null]);
  return id;
}

async function withRole<T>(role: string, userId: string | null, fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query('begin');
    await client.query(`set local role ${role}`);
    if (userId) await client.query(`select set_config('request.jwt.claim.sub', $1, true)`, [userId]);
    const out = await fn(client);
    await client.query('commit');
    return out;
  } catch (e) {
    await client.query('rollback').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export const asUser = <T>(userId: string, fn: (c: pg.PoolClient) => Promise<T>) => withRole('authenticated', userId, fn);
export const asService = <T>(fn: (c: pg.PoolClient) => Promise<T>) => withRole('service_role', null, fn);
