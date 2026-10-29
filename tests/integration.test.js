'use strict';
const { randomUUID } = require('crypto'),
  { Client } = require('pg'),
  // where the services are: TEST_POSTGRES_HOST, TEST_POSTGRES_PORT and TEST_REDIS_URL point the tests at
  // other ones (a second Postgres on the same machine, say)
  { TEST_POSTGRES_HOST, TEST_POSTGRES_PORT, TEST_REDIS_URL } = process.env,
  cases = [
    { cache: false, published: false },
    { cache: false, published: true },
    { cache: true, published: false },
    { cache: true, published: true }
  ];

// the test creates its own database (see mockEnv) and this removes it again
async function dropDatabase(name) {
  const admin = new Client({
    host: TEST_POSTGRES_HOST || 'localhost',
    port: Number(TEST_POSTGRES_PORT || 5432),
    user: 'postgres',
    password: 'example',
    database: 'postgres'
  });

  await admin.connect();
  try {
    await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  } finally {
    await admin.end();
  }
}

function mockEnv() {
  return {
    CLAY_STORAGE_POSTGRES_USER: 'postgres',
    CLAY_STORAGE_POSTGRES_PASSWORD: '',
    CLAY_STORAGE_POSTGRES_HOST: TEST_POSTGRES_HOST || 'localhost',
    CLAY_STORAGE_POSTGRES_PORT: TEST_POSTGRES_PORT || '5432',
    CLAY_STORAGE_POSTGRES_DB: randomUUID(),
    CLAY_STORAGE_POSTGRES_CACHE_HOST: TEST_REDIS_URL || 'redis://localhost:6379'
  };
}

describe('integration tests', () => {
  const userEnv = process.env;
  let used; // the modules the running test loaded: the pool and the Redis client have to be closed for Jest to end

  beforeEach(() => {
    jest.resetModules();
    process.env = mockEnv();
    delete process.env.NODE_ENV;
    used = null;
  });

  afterEach(async () => {
    const name = process.env.CLAY_STORAGE_POSTGRES_DB;

    process.env = userEnv;
    if (used) {
      await used.postgres.getKnexInstance().destroy();
      if (used.redis.client) await used.redis.client.quit();
    }

    await dropDatabase(name);
  });

  test.each(cases)('will PUT, GET, and DEL succesfully (%p)', async (testcase) => {
    console.log(`Testing PUT/GET/DEL with cache=${testcase.cache} publish=${testcase.published}`);
    const db  = require('../index.js'),
      postgres = require('../postgres/client'),
      redis = require('../redis'),
      key = testcase.published ? '/_pages/foo/bar@published' : '/_pages/foo/bar',
      val = { test: true };

    used = { postgres, redis };
    await db.setup(testcase.cache);
    await expect(db.put(key, val, testcase.cache)).resolves.toEqual(val);
    await expect(db.get(key, testcase.cache)).resolves.toEqual(val);

    // Code Smell: The fact that the 'redis' class returns a string instead
    // of an object means that the generic class needs to be aware of
    // the implementation of each of the specific classes via conditionals.
    if (testcase.cache && testcase.published) {
      await expect(redis.get(key)).resolves.toEqual(JSON.stringify(val));
      await expect(redis.client.ttl(key)).resolves.toBeGreaterThan(-1);
    } else {
      await expect(redis.get(key)).rejects.toThrow();
    }

    await expect(postgres.get(key)).resolves.toEqual(val);
    await expect(db.del(key, testcase.cache)).resolves.toEqual(1);
    await expect(db.get(key, testcase.cache)).rejects.toThrow();
  });

  test.each(cases)('will BATCH succesfully (%p)', async (testcase) => {
    console.log(`Testing BATCH with cache=${testcase.cache} publish=${testcase.published}`);
    const db  = require('../index.js'),
      postgres = require('../postgres/client'),
      redis = require('../redis'),
      keys = [
        testcase.published ? '/_pages/foo/a@published' : '/_pages/foo/a',
        testcase.published ? '/_pages/foo/b@published' : '/_pages/foo/b',
        testcase.published ? '/_pages/foo/c@published' : '/_pages/foo/c',
        testcase.published ? '/_uris/foo@published' : '/_uris/foo'
      ],
      vals = [
        { test: true },
        { test: false },
        { test: [1 ,2 ,3] },
        'example.com/foo'
      ],
      batch = keys.map((k, i) => ({ key: k, value: vals[i] }));

    used = { postgres, redis };
    await db.setup(testcase.cache);
    await expect(db.batch(batch, testcase.cache)).resolves.toEqual(vals);

    for (let i = 0; i < batch.length; i++) {
      let key = batch[i].key, val = batch[i].value,
        expectStr = typeof val === 'string';  // used to test that strings are not re-encoded.

      await expect(db.get(key, testcase.cache)).resolves.toEqual(val);
      if (testcase.cache && (testcase.published || expectStr)) {
        await expect(redis.get(key)).resolves.toEqual(expectStr ? val : JSON.stringify(val));
        await expect(redis.client.ttl(key)).resolves.toBeGreaterThan(-1);
      } else {
        await expect(redis.get(key)).rejects.toThrow();
      }
      await expect(postgres.get(key)).resolves.toEqual(val);
      await expect(db.del(key, testcase.cache)).resolves.toEqual(1);
      await expect(db.get(key, testcase.cache)).rejects.toThrow();
    }
  });
});
