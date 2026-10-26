'use strict';

module.exports = {
  setupFiles: ['<rootDir>/tests/jest-setup.js'],
  verbose: true,
  clearMocks: true,
  collectCoverage: true,
  collectCoverageFrom: [
    '!coverage/**',
    '!**/node_modules/**',
    '!*.config.js',
    '!index.js',
    '!_book/**',
    '**/*.js'
  ],
  coverageDirectory: 'coverage'
};
