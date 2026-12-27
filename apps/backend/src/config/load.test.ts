import { describe, expect, it } from '@jest/globals'
import { loadConfig } from './load'

const deployed = {
  APP_ENV: 'pro',
  MONGODB_URI: 'mongodb+srv://db.example.com',
  JWT_ACCESS_SECRET: 'x'.repeat(43),
  CORS_ORIGINS: 'https://app.example.com',
}

describe('loadConfig', () => {
  it('acepta una configuración desplegada completa', () => {
    expect(loadConfig(deployed).auth.audience).toBe('caixalertas:pro')
  })

  it.each(['MONGODB_URI', 'JWT_ACCESS_SECRET', 'CORS_ORIGINS'])('exige %s en PRO', (name) => {
    expect(() => loadConfig({ ...deployed, [name]: undefined })).toThrow(name)
  })

  it('no muestra el valor de un secreto no válido', () => {
    expect(() => loadConfig({ ...deployed, JWT_ACCESS_SECRET: 'corto-y-secreto' })).toThrow(
      /^(?!.*corto-y-secreto).*JWT_ACCESS_SECRET/,
    )
  })

  it('rechaza MongoDB sin cifrar y CORS abierto', () => {
    expect(() => loadConfig({ ...deployed, MONGODB_URI: 'mongodb://db' })).toThrow('TLS')
    for (const option of ['tls=false', 'tlsInsecure=true', 'tlsAllowInvalidCertificates=true']) {
      const uri = `mongodb+srv://db.example.com/?${option}`
      expect(() => loadConfig({ ...deployed, MONGODB_URI: uri })).toThrow('TLS')
    }
    expect(() => loadConfig({ ...deployed, CORS_ORIGINS: '*' })).toThrow('https')
  })

  it('exige un entorno conocido', () => {
    expect(() => loadConfig({})).toThrow('APP_ENV')
    expect(() => loadConfig({ ...deployed, APP_ENV: 'production' })).toThrow('APP_ENV')
  })

  it('en local genera una clave distinta en cada arranque', () => {
    const [a, b] = [loadConfig({ APP_ENV: 'local' }), loadConfig({ APP_ENV: 'local' })]
    expect(a.auth.accessSecret).not.toBe(b.auth.accessSecret)
  })
})
