import { appendFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import configPlugins from 'expo/config-plugins'

/**
 * Guarda en el proyecto iOS las variables con las que se generó.
 * Xcode no hereda las de la terminal, y sin APP_TARGET la compilación falla.
 */
export const withXcodeEnv = (config, variables) =>
  configPlugins.withDangerousMod(config, [
    'ios',
    (mod) => {
      const file = join(mod.modRequest.platformProjectRoot, '.xcode.env')
      const lines = Object.entries(variables)
        .filter(([, value]) => value)
        .map(([name, value]) => `export ${name}=${JSON.stringify(value)}`)
      const block = `\n${lines.join('\n')}\n`
      // Al regenerar sin borrar la carpeta, el bloque puede estar ya; el último valor manda
      if (!readFileSync(file, 'utf8').endsWith(block)) appendFileSync(file, block)
      return mod
    },
  ])
