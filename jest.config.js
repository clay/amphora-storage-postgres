'use strict';

module.exports = {
  // none of this package runs in a browser, so Jest's jsdom is not needed
  testEnvironment: 'node',
  // the integration tests need real services: `npm run integration-ci` runs them
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/tests/'],
  verbose: true,
  clearMocks: true,
  collectCoverage: true,
  // the exclusions come after the pattern they remove files from: Jest applies them in order
  collectCoverageFrom: [
    '**/*.js',
    '!coverage/**',
    '!**/node_modules/**',
    '!*.config.js',
    '!index.js',
    '!tests/**',
    '!_book/**'
  ],
  coverageDirectory: 'coverage'
};
