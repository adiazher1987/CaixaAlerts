/** @type {import('eslint').Linter.Config} */
module.exports = {
  root: true,
  extends: ['./.eslintrc.base.js'],
  parserOptions: {
    tsconfigRootDir: __dirname,
    project: [
      './apps/backend/tsconfig.eslint.json',
      './apps/mobile/tsconfig.json',
      './packages/*/tsconfig.json',
    ],
  },
  ignorePatterns: ['node_modules', 'dist', 'build', 'coverage', 'android', 'ios', '*.js'],
}
