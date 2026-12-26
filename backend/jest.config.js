module.exports = {
  testEnvironment: './tests/jestSupport/environment.js',
  // Two libraries use module features that Jest 29 cannot load on its own. Only the test setup is affected.
  moduleNameMapper: { '^puppeteer$': '<rootDir>/tests/jestSupport/puppeteer.js' },
  transform: {
    'node_modules[\\\\/]mongodb[\\\\/]lib[\\\\/]runtime_adapters\\.js$': '<rootDir>/tests/jestSupport/plainImport.js',
    '\\.js$': 'babel-jest',
  },
  transformIgnorePatterns: ['node_modules[\\\\/](?!mongodb[\\\\/]lib[\\\\/]runtime_adapters\\.js$)'],
  testMatch: ['**/tests/**/*.test.js', '**/tests/**/*.spec.js'],
  verbose: true,
  testTimeout: 30000, // the first test of a file starts a database
  collectCoverage: true,
  collectCoverageFrom: [
    'server/**/*.js',
    'helpers/**/*.js',
    'middleware/**/*.js',
    '!**/node_modules/**',
  ],
  coverageReporters: ['text', 'lcov', 'html'],
  setupFiles: ['./tests/blockRealDatabase.js', 'dotenv/config'],
};
