import winston from 'winston'
import { config } from '../config'

const { combine, timestamp, errors, json, colorize, simple } = winston.format

// Solo consola: la plataforma recoge los logs. No registres emails, teléfonos ni tokens.
export const logger = winston.createLogger({
  level: config.logging.level,
  silent: config.env === 'test',
  defaultMeta: { service: 'caixalertas-backend', env: config.env },
  format: combine(errors({ stack: true }), timestamp(), json()),
  transports: [
    new winston.transports.Console(
      config.isDeployed ? {} : { format: combine(colorize(), simple()) },
    ),
  ],
})
