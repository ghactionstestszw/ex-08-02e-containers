const { describe, it, after } = require('node:test');
const assert = require('node:assert/strict');
const { getUser, createUser, listUsers, deleteUser, healthCheck, pool, redis } = require('../src/app');

after(async () => {
  await pool.end();
  await redis.quit();
});

describe('health', () => {
  it('connects to PostgreSQL and Redis', async () => {
    assert.deepEqual(await healthCheck(), { postgres: 'ok', redis: 'ok' });
  });
});

describe('users', () => {
  let id;

  it('lists seeded users', async () => {
    const users = await listUsers();
    assert.ok(users.length >= 3);
    assert.equal(users[0].username, 'alice');
  });

  it('creates a user', async () => {
    const user = await createUser('testuser', 'test@example.com');
    assert.equal(user.username, 'testuser');
    id = user.id;
  });

  it('reads the user and caches it in Redis', async () => {
    assert.equal((await getUser(id)).username, 'testuser');
    const cached = await redis.get(`user:${id}`);
    assert.equal(JSON.parse(cached).username, 'testuser');
  });

  it('deletes the user and clears the cache', async () => {
    assert.equal((await deleteUser(id)).username, 'testuser');
    assert.equal(await redis.get(`user:${id}`), null);
    assert.equal(await getUser(id), null);
  });
});
