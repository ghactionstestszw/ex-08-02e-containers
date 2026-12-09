const { Pool } = require('pg');
const Redis = require('ioredis');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = new Redis(process.env.REDIS_URL);

async function getUser(id) {
  const cached = await redis.get(`user:${id}`);
  if (cached) return JSON.parse(cached);

  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  const user = rows[0] || null;
  if (user) await redis.set(`user:${id}`, JSON.stringify(user), 'EX', 60);
  return user;
}

async function createUser(username, email) {
  const { rows } = await pool.query(
    'INSERT INTO users (username, email) VALUES ($1, $2) RETURNING *',
    [username, email]
  );
  return rows[0];
}

async function listUsers() {
  const { rows } = await pool.query('SELECT * FROM users ORDER BY id');
  return rows;
}

async function deleteUser(id) {
  await redis.del(`user:${id}`);
  const { rows } = await pool.query('DELETE FROM users WHERE id = $1 RETURNING *', [id]);
  return rows[0] || null;
}

async function healthCheck() {
  const pg = await pool.query('SELECT 1');
  const pong = await redis.ping();
  return { postgres: pg.rows.length > 0 ? 'ok' : 'fail', redis: pong === 'PONG' ? 'ok' : 'fail' };
}

module.exports = { getUser, createUser, listUsers, deleteUser, healthCheck, pool, redis };
