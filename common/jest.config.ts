import {readFileSync} from 'fs'
import {pathsToModuleNameMapper} from 'ts-jest'

const {compilerOptions} = JSON.parse(readFileSync('./tsconfig.json', 'utf-8'))

module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleNameMapper: pathsToModuleNameMapper(compilerOptions.paths, {
    prefix: '<rootDir>/',
  }),
  testMatch: ['**/*.test.ts'],
  // tsconfig.test.json sets `isolatedModules`, so a test is transpiled without being type-checked:
  // `yarn typecheck` checks the tests' types.
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {tsconfig: '<rootDir>/tsconfig.test.json'}],
  },
  collectCoverageFrom: ['src/**/*.{ts,tsx}', '!src/**/*.d.ts'],
  // The ratchet: only ever raise these, see docs/testing.md.
  coverageThreshold: {
    global: {statements: 51, branches: 46, functions: 45, lines: 50},
  },
  silent: true,
  // Each ts-jest worker is a full TS-compiling process; the default (cpus - 1) can spawn enough
  // of them in parallel to exhaust memory on high-core-count machines. CI runners only have a
  // couple of cores, so throttling there just makes the suite slower without saving any memory.
  ...(process.env.CI ? {} : {maxWorkers: '50%', workerIdleMemoryLimit: '512MB'}),
}
