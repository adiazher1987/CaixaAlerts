// Compila las variantes que se entregan y comprueba que cada una contiene solo lo suyo.
import { spawn } from 'node:child_process'
import { readFileSync, readdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { appDir, exportArgs, exportEnv } from './export.mjs'

const HOSTS = {
  tst: 'api-tst.caixalertas.internal',
  pre: 'api-pre.caixalertas.internal',
  pro: 'api.caixalertas.internal',
}
const SELECTOR = 'environment-selector'
const VARIANTS = {
  dev: { platforms: ['android', 'ios'], hosts: ['tst', 'pre', 'pro'], selector: true },
  pro: { platforms: ['android', 'ios', 'web'], hosts: ['pro'], selector: false },
  tst: { platforms: ['web'], hosts: ['tst'], selector: false },
  pre: { platforms: ['web'], hosts: ['pre'], selector: false },
}

const readAll = (path) =>
  statSync(path).isDirectory()
    ? readdirSync(path).map((name) => readAll(join(path, name))).join('\n')
    : /\.(js|hbc|html|json)$/.test(path)
      ? readFileSync(path, 'latin1')
      : ''

const build = (target) =>
  new Promise((resolve, reject) => {
    const child = spawn(
      'npx',
      ['--no-install', ...exportArgs(target, VARIANTS[target].platforms), '--max-workers', '2'],
      { cwd: appDir, env: exportEnv(target) },
    )
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk))
    child.stderr.on('data', (chunk) => (output += chunk))
    child.on('close', (code) =>
      code === 0 ? resolve() : reject(new Error(`${target} no compila:\n${output.slice(-3000)}`)),
    )
  })

const check = (target) => {
  const { hosts, selector } = VARIANTS[target]
  const dir = join(appDir, 'dist', target)
  const code = readAll(dir)
  const problems = Object.entries(HOSTS)
    // El manifiesto nativo no va en el paquete JS: solo se exige la ausencia de los ajenos
    .filter(([id, host]) => !hosts.includes(id) && code.includes(host))
    .map(([id]) => `contiene la dirección de ${id.toUpperCase()}`)
  if (code.includes(SELECTOR) !== selector) {
    problems.push(selector ? 'falta el selector de entorno' : 'incluye el selector de entorno')
  }
  if (VARIANTS[target].platforms.includes('web') && !code.includes(HOSTS[target])) {
    problems.push('no contiene su propia dirección')
  }
  rmSync(dir, { recursive: true, force: true })
  return problems.map((problem) => `${target}: ${problem}`)
}

const targets = Object.keys(VARIANTS)
const results = await Promise.allSettled(targets.map(build))
const problems = results.flatMap((result, index) =>
  result.status === 'fulfilled' ? check(targets[index]) : [String(result.reason)],
)
if (problems.length > 0) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.warn(`Variantes correctas: ${targets.join(', ')}`)
