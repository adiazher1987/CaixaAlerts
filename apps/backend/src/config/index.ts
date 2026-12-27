import { loadConfig } from './load'

// Solo variables de entorno del proceso. Aquí no se leen ficheros .env a propósito.
export const config = loadConfig(process.env)
