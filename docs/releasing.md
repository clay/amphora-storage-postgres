# Releasing

From `master`, run `npm run release <patch|minor|major|prepatch|preminor|premajor>`. It bumps the version in `package.json`, tags it (`v#.#.#`) and pushes the commit and the tag to GitHub.

GitHub Actions then runs the tests and publishes the package to npm (`.github/workflows/release.yml`). The tag has to match the version in `package.json`, and a version with a `-` in it (like `2.1.2-0`) is published under the `prerelease` tag instead of `latest`. The workflow needs an `NPM_TOKEN` secret on the repository (or npm trusted publishing set up for it).
