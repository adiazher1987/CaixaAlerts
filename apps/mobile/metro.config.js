const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const target = process.env.APP_TARGET

// La configuración se incrusta en el código: cada variante necesita su propia caché
config.cacheVersion = `caixalertas-${target}`

// Fuera de `dev`, el selector de entorno se sustituye al compilar: su código no llega a la app
config.resolver.resolveRequest = (context, moduleName, platform) =>
  context.resolveRequest(
    context,
    target !== 'dev' && moduleName.endsWith('/EnvironmentGate')
      ? `${moduleName}.locked`
      : moduleName,
    platform,
  )

module.exports = config
