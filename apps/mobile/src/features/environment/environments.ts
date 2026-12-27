import Constants from 'expo-constants'
import type { AppEnvironment, AppExtra } from '../../../config/environments'

const extra = Constants.expoConfig?.extra as AppExtra | undefined

/** Entornos incluidos en esta compilación. Fuera de `dev` solo hay uno. */
export const environments: readonly AppEnvironment[] = extra?.environments ?? []

const [first] = environments
if (!first) throw new Error('La app se ha compilado sin entorno: falta APP_TARGET')

export const defaultEnvironment: AppEnvironment = first
