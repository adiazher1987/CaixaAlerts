// Valores ficticios: los tests nunca leen los .env reales ni abren conexiones
process.env.APP_ENV = 'test'
process.env.MONGODB_URI = 'mongodb://127.0.0.1:1/test'
process.env.JWT_ACCESS_SECRET = 'solo-para-tests-access'
process.env.JWT_REFRESH_SECRET = 'solo-para-tests-refresh'

/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/*.test.ts'],
  transform: { '^.+\\.ts$': ['ts-jest', { isolatedModules: true }] },
  moduleNameMapper: { '^@caixalertas/types$': '<rootDir>/../../packages/types/src/index.ts' },
}
