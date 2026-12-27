import { randomBytes } from 'node:crypto'
import { readFileSync } from 'node:fs'
import Joi from 'joi'

export type AppEnv = 'local' | 'test' | 'tst' | 'pre' | 'pro'

/** Entornos desplegados: exigen secretos inyectados y conexiones cifradas. */
const DEPLOYED: readonly AppEnv[] = ['tst', 'pre', 'pro']

type Source = Record<string, string | undefined>

interface RawConfig {
  APP_ENV: AppEnv
  BACKEND_PORT: number
  BACKEND_API_PREFIX: string
  MONGODB_URI: string
  MONGODB_DB_NAME: string
  JWT_ACCESS_SECRET: string
  ACCESS_TOKEN_MINUTES: number
  SESSION_IDLE_DAYS: number
  SESSION_MAX_DAYS: number
  CORS_ORIGINS: string
  TRUST_PROXY_HOPS: number
  RATE_LIMIT_WINDOW_MS: number
  RATE_LIMIT_MAX_REQUESTS: number
  FIREBASE_PROJECT_ID: string
  FIREBASE_CLIENT_EMAIL: string
  FIREBASE_PRIVATE_KEY: string
  LOG_LEVEL: string
}

/** Lee `NOMBRE` o el fichero montado por el gestor de secretos en `NOMBRE_FILE`. */
const readSecret = (source: Source, name: string): string | undefined => {
  const file = source[`${name}_FILE`]
  return file ? readFileSync(file, 'utf8').trim() : source[name]
}

const isEncryptedMongoUri = (uri: string): boolean =>
  !/[?&]((tls|ssl)=false|tls(Insecure|AllowInvalid\w+)=true)(&|$)/i.test(uri) &&
  (uri.startsWith('mongodb+srv://') || /[?&](tls|ssl)=true(&|$)/i.test(uri))

export const loadConfig = (source: Source) => {
  const env = source['APP_ENV'] as AppEnv | undefined
  const isDeployed = env !== undefined && DEPLOYED.includes(env)

  const schema = Joi.object<RawConfig>({
    APP_ENV: Joi.string().valid('local', 'test', 'tst', 'pre', 'pro').required(),
    BACKEND_PORT: Joi.number().port().default(3000),
    BACKEND_API_PREFIX: Joi.string().pattern(/^\/[\w/-]+$/).default('/api/v1'),
    MONGODB_URI: isDeployed
      ? Joi.string().required()
      : Joi.string().default('mongodb://127.0.0.1:27017'),
    MONGODB_DB_NAME: Joi.string().default(`caixalertas_${env ?? ''}`),
    // En local se genera una clave efímera en memoria: no hay nada que guardar en disco
    JWT_ACCESS_SECRET: isDeployed
      ? Joi.string().min(43).required()
      : Joi.string().default(() => randomBytes(48).toString('base64url')),
    ACCESS_TOKEN_MINUTES: Joi.number().integer().min(1).max(30).default(15),
    SESSION_IDLE_DAYS: Joi.number().integer().min(1).max(90).default(30),
    SESSION_MAX_DAYS: Joi.number().integer().min(1).max(180).default(90),
    CORS_ORIGINS: isDeployed ? Joi.string().required() : Joi.string().default('http://localhost:8081'),
    TRUST_PROXY_HOPS: Joi.number().integer().min(0).max(5).default(0),
    RATE_LIMIT_WINDOW_MS: Joi.number().integer().positive().default(900_000),
    RATE_LIMIT_MAX_REQUESTS: Joi.number().integer().positive().default(1000),
    FIREBASE_PROJECT_ID: Joi.string().allow('').default(''),
    FIREBASE_CLIENT_EMAIL: Joi.string().allow('').default(''),
    FIREBASE_PRIVATE_KEY: Joi.string().allow('').default(''),
    LOG_LEVEL: Joi.string().valid('error', 'warn', 'info', 'http', 'debug').default('info'),
  })

  const input: Source = {
    ...source,
    MONGODB_URI: readSecret(source, 'MONGODB_URI'),
    JWT_ACCESS_SECRET: readSecret(source, 'JWT_ACCESS_SECRET'),
    FIREBASE_PRIVATE_KEY: readSecret(source, 'FIREBASE_PRIVATE_KEY'),
  }
  const result = schema.validate(input, { abortEarly: false, stripUnknown: true })
  if (result.error) {
    // Solo nombres de variables: el mensaje de Joi podría incluir el valor de un secreto
    const names = [...new Set(result.error.details.map((detail) => detail.path.join('.')))]
    throw new Error(`Configuración no válida. Revisa: ${names.join(', ')}`)
  }
  const raw = result.value
  const origins = raw.CORS_ORIGINS.split(',').map((origin) => origin.trim())

  if (isDeployed) {
    if (!isEncryptedMongoUri(raw.MONGODB_URI)) {
      throw new Error('MONGODB_URI debe usar TLS (mongodb+srv:// o tls=true)')
    }
    if (origins.some((origin) => !/^https:\/\/[^*/]+$/.test(origin))) {
      throw new Error('CORS_ORIGINS solo admite orígenes https exactos')
    }
  }

  return {
    env: raw.APP_ENV,
    isDeployed,
    server: {
      port: raw.BACKEND_PORT,
      apiPrefix: raw.BACKEND_API_PREFIX,
      trustProxyHops: raw.TRUST_PROXY_HOPS,
    },
    db: { uri: raw.MONGODB_URI, name: raw.MONGODB_DB_NAME },
    auth: {
      accessSecret: raw.JWT_ACCESS_SECRET,
      accessTokenSeconds: raw.ACCESS_TOKEN_MINUTES * 60,
      issuer: 'caixalertas',
      // Un token de TST no es válido en PRE ni en PRO aunque compartieran clave
      audience: `caixalertas:${raw.APP_ENV}`,
      sessionIdleDays: raw.SESSION_IDLE_DAYS,
      sessionMaxDays: raw.SESSION_MAX_DAYS,
      maxLoginAttempts: 5,
      lockDurationMinutes: 30,
      bcryptRounds: raw.APP_ENV === 'test' ? 4 : 12,
    },
    cors: { origins },
    rateLimit: { windowMs: raw.RATE_LIMIT_WINDOW_MS, maxRequests: raw.RATE_LIMIT_MAX_REQUESTS },
    firebase: {
      projectId: raw.FIREBASE_PROJECT_ID,
      clientEmail: raw.FIREBASE_CLIENT_EMAIL,
      privateKey: raw.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
    },
    logging: { level: raw.LOG_LEVEL },
  } as const
}

export type Config = ReturnType<typeof loadConfig>
