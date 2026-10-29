'use strict';

// What the adapter does today, checked against a real Postgres and Redis (the services of tests/integration.test.js).
// Amphora and the sites that use it depend on every one of these, quirks included, so a change that breaks one of
// them should be a decision and not an accident.
const { randomUUID } = require('crypto'),
  { Client } = require('pg'),
  { TEST_POSTGRES_HOST, TEST_POSTGRES_PORT, TEST_REDIS_URL } = process.env,
  HOST = TEST_POSTGRES_HOST || 'localhost',
  PORT = TEST_POSTGRES_PORT || '5432',
  b64 = s => Buffer.from(s).toString('base64'),
  P = 'site.com';

async function withAdmin(fn) {
  const admin = new Client({ host: HOST, port: Number(PORT), user: 'postgres', password: 'example', database: 'postgres' });

  await admin.connect();
  try {
    return await fn(admin);
  } finally {
    await admin.end();
  }
}

describe('contract', () => {
  const userEnv = process.env,
    dbName = randomUUID(),
    isBluebird = p => typeof p.tap === 'function' && typeof p.reflect === 'function' && !(p instanceof Promise);
  let db, postgres, redis;

  beforeAll(async () => {
    jest.resetModules();
    process.env = {
      CLAY_STORAGE_POSTGRES_USER: 'postgres',
      CLAY_STORAGE_POSTGRES_HOST: HOST,
      CLAY_STORAGE_POSTGRES_PORT: PORT,
      CLAY_STORAGE_POSTGRES_DB: dbName,
      CLAY_STORAGE_POSTGRES_CACHE_ENABLED: 'true',
      CLAY_STORAGE_POSTGRES_CACHE_HOST: TEST_REDIS_URL || 'redis://localhost:6379',
      LOG: 'silent'
    };
    db = require('../index.js');
    postgres = require('../postgres/client');
    redis = require('../redis');
    await db.setup();
    // the instance's own components and layouts are what setup() creates tables for
    await postgres.createTable('components.text');
    await postgres.createTableWithMeta('layouts.main');
  });

  afterAll(async () => {
    process.env = userEnv;
    await postgres.getKnexInstance().destroy();
    await redis.client.quit();
    await withAdmin(admin => admin.query(`DROP DATABASE IF EXISTS "${dbName}"`));
  });

  describe('the module', () => {
    test('exports what amphora copies onto its own db service, and nothing more', () => {
      expect(Object.keys(db)).toEqual(['setup', 'put', 'get', 'del', 'batch', 'putMeta', 'patchMeta', 'getMeta', 'raw', 'createReadStream']);
    });
  });

  describe('data', () => {
    const cmpt = `${P}/_components/text/instances/a1`;

    test('put returns what it stored, get returns it parsed, put again replaces it', async () => {
      await expect(db.put(cmpt, JSON.stringify({ text: 'hello 🍕', n: [1, { a: null }] }))).resolves.toEqual({ text: 'hello 🍕', n: [1, { a: null }] });
      await expect(db.get(cmpt)).resolves.toEqual({ text: 'hello 🍕', n: [1, { a: null }] });
      await db.put(cmpt, JSON.stringify({ text: 'changed' }));
      await expect(db.get(cmpt)).resolves.toEqual({ text: 'changed' });
    });

    test('put accepts an object as well as a JSON string', async () => {
      await expect(db.put(cmpt, { text: 'object' })).resolves.toEqual({ text: 'object' });
      await expect(db.get(cmpt)).resolves.toEqual({ text: 'object' });
    });

    test('get of a key that does not exist rejects with a NotFoundError that names the key', async () => {
      await expect(db.get(`${P}/_components/text/instances/missing`)).rejects.toMatchObject({ name: 'NotFoundError', key: `${P}/_components/text/instances/missing` });
    });

    test('del resolves with the number of rows it removed', async () => {
      await db.put(`${P}/_components/text/instances/d1`, '{}');
      await expect(db.del(`${P}/_components/text/instances/d1`)).resolves.toBe(1);
      await expect(db.del(`${P}/_components/text/instances/d1`)).resolves.toBe(0);
    });

    test('a list is stored wrapped in an object and read back as the list', async () => {
      const key = `${P}/_lists/authors`;

      await expect(db.put(key, JSON.stringify([{ name: 'A' }, { name: 'B' }]))).resolves.toEqual({ _value: [{ name: 'A' }, { name: 'B' }] });
      await expect(db.get(key)).resolves.toEqual([{ name: 'A' }, { name: 'B' }]);
      expect((await db.raw('select data from lists where id = ?', [key])).rows[0].data).toEqual({ _value: [{ name: 'A' }, { name: 'B' }] });
    });

    test('a uri keeps the page uri as text and gets its decoded url in a column', async () => {
      const key = `${P}/_uris/${b64('site.com/some/path?x=1')}`;

      await db.put(key, `${P}/_pages/home`);
      await expect(db.get(key)).resolves.toBe(`${P}/_pages/home`);
      expect((await db.raw('select url from uris where id = ?', [key])).rows[0].url).toBe('site.com/some/path?x=1');
    });

    test('a uri cannot point at itself', async () => {
      const key = `${P}/_uris/${b64('site.com/loop')}`;

      await expect(db.put(key, key)).rejects.toMatchObject({ code: '23514', constraint: 'id_ne_data' });
    });

    test('the key decides the table, and a table that does not exist is a database error', async () => {
      await expect(db.put(`${P}/_components/nope/instances/a`, '{}')).rejects.toMatchObject({ code: '42P01' });
    });
  });

  describe('meta', () => {
    const page = `${P}/_pages/meta-page`;

    test('putMeta, getMeta and patchMeta work on a page and merge on patch', async () => {
      await db.put(page, JSON.stringify({ layout: 'x' }));
      await expect(db.getMeta(page)).resolves.toBeNull();
      await expect(db.putMeta(page, JSON.stringify({ a: 1, b: 1 }))).resolves.toEqual({ a: 1, b: 1 });
      await db.patchMeta(page, { b: 2, c: 3 });
      await expect(db.getMeta(page)).resolves.toEqual({ a: 1, b: 2, c: 3 });
    });

    test('getMeta of a row that does not exist rejects with a NotFoundError', async () => {
      await expect(db.getMeta(`${P}/_pages/no-such-page`)).rejects.toMatchObject({ name: 'NotFoundError' });
    });

    test('a component has no meta column', async () => {
      await expect(db.putMeta(`${P}/_components/text/instances/a1`, { a: 1 })).rejects.toMatchObject({ code: '42703' });
    });
  });

  describe('raw', () => {
    test('resolves with the pg result and binds ? and ??', async () => {
      const result = await db.raw('select ?::int as n, ?::text as t from ?? limit 1', [5, 'five', 'pages']);

      expect(result).toMatchObject({ command: 'SELECT', rowCount: 1 });
      expect(result.rows[0]).toEqual({ n: 5, t: 'five' });
    });

    test('returns the knex query without running it, and runs it for every .then()', async () => {
      const query = db.raw('select 1 as one');

      expect(query).not.toBeInstanceOf(Promise);
      expect(typeof query.toSQL).toBe('function');
      expect(query.toSQL().sql).toBe('select 1 as one');
      await expect(query.then(r => r.rows)).resolves.toEqual([{ one: 1 }]);
    });

    test('throws, and does not reject, when the arguments are not an array', () => {
      expect(() => db.raw('select 1', 2)).toThrow('`args` must be an array!');
    });
  });

  describe('promises', () => {
    // Bluebird tells a failure nobody handles to the console and carries on; a native promise ends the process
    // (Node 15+). Sites has code that starts a read and does not wait for it, so what comes back is part of the contract.
    test('get and del return Bluebird promises, put and batch return native ones', async () => {
      const key = `${P}/_pages/promises@published`,
        put = db.put(key, '{}'),
        batch = db.batch([{ key: `${P}/_pages/promises-b`, value: '{}' }]),
        get = db.get(key),
        del = db.del(key);

      expect(isBluebird(get)).toBe(true);
      expect(isBluebird(del)).toBe(true);
      expect(put).toBeInstanceOf(Promise);
      expect(batch).toBeInstanceOf(Promise);
      await Promise.all([put, batch, get, del]).catch(() => {});
    });
  });

  describe('the cache', () => {
    const published = `${P}/_components/text/instances/cached@published`,
      draft = `${P}/_components/text/instances/cached`;

    test('published data is written to Redis with an expiry; a draft is not', async () => {
      await db.put(published, JSON.stringify({ n: 1 }));
      await db.put(draft, JSON.stringify({ n: 1 }));
      await expect(redis.client.get(published)).resolves.toBe('{"n":1}');
      await expect(redis.client.ttl(published)).resolves.toBeGreaterThan(0);
      await expect(redis.client.exists(draft)).resolves.toBe(0);
    });

    test('a published read is answered from Redis, a draft read from Postgres', async () => {
      await db.raw('update components.text set data = ? where id in (?, ?)', [JSON.stringify({ n: 2 }), published, draft]);
      await expect(db.get(published)).resolves.toEqual({ n: 1 });
      await expect(db.get(draft)).resolves.toEqual({ n: 2 });
    });

    test('a published read that Redis does not have is read from Postgres and cached', async () => {
      await redis.client.del(published);
      await expect(db.get(published)).resolves.toEqual({ n: 2 });
      await expect(redis.client.get(published)).resolves.toBe('{"n":2}');
    });

    test('a value in Redis that is not JSON is ignored, and replaced', async () => {
      await redis.client.set(published, 'not json{');
      await expect(db.get(published)).resolves.toEqual({ n: 2 });
      await expect(redis.client.get(published)).resolves.toBe('{"n":2}');
    });

    test('del removes the key from Redis and from Postgres', async () => {
      await db.del(published);
      await expect(redis.client.exists(published)).resolves.toBe(0);
      await expect(db.get(published)).rejects.toMatchObject({ name: 'NotFoundError' });
    });

    test('batch writes everything to Postgres and the cacheable keys to Redis, with an expiry', async () => {
      const ops = [
          { key: `${P}/_components/text/instances/b1@published`, value: '{"n":1}' },
          { key: `${P}/_components/text/instances/b2`, value: '{"n":2}' },
          { key: `${P}/_uris/${b64('site.com/b')}`, value: `${P}/_pages/b` },
          { key: `${P}/_users/${b64('b@x')}`, value: '{"u":1}' }
        ],
        result = await db.batch(ops);

      expect(result).toEqual(['{"n":1}', '{"n":2}', `${P}/_pages/b`, '{"u":1}']);
      for (const [i, op] of ops.entries()) {
        await expect(redis.client.exists(op.key)).resolves.toBe(i === 1 ? 0 : 1);
        if (i !== 1) await expect(redis.client.ttl(op.key)).resolves.toBeGreaterThan(0);
      }

      await expect(db.get(ops[1].key)).resolves.toEqual({ n: 2 });
    });
  });

  describe('bad input', () => {
    test('a key that is not a string throws at once from put and rejects from get', async () => {
      expect(() => db.put(undefined, '{}')).toThrow(TypeError);
      expect(() => db.del(123)).toThrow('Argument must be a string, not number');
      await expect(db.get(undefined)).rejects.toBeInstanceOf(TypeError);
    });
  });

  describe('createReadStream', () => {
    function collect(stream) {
      return new Promise((resolve, reject) => {
        const chunks = [];

        stream.on('data', c => chunks.push(c)).on('end', () => resolve(chunks)).on('error', reject);
      });
    }

    beforeAll(async () => {
      await db.put(`${P}/_pages/s1`, JSON.stringify({ layout: 'a' }));
      await db.put(`${P}/_pages/s2`, JSON.stringify({ layout: 'b' }));
    });

    test('streams the keys, the values, or both, as strings', async () => {
      const keys = await collect(db.createReadStream({ prefix: `${P}/_pages/s`, keys: true })),
        values = await collect(db.createReadStream({ prefix: `${P}/_pages/s`, values: true })),
        both = await collect(db.createReadStream({ prefix: `${P}/_pages/s`, keys: true, values: true }));

      expect(keys.sort()).toEqual([`${P}/_pages/s1`, `${P}/_pages/s2`]);
      expect(values.map(JSON.parse).map(v => v.layout).sort()).toEqual(['a', 'b']);
      // a value comes with its own key as _ref
      expect(both.map(JSON.parse).map(v => v._ref).sort()).toEqual([`${P}/_pages/s1`, `${P}/_pages/s2`]);
    });

    test('a prefix that matches nothing ends the stream without data', async () => {
      await expect(collect(db.createReadStream({ prefix: `${P}/_pages/zzz`, keys: true }))).resolves.toEqual([]);
    });
  });
});
