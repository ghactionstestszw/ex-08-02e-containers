// test-tc/app.tc.js — Node.js, @testcontainers/postgresql + @testcontainers/redis
const { before, after, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { PostgreSqlContainer } = require('@testcontainers/postgresql');
const { RedisContainer } = require('@testcontainers/redis');

let pg, cache, app;

before(async () => {
  [pg, cache] = await Promise.all([
    new PostgreSqlContainer('postgres:18')
      .withCopyFilesToContainer([{
        source: path.join(__dirname, '..', 'src', 'schema.sql'),
        target: '/docker-entrypoint-initdb.d/01-schema.sql',
      }])
      .start(),
    new RedisContainer('redis:8-alpine').start(),
  ]);
  process.env.DATABASE_URL = pg.getConnectionUri();
  process.env.REDIS_URL = cache.getConnectionUrl();
  app = require('../src/app');          // require AFTER the env vars are set
});

after(async () => {
  await app.pool.end();
  await app.redis.quit();
  await Promise.all([pg.stop(), cache.stop()]);
});

it('talks to throwaway PostgreSQL and Redis containers', async () => {
  assert.deepEqual(await app.healthCheck(), { postgres: 'ok', redis: 'ok' });
  assert.equal((await app.listUsers())[0].username, 'alice');
});
