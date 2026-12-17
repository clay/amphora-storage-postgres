'use strict';

var { createClient, get, put, batch, del, stubClient } = require('./index'),
  redis = require('ioredis'),
  FAKE_DATA = { foo: true, bar: true },
  FAKE_OPS = [
    {
      key: 'foo.com/_components/bar',
      value: '{"foo": true}'
    },
    {
      key: 'foo.com/_components/bar@published',
      value: '{"foo": true}'
    },
    {
      key: 'foo.com/_uris/bar',
      value: 'somestring'
    }
  ],
  CLIENT = {
    on: jest.fn(),
    msetAsync: jest.fn(),
    pipeline: jest.fn(),
    setAsync: jest.fn(),
    setexAsync: jest.fn(),
    delAsync: jest.fn(),
    getAsync: jest.fn()
  };

jest.mock('ioredis');

beforeEach(() => {
  var pipelineExec = jest.fn();

  pipelineExec.mockResolvedValue('');
  CLIENT.pipeline.mockReturnValue({ exec: pipelineExec });
  stubClient(CLIENT);
});

describe('redis', () => {
  describe.each([
    ['non-published components', 'site.com/_components/cmpt/instances/foo', FAKE_DATA, 0],
    ['published components', 'site.com/_components/cmpt/instances/foo@published', FAKE_DATA, 1],
    ['non-published pages', 'site.com/_pages/foo', FAKE_DATA, 0],
    ['published pages', 'site.com/_pages/foo@published', FAKE_DATA, 1],
    ['lists', 'site.com/_lists/foo', FAKE_DATA, 0],
    ['uris', 'site.com/_uris/foo', FAKE_DATA, 1],
    ['users', 'site.com/_users/foo', FAKE_DATA, 1]
  ])
  ('put', (val, key, data, resolution) => {
    test(`does ${resolution ? '' : 'not '}put ${val} to Redis`, () => {
      CLIENT.setexAsync.mockResolvedValue('');
      return put(key, data)
        .then(() => expect(CLIENT.setexAsync.mock.calls.length).toBe(resolution));
    });
  });

  describe.each([
    ['non-published components', 'site.com/_components/cmpt/instances/foo', 0],
    ['published components', 'site.com/_components/cmpt/instances/foo@published', 1],
    ['non-published pages', 'site.com/_pages/foo', 0],
    ['published pages', 'site.com/_pages/foo@published', 1],
    ['lists', 'site.com/_lists/foo', 0],
    ['uris', 'site.com/_uris/foo', 1],
    ['users', 'site.com/_users/foo', 1]
  ])
  ('del', (val, key, resolution) => {
    test(`does ${resolution ? '' : 'not '}del ${val} from Redis`, () => {
      CLIENT.delAsync.mockResolvedValue('');
      return del(key)
        .then(() => expect(CLIENT.delAsync.mock.calls.length).toBe(resolution));
    });
  });

  describe('get', () => {
    test('Rejects with a NotFoundError if there is no redis client', () => {
      stubClient();

      return expect(get('someKey')).rejects.toMatchObject({ name: 'NotFoundError', key: 'someKey' });
    });

    test('retrieves data from Redis', () => {
      CLIENT.getAsync.mockResolvedValue(JSON.stringify(FAKE_DATA));
      return get('site.com/_pages/foo@published')
        .then(() => {
          expect(CLIENT.getAsync.mock.calls.length).toBe(1);
          expect(CLIENT.getAsync).toHaveBeenCalledWith('site.com/_pages/foo@published');
        });
    });

    test.each([
      ['non-published components', 'site.com/_components/cmpt/instances/foo'],
      ['latest components', 'site.com/_components/cmpt/instances/foo@latest'],
      ['non-published pages', 'site.com/_pages/foo'],
      ['lists', 'site.com/_lists/foo'],
      ['a key that is not a data type', 'somekey']
    ])('does not ask Redis for %s, which it never holds', (label, key) => {
      CLIENT.getAsync.mockResolvedValue(JSON.stringify(FAKE_DATA));

      return expect(get(key)).rejects.toMatchObject({ name: 'NotFoundError', key })
        .then(() => expect(CLIENT.getAsync.mock.calls.length).toBe(0));
    });

    test.each([
      ['published components', 'site.com/_components/cmpt/instances/foo@published'],
      ['uris', 'site.com/_uris/foo'],
      ['users', 'site.com/_users/foo']
    ])('asks Redis for %s', (label, key) => {
      CLIENT.getAsync.mockResolvedValue(JSON.stringify(FAKE_DATA));

      return get(key).then(() => expect(CLIENT.getAsync).toHaveBeenCalledWith(key));
    });

    test('still asks Redis when the key is not a string, as before', () => {
      CLIENT.getAsync.mockResolvedValue(null);

      return expect(get(123)).rejects.toMatchObject({ name: 'NotFoundError' })
        .then(() => expect(CLIENT.getAsync).toHaveBeenCalledWith(123));
    });

    test('rejects with a NotFoundError if the key does not exist', () => {
      CLIENT.getAsync.mockResolvedValue(undefined);

      return expect(get('site.com/_uris/foo')).rejects.toMatchObject({ name: 'NotFoundError', key: 'site.com/_uris/foo' })
        .then(() => expect(CLIENT.getAsync.mock.calls.length).toBe(1));
    });

    test('rejects with a NotFoundError if the cached value is an empty string', () => {
      CLIENT.getAsync.mockResolvedValue('');

      return expect(get('site.com/_uris/foo')).rejects.toMatchObject({ name: 'NotFoundError' });
    });
  });

  describe('batch', () => {
    test('processes a batch of operations and writes them', () => {

      return batch(FAKE_OPS)
        .then(() => {
          expect(CLIENT.pipeline.mock.calls.length).toBe(1);
        });
    });

    test('resolves quickly if the ops length is zero', () => {

      return batch([])
        .then(() => {
          expect(CLIENT.pipeline.mock.calls.length).toBe(0);
        });
    });

    test('resolves if no ops pass the filter', () => {

      return batch([{
        key: 'foo.com/_components/bar',
        value: '{"foo": true}'
      }])
        .then(() => {
          expect(CLIENT.pipeline.mock.calls.length).toBe(0);
        });
    });
  });

  describe('createClient', () => {
    test('creates a redis client if there is a redis url set', () => {
      return createClient('redis://localhost:6379')
        .then(resp => {
          expect(resp).toHaveProperty('server', 'redis://localhost:6379');
          expect(redis).toHaveBeenCalledTimes(1);
          expect(redis).toHaveBeenCalledWith('redis://localhost:6379');
        });
    });

    test('throws if there is no redis url set', () => {
      return expect(createClient()).rejects.toHaveProperty('message', 'No Redis URL set');
    });
  });
});
