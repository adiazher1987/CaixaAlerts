// Los tests usan un MongoDB temporal en memoria: nunca se conectan a un entorno real
process.env.APP_ENV = 'test'

/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  globalSetup: '<rootDir>/src/test/globalSetup.ts',
  globalTeardown: '<rootDir>/src/test/globalTeardown.ts',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: '<rootDir>/tsconfig.build.json' }] },
  moduleNameMapper: { '^@caixalertas/types$': '<rootDir>/../../packages/types/src/index.ts' },
}
