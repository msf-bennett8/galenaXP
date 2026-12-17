/** @type {import('jest').Config} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/lib'],
  testMatch: ['**/*.spec.ts', '**/*.spec.tsx'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'mjs'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/$1',
  },
  setupFilesAfterEnv: ['<rootDir>/jest.setup.js'],
  transform: {
    '^.+\\.(ts|tsx|js|jsx|mjs)$': [
      'ts-jest',
      { tsconfig: '<rootDir>/tsconfig.json', allowJs: true },
    ],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(next-intl|use-intl|intl-messageformat|@formatjs)/)',
  ],
  collectCoverageFrom: [
    'lib/**/*.ts',
    '!lib/**/*.spec.ts',
    '!lib/api/schema.d.ts',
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
