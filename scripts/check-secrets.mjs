// Falla si algún fichero versionado, o a punto de versionarse, parece contener un secreto.
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'

const FORBIDDEN_FILES = [
  /(^|\/)\.env($|\.(?!example$))/,
  /\.(jks|keystore|p8|p12|pfx|pem|key|mobileprovision)$/,
  /(^|\/)(google-services\.json|GoogleService-Info\.plist)$/,
  /service-account.*\.json$/,
]
// Clave pública de depuración de Android: es la misma en todas las instalaciones
const ALLOWED_FILES = [/(^|\/)debug\.keystore$/]

const FORBIDDEN_CONTENT = {
  'clave privada': /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----\s*[\\nA-Za-z0-9+/]{40}/,
  'URI con contraseña': /\b(?:mongodb(?:\+srv)?|redis|postgres(?:ql)?|amqp):\/\/[^\s:/@'"<>]+:[^\s@'"<>]+@/,
  'clave de Google': /\bAIza[\w-]{35}\b/,
  'clave de AWS': /\bAKIA[0-9A-Z]{16}\b/,
  'token de GitHub': /\bgh[pousr]_[A-Za-z0-9]{36}/,
}

const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], {
  encoding: 'utf8',
  maxBuffer: 64 * 1024 * 1024,
})
  .split('\0')
  .filter((file) => file && existsSync(file) && statSync(file).isFile())

const problems = []
for (const file of files) {
  if (ALLOWED_FILES.some((rule) => rule.test(file))) continue
  if (FORBIDDEN_FILES.some((rule) => rule.test(file))) {
    problems.push(`${file}: este tipo de fichero no se versiona`)
    continue
  }
  if (statSync(file).size > 2_000_000) continue
  const text = readFileSync(file, 'latin1')
  // Nunca se muestra el valor encontrado
  for (const [name, rule] of Object.entries(FORBIDDEN_CONTENT)) {
    if (rule.test(text)) problems.push(`${file}: contiene ${name}`)
  }
  if (file.endsWith('.env.example') && /^[A-Z_]+=[^\s#]/m.test(text)) {
    problems.push(`${file}: contiene valores; debe tener solo nombres`)
  }
}

if (problems.length > 0) {
  console.error(`Posibles secretos en el repositorio:\n${problems.join('\n')}`)
  process.exit(1)
}
console.warn(`Sin secretos en ${files.length} ficheros`)
