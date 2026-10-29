# Environment Setup

To define where the Postgres and Redis clients connect to, set the following environment variables. They are read once, when the module is first required.

Postgres:

- [`CLAY_STORAGE_POSTGRES_HOST`](#clay_storage_postgres_host)
- [`CLAY_STORAGE_POSTGRES_PORT`](#clay_storage_postgres_port)
- [`CLAY_STORAGE_POSTGRES_USER`](#clay_storage_postgres_user)
- [`CLAY_STORAGE_POSTGRES_PASSWORD`](#clay_storage_postgres_password)
- [`CLAY_STORAGE_POSTGRES_DB`](#clay_storage_postgres_db)
- [`CLAY_STORAGE_CONNECTION_POOL_MIN`](#clay_storage_connection_pool_min-and-clay_storage_connection_pool_max) and [`CLAY_STORAGE_CONNECTION_POOL_MAX`](#clay_storage_connection_pool_min-and-clay_storage_connection_pool_max)
- [`CLAY_STORAGE_CONNECTION_TIMEOUT`](#clay_storage_connection_timeout)

Redis:

- [`CLAY_STORAGE_POSTGRES_CACHE_ENABLED`](#clay_storage_postgres_cache_enabled)
- [`CLAY_STORAGE_POSTGRES_CACHE_HOST`](#clay_storage_postgres_cache_host)
- [`CLAY_STORAGE_POSTGRES_CACHE_TTL`](#clay_storage_postgres_cache_ttl)

Logging:

- [`LOG`](#log)

---
## Postgres

### `CLAY_STORAGE_POSTGRES_HOST`

**Default:** none _(String)_

The host where your Postgres instance resides. It has no default: without it `setup()` logs `No postgres host set` and nothing can be read or written.

### `CLAY_STORAGE_POSTGRES_PORT`

**Default:** `5432` _(Number)_

The port where your Postgres instance resides on its host.

### `CLAY_STORAGE_POSTGRES_USER`

**Default:** `postgres` _(String)_

### `CLAY_STORAGE_POSTGRES_PASSWORD`

**Default:** `example` _(String)_

The password to use when connecting to Postgres. Change it for any environment other than a local one.

### `CLAY_STORAGE_POSTGRES_DB`

**Default:** `clay` _(String)_

The database within Postgres to connect to. It is created the first time the module starts if it does not exist.

### `CLAY_STORAGE_CONNECTION_POOL_MIN` and `CLAY_STORAGE_CONNECTION_POOL_MAX`

**Default:** `2` and `10` _(Number)_

The smallest and the largest number of connections the pool to Postgres holds open. At most `CLAY_STORAGE_CONNECTION_POOL_MAX` queries run at the same time; the others wait for a connection (for up to 60 seconds).

### `CLAY_STORAGE_CONNECTION_TIMEOUT`

**Default:** `60000` _(Number, milliseconds)_

How long the connection that creates the database at the first start waits to get a connection. The pool used for everything else waits 60 seconds.

---

## Redis

The following values pertain to the configuration of the Redis caching layer within the module. If not configured, all values will be read from Postgres directly.

### `CLAY_STORAGE_POSTGRES_CACHE_ENABLED`

**Default:** off _(String)_

If set, the module leverages Redis as a cache for published data, uris, and user data to enable faster rendering of reader facing pages. **Any value that is not empty turns the cache on, including `false` and `0`**: leave the variable unset (or empty) to turn it off.

### `CLAY_STORAGE_POSTGRES_CACHE_HOST`

**Default:** none _(String)_

The Redis host to connect to, as a [Redis URL](https://redis.io/topics/protocol) that includes the port: `redis://host:6379`, or `rediss://host:6379` for TLS. A database number can follow the port: `redis://host:6379/1`. It is required when the cache is on: without it `setup()` logs `No Redis URL set` and the cache is not used.

### `CLAY_STORAGE_POSTGRES_CACHE_TTL`

**Default:** `86400` _(Number, seconds)_

This determines how long items will remain in the cache. The default is 24 hours.

---

## Logging

### `LOG`

**Default:** `info` _(String)_

The lowest level that is logged: `debug`, `info`, `warn`, `error` or `silent`. It is read by [clay-log](https://github.com/clay/clay-log).
