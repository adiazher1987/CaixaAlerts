/**
 * Entornos y variantes de compilación. Aquí solo hay direcciones públicas: ninguna clave.
 *
 * APP_TARGET decide qué se genera:
 *   dev → app para desarrolladores: incluye TST, PRE y PRO y un selector.
 *   tst | pre | pro → versión fijada a ese entorno, sin selector ni datos de los demás.
 */
export type EnvironmentId = 'local' | 'tst' | 'pre' | 'pro'
export type AppTarget = 'dev' | 'tst' | 'pre' | 'pro'

export interface AppEnvironment {
  id: EnvironmentId
  name: string
  apiUrl: string
}

export interface AppExtra {
  target: AppTarget
  environments: AppEnvironment[]
}

const DEPLOYED: Record<Exclude<EnvironmentId, 'local'>, AppEnvironment> = {
  tst: { id: 'tst', name: 'TST', apiUrl: 'https://api-tst.caixalertas.internal/api/v1' },
  pre: { id: 'pre', name: 'PRE', apiUrl: 'https://api-pre.caixalertas.internal/api/v1' },
  pro: { id: 'pro', name: 'PRO', apiUrl: 'https://api.caixalertas.internal/api/v1' },
}

const TARGETS: readonly string[] = ['dev', 'tst', 'pre', 'pro'] satisfies AppTarget[]

/** Exige un valor válido: una errata no puede acabar generando otra versión. */
export const resolveTarget = (value: string | undefined): AppTarget => {
  if (!value || !TARGETS.includes(value)) {
    throw new Error(`APP_TARGET debe ser uno de: ${TARGETS.join(', ')}. Recibido: ${value ?? '(vacío)'}`)
  }
  return value as AppTarget
}

export const environmentsFor = (target: AppTarget, localApiUrl?: string): AppEnvironment[] => {
  if (target !== 'dev') return [DEPLOYED[target]]
  const local: AppEnvironment[] = localApiUrl
    ? [{ id: 'local', name: 'LOCAL', apiUrl: localApiUrl }]
    : []
  return [...local, DEPLOYED.tst, DEPLOYED.pre, DEPLOYED.pro]
}
