// Uso: node scripts/export.mjs <dev|tst|pre|pro> <web|android|ios> [...]  →  dist/<target>
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export const appDir = fileURLToPath(new URL('..', import.meta.url))

export const exportArgs = (target, platforms) => [
  'expo',
  'export',
  '--output-dir',
  `dist/${target}`,
  ...platforms.flatMap((platform) => ['--platform', platform]),
]

export const exportEnv = (target) => {
  const env = { ...process.env, APP_TARGET: target, CI: '1' }
  delete env.APP_LOCAL_API_URL
  return env
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [target, ...platforms] = process.argv.slice(2)
  const { status } = spawnSync('npx', ['--no-install', ...exportArgs(target, platforms)], {
    cwd: appDir,
    env: exportEnv(target),
    stdio: 'inherit',
  })
  process.exit(status ?? 1)
}
