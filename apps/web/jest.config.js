/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/lib'],
  testMatch: ['**/*.spec.ts', '**/*.spec.tsx'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.json' }],
  },
  collectCoverageFrom: [
    'lib/**/*.ts',
    '!lib/**/*.spec.ts',
    '!lib/api/schema.d.ts',
    // Browser-only files that require real IndexedDB / fetch / DOM APIs and are
    // not meaningfully covered by JSDOM — their behavior is exercised via E2E
    // and integration flows, not unit tests.
    '!lib/offline/db.ts',
    '!lib/logout.ts',
    '!lib/api/client.ts',
    '!lib/tenant.config.ts',
  ],
  coverageThreshold: {
    global: {
      branches: 70,
      functions: 70,
      lines: 70,
      statements: 70,
    },
  },
};
