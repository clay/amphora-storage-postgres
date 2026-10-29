# Amphora Postgres

> A storage module for Amphora using Postgres & Redis

[![CI](https://github.com/clay/amphora-storage-postgres/actions/workflows/ci.yml/badge.svg)](https://github.com/clay/amphora-storage-postgres/actions/workflows/ci.yml)

## Installation & Usage

First install the module:

```
$ npm install -S amphora-storage-postgres
```

Then pass the module into Amphora as the value for the `storage` property.

```javascript
amphora({
  ...
  storage: require('amphora-storage-postgres')
  ...
})
```

At startup time the module will try to connect to Postgres and Redis and default in a dev environment. Make sure to see the [Environment Setup](docs/environment-setup.md) document for how to configure the clients for production.

## Development

`npm test` lints the code and runs the unit tests. `npm run integration` starts Postgres and Redis with Docker (`tests/docker-compose.yml`), runs the integration tests against them, and stops them again. If the services run somewhere else, set `TEST_POSTGRES_HOST`, `TEST_POSTGRES_PORT` and `TEST_REDIS_URL` and run `npm run integration-ci`.

## License

MIT
