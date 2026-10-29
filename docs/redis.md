# Redis

Redis sits in front of reads from Postgres for the following data:

  - Published Data: any key ending in `@published` (pages and components)
  - Uris, the data structure which connects public urls to page uris for rendering
  - User data

Nothing else is cached. A read of any other key (a draft, a list, `@latest`) goes to Postgres directly and does not ask Redis.

The module will only try to connect if you've setup the proper [environment variables](docs/environment-setup.md).

## How it is used

  - **Reading** a cached kind of key asks Redis first. A value that is in Redis is returned; if it is not there, or is not valid, the value is read from Postgres and written to Redis for the next read.
  - **Writing** puts the value in Postgres, and then in Redis with an expiry (`CLAY_STORAGE_POSTGRES_CACHE_TTL`, a day by default). A batch of writes is one pipeline of `MSET` and `EXPIRE` commands.
  - **Deleting** removes the key from Redis first, and then from Postgres.
