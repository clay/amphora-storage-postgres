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

  test('it logs when it cannot connect to Postgres', () => {
    postgres.setup.mockResolvedValue(Promise.reject(new Error()));

    return setup(true)
      .catch(() => {
        expect(redis.createClient.mock.calls.length).toBe(1);
        expect(postgres.setup.mock.calls.length).toBe(1);
        expect(logger).toHaveBeenCalledTimes(2);
      });
  });

  test('it logs when it cannot connect to Redis', () => {
    postgres.setup.mockResolvedValue({ server: 'localhost:5432' });
    // not mockResolvedValue(Promise.reject(...)): that rejects right away, and when setup() doesn't call
    // createClient (the cache is off) nothing handles it, which ends the process on Node 15+
    redis.createClient.mockRejectedValue(new Error());

    return setup()
      .catch(() => {
        expect(redis.createClient.mock.calls.length).toBe(1);
        expect(postgres.setup.mock.calls.length).toBe(1);
        expect(logger).toHaveBeenNthCalledWith(2, 'error');
      });
  });
});
