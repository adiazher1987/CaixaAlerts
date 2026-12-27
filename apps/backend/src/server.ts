import app from './app'
import { config } from './config'
import { connectDatabase, disconnectDatabase } from './database/connection'
import { startJobs } from './jobs'
import { initFirebase } from './modules/notifications/firebase.service'
import { logger } from './utils/logger'

const bootstrap = async (): Promise<void> => {
  // Conecta la base de datos
  await connectDatabase()

  // Inicializa Firebase Admin
  initFirebase()

  // Arranca el servidor
  const server = app.listen(config.server.port, () => {
    logger.info(`CaixAlertas ${config.env} escuchando en el puerto ${config.server.port}`)
  })

  const stopJobs = startJobs()

  // Graceful shutdown
  const shutdown = (signal: string): void => {
    logger.info(`${signal} received — shutting down gracefully`)
    stopJobs()
    server.close(async () => {
      await disconnectDatabase()
      logger.info('Server shut down')
      process.exit(0)
    })
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'))
  process.on('SIGINT', () => shutdown('SIGINT'))
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception:', err)
    process.exit(1)
  })
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection:', reason)
    process.exit(1)
  })
}

void bootstrap()
