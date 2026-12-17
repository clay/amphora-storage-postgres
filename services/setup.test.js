'use strict';

const setup = require('./setup'),
  postgres = require('../postgres'),
  redis = require('../redis'),
  logger = jest.fn();

jest.mock('../redis');
jest.mock('../postgres');
setup.setLog(logger);

describe('services/setup', () => {
  test('it tries to connect to Postgres and Redis', () => {
    postgres.setup.mockResolvedValue({ server: 'localhost:5432' });
    redis.createClient.mockResolvedValue({ server: 'localhost:6379' });

    return setup(true)
      .then(() => {
        expect(redis.createClient.mock.calls.length).toBe(1);
        expect(postgres.setup.mock.calls.length).toBe(1);
        expect(logger).toHaveBeenCalledTimes(2);
      });
  });

  test('it logs and resolves when it cannot connect to Postgres', () => {
    postgres.setup.mockRejectedValue(new Error('no postgres'));
    redis.createClient.mockResolvedValue({ server: 'localhost:6379' });

    return setup(true).then(() => {
      expect(postgres.setup.mock.calls.length).toBe(1);
      expect(logger).toHaveBeenCalledWith('error', 'no postgres', { stack: expect.any(String), error: expect.any(Error) });
    });
  });

  test('it logs and resolves when it cannot connect to Redis', () => {
    postgres.setup.mockResolvedValue({ server: 'localhost:5432' });
    redis.createClient.mockRejectedValue(new Error('no redis'));

    return setup(true).then(() => {
      expect(redis.createClient.mock.calls.length).toBe(1);
      expect(postgres.setup.mock.calls.length).toBe(1);
      expect(logger).toHaveBeenCalledWith('error', 'no redis', { stack: expect.any(String), error: expect.any(Error) });
    });
  });

  test('it does not try Redis when the cache is off', () => {
    postgres.setup.mockResolvedValue({ server: 'localhost:5432' });

    return setup(false).then(() => {
      expect(redis.createClient.mock.calls.length).toBe(0);
      expect(logger).toHaveBeenCalledTimes(1);
    });
  });

  // postgres/index.js logs why it failed and then resolves with nothing, so setup() reads `.server` of undefined
  test('it logs an error when Postgres setup resolves with nothing', () => {
    postgres.setup.mockResolvedValue(undefined);

    return setup(false).then(() => {
      expect(logger).toHaveBeenCalledWith('error', expect.stringContaining('server'), { stack: expect.any(String), error: expect.any(TypeError) });
    });
  });
});
